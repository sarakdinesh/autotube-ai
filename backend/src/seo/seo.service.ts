import { Injectable } from '@nestjs/common';
import { GeneratedScript } from '../common/types/script.types';

export interface SeoResult {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  chapters: Array<{ time: string; title: string }>;
  pinnedComment: string;
}

@Injectable()
export class SeoService {
  generate(script: GeneratedScript, topic: string, niche?: string): SeoResult {
    const tags = [
      ...script.seoKeywords.slice(0, 10),
      niche?.toLowerCase(),
      script.videoType,
      'faceless',
      'automated',
    ].filter(Boolean) as string[];

    const hashtags = tags.slice(0, 5).map((t) => `#${t.replace(/\s+/g, '')}`);

    let elapsed = 0;
    const chapters = script.scenes.map((scene) => {
      const time = this.formatTime(elapsed);
      elapsed += scene.durationSeconds ?? 10;
      return { time, title: scene.narration.slice(0, 50) };
    });

    const description = [
      script.hook,
      '',
      ...script.scenes.map((s, i) => `${i + 1}. ${s.narration}`),
      '',
      script.cta,
      '',
      hashtags.join(' '),
    ].join('\n');

    return {
      title: script.title.slice(0, 100),
      description: description.slice(0, 4900),
      tags: [...new Set(tags)].slice(0, 15),
      hashtags,
      chapters,
      pinnedComment: `Thanks for watching! ${script.cta} Drop a comment if you want more on ${topic}.`,
    };
  }

  private formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
