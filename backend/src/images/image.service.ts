import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import sharp from 'sharp';
import { GeneratedScript } from '../common/types/script.types';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class ImageService {
  private readonly logger = new Logger(ImageService.name);
  private openai?: OpenAI;

  constructor(
    private config: ConfigService,
    private storage: StorageService,
  ) {
    const key = this.config.get<string>('OPENAI_API_KEY');
    if (key) this.openai = new OpenAI({ apiKey: key });
  }

  async generateSceneImages(projectId: string, script: GeneratedScript) {
    const isShort = script.videoType === 'shorts';
    const width = isShort ? 1080 : 1920;
    const height = isShort ? 1920 : 1080;

    const results: Array<{ sceneNumber: number; imageUrl: string }> = [];

    for (const scene of script.scenes) {
      const relativePath = `images/${projectId}/scene-${scene.number}.jpg`;
      let buffer: Buffer;

      if (this.openai) {
        try {
          buffer = await this.generateWithOpenAI(
            scene.visualPrompt,
            isShort ? '1024x1792' : '1792x1024',
          );
        } catch (err) {
          this.logger.warn(`OpenAI image failed scene ${scene.number}: ${err}`);
          buffer = await this.placeholder(scene, width, height);
        }
      } else {
        buffer = await this.placeholder(scene, width, height);
      }

      const imageUrl = await this.storage.saveBuffer(relativePath, buffer);
      results.push({ sceneNumber: scene.number, imageUrl });
    }

    return results;
  }

  private async generateWithOpenAI(prompt: string, size: '1024x1792' | '1792x1024') {
    const response = await this.openai!.images.generate({
      model: this.config.get('OPENAI_IMAGE_MODEL', 'dall-e-3'),
      prompt: prompt.slice(0, 1000),
      n: 1,
      size,
      response_format: 'b64_json',
    });

    const b64 = response.data?.[0]?.b64_json;
    if (!b64) throw new Error('No image data returned');
    return Buffer.from(b64, 'base64');
  }

  private async placeholder(
    scene: { number: number; visualPrompt: string },
    width: number,
    height: number,
  ) {
    const hue = (scene.number * 47) % 360;
    const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:hsl(${hue},70%,25%)"/>
        <stop offset="100%" style="stop-color:hsl(${(hue + 60) % 360},70%,15%)"/>
      </linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <text x="50%" y="45%" fill="white" font-size="48" text-anchor="middle" font-family="Arial">Scene ${scene.number}</text>
      <text x="50%" y="55%" fill="rgba(255,255,255,0.7)" font-size="24" text-anchor="middle" font-family="Arial">${this.escapeXml(scene.visualPrompt.slice(0, 80))}</text>
    </svg>`;

    return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
  }

  private escapeXml(s: string) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
