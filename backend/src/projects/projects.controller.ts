import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PipelineQueueService } from '../queue/pipeline-queue.service';
import { YoutubeService } from '../youtube/youtube.service';
import { GenerateVideoDto } from './dto/generate-video.dto';
import { PublishVideoDto } from './dto/publish-video.dto';
import { ProjectsService } from './projects.service';

@Controller('projects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(
    private projectsService: ProjectsService,
    private queueService: PipelineQueueService,
    private youtube: YoutubeService,
  ) {}

  @Get()
  @Roles(UserRole.VIEWER)
  findAll(@CurrentUser() user: { id: string }) {
    return this.projectsService.findAll(user.id);
  }

  @Get(':id')
  @Roles(UserRole.VIEWER)
  findOne(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.projectsService.findOne(user.id, id);
  }

  @Post('generate')
  @Roles(UserRole.EDITOR)
  async generate(
    @CurrentUser() user: { id: string },
    @Body() dto: GenerateVideoDto,
  ) {
    const { project, jobData } = await this.projectsService.generate(user.id, dto);

    const payload = {
      ...jobData,
      userId: user.id,
      autoPublish: dto.autoPublish ?? false,
      scheduledAt: dto.scheduledAt,
    };

    const result = await this.queueService.enqueue(payload);

    if (result.sync) {
      const updated = await this.projectsService.findOne(user.id, project.id);
      return { project: updated, jobId: null, message: 'Pipeline completed (sync)' };
    }

    return { project, jobId: result.id, message: 'Full pipeline started' };
  }

  @Post(':id/publish')
  @Roles(UserRole.EDITOR)
  async publish(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: PublishVideoDto,
  ) {
    await this.projectsService.findOne(user.id, id);
    const scheduledAt = dto.scheduledAt ? new Date(dto.scheduledAt) : undefined;
    return this.youtube.uploadVideo(id, user.id, { scheduledAt });
  }

  @Delete(':id')
  @Roles(UserRole.EDITOR)
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.projectsService.remove(user.id, id);
  }
}
