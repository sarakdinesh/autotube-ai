import { Module, forwardRef } from '@nestjs/common';
import { PipelineModule } from '../pipeline/pipeline.module';
import { YoutubeModule } from '../youtube/youtube.module';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [PipelineModule, YoutubeModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
