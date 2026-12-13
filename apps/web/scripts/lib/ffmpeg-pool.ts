import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { availableParallelism, cpus } from 'node:os';
import { resolve } from 'node:path';

export type FfmpegH264Encoder = 'h264_nvenc' | 'h264_qsv' | 'h264_amf' | 'libx264';

export interface FfmpegCapabilities {
  readonly available: boolean;
  readonly version: string | null;
  readonly videoEncoder: FfmpegH264Encoder;
  readonly isHardwareAccelerated: boolean;
}

export interface TranscodeOutputs {
  readonly mp4?: string;
  readonly webm?: string;
  readonly webpAnim?: string;
  readonly gif?: string;
  readonly posterWebp?: string;
}

export interface TranscodeOptions {
  readonly encoder: FfmpegH264Encoder;
  readonly fps?: number;
  readonly width?: number;
  readonly height?: number;
  readonly trimStartSeconds?: number;
  readonly durationSeconds?: number;
  readonly posterSeekSeconds?: number;
  readonly gifFps?: number;
  readonly webpAnimFps?: number;
}

export interface WebpConversionResult {
  readonly bytes: number;
  readonly quality: number;
  readonly lossless: boolean;
}

interface SpawnCommandResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

const HARDWARE_H264_CANDIDATES: readonly Exclude<FfmpegH264Encoder, 'libx264'>[] = [
  'h264_nvenc',
  'h264_qsv',
  'h264_amf',
] as const;

const WEBP_QUALITY_LADDER: readonly number[] = [92, 86, 80, 74, 68, 60, 52] as const;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function assertSafeFilePath(filePath: string, label: string): string {
  if (typeof filePath !== 'string' || filePath.trim().length === 0 || hasControlChars(filePath)) {
    throw new RangeError(`${label} must be a non-empty file path without control characters.`);
  }
  return resolve(filePath);
}

function getCpuParallelism(): number {
  try {
    if (typeof availableParallelism === 'function') {
      return Math.max(1, availableParallelism());
    }
  } catch {
    // Fall back to cpus() if availableParallelism is unavailable.
  }
  return Math.max(1, cpus().length || 1);
}

/**
 * Spawns ffmpeg with an explicit argument array and shell disabled so file
 * paths and filter graphs can never undergo shell expansion or injection.
 */
