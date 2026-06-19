import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_STEPS = [
  'TOPIC_DISCOVERY',
  'SCRIPT_GENERATION',
  'VOICE_GENERATION',
  'IMAGE_GENERATION',
  'VIDEO_RENDER',
  'THUMBNAIL_GENERATION',
  'SEO_GENERATION',
  'YOUTUBE_UPLOAD',
];

@Injectable()
export class WorkflowsService {
  constructor(private prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.workflow.findMany({
      where: { channel: { userId } },
      include: { channel: { select: { channelName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    userId: string,
    data: { channelId: string; name: string; schedule: string; steps?: string[] },
  ) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: data.channelId, userId },
    });
    if (!channel) throw new NotFoundException('Channel not found');

    return this.prisma.workflow.create({
      data: {
        channelId: data.channelId,
        name: data.name,
        schedule: data.schedule,
        steps: (data.steps ?? DEFAULT_STEPS) as Prisma.InputJsonValue,
      },
    });
  }

  update(userId: string, id: string, data: Partial<{ name: string; schedule: string; isActive: boolean }>) {
    return this.prisma.workflow.updateMany({
      where: { id, channel: { userId } },
      data,
    });
  }

  async remove(userId: string, id: string) {
    await this.prisma.workflow.deleteMany({
      where: { id, channel: { userId } },
    });
    return { message: 'Workflow deleted' };
  }

  findActiveWorkflows() {
    return this.prisma.workflow.findMany({
      where: { isActive: true },
      include: { channel: true },
    });
  }
}
