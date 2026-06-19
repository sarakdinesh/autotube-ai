import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '../../generated/prisma/client';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ChannelsService } from './channels.service';
import { CreateChannelDto, UpdateChannelDto } from './dto/channel.dto';

@Controller('channels')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChannelsController {
  constructor(private channelsService: ChannelsService) {}

  @Get()
  @Roles(UserRole.VIEWER)
  findAll(@CurrentUser() user: { id: string }) {
    return this.channelsService.findAll(user.id);
  }

  @Get('youtube/config')
  @Roles(UserRole.VIEWER)
  getYouTubeConfig() {
    return this.channelsService.getYouTubeOAuthConfig();
  }

  @Public()
  @Get('youtube/callback')
  async youtubeCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Res() res: Response,
  ) {
    const frontend =
      this.channelsService.getFrontendUrl();
    try {
      if (error) {
        throw new Error(error);
      }
      await this.channelsService.handleYouTubeCallback(code, state);
      return res.redirect(`${frontend}/channels?youtube=connected`);
    } catch {
      return res.redirect(`${frontend}/channels?youtube=error`);
    }
  }

  @Get(':id/youtube/auth')
  @Roles(UserRole.EDITOR)
  getYouTubeAuthUrl(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.channelsService.getYouTubeAuthUrl(user.id, id);
  }

  @Post(':id/youtube/mock-connect')
  @Roles(UserRole.EDITOR)
  mockConnectYouTube(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.channelsService.mockConnectYouTube(user.id, id);
  }

  @Get(':id')
  @Roles(UserRole.VIEWER)
  findOne(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.channelsService.findOne(user.id, id);
  }

  @Post()
  @Roles(UserRole.EDITOR)
  create(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateChannelDto,
  ) {
    return this.channelsService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.EDITOR)
  update(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
  ) {
    return this.channelsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.MANAGER)
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.channelsService.remove(user.id, id);
  }

  @Post(':id/sync')
  @Roles(UserRole.EDITOR)
  sync(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.channelsService.sync(user.id, id);
  }
}
