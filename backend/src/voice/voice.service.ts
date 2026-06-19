import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../storage/storage.service';
import { GeneratedScript } from '../common/types/script.types';

const VOICE_MAP: Record<string, string> = {
  en: '21m00Tcm4TlvDq8ikWAM',
  hi: 'pNInz6obpgDQGcFmaJgB',
  mr: 'pNInz6obpgDQGcFmaJgB',
};

@Injectable()
export class VoiceService {
  private readonly logger = new Logger(VoiceService.name);

  constructor(
    private config: ConfigService,
    private storage: StorageService,
  ) {}

  async generateFromScript(
    projectId: string,
    script: GeneratedScript,
    language: string,
  ) {
    const fullText = [
      script.hook,
      ...script.scenes.map((s) => s.narration),
      script.cta,
    ].join('\n\n');

    const apiKey = this.config.get<string>('ELEVENLABS_API_KEY');

    if (apiKey) {
      try {
        return await this.generateElevenLabs(
          projectId,
          fullText,
          language,
          apiKey,
        );
      } catch (err) {
        this.logger.warn(`ElevenLabs failed, using fallback: ${err}`);
      }
    }

    return this.generateFallback(projectId, fullText, script.estimatedDuration);
  }

  private async generateElevenLabs(
    projectId: string,
    text: string,
    language: string,
    apiKey: string,
  ) {
    const voiceId =
      this.config.get(`ELEVENLABS_VOICE_${language.toUpperCase()}`) ??
      VOICE_MAP[language] ??
      VOICE_MAP.en;

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: text.slice(0, 5000),
          model_id: this.config.get(
            'ELEVENLABS_MODEL',
            'eleven_multilingual_v2',
          ),
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      },
    );

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`ElevenLabs API error: ${response.status} ${err}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const relativePath = `voices/${projectId}.mp3`;
    const voiceUrl = await this.storage.saveBuffer(relativePath, buffer);

    const wordCount = text.split(/\s+/).length;
    const duration = Math.round((wordCount / 150) * 60);

    return { voiceUrl, duration };
  }

  private async generateFallback(
    projectId: string,
    text: string,
    estimatedDuration: number,
  ) {
    const relativePath = `voices/${projectId}.txt`;
    const voiceUrl = await this.storage.saveText(relativePath, text);

    return {
      voiceUrl,
      duration: estimatedDuration,
      fallback: true,
    };
  }
}
