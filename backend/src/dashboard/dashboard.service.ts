import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getStats(userId: string) {
    const [channels, projects, recentProjects, analytics] = await Promise.all([
      this.prisma.channel.count({ where: { userId } }),
      this.prisma.videoProject.count({
        where: { channel: { userId } },
      }),
      this.prisma.videoProject.findMany({
        where: { channel: { userId } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          channel: { select: { channelName: true } },
        },
      }),
      this.prisma.analytics.aggregate({
        where: { channel: { userId } },
        _sum: {
          views: true,
          watchTime: true,
          subscribers: true,
          revenue: true,
        },
      }),
    ]);

    const publishedCount = await this.prisma.videoProject.count({
      where: {
        channel: { userId },
        status: 'PUBLISHED',
      },
    });

    const processingCount = await this.prisma.videoProject.count({
      where: {
        channel: { userId },
        status: {
          notIn: ['DRAFT', 'PUBLISHED', 'FAILED'],
        },
      },
    });

    return {
      channels,
      totalProjects: projects,
      publishedVideos: publishedCount,
      processingVideos: processingCount,
      analytics: {
        views: analytics._sum.views ?? 0,
        watchTime: analytics._sum.watchTime ?? 0,
        subscribers: analytics._sum.subscribers ?? 0,
        revenue: analytics._sum.revenue ?? 0,
      },
      recentProjects,
    };
  }
}
