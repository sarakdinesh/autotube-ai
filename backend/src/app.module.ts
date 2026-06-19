import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AiModule } from './ai/ai.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { ChannelsModule } from './channels/channels.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { PipelineModule } from './pipeline/pipeline.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { StorageModule } from './storage/storage.module';
import { TeamsModule } from './teams/teams.module';
import { TopicsModule } from './topics/topics.module';
import { UsersModule } from './users/users.module';
import { VoiceModule } from './voice/voice.module';
import { WorkflowsModule } from './workflows/workflows.module';
import { NotificationsModule } from './notifications/notifications.module';
import { QueueModule } from './queue/queue.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    QueueModule.register(),
    PrismaModule,
    StorageModule,
    AuthModule,
    UsersModule,
    ChannelsModule,
    DashboardModule,
    AiModule,
    TopicsModule,
    VoiceModule,
    PipelineModule,
    ProjectsModule,
    AnalyticsModule,
    NotificationsModule,
    TeamsModule,
    WorkflowsModule,
    BillingModule,
  ],
})
export class AppModule {}
