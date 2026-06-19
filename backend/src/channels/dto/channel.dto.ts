import {
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { ChannelStatus } from '../../../generated/prisma/client';

export class CreateChannelDto {
  @IsString()
  @MinLength(2)
  channelName: string;

  @IsOptional()
  @IsString()
  channelId?: string;

  @IsOptional()
  @IsString()
  niche?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  uploadSchedule?: string;

  @IsOptional()
  @IsObject()
  brandingAssets?: Record<string, unknown>;
}

export class UpdateChannelDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  channelName?: string;

  @IsOptional()
  @IsString()
  channelId?: string;

  @IsOptional()
  @IsString()
  niche?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsEnum(ChannelStatus)
  status?: ChannelStatus;

  @IsOptional()
  @IsString()
  uploadSchedule?: string;

  @IsOptional()
  @IsObject()
  brandingAssets?: Record<string, unknown>;
}
