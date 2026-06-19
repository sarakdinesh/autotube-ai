import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { PipelineJobData } from '../common/types/script.types';
import { PipelineService } from '../pipeline/pipeline.service';
import { PIPELINE_QUEUE } from './pipeline.processor';

export interface EnqueueResult {
  id: string | null;
  sync: boolean;
}

@Injectable()
export class PipelineQueueService {
  async enqueue(_data: PipelineJobData): Promise<EnqueueResult> {
    throw new Error('PipelineQueueService not configured');
  }
}

@Injectable()
export class SyncPipelineQueueService extends PipelineQueueService {
  constructor(private pipeline: PipelineService) {
    super();
  }

  override async enqueue(data: PipelineJobData): Promise<EnqueueResult> {
    await this.pipeline.runPipeline(data);
    return { id: null, sync: true };
  }
}

@Injectable()
export class BullPipelineQueueService extends PipelineQueueService {
  constructor(
    @InjectQueue(PIPELINE_QUEUE) private queue: Queue<PipelineJobData>,
  ) {
    super();
  }

  override async enqueue(data: PipelineJobData): Promise<EnqueueResult> {
    const job = await this.queue.add('generate', data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 50,
    });
    return { id: job.id ?? null, sync: false };
  }
}

export type { Job };
