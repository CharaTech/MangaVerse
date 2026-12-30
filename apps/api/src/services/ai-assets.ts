import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { ApiConfig } from '../config.js';

/** Stored asset result. */
export interface StoredAsset {
  /** Local file path. */
  filePath: string | null;
  /** Public API path or remote URL. */
  urlPath: string;
  /** MIME type. */
  mimeType: string;
  /** Storage provider. */
  storage: 'local' | 'cloudinary' | 'ipfs';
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
 * Gets extension for mime type.
 *
 * @param mimeType - MIME type.
 * @returns Extension.
 */
function extensionForMimeType(mimeType: string): string {
  if (mimeType.includes('png')) {
    return 'png';
  }
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
    return 'jpg';
  }
  if (mimeType.includes('webp')) {
    return 'webp';
  }
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) {
    return 'mp3';
  }
  if (mimeType.includes('wav')) {
    return 'wav';
  }
  return 'bin';
}

/**
 * Stores bytes locally.
 *
 * @param input - Input.
 * @param input.baseDir - Base directory.
 * @param input.jobId - Job id.
 * @param input.bytes - Bytes.
 * @param input.mimeType - MIME type.
 * @returns Stored asset.
 */
async function storeLocalBytes(input: {
  baseDir: string;
  jobId: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<StoredAsset> {
  // Pick extension
  const ext = extensionForMimeType(input.mimeType);
  // Ensure directory
  const dir = await ensureAssetDir(input.baseDir);
  const fileName = `${input.jobId}.${ext}`;
  // Resolve file path
  const filePath = path.join(dir, fileName);
  // Persist asset bytes
  await writeFile(filePath, input.bytes);
  return {
    filePath,
    urlPath: `/api/v1.0/ai/assets/${fileName}`,
    mimeType: input.mimeType,
    storage: 'local',
  };
}

/**
 * Stores bytes using configured storage.
 *
 * @param input - Input.
 * @param input.config - API config.
 * @param input.baseDir - Base directory.
 * @param input.jobId - Job id.
 * @param input.bytes - Bytes.
 * @param input.mimeType - MIME type.
 * @returns Stored asset.
 */
export async function storeBinaryAsset(input: {
  config: ApiConfig;
  baseDir: string;
  jobId: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<StoredAsset> {
  if (input.config.cloudinaryCloudName && input.config.cloudinaryUploadPreset) {
    // Upload to Cloudinary
    const form = new FormData();
    // Append upload preset
    form.append('upload_preset', input.config.cloudinaryUploadPreset);
    // Append file
    form.append(
      'file',
      new Blob([new Uint8Array(input.bytes)], { type: input.mimeType }),
      `${input.jobId}.${extensionForMimeType(input.mimeType)}`
    );
    // Send upload request
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${input.config.cloudinaryCloudName}/auto/upload`,
      {
        method: 'POST',
        body: form,
      }
    );
    if (response.ok) {
      // Parse Cloudinary response
      const payload = (await response.json()) as { secure_url?: string };
      if (payload.secure_url) {
        return {
          filePath: null,
          urlPath: payload.secure_url,
          mimeType: input.mimeType,
          storage: 'cloudinary',
        };
      }
    }
  }

  if (input.config.ipfsUploadUrl) {
    // Upload to IPFS endpoint
    const form = new FormData();
    // Append file
    form.append(
      'file',
      new Blob([new Uint8Array(input.bytes)], { type: input.mimeType }),
      `${input.jobId}.${extensionForMimeType(input.mimeType)}`
    );
    // Send upload request
    const response = await fetch(input.config.ipfsUploadUrl, {
      method: 'POST',
      headers: input.config.ipfsAuthToken
        ? { Authorization: `Bearer ${input.config.ipfsAuthToken}` }
        : {},
      body: form,
    });
    if (response.ok) {
      // Parse IPFS response
      const payload = (await response.json()) as { cid?: string; Hash?: string; url?: string };
      const cid = payload.cid ?? payload.Hash;
      const url = payload.url ?? (cid ? `https://ipfs.io/ipfs/${cid}` : null);
      if (url) {
        return { filePath: null, urlPath: url, mimeType: input.mimeType, storage: 'ipfs' };
      }
    }
  }

  // Fallback to local storage
  return storeLocalBytes(input);
}

/**
 * Stores a remote image/audio URL to configured storage.
 *
 * @param input - Input.
 * @param input.config - API config.
 * @param input.baseDir - Base directory.
 * @param input.jobId - Job id.
 * @param input.sourceUrl - Source URL.
 * @returns Stored asset.
 */
export async function storeRemoteAsset(input: {
  config: ApiConfig;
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
  // Read bytes
  const bytes = Buffer.from(await response.arrayBuffer());
  // Store bytes
  return storeBinaryAsset({ ...input, bytes, mimeType });
}
