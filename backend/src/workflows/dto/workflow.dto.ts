import { IsArray, IsBoolean, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateWorkflowDto {
  @IsUUID()
  channelId: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  schedule: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  steps?: string[];
}

export class UpdateWorkflowDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  schedule?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
