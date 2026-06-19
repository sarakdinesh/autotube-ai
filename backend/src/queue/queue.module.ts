import { BullModule } from '@nestjs/bullmq';
import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PipelineModule } from '../pipeline/pipeline.module';
import { PipelineProcessor, PIPELINE_QUEUE } from './pipeline.processor';
import {
  BullPipelineQueueService,
  PipelineQueueService,
  SyncPipelineQueueService,
} from './pipeline-queue.service';

@Module({})
export class QueueModule {
  static register(): DynamicModule {
    const useRedis = process.env.USE_REDIS === 'true';

    if (useRedis) {
      return {
        module: QueueModule,
        global: true,
        imports: [
          PipelineModule,
          BullModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
              connection: {
                url: config.get('REDIS_URL', 'redis://localhost:6379'),
              },
            }),
          }),
          BullModule.registerQueue({ name: PIPELINE_QUEUE }),
        ],
        providers: [
          PipelineProcessor,
          BullPipelineQueueService,
          { provide: PipelineQueueService, useExisting: BullPipelineQueueService },
        ],
        exports: [PipelineQueueService],
      };
    }

    return {
      module: QueueModule,
      global: true,
      imports: [PipelineModule],
      providers: [
        SyncPipelineQueueService,
        { provide: PipelineQueueService, useExisting: SyncPipelineQueueService },
      ],
      exports: [PipelineQueueService],
    };
  }
}
