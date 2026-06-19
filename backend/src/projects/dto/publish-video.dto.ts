import { IsOptional, IsString } from 'class-validator';

export class PublishVideoDto {
  @IsOptional()
  @IsString()
  scheduledAt?: string;
}
