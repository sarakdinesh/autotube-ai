import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ProjectsService } from '../projects/projects.service';
import { PipelineQueueService } from '../queue/pipeline-queue.service';
import { WorkflowsService } from './workflows.service';

@Injectable()
export class WorkflowScheduler {
  private readonly logger = new Logger(WorkflowScheduler.name);

  constructor(
    private workflows: WorkflowsService,
    private projects: ProjectsService,
    private queue: PipelineQueueService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async runScheduledWorkflows() {
    const active = await this.workflows.findActiveWorkflows();
    const now = new Date();

    for (const wf of active) {
      if (!this.shouldRun(wf.schedule, now)) continue;

      this.logger.log(`Running workflow ${wf.name} for channel ${wf.channel.channelName}`);

      try {
        const { project, jobData } = await this.projects.generate(
          wf.channel.userId,
          { channelId: wf.channelId, provider: 'openai', videoType: 'shorts' },
        );
        await this.queue.enqueue({ ...jobData, autoPublish: true });
        this.logger.log(`Queued project ${project.id} from workflow ${wf.id}`);
      } catch (err) {
        this.logger.error(`Workflow ${wf.id} failed: ${err}`);
      }
    }
  }

  private shouldRun(cronExpr: string, now: Date) {
    const parts = cronExpr.trim().split(/\s+/);
    if (parts.length < 5) return false;
    const [min, hour, , ,] = parts;
    const match = (field: string, value: number) =>
      field === '*' || parseInt(field, 10) === value;
    return match(min, now.getMinutes()) && match(hour, now.getHours());
  }
}
