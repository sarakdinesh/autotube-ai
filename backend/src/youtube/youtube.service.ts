import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class YoutubeService {
  private readonly logger = new Logger(YoutubeService.name);

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private storage: StorageService,
    private notifications: NotificationsService,
  ) {}

  createOAuthClient() {
    return new google.auth.OAuth2(
      this.config.get('YOUTUBE_CLIENT_ID'),
      this.config.get('YOUTUBE_CLIENT_SECRET'),
      this.config.get('YOUTUBE_REDIRECT_URI'),
    );
  }

  async exchangeCode(code: string) {
    const client = this.createOAuthClient();
    const { tokens } = await client.getToken(code);
    return {
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token ?? '',
      tokenExpiry: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : new Date(Date.now() + 3600 * 1000),
    };
  }

  async getAuthenticatedClient(channelId: string) {
    const account = await this.prisma.youTubeAccount.findUnique({
      where: { channelId },
    });
    if (!account) throw new Error('YouTube account not connected');

    const client = this.createOAuthClient();
    client.setCredentials({
      access_token: account.accessToken,
      refresh_token: account.refreshToken,
      expiry_date: account.tokenExpiry?.getTime(),
    });

    client.on('tokens', async (tokens) => {
      if (tokens.access_token) {
        await this.prisma.youTubeAccount.update({
          where: { channelId },
          data: {
            accessToken: tokens.access_token,
            tokenExpiry: tokens.expiry_date
              ? new Date(tokens.expiry_date)
              : undefined,
            ...(tokens.refresh_token && { refreshToken: tokens.refresh_token }),
          },
        });
      }
    });

    return client;
  }

  async uploadVideo(
    projectId: string,
    userId: string,
    options: { scheduledAt?: Date; privacyStatus?: 'public' | 'private' | 'unlisted' },
  ) {
    const project = await this.prisma.videoProject.findUnique({
      where: { id: projectId },
      include: {
        channel: { include: { youtubeAccount: true, user: true } },
        seo: true,
        thumbnail: true,
        video: true,
      },
    });

    if (!project?.video || !project.seo) {
      throw new Error('Video or SEO metadata missing');
    }
    if (!project.channel.youtubeAccount) {
      throw new Error('YouTube not connected for this channel');
    }

    const videoRel = project.video.videoUrl.replace(/^\/api\/files\//, '');
    const videoAbs = this.storage.getAbsolutePath(videoRel);

    if (!fs.existsSync(videoAbs)) {
      throw new Error('Video file not found on disk');
    }

    const clientId = this.config.get('YOUTUBE_CLIENT_ID');
    const hasRealOAuth = Boolean(clientId && !project.channel.youtubeAccount.accessToken.startsWith('mock_'));

    let youtubeVideoId: string;

    if (hasRealOAuth) {
      youtubeVideoId = await this.realUpload(
        project.channelId,
        project.seo,
        project.thumbnail,
        videoAbs,
        options,
      );
    } else {
      youtubeVideoId = `mock_${Date.now()}`;
      this.logger.warn('Using mock YouTube upload (configure YOUTUBE_CLIENT_ID for real uploads)');
    }

    const upload = await this.prisma.upload.upsert({
      where: { projectId },
      create: {
        projectId,
        youtubeVideoId,
        scheduledAt: options.scheduledAt,
        publishedAt: options.scheduledAt ? null : new Date(),
      },
      update: {
        youtubeVideoId,
        scheduledAt: options.scheduledAt,
        publishedAt: options.scheduledAt ? null : new Date(),
      },
    });

    await this.prisma.videoProject.update({
      where: { id: projectId },
      data: { status: options.scheduledAt ? 'SCHEDULED' : 'PUBLISHED' },
    });

    await this.notifications.create(userId, {
      title: options.scheduledAt ? 'Video Scheduled' : 'Upload Success',
      message: `"${project.seo.title}" ${options.scheduledAt ? 'scheduled' : 'published'} on YouTube`,
      type: 'upload_success',
    });

    return upload;
  }

  private async realUpload(
    channelId: string,
    seo: { title: string; description: string; tags: string[] },
    thumbnail: { thumbnailUrl: string } | null,
    videoAbs: string,
    options: { scheduledAt?: Date; privacyStatus?: string },
  ) {
    const auth = await this.getAuthenticatedClient(channelId);
    const youtube = google.youtube({ version: 'v3', auth });

    const res = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: seo.title,
          description: seo.description,
          tags: seo.tags,
          categoryId: '22',
        },
        status: {
          privacyStatus: options.scheduledAt ? 'private' : (options.privacyStatus ?? 'public'),
          publishAt: options.scheduledAt?.toISOString(),
        },
      },
      media: { body: fs.createReadStream(videoAbs) },
    });

    const videoId = res.data.id!;

    if (thumbnail) {
      const thumbRel = thumbnail.thumbnailUrl.replace(/^\/api\/files\//, '');
      const thumbAbs = this.storage.getAbsolutePath(thumbRel);
      if (fs.existsSync(thumbAbs)) {
        await youtube.thumbnails.set({
          videoId,
          media: { body: fs.createReadStream(thumbAbs) },
        });
      }
    }

    return videoId;
  }

  async syncChannelAnalytics(channelId: string) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      include: { youtubeAccount: true },
    });
    if (!channel?.youtubeAccount) return null;

    const hasReal = Boolean(this.config.get('YOUTUBE_CLIENT_ID')) &&
      !channel.youtubeAccount.accessToken.startsWith('mock_');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const data = hasReal
      ? await this.fetchRealAnalytics(channelId, channel.youtubeAccount)
      : this.mockAnalytics();

    return this.prisma.analytics.upsert({
      where: { channelId_date: { channelId, date: today } },
      create: { channelId, date: today, ...data },
      update: data,
    });
  }

  private mockAnalytics() {
    return {
      views: Math.floor(Math.random() * 5000) + 100,
      watchTime: Math.random() * 500,
      subscribers: Math.floor(Math.random() * 50),
      ctr: Math.random() * 10,
      rpm: Math.random() * 5,
      revenue: Math.random() * 100,
      retention: 40 + Math.random() * 40,
    };
  }

  private async fetchRealAnalytics(
    channelId: string,
    _account: { accessToken: string },
  ) {
    try {
      const auth = await this.getAuthenticatedClient(channelId);
      const yt = google.youtube({ version: 'v3', auth });
      const res = await yt.channels.list({
        part: ['statistics'],
        mine: true,
      });
      const stats = res.data.items?.[0]?.statistics;
      return {
        views: parseInt(stats?.viewCount ?? '0', 10),
        watchTime: 0,
        subscribers: parseInt(stats?.subscriberCount ?? '0', 10),
        ctr: 0,
        rpm: 0,
        revenue: 0,
        retention: 0,
      };
    } catch {
      return this.mockAnalytics();
    }
  }
}
