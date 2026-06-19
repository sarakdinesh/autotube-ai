import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ImagesModule } from '../images/images.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RenderModule } from '../render/render.module';
import { SeoModule } from '../seo/seo.module';
import { ThumbnailModule } from '../thumbnail/thumbnail.module';
import { TopicsModule } from '../topics/topics.module';
import { VoiceModule } from '../voice/voice.module';
import { YoutubeModule } from '../youtube/youtube.module';
import { PipelineService } from './pipeline.service';

@Module({
  imports: [
    AiModule,
    TopicsModule,
    VoiceModule,
    ImagesModule,
    RenderModule,
    ThumbnailModule,
    SeoModule,
    YoutubeModule,
    NotificationsModule,
  ],
  providers: [PipelineService],
  exports: [PipelineService],
})
export class PipelineModule {}
