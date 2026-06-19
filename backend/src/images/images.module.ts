import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ImageService } from './image.service';

@Module({
  imports: [AiModule],
  providers: [ImageService],
  exports: [ImageService],
})
export class ImagesModule {}
