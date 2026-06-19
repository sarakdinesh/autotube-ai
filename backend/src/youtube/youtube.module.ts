import { Module, forwardRef } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { YoutubeService } from './youtube.service';

@Module({
  imports: [forwardRef(() => NotificationsModule)],
  providers: [YoutubeService],
  exports: [YoutubeService],
})
export class YoutubeModule {}
