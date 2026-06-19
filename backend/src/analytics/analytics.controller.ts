import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnalyticsController {
  constructor(private analytics: AnalyticsService) {}

  @Get('overview')
  @Roles(UserRole.VIEWER)
  overview(@CurrentUser() user: { id: string }) {
    return this.analytics.getOverview(user.id);
  }

  @Get('channel/:channelId')
  @Roles(UserRole.VIEWER)
  channel(
    @CurrentUser() user: { id: string },
    @Param('channelId') channelId: string,
    @Query('days') days?: string,
  ) {
    return this.analytics.getChannelAnalytics(
      user.id,
      channelId,
      days ? parseInt(days, 10) : 30,
    );
  }

  @Post('sync')
  @Roles(UserRole.EDITOR)
  sync(@CurrentUser() user: { id: string }) {
    return this.analytics.syncAll(user.id);
  }
}