export function runFfmpeg(
  args: readonly string[],
  timeoutMs = 180_000,
): Promise<SpawnCommandResult> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn('ffmpeg', [...args], {
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      rejectPromise(new Error(`ffmpeg timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutChunks.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderrChunks.push(chunk);
    });

    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      rejectPromise(error);
    });

    child.on('close', (exitCode) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({
        code: exitCode ?? 1,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
      });
    });
  });
}

async function probeH264Encoder(encoder: Exclude<FfmpegH264Encoder, 'libx264'>): Promise<boolean> {
  try {
    const result = await runFfmpeg(
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=black:s=256x256:r=30:d=0.04,format=yuv420p',
        '-frames:v',
        '1',
        '-c:v',
        encoder,
        '-f',
        'null',
        '-',
      ],
      12_000,
    );
    return result.code === 0;
  } catch {
    return false;
  }
}

/**
 * Checks whether ffmpeg is available on PATH and, unless cpuOnly is set,
 * probes hardware H.264 encoders with a 1-frame nullsrc test before silently
 * falling back to multi-threaded libx264.
 */
export async function detectFfmpegCapabilities(cpuOnly: boolean): Promise<FfmpegCapabilities> {
  let versionLine: string | null;
  try {
    const versionResult = await runFfmpeg(['-version'], 8_000);
    if (versionResult.code !== 0) {
      return {
        available: false,
        version: null,
        videoEncoder: 'libx264',
        isHardwareAccelerated: false,
      };
    }
    const firstLine = versionResult.stdout.split(/\r?\n/)[0]?.trim() ?? '';
    versionLine = firstLine.length > 0 ? firstLine : null;
  } catch {
    return {
      available: false,
      version: null,
      videoEncoder: 'libx264',
      isHardwareAccelerated: false,
    };
  }

  if (cpuOnly) {
    return {
      available: true,
      version: versionLine,
      videoEncoder: 'libx264',
      isHardwareAccelerated: false,
    };
  }

  for (const candidate of HARDWARE_H264_CANDIDATES) {
    if (await probeH264Encoder(candidate)) {
      return {
        available: true,
        version: versionLine,
        videoEncoder: candidate,
        isHardwareAccelerated: true,
      };
    }
  }

  return {
    available: true,
    version: versionLine,
    videoEncoder: 'libx264',
    isHardwareAccelerated: false,
  };
}

/**
 * Runs asynchronous task thunks through a bounded worker pool capped against
 * both the requested concurrency and available CPU cores, preserving result order.
 */
export async function runPool<T>(
  tasks: readonly (() => Promise<T>)[],
  concurrency: number,
): Promise<T[]> {
  if (tasks.length === 0) {
    return [];
  }

  const maxWorkers = Math.max(
    1,
    Math.min(
      Math.floor(Number.isFinite(concurrency) ? concurrency : 1) || 1,
      getCpuParallelism(),
      tasks.length,
    ),
  );

  const results = new Array<T>(tasks.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < tasks.length) {
      const current = nextIndex;
      nextIndex += 1;
      const task = tasks[current];
      if (!task) break;
      results[current] = await task();
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < maxWorkers; i += 1) {
    workers.push(worker());
  }

  await Promise.all(workers);
  return results;
}

function buildScaleFilter(width?: number, height?: number): string {
  if (width && height) {
    const evenW = Math.max(2, Math.floor(width / 2) * 2);
    const evenH = Math.max(2, Math.floor(height / 2) * 2);
    return `scale=${evenW}:${evenH}:flags=lanczos`;
  }
  return 'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos';
}

function buildH264EncoderArgs(encoder: FfmpegH264Encoder): readonly string[] {
  if (encoder === 'h264_nvenc') {
    return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-cq', '19', '-pix_fmt', 'yuv420p'];
  }
  if (encoder === 'h264_qsv') {
    return ['-c:v', 'h264_qsv', '-global_quality', '20', '-pix_fmt', 'yuv420p'];
  }
  if (encoder === 'h264_amf') {
    return [
      '-c:v',
      'h264_amf',
      '-quality',
      'balanced',
      '-rc',
      'cqp',
      '-qp_i',
      '19',
      '-qp_p',
      '19',
      '-pix_fmt',
      'yuv420p',
    ];
  }
  return ['-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p'];
}

function buildTrimArgs(options: TranscodeOptions): readonly string[] {
  const args: string[] = [];
  if (
    options.trimStartSeconds !== undefined &&
    Number.isFinite(options.trimStartSeconds) &&
    options.trimStartSeconds > 0
  ) {
    args.push('-ss', options.trimStartSeconds.toFixed(3));
  }
  if (
    options.durationSeconds !== undefined &&
    Number.isFinite(options.durationSeconds) &&
    options.durationSeconds > 0
  ) {
    args.push('-t', options.durationSeconds.toFixed(3));
  }
  return args;
}

async function encodeMp4(
  safeInput: string,
  safeOutput: string,
  options: TranscodeOptions,
): Promise<void> {
  const fps = options.fps ?? 30;
  const scaleFilter = buildScaleFilter(options.width, options.height);
  const trimArgs = buildTrimArgs(options);
  const encodersToTry: readonly FfmpegH264Encoder[] =
    options.encoder === 'libx264' ? ['libx264'] : [options.encoder, 'libx264'];

  let lastError = 'Unknown ffmpeg H.264 transcoding error.';
  for (const encoder of encodersToTry) {
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      safeInput,
      ...trimArgs,
      '-vf',
      `setpts=PTS-STARTPTS,fps=${fps},${scaleFilter}`,
      ...buildH264EncoderArgs(encoder),
      '-movflags',
      '+faststart',
      '-an',
      safeOutput,
    ];
    const result = await runFfmpeg(args);
    if (result.code === 0) {
      return;
    }
    lastError = result.stderr.trim() || `ffmpeg exited with code ${result.code}`;
  }

  throw new Error(`Failed to encode MP4 (${safeOutput}): ${lastError}`);
}

async function encodeWebm(
  safeInput: string,
  safeOutput: string,
  options: TranscodeOptions,
): Promise<void> {
  const fps = options.fps ?? 30;
  const scaleFilter = buildScaleFilter(options.width, options.height);
  const trimArgs = buildTrimArgs(options);
  const result = await runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    safeInput,
    ...trimArgs,
    '-vf',
    `setpts=PTS-STARTPTS,fps=${fps},${scaleFilter}`,
    '-c:v',
    'libvpx-vp9',
    '-crf',
    '28',
    '-b:v',
    '0',
    '-row-mt',
    '1',
    '-deadline',
    'good',
    '-cpu-used',
    '4',
    '-pix_fmt',
    'yuv420p',
    '-an',
    safeOutput,
  ]);
  if (result.code !== 0) {
    throw new Error(
      `Failed to encode WebM (${safeOutput}): ${result.stderr.trim() || `code ${result.code}`}`,
    );
  }
}

async function encodeAnimatedWebp(
  safeInput: string,
  safeOutput: string,
  options: TranscodeOptions,
): Promise<void> {
  const animFps = options.webpAnimFps ?? 15;
  const scaleFilter = buildScaleFilter(options.width, options.height);
  const trimArgs = buildTrimArgs(options);
  const result = await runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    safeInput,
    ...trimArgs,
    '-vf',
    `setpts=PTS-STARTPTS,fps=${animFps},${scaleFilter}`,
    '-c:v',
    'libwebp',
    '-lossless',
    '0',
    '-q:v',
    '80',
    '-compression_level',
    '4',
    '-preset',
    'picture',
    '-loop',
    '0',
    '-an',
    safeOutput,
  ]);
  if (result.code !== 0) {
    throw new Error(
      `Failed to encode animated WebP (${safeOutput}): ${result.stderr.trim() || `code ${result.code}`}`,
    );
  }
}

async function encodePaletteGif(
  safeInput: string,
  safeOutput: string,
  options: TranscodeOptions,
): Promise<void> {
  const gifFps = options.gifFps ?? 15;
  const targetWidth = options.width ? Math.min(options.width, 960) : 960;
  const trimArgs = buildTrimArgs(options);
  const filterGraph = `setpts=PTS-STARTPTS,fps=${gifFps},scale='min(${targetWidth},iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a`;
  const result = await runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    safeInput,
    ...trimArgs,
    '-filter_complex',
    filterGraph,
    '-loop',
    '0',
    '-an',
    safeOutput,
  ]);
  if (result.code !== 0) {
    throw new Error(
      `Failed to encode GIF (${safeOutput}): ${result.stderr.trim() || `code ${result.code}`}`,
    );
  }
}

async function extractPosterWebp(
  safeInput: string,
  safeOutput: string,
  options: TranscodeOptions,
): Promise<void> {
  const trimStart =
    options.trimStartSeconds !== undefined && Number.isFinite(options.trimStartSeconds)
      ? Math.max(0, options.trimStartSeconds)
      : 0;
  const relativeSeek =
    options.posterSeekSeconds !== undefined && Number.isFinite(options.posterSeekSeconds)
      ? Math.max(0, options.posterSeekSeconds)
      : 1.2;
  const targetSeek = trimStart + relativeSeek;
  const scaleFilter = buildScaleFilter(options.width, options.height);

  const attemptExtract = async (seek: number): Promise<boolean> => {
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      safeInput,
      ...(seek > 0 ? ['-ss', seek.toFixed(3)] : []),
      '-vf',
      scaleFilter,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-lossless',
      '0',
      '-q:v',
      '88',
      safeOutput,
    ];
    const result = await runFfmpeg(args);
    if (result.code !== 0) {
      return false;
    }
    try {
      const info = await stat(safeOutput);
      return info.size > 0;
    } catch {
      return false;
    }
  };

  if (await attemptExtract(targetSeek)) {
    return;
  }
  if (targetSeek > trimStart && (await attemptExtract(trimStart))) {
    return;
  }
  if (trimStart > 0 && (await attemptExtract(0))) {
    return;
  }

  throw new Error(`Failed to extract poster frame (${safeOutput}).`);
}

