import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { YoutubeService } from '../youtube/youtube.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private prisma: PrismaService,
    private youtube: YoutubeService,
  ) {}

  async getChannelAnalytics(userId: string, channelId: string, days = 30) {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, userId },
    });
    if (!channel) return null;

    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.prisma.analytics.findMany({
      where: { channelId, date: { gte: since } },
      orderBy: { date: 'asc' },
    });
  }

  async getOverview(userId: string) {
    const channels = await this.prisma.channel.findMany({
      where: { userId },
      select: { id: true, channelName: true },
    });

    const channelIds = channels.map((c) => c.id);
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const rows = await this.prisma.analytics.findMany({
      where: { channelId: { in: channelIds }, date: { gte: since } },
      orderBy: { date: 'asc' },
    });

    const totals = rows.reduce(
      (acc, r) => ({
        views: acc.views + r.views,
        watchTime: acc.watchTime + r.watchTime,
        subscribers: acc.subscribers + r.subscribers,
        revenue: acc.revenue + r.revenue,
      }),
      { views: 0, watchTime: 0, subscribers: 0, revenue: 0 },
    );

    return { channels, daily: rows, totals };
  }

  async syncAll(userId: string) {
    const channels = await this.prisma.channel.findMany({
      where: { userId },
      include: { youtubeAccount: true },
    });

    const results = [];
    for (const ch of channels) {
      if (ch.youtubeAccount) {
        const row = await this.youtube.syncChannelAnalytics(ch.id);
        if (row) results.push(row);
      }
    }
    return results;
  }
}
