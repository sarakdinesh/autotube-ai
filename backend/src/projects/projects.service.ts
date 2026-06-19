import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PipelineService } from '../pipeline/pipeline.service';
import {
  AiProvider,
  PipelineJobData,
  VideoType,
} from '../common/types/script.types';

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private pipeline: PipelineService,
  ) {}

  findAll(userId: string) {
    return this.prisma.videoProject.findMany({
      where: { channel: { userId } },
      include: {
        channel: { select: { channelName: true, niche: true } },
        script: { select: { id: true, seoKeywords: true } },
        voice: { select: { voiceUrl: true, duration: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    const project = await this.prisma.videoProject.findFirst({
      where: { id, channel: { userId } },
      include: {
        channel: true,
        script: true,
        voice: true,
        images: { orderBy: { sceneNumber: 'asc' } },
        video: true,
        thumbnail: true,
        seo: true,
        upload: true,
        jobs: { orderBy: { createdAt: 'desc' }, take: 30 },
      },
    });

    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async generate(
    userId: string,
    dto: {
      channelId: string;
      topic?: string;
      videoType?: VideoType;
      provider?: AiProvider;
    },
  ) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: dto.channelId, userId },
    });

    if (!channel) throw new NotFoundException('Channel not found');

    await this.assertVideoLimit(userId);

    const project = await this.prisma.videoProject.create({
      data: {
        channelId: dto.channelId,
        topic: dto.topic,
        status: 'DRAFT',
      },
    });

    const jobData: PipelineJobData = {
      projectId: project.id,
      provider: dto.provider ?? 'openai',
      language: channel.language,
      videoType: dto.videoType ?? 'shorts',
    };

    return { project, jobData };
  }

  runPipelineSync(jobData: PipelineJobData) {
    return this.pipeline.runPipeline(jobData);
  }

  async remove(userId: string, id: string) {
    const project = await this.prisma.videoProject.findFirst({
      where: { id, channel: { userId } },
    });
    if (!project) throw new NotFoundException('Project not found');
    await this.prisma.videoProject.delete({ where: { id } });
    return { message: 'Project deleted' };
  }

  private async assertVideoLimit(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const limits: Record<string, number> = {
      STARTER: 30,
      PRO: 300,
      AGENCY: Infinity,
    };
    const limit = limits[user.subscriptionPlan] ?? 30;

    if (limit === Infinity) return;

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const count = await this.prisma.videoProject.count({
      where: {
        channel: { userId },
        createdAt: { gte: startOfMonth },
      },
    });

    if (count >= limit) {
      throw new ForbiddenException(
        `Monthly video limit (${limit}) reached for ${user.subscriptionPlan} plan`,
      );
    }
  }
}
