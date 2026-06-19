import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

const VIDEO_TYPES = ['shorts', 'long', 'list', 'story', 'motivational'] as const;
const AI_PROVIDERS = ['openai', 'claude', 'gemini'] as const;

export class GenerateVideoDto {
  @IsUUID()
  channelId: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  topic?: string;

  @IsOptional()
  @IsIn(VIDEO_TYPES)
  videoType?: (typeof VIDEO_TYPES)[number];

  @IsOptional()
  @IsIn(AI_PROVIDERS)
  provider?: (typeof AI_PROVIDERS)[number];

  @IsOptional()
  @IsBoolean()
  autoPublish?: boolean;

  @IsOptional()
  @IsString()
  scheduledAt?: string;
}
