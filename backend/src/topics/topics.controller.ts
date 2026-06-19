import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TopicsService } from './topics.service';

@Controller('topics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TopicsController {
  constructor(private topicsService: TopicsService) {}

  @Get('discover')
  @Roles(UserRole.VIEWER)
  discover(
    @Query('niche') niche?: string,
    @Query('keywords') keywords?: string,
    @Query('limit') limit?: string,
  ) {
    const keywordList = keywords
      ? keywords.split(',').map((k) => k.trim())
      : undefined;
    return this.topicsService.discover(
      niche,
      keywordList,
      limit ? parseInt(limit, 10) : 10,
    );
  }

  @Get('trending')
  @Roles(UserRole.VIEWER)
  trending(@Query('niche') niche?: string) {
    return this.topicsService.findTrending(niche);
  }
}
