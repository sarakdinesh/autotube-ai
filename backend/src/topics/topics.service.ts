import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface DiscoveredTopic {
  title: string;
  score: number;
  source: string;
  keywords: string[];
}

const NICHE_TOPICS: Record<string, string[]> = {
  Motivation: [
    '5 Morning Habits That Change Your Life',
    'Why Discipline Beats Motivation Every Time',
    'The Power of Consistency in Achieving Goals',
    'How Successful People Start Their Day',
    'Mindset Shifts That Lead to Success',
  ],
  'AI News': [
    'Latest AI Breakthroughs This Week',
    'How AI Is Transforming Content Creation',
    'OpenAI vs Google: The AI Race Explained',
    'AI Tools Every Creator Should Know',
    'The Future of AI in 2026',
  ],
  Facts: [
    '10 Mind-Blowing Facts About the Universe',
    'Historical Facts They Never Taught You',
    'Amazing Animal Facts That Sound Fake',
    'Science Facts That Will Surprise You',
    'Geography Facts Most People Get Wrong',
  ],
  Spiritual: [
    '5 Bhagavad Gita Lessons for Modern Life',
    'The Power of Daily Meditation',
    'Ancient Wisdom for Inner Peace',
    'Karma Explained Simply',
    'Finding Purpose Through Spirituality',
  ],
  Finance: [
    'How to Build Wealth on a Salary',
    '5 Investing Mistakes Beginners Make',
    'Passive Income Ideas for 2026',
    'Understanding Compound Interest',
    'Budgeting Tips That Actually Work',
  ],
  Education: [
    'Study Techniques Backed by Science',
    'How to Learn Anything Faster',
    'Memory Techniques for Students',
    'Critical Thinking Skills Explained',
    'The Feynman Technique for Learning',
  ],
  Entertainment: [
    'Top Trends Taking Over Social Media',
    'Behind the Scenes of Viral Content',
    'Entertainment Industry Secrets',
    'How Algorithms Decide What You Watch',
    'The Rise of Short-Form Content',
  ],
  Health: [
    'Simple Habits for Better Sleep',
    'Nutrition Myths Debunked',
    '10-Minute Daily Workout Routine',
    'Mental Health Tips That Work',
    'Hydration Facts You Need to Know',
  ],
};

@Injectable()
export class TopicsService {
  constructor(private prisma: PrismaService) {}

  async discover(
    niche?: string,
    keywords?: string[],
    limit = 10,
  ): Promise<DiscoveredTopic[]> {
    const pool = this.buildTopicPool(niche, keywords);
    const scored = pool.map((title) => ({
      title,
      score: this.scoreTopic(title, niche, keywords),
      source: this.pickSource(title),
      keywords: this.extractKeywords(title, niche),
    }));

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, limit);

    await Promise.all(
      top.map((t) =>
        this.prisma.topic.create({
          data: {
            title: t.title,
            score: t.score,
            source: t.source,
            niche: niche ?? null,
            keywords: t.keywords,
          },
        }),
      ),
    );

    return top;
  }

  async findTrending(niche?: string) {
    return this.prisma.topic.findMany({
      where: niche ? { niche } : undefined,
      orderBy: { score: 'desc' },
      take: 20,
    });
  }

  private buildTopicPool(niche?: string, keywords?: string[]) {
    const base = niche && NICHE_TOPICS[niche] ? [...NICHE_TOPICS[niche]] : [];

    if (!base.length) {
      Object.values(NICHE_TOPICS).forEach((topics) => base.push(...topics));
    }

    if (keywords?.length) {
      keywords.forEach((kw) => {
        base.push(`${kw}: Everything You Need to Know`);
        base.push(`Top 5 ${kw} Tips for Beginners`);
      });
    }

    return [...new Set(base)];
  }

  private scoreTopic(title: string, niche?: string, keywords?: string[]) {
    let score = 50 + Math.random() * 30;

    if (niche && title.toLowerCase().includes(niche.toLowerCase())) {
      score += 10;
    }

    if (keywords?.some((k) => title.toLowerCase().includes(k.toLowerCase()))) {
      score += 15;
    }

    if (/^\d+/.test(title)) score += 8;
    if (title.length < 60) score += 5;

    return Math.min(Math.round(score), 99);
  }

  private pickSource(title: string) {
    const sources = ['google_trends', 'reddit', 'youtube_search', 'news', 'keywords'];
    const hash = title.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return sources[hash % sources.length];
  }

  private extractKeywords(title: string, niche?: string) {
    const words = title
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 5);
    if (niche) words.unshift(niche);
    return [...new Set(words)];
  }
}
