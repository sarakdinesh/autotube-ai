import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';
import { GeneratedScript } from '../common/types/script.types';
import { StorageService } from '../storage/storage.service';

const execFileAsync = promisify(execFile);

@Injectable()
export class RenderService {
  private readonly logger = new Logger(RenderService.name);

  constructor(private storage: StorageService) {}

  async renderVideo(
    projectId: string,
    script: GeneratedScript,
    imagePaths: Array<{ sceneNumber: number; absPath: string }>,
    voiceAbsPath: string | null,
    totalDuration: number,
  ) {
    const workDir = this.storage.getAbsolutePath(`videos/${projectId}`);
    fs.mkdirSync(workDir, { recursive: true });

    const isShort = script.videoType === 'shorts';
    const width = isShort ? 1080 : 1920;
    const height = isShort ? 1920 : 1080;
    const outputAbs = path.join(workDir, 'final.mp4');
    const concatFile = path.join(workDir, 'concat.txt');

    const sceneDuration =
      totalDuration / Math.max(imagePaths.length, 1);

    const lines = imagePaths.map((img) => {
      const escaped = img.absPath.replace(/\\/g, '/').replace(/'/g, "'\\''");
      return `file '${escaped}'\nduration ${sceneDuration.toFixed(2)}`;
    });
    if (imagePaths.length) {
      const last = imagePaths[imagePaths.length - 1].absPath
        .replace(/\\/g, '/')
        .replace(/'/g, "'\\''");
      lines.push(`file '${last}'`);
    }

    fs.writeFileSync(concatFile, lines.join('\n'));

    const ffmpeg = ffmpegPath ?? 'ffmpeg';
    const args = [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatFile,
    ];

    if (voiceAbsPath && fs.existsSync(voiceAbsPath) && voiceAbsPath.endsWith('.mp3')) {
      args.push('-i', voiceAbsPath, '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
        '-c:a', 'aac', '-shortest');
    } else {
      args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
        '-t', String(totalDuration));
    }

    args.push(outputAbs);

    try {
      await execFileAsync(ffmpeg, args, { maxBuffer: 50 * 1024 * 1024 });
    } catch (err) {
      this.logger.warn(`FFmpeg render failed, creating minimal video: ${err}`);
      await this.createMinimalVideo(outputAbs, width, height, totalDuration);
    }

    const relativePath = `videos/${projectId}/final.mp4`;
    const videoUrl = this.storage.getPublicUrl(relativePath);
    const stats = fs.statSync(outputAbs);

    return {
      videoUrl,
      duration: totalDuration,
      fileSize: stats.size,
    };
  }

  private async createMinimalVideo(
    outputAbs: string,
    width: number,
    height: number,
    duration: number,
  ) {
    const ffmpeg = ffmpegPath ?? 'ffmpeg';
    await execFileAsync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', `color=c=0x1a1a2e:s=${width}x${height}:d=${duration}`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', outputAbs,
    ]);
  }
}
