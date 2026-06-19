import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import {
  AiProvider,
  GeneratedScript,
  VideoType,
} from '../common/types/script.types';

const SCRIPT_SYSTEM_PROMPT = `You are an expert YouTube scriptwriter for faceless channels.
Return ONLY valid JSON matching this schema:
{
  "title": "string",
  "hook": "string (attention-grabbing first 5 seconds)",
  "scenes": [{ "number": 1, "narration": "string", "visualPrompt": "string", "durationSeconds": 5 }],
  "cta": "string",
  "videoType": "shorts|long|list|story|motivational",
  "estimatedDuration": 60,
  "seoKeywords": ["keyword1", "keyword2"]
}
Keep narration natural for voice-over. Visual prompts describe AI image scenes.`;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private openai?: OpenAI;
  private anthropic?: Anthropic;
  private gemini?: GoogleGenerativeAI;

  constructor(private config: ConfigService) {
    const openaiKey = this.config.get<string>('OPENAI_API_KEY');
    const anthropicKey = this.config.get<string>('ANTHROPIC_API_KEY');
    const googleKey = this.config.get<string>('GOOGLE_AI_API_KEY');

    if (openaiKey) this.openai = new OpenAI({ apiKey: openaiKey });
    if (anthropicKey) this.anthropic = new Anthropic({ apiKey: anthropicKey });
    if (googleKey) this.gemini = new GoogleGenerativeAI(googleKey);
  }

  async generateScript(
    topic: string,
    options: {
      provider: AiProvider;
      niche?: string;
      language: string;
      videoType: VideoType;
    },
  ): Promise<GeneratedScript> {
    const prompt = this.buildPrompt(topic, options);

    try {
      const raw = await this.callProvider(options.provider, prompt);
      return this.parseScript(raw, options.videoType);
    } catch (err) {
      this.logger.warn(
        `AI provider ${options.provider} failed, using fallback: ${err}`,
      );
      return this.fallbackScript(topic, options);
    }
  }

  private buildPrompt(
    topic: string,
    options: {
      niche?: string;
      language: string;
      videoType: VideoType;
    },
  ) {
    return `${SCRIPT_SYSTEM_PROMPT}

Topic: "${topic}"
Niche: ${options.niche ?? 'general'}
Language: ${options.language}
Video type: ${options.videoType}
${options.videoType === 'shorts' ? 'Target 45-60 seconds, 4-6 scenes.' : 'Target 3-5 minutes, 8-12 scenes.'}
Write the script in ${options.language === 'hi' ? 'Hindi' : options.language === 'mr' ? 'Marathi' : 'English'}.`;
  }

  private async callProvider(provider: AiProvider, prompt: string) {
    switch (provider) {
      case 'openai':
        if (!this.openai) throw new Error('OpenAI not configured');
        const completion = await this.openai.chat.completions.create({
          model: this.config.get('OPENAI_MODEL', 'gpt-4o-mini'),
          messages: [
            { role: 'system', content: SCRIPT_SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
          response_format: { type: 'json_object' },
        });
        return completion.choices[0]?.message?.content ?? '';

      case 'claude':
        if (!this.anthropic) throw new Error('Anthropic not configured');
        const msg = await this.anthropic.messages.create({
          model: this.config.get('ANTHROPIC_MODEL', 'claude-sonnet-4-20250514'),
          max_tokens: 4096,
          system: SCRIPT_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: prompt }],
        });
        const block = msg.content.find((b) => b.type === 'text');
        return block?.type === 'text' ? block.text : '';

      case 'gemini':
        if (!this.gemini) throw new Error('Gemini not configured');
        const model = this.gemini.getGenerativeModel({
          model: this.config.get('GEMINI_MODEL', 'gemini-2.0-flash'),
        });
        const result = await model.generateContent(prompt);
        return result.response.text();

      default:
        throw new Error(`Unknown provider: ${provider as string}`);
    }
  }

  private parseScript(raw: string, videoType: VideoType): GeneratedScript {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in AI response');

    const parsed = JSON.parse(jsonMatch[0]) as GeneratedScript;
    parsed.videoType = parsed.videoType ?? videoType;
    parsed.seoKeywords = parsed.seoKeywords ?? [];
    parsed.scenes = (parsed.scenes ?? []).map((s, i) => ({
      ...s,
      number: s.number ?? i + 1,
    }));

    return parsed;
  }

  private fallbackScript(
    topic: string,
    options: { language: string; videoType: VideoType; niche?: string },
  ): GeneratedScript {
    const isShort = options.videoType === 'shorts';
    const scenes = isShort
      ? [
          {
            number: 1,
            narration: `Did you know about ${topic}? Let me explain.`,
            visualPrompt: `Cinematic illustration about ${topic}`,
            durationSeconds: 8,
          },
          {
            number: 2,
            narration: `Here is the most important insight you need to understand.`,
            visualPrompt: `Abstract visual representing key concept of ${topic}`,
            durationSeconds: 12,
          },
          {
            number: 3,
            narration: `And that is why ${topic} matters more than ever today.`,
            visualPrompt: `Inspiring conclusion scene about ${topic}`,
            durationSeconds: 10,
          },
        ]
      : [
          {
            number: 1,
            narration: `Welcome. Today we explore ${topic} in depth.`,
            visualPrompt: `Opening title card for ${topic}`,
            durationSeconds: 10,
          },
          {
            number: 2,
            narration: `First, let's understand the fundamentals.`,
            visualPrompt: `Educational diagram about ${topic}`,
            durationSeconds: 20,
          },
          {
            number: 3,
            narration: `Now here's what most people get wrong.`,
            visualPrompt: `Contrast visual showing common mistakes`,
            durationSeconds: 20,
          },
          {
            number: 4,
            narration: `The key takeaway is simple but powerful.`,
            visualPrompt: `Highlight moment visual for ${topic}`,
            durationSeconds: 15,
          },
        ];

    return {
      title: `${topic} — ${options.niche ?? 'Explained'}`,
      hook: `You won't believe what I discovered about ${topic}.`,
      scenes,
      cta: 'Subscribe for more videos like this every day.',
      videoType: options.videoType,
      estimatedDuration: scenes.reduce(
        (sum, s) => sum + (s.durationSeconds ?? 10),
        0,
      ),
      seoKeywords: [topic, options.niche ?? 'education', options.videoType],
    };
  }
}
