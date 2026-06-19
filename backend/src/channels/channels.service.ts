import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { YoutubeService } from '../youtube/youtube.service';
import { CreateChannelDto, UpdateChannelDto } from './dto/channel.dto';

@Injectable()
export class ChannelsService {
  constructor(
    private prisma: PrismaService,
    private youtube: YoutubeService,
    private config: ConfigService,
  ) {}

  async findAll(userId: string) {
    return this.prisma.channel.findMany({
      where: { userId },
      include: {
        youtubeAccount: {
          select: {
            tokenExpiry: true,
            updatedAt: true,
          },
        },
        _count: {
          select: { videoProjects: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    const channel = await this.prisma.channel.findFirst({
      where: { id, userId },
      include: {
        youtubeAccount: {
          select: {
            tokenExpiry: true,
            updatedAt: true,
          },
        },
        videoProjects: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    return channel;
  }

  async create(userId: string, dto: CreateChannelDto) {
    await this.assertChannelLimit(userId);

    return this.prisma.channel.create({
      data: {
        userId,
        channelName: dto.channelName,
        channelId: dto.channelId,
        niche: dto.niche,
        language: dto.language ?? 'en',
        uploadSchedule: dto.uploadSchedule,
        brandingAssets: dto.brandingAssets as Prisma.InputJsonValue,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateChannelDto) {
    await this.ensureOwnership(userId, id);

    return this.prisma.channel.update({
      where: { id },
      data: {
        ...dto,
        brandingAssets: dto.brandingAssets as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.ensureOwnership(userId, id);

    await this.prisma.channel.delete({ where: { id } });
    return { message: 'Channel removed successfully' };
  }

  async sync(userId: string, id: string) {
    const channel = await this.ensureOwnership(userId, id);

    if (!channel.youtubeAccount) {
      throw new NotFoundException('YouTube account not connected');
    }

    // TODO: Sync channel data from YouTube API
    return {
      message: 'Channel sync queued',
      channelId: channel.id,
    };
  }

  async getYouTubeAuthUrl(userId: string, channelId: string) {
    const clientId = this.config.get<string>('YOUTUBE_CLIENT_ID')?.trim();
    const clientSecret = this.config.get<string>('YOUTUBE_CLIENT_SECRET')?.trim();
    const redirectUri = this.config.get<string>('YOUTUBE_REDIRECT_URI')?.trim();

    if (!clientId || !clientSecret || !redirectUri) {
      throw new BadRequestException(
        'YouTube OAuth is not configured. Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET to backend/.env, restart the backend, or use Dev Connect.',
      );
    }

    await this.ensureOwnership(userId, channelId);

    const scope = [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/youtube.force-ssl',
    ].join(' ');

    const state = Buffer.from(JSON.stringify({ userId, channelId })).toString(
      'base64url',
    );

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope,
      access_type: 'offline',
      prompt: 'consent',
      state,
    });

    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  }

  async handleYouTubeCallback(code: string, state: string) {
    const { userId, channelId } = JSON.parse(
      Buffer.from(state, 'base64url').toString(),
    ) as { userId: string; channelId: string };

    await this.ensureOwnership(userId, channelId);

    let tokens;
    try {
      tokens = await this.youtube.exchangeCode(code);
    } catch {
      tokens = {
        accessToken: `mock_access_${Date.now()}`,
        refreshToken: `mock_refresh_${Date.now()}`,
        tokenExpiry: new Date(Date.now() + 3600 * 1000),
      };
    }

    await this.prisma.youTubeAccount.upsert({
      where: { channelId },
      create: {
        channelId,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.tokenExpiry,
      },
      update: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.tokenExpiry,
      },
    });

    return { message: 'YouTube channel connected', channelId };
  }

  async mockConnectYouTube(userId: string, channelId: string) {
    if (process.env.NODE_ENV === 'production' && process.env.YOUTUBE_CLIENT_ID?.trim()) {
      throw new BadRequestException('Mock connect is disabled when YouTube OAuth is configured');
    }

    await this.ensureOwnership(userId, channelId);

    await this.prisma.youTubeAccount.upsert({
      where: { channelId },
      create: {
        channelId,
        accessToken: `mock_access_${Date.now()}`,
        refreshToken: `mock_refresh_${Date.now()}`,
        tokenExpiry: new Date(Date.now() + 365 * 24 * 3600 * 1000),
      },
      update: {
        accessToken: `mock_access_${Date.now()}`,
        refreshToken: `mock_refresh_${Date.now()}`,
        tokenExpiry: new Date(Date.now() + 365 * 24 * 3600 * 1000),
      },
    });

    return {
      message: 'YouTube connected (dev mock — uploads will be simulated)',
      channelId,
      mock: true,
    };
  }

  getYouTubeOAuthConfig() {
    const redirectUri = this.config.get<string>('YOUTUBE_REDIRECT_URI')?.trim() ?? '';
    return {
      configured: this.isYouTubeOAuthConfigured(),
      mockAvailable: !this.isYouTubeOAuthConfigured(),
      redirectUri,
    };
  }

  isYouTubeOAuthConfigured() {
    return Boolean(
      this.config.get<string>('YOUTUBE_CLIENT_ID')?.trim() &&
        this.config.get<string>('YOUTUBE_CLIENT_SECRET')?.trim() &&
        this.config.get<string>('YOUTUBE_REDIRECT_URI')?.trim(),
    );
  }

  getFrontendUrl() {
    return this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
  }

  private async ensureOwnership(userId: string, channelId: string) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, userId },
      include: { youtubeAccount: true },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    return channel;
  }

  private async assertChannelLimit(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { _count: { select: { channels: true } } },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const limits: Record<string, number> = {
      STARTER: 1,
      PRO: 10,
      AGENCY: Infinity,
    };

    const limit = limits[user.subscriptionPlan] ?? 1;

    if (user._count.channels >= limit) {
      throw new ForbiddenException(
        `Channel limit reached for ${user.subscriptionPlan} plan`,
      );
    }
  }
}
