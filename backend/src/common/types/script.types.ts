export type VideoType =
  | 'shorts'
  | 'long'
  | 'list'
  | 'story'
  | 'motivational';

export type AiProvider = 'openai' | 'claude' | 'gemini';

export interface ScriptScene {
  number: number;
  narration: string;
  visualPrompt: string;
  durationSeconds?: number;
}

export interface GeneratedScript {
  title: string;
  hook: string;
  scenes: ScriptScene[];
  cta: string;
  videoType: VideoType;
  estimatedDuration: number;
  seoKeywords: string[];
}

export interface PipelineJobData {
  projectId: string;
  provider: AiProvider;
  language: string;
  videoType?: VideoType;
  userId?: string;
  autoPublish?: boolean;
  scheduledAt?: string;
}