/**
 * Transcodes a recorded WebM video into every requested distribution format
 * (H.264 MP4 with +faststart, VP9 WebM, animated WebP, 2-pass palette GIF)
 * and extracts a deterministic WebP poster frame.
 */
export async function transcodeVideo(
  inputWebm: string,
  outputs: TranscodeOutputs,
  options: TranscodeOptions,
): Promise<void> {
  const safeInput = assertSafeFilePath(inputWebm, 'Input video path');
  const jobs: Array<() => Promise<void>> = [];

  if (outputs.mp4) {
    const safeMp4 = assertSafeFilePath(outputs.mp4, 'MP4 output path');
    jobs.push(() => encodeMp4(safeInput, safeMp4, options));
  }
  if (outputs.webm) {
    const safeWebm = assertSafeFilePath(outputs.webm, 'WebM output path');
    jobs.push(() => encodeWebm(safeInput, safeWebm, options));
  }
  if (outputs.webpAnim) {
    const safeWebpAnim = assertSafeFilePath(outputs.webpAnim, 'Animated WebP output path');
    jobs.push(() => encodeAnimatedWebp(safeInput, safeWebpAnim, options));
  }
  if (outputs.gif) {
    const safeGif = assertSafeFilePath(outputs.gif, 'GIF output path');
    jobs.push(() => encodePaletteGif(safeInput, safeGif, options));
  }
  if (outputs.posterWebp) {
    const safePoster = assertSafeFilePath(outputs.posterWebp, 'Poster WebP output path');
    jobs.push(() => extractPosterWebp(safeInput, safePoster, options));
  }

  await runPool(jobs, Math.min(3, jobs.length || 1));
}

