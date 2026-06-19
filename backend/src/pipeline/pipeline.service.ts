import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { JobType, JobStatus, ProjectStatus } from '../../generated/prisma/client';
import { AiService } from '../ai/ai.service';
import {
  GeneratedScript,
  PipelineJobData,
  VideoType,
} from '../common/types/script.types';
import { ImageService } from '../images/image.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RenderService } from '../render/render.service';
import { SeoService } from '../seo/seo.service';
import { StorageService } from '../storage/storage.service';
import { ThumbnailService } from '../thumbnail/thumbnail.service';
import { TopicsService } from '../topics/topics.service';
import { VoiceService } from '../voice/voice.service';
import { YoutubeService } from '../youtube/youtube.service';

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  constructor(
    private prisma: PrismaService,
    private topics: TopicsService,
    private ai: AiService,
    private voice: VoiceService,
    private images: ImageService,
    private render: RenderService,
    private thumbnail: ThumbnailService,
    private seo: SeoService,
    private youtube: YoutubeService,
    private storage: StorageService,
    private notifications: NotificationsService,
  ) {}

  async runPipeline(data: PipelineJobData) {
    const project = await this.prisma.videoProject.findUnique({
      where: { id: data.projectId },
      include: { channel: { include: { user: true, youtubeAccount: true } } },
    });

    if (!project) {
      throw new NotFoundException(`Project ${data.projectId} not found`);
    }

    const { channel } = project;
    const userId = data.userId ?? channel.userId;
    let topic = project.topic;
    const videoType: VideoType = data.videoType ?? 'shorts';

    try {
      // 1. Topic
      if (!topic) {
        await this.setStatus(data.projectId, 'TOPIC_FOUND');
        const discovered = await this.topics.discover(channel.niche ?? undefined, undefined, 1);
        topic = discovered[0]?.title ?? 'Untitled Video Topic';
        await this.prisma.videoProject.update({ where: { id: data.projectId }, data: { topic } });
        await this.job(data.projectId, 'TOPIC_DISCOVERY', 'COMPLETED', { topic });
      }

      // 2. Script
      await this.setStatus(data.projectId, 'SCRIPT_GENERATED');
      const script = await this.ai.generateScript(topic, {
        provider: data.provider,
        niche: channel.niche ?? undefined,
        language: channel.language,
        videoType,
      });
      await this.prisma.videoScript.upsert({
        where: { projectId: data.projectId },
        create: { projectId: data.projectId, script: script as object, seoKeywords: script.seoKeywords },
        update: { script: script as object, seoKeywords: script.seoKeywords },
      });
      await this.job(data.projectId, 'SCRIPT_GENERATION', 'COMPLETED');

      // 3. Voice
      await this.setStatus(data.projectId, 'VOICE_GENERATED');
      const voiceResult = await this.voice.generateFromScript(data.projectId, script, data.language);
      await this.prisma.voice.upsert({
        where: { projectId: data.projectId },
        create: { projectId: data.projectId, voiceUrl: voiceResult.voiceUrl, duration: voiceResult.duration },
        update: { voiceUrl: voiceResult.voiceUrl, duration: voiceResult.duration },
      });
      await this.job(data.projectId, 'VOICE_GENERATION', 'COMPLETED');

      // 4. Images
      await this.setStatus(data.projectId, 'IMAGES_GENERATED');
      const sceneImages = await this.images.generateSceneImages(data.projectId, script);
      await this.prisma.image.deleteMany({ where: { projectId: data.projectId } });
      for (const img of sceneImages) {
        await this.prisma.image.create({
          data: { projectId: data.projectId, imageUrl: img.imageUrl, sceneNumber: img.sceneNumber },
        });
      }
      await this.job(data.projectId, 'IMAGE_GENERATION', 'COMPLETED', { count: sceneImages.length });

      // 5. Render video
      await this.setStatus(data.projectId, 'RENDERING');
      const imageAbsPaths = sceneImages.map((img) => ({
        sceneNumber: img.sceneNumber,
        absPath: this.storage.getAbsolutePath(img.imageUrl.replace(/^\/api\/files\//, '')),
      }));
      const voiceRel = voiceResult.voiceUrl.replace(/^\/api\/files\//, '');
      const voiceAbs = voiceRel.endsWith('.mp3')
        ? this.storage.getAbsolutePath(voiceRel)
        : null;
      const duration = voiceResult.duration ?? script.estimatedDuration;

      const videoResult = await this.render.renderVideo(
        data.projectId,
        script,
        imageAbsPaths,
        voiceAbs,
        duration,
      );
      await this.prisma.video.upsert({
        where: { projectId: data.projectId },
        create: { projectId: data.projectId, videoUrl: videoResult.videoUrl, duration: videoResult.duration },
        update: { videoUrl: videoResult.videoUrl, duration: videoResult.duration },
      });
      await this.job(data.projectId, 'VIDEO_RENDER', 'COMPLETED');

      // 6. Thumbnail
      await this.setStatus(data.projectId, 'THUMBNAIL_GENERATED');
      const firstImgAbs = imageAbsPaths[0]?.absPath;
      const thumbResult = await this.thumbnail.generate(data.projectId, script, firstImgAbs);
      await this.prisma.thumbnail.upsert({
        where: { projectId: data.projectId },
        create: { projectId: data.projectId, thumbnailUrl: thumbResult.thumbnailUrl },
        update: { thumbnailUrl: thumbResult.thumbnailUrl },
      });
      await this.job(data.projectId, 'THUMBNAIL_GENERATION', 'COMPLETED');

      // 7. SEO
      await this.setStatus(data.projectId, 'SEO_GENERATED');
      const seoResult = this.seo.generate(script, topic, channel.niche ?? undefined);
      await this.prisma.seoMetadata.upsert({
        where: { projectId: data.projectId },
        create: {
          projectId: data.projectId,
          title: seoResult.title,
          description: seoResult.description,
          tags: seoResult.tags,
          hashtags: seoResult.hashtags,
          chapters: seoResult.chapters as object,
          pinnedComment: seoResult.pinnedComment,
        },
        update: {
          title: seoResult.title,
          description: seoResult.description,
          tags: seoResult.tags,
          hashtags: seoResult.hashtags,
          chapters: seoResult.chapters as object,
          pinnedComment: seoResult.pinnedComment,
        },
      });
      await this.job(data.projectId, 'SEO_GENERATION', 'COMPLETED');

      // 8. YouTube upload (optional)
      if (data.autoPublish && channel.youtubeAccount) {
        await this.setStatus(data.projectId, 'UPLOADING');
        const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : undefined;
        await this.youtube.uploadVideo(data.projectId, userId, { scheduledAt });
        await this.job(data.projectId, 'YOUTUBE_UPLOAD', 'COMPLETED');
      } else if (data.autoPublish) {
        await this.setStatus(data.projectId, 'SEO_GENERATED');
        await this.notifications.create(userId, {
          title: 'Video Ready',
          message: `"${seoResult.title}" is ready. Connect YouTube to publish.`,
          type: 'video_ready',
        });
      }

      // 9. Analytics sync
      if (channel.youtubeAccount) {
        await this.youtube.syncChannelAnalytics(channel.id);
        await this.job(data.projectId, 'ANALYTICS_SYNC', 'COMPLETED');
      }

      await this.notifications.create(userId, {
        title: 'Video Generated',
        message: `"${seoResult.title}" pipeline completed successfully`,
        type: 'video_generated',
      });

      this.logger.log(`Full pipeline completed for ${data.projectId}`);
      return { projectId: data.projectId, topic, status: 'complete' };
    } catch (err) {
      await this.setStatus(data.projectId, 'FAILED');
      await this.job(
        data.projectId,
        'WORKFLOW',
        'FAILED',
        {},
        err instanceof Error ? err.message : String(err),
      );
      await this.notifications.create(userId, {
        title: 'Pipeline Failed',
        message: err instanceof Error ? err.message : 'Unknown error',
        type: 'pipeline_failed',
      });
      throw err;
    }
  }

  private setStatus(projectId: string, status: ProjectStatus) {
    return this.prisma.videoProject.update({ where: { id: projectId }, data: { status } });
  }

  private job(
    projectId: string,
    type: JobType,
    status: JobStatus,
    payload?: object,
    error?: string,
  ) {
    return this.prisma.job.create({
      data: { projectId, type, status, payload: payload ?? undefined, error },
    });
  }
}
