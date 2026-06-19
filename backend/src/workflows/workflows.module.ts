import { Module, forwardRef } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { WorkflowScheduler } from './workflow.scheduler';
import { WorkflowsController } from './workflows.controller';
import { WorkflowsService } from './workflows.service';

@Module({
  imports: [forwardRef(() => ProjectsModule)],
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowScheduler],
  exports: [WorkflowsService],
})
export class WorkflowsModule {}