/**
 * Converts a PNG image into lossless WebP via libwebp, automatically stepping
 * down lossy quality when an optional byte ceiling (such as 950 KB) is set.
 */
export async function convertImageToWebp(
  inputPng: string,
  outputWebp: string,
  maxBytes?: number,
): Promise<WebpConversionResult> {
  const safeInput = assertSafeFilePath(inputPng, 'Input PNG path');
  const safeOutput = assertSafeFilePath(outputWebp, 'Output WebP path');

  const losslessResult = await runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    safeInput,
    '-c:v',
    'libwebp',
    '-lossless',
    '1',
    '-compression_level',
    '6',
    safeOutput,
  ]);
  if (losslessResult.code !== 0) {
    throw new Error(
      `Failed to convert PNG to WebP (${safeOutput}): ${losslessResult.stderr.trim() || `code ${losslessResult.code}`}`,
    );
  }

  const losslessStat = await stat(safeOutput);
  if (!maxBytes || losslessStat.size <= maxBytes) {
    return { bytes: losslessStat.size, quality: 100, lossless: true };
  }

  let lastBytes = losslessStat.size;
  let lastQuality = 100;
  for (const quality of WEBP_QUALITY_LADDER) {
    const lossyResult = await runFfmpeg([
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      safeInput,
      '-c:v',
      'libwebp',
      '-lossless',
      '0',
      '-q:v',
      String(quality),
      '-compression_level',
      '6',
      safeOutput,
    ]);
    if (lossyResult.code !== 0) {
      throw new Error(
        `Failed lossy WebP step (q=${quality}) for ${safeOutput}: ${lossyResult.stderr.trim() || `code ${lossyResult.code}`}`,
      );
    }
    const info = await stat(safeOutput);
    lastBytes = info.size;
    lastQuality = quality;
    if (info.size <= maxBytes) {
      return { bytes: info.size, quality, lossless: false };
    }
  }

  return { bytes: lastBytes, quality: lastQuality, lossless: false };
}

/**
 * Combines a Light-theme PNG on the left half and a Dark-theme PNG on the
 * right half using a native ffmpeg filtergraph with a crisp 2px center hairline.
 */
export async function createSplitThemeComposite(
  lightPng: string,
  darkPng: string,
  outputPng: string,
): Promise<void> {
  const safeLight = assertSafeFilePath(lightPng, 'Light PNG path');
  const safeDark = assertSafeFilePath(darkPng, 'Dark PNG path');
  const safeOutput = assertSafeFilePath(outputPng, 'Split composite PNG path');

  const filterGraph = [
    '[1:v][0:v]scale2ref=w=iw:h=ih[dark_scaled][light_ref]',
    '[light_ref]crop=floor(iw/2):ih:0:0[left_half]',
    '[dark_scaled]crop=iw-floor(iw/2):ih:floor(iw/2):0[right_half]',
    '[left_half][right_half]hstack=inputs=2,drawbox=x=floor(iw/2)-1:y=0:w=2:h=ih:color=0x7a766d@0.92:t=fill[out]',
  ].join(';');

  const result = await runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    safeLight,
    '-i',
    safeDark,
    '-filter_complex',
    filterGraph,
    '-map',
    '[out]',
    '-frames:v',
    '1',
    safeOutput,
  ]);

  if (result.code !== 0) {
    throw new Error(
      `Failed to create split-theme composite (${safeOutput}): ${result.stderr.trim() || `code ${result.code}`}`,
    );
  }
}
