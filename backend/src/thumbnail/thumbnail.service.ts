import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { GeneratedScript } from '../common/types/script.types';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class ThumbnailService {
  constructor(private storage: StorageService) {}

  async generate(projectId: string, script: GeneratedScript, bgImageAbs?: string) {
    const width = 1280;
    const height = 720;
    let bg: Buffer;

    if (bgImageAbs) {
      bg = await sharp(bgImageAbs).resize(width, height, { fit: 'cover' }).toBuffer();
    } else {
      bg = await sharp({
        create: { width, height, channels: 3, background: { r: 20, g: 20, b: 40 } },
      }).png().toBuffer();
    }

    const title = script.title.slice(0, 60);
    const overlay = Buffer.from(`<svg width="${width}" height="${height}">
      <defs>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0.85)"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#fade)"/>
      <text x="640" y="580" fill="white" font-size="52" font-weight="bold"
        text-anchor="middle" font-family="Arial, sans-serif">${this.escape(title)}</text>
      <rect x="540" y="620" width="200" height="6" fill="#ff0000" rx="3"/>
    </svg>`);

    const buffer = await sharp(bg)
      .composite([{ input: overlay, top: 0, left: 0 }])
      .jpeg({ quality: 90 })
      .toBuffer();

    const relativePath = `thumbnails/${projectId}.jpg`;
    const thumbnailUrl = await this.storage.saveBuffer(relativePath, buffer);
    return { thumbnailUrl };
  }

  private escape(s: string) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}
