import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PipelineJobData } from '../common/types/script.types';
import { PipelineService } from '../pipeline/pipeline.service';

export const PIPELINE_QUEUE = 'pipeline';

@Processor(PIPELINE_QUEUE)
export class PipelineProcessor extends WorkerHost {
  private readonly logger = new Logger(PipelineProcessor.name);

  constructor(private pipeline: PipelineService) {
    super();
  }

  async process(job: Job<PipelineJobData>) {
    this.logger.log(
      `Processing pipeline job ${job.id} for ${job.data.projectId}`,
    );
    return this.pipeline.runPipeline(job.data);
  }
}
