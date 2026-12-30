import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Stored asset result. */
export interface StoredAsset {
  /** Local file path. */
  filePath: string;
  /** Public API path. */
  urlPath: string;
  /** MIME type. */
  mimeType: string;
}

/**
 * Ensures asset directory exists.
 *
 * @param baseDir - Base dir.
 * @returns Asset dir.
 */
async function ensureAssetDir(baseDir: string): Promise<string> {
  // Resolve asset directory
  const dir = path.join(baseDir, 'ai-assets');
  // Create directory
  await mkdir(dir, { recursive: true });
  return dir;
}

/**
 * Stores a remote image/audio URL to local disk.
 *
 * @param input - Input.
 * @param input.baseDir - Base directory.
 * @param input.jobId - Job id.
 * @param input.sourceUrl - Source URL.
 * @returns Stored asset.
 */
export async function storeRemoteAsset(input: {
  baseDir: string;
  jobId: string;
  sourceUrl: string;
}): Promise<StoredAsset> {
  // Fetch remote asset
  const response = await fetch(input.sourceUrl);
  if (!response.ok) {
    throw new Error(`Failed to download asset (${response.status})`);
  }
  // Read content type
  const mimeType = response.headers.get('content-type') ?? 'application/octet-stream';
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('jpeg') || mimeType.includes('jpg')
      ? 'jpg'
      : mimeType.includes('webp')
        ? 'webp'
        : mimeType.includes('mpeg') || mimeType.includes('mp3')
          ? 'mp3'
          : mimeType.includes('wav')
            ? 'wav'
            : 'bin';
  // Read bytes
  const bytes = Buffer.from(await response.arrayBuffer());
  // Ensure directory
  const dir = await ensureAssetDir(input.baseDir);
  const fileName = `${input.jobId}.${ext}`;
  // Resolve file path
  const filePath = path.join(dir, fileName);
  // Write file
  // Persist asset bytes
  await writeFile(filePath, bytes);
  return { filePath, urlPath: `/api/v1.0/ai/assets/${fileName}`, mimeType };
}

/**
 * Stores binary bytes to local disk.
 *
 * @param input - Input.
 * @param input.baseDir - Base directory.
 * @param input.jobId - Job id.
 * @param input.bytes - Bytes.
 * @param input.mimeType - MIME type.
 * @returns Stored asset.
 */
export async function storeBinaryAsset(input: {
  baseDir: string;
  jobId: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<StoredAsset> {
  // Pick extension
  const ext =
    input.mimeType.includes('mpeg') || input.mimeType.includes('mp3')
      ? 'mp3'
      : input.mimeType.includes('wav')
        ? 'wav'
        : 'bin';
  // Ensure directory
  const dir = await ensureAssetDir(input.baseDir);
  const fileName = `${input.jobId}.${ext}`;
  // Resolve file path
  const filePath = path.join(dir, fileName);
  // Write file
  // Persist asset bytes
  await writeFile(filePath, input.bytes);
  return { filePath, urlPath: `/api/v1.0/ai/assets/${fileName}`, mimeType: input.mimeType };
}
