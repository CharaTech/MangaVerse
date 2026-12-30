import type { ApiConfig } from '../config.js';

/** AI generation request. */
export interface AiGenerationRequest {
  /** Provider name. */
  provider: 'fal' | 'replicate' | 'elevenlabs' | 'comfyui';
  /** Generation kind. */
  kind: 'image' | 'tts' | 'sfx' | 'video';
  /** Prompt text. */
  prompt: string;
}

/** AI generation result. */
export interface AiGenerationResult {
  /** Result status. */
  status: 'completed' | 'not_configured' | 'failed';
  /** Result URL when available. */
  resultUrl?: string;
  /** Error message when failed/not configured. */
  error?: string;
  /** Binary result bytes when provider returns a file. */
  resultBytes?: Buffer;
  /** MIME type for binary result. */
  mimeType?: string;
}

/**
 * Runs an AI generation request.
 *
 * @param config - API config.
 * @param request - Generation request.
 * @returns Generation result.
 */
export async function runAiGeneration(
  config: ApiConfig,
  request: AiGenerationRequest
): Promise<AiGenerationResult> {
  if (request.provider === 'fal') {
    return runFalGeneration(config, request);
  }
  if (request.provider === 'replicate') {
    return runReplicateGeneration(config, request);
  }
  if (request.provider === 'comfyui') {
    return runComfyGeneration(config, request);
  }
  return runElevenLabsGeneration(config, request);
}

/**
 * Runs Fal generation.
 *
 * @param config - API config.
 * @param request - Request.
 * @returns Result.
 */
async function runFalGeneration(
  config: ApiConfig,
  request: AiGenerationRequest
): Promise<AiGenerationResult> {
  if (!config.falKey) {
    return { status: 'not_configured', error: 'FAL_KEY is not configured.' };
  }
  if (request.kind !== 'image') {
    return { status: 'failed', error: 'Fal adapter currently supports image generation only.' };
  }
  // Call Fal queue endpoint
  const response = await fetch('https://queue.fal.run/fal-ai/fast-sdxl', {
    signal: AbortSignal.timeout(30000),
    method: 'POST',
    headers: {
      Authorization: `Key ${config.falKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt: request.prompt }),
  });
  if (!response.ok) {
    // Return provider error
    const text = await response.text();
    return { status: 'failed', error: `Fal request failed: ${text.slice(0, 200)}` };
  }
  // Parse Fal response
  const falPayload = (await response.json()) as {
    images?: Array<{ url?: string }>;
    response_url?: string;
    status_url?: string;
  };
  const url = falPayload.images?.[0]?.url;
  if (url) {
    return { status: 'completed', resultUrl: url };
  }
  const pollUrl = falPayload.response_url ?? falPayload.status_url;
  if (pollUrl) {
    // Poll Fal queue result
    for (let attempt = 0; attempt < 20; attempt += 1) {
      // Wait before polling
      await new Promise((resolve) => {
        setTimeout(resolve, 1500);
      });
      // Fetch queued result
      const pollResponse = await fetch(pollUrl, {
        headers: { Authorization: `Key ${config.falKey}` },
        signal: AbortSignal.timeout(15000),
      });
      if (!pollResponse.ok) {
        continue;
      }
      // Parse poll payload
      const pollPayload = (await pollResponse.json()) as {
        images?: Array<{ url?: string }>;
        status?: string;
      };
      const polledUrl = pollPayload.images?.[0]?.url;
      if (polledUrl) {
        return { status: 'completed', resultUrl: polledUrl };
      }
      if (pollPayload.status === 'FAILED') {
        return { status: 'failed', error: 'Fal generation failed.' };
      }
    }
    return { status: 'failed', error: 'Fal generation timed out while polling.' };
  }
  return { status: 'failed', error: 'Fal returned no image URL.' };
}

/**
 * Runs Replicate generation.
 *
 * @param config - API config.
 * @param request - Request.
 * @returns Result.
 */
async function runReplicateGeneration(
  config: ApiConfig,
  request: AiGenerationRequest
): Promise<AiGenerationResult> {
  if (!config.replicateApiToken) {
    return { status: 'not_configured', error: 'REPLICATE_API_TOKEN is not configured.' };
  }
  if (request.kind !== 'image') {
    return {
      status: 'failed',
      error: 'Replicate adapter currently supports image generation only.',
    };
  }
  // Call Replicate predictions endpoint
  const response = await fetch(
    'https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.replicateApiToken}`,
        'Content-Type': 'application/json',
        Prefer: 'wait',
      },
      body: JSON.stringify({ input: { prompt: request.prompt } }),
    }
  );
  if (!response.ok) {
    // Return provider error
    const text = await response.text();
    return { status: 'failed', error: `Replicate request failed: ${text.slice(0, 200)}` };
  }
  // Parse Replicate response
  const replicatePayload = (await response.json()) as {
    output?: string[] | string;
    status?: string;
    error?: string;
  };
  if (replicatePayload.error) {
    return { status: 'failed', error: replicatePayload.error };
  }
  const output = Array.isArray(replicatePayload.output)
    ? replicatePayload.output[0]
    : replicatePayload.output;
  if (typeof output === 'string' && output.length > 0) {
    return { status: 'completed', resultUrl: output };
  }
  return {
    status: 'failed',
    error: `Replicate returned no output (status: ${replicatePayload.status ?? 'unknown'}).`,
  };
}

/**
 * Runs ComfyUI/LTX generation.
 *
 * @param config - API config.
 * @param request - Request.
 * @returns Result.
 */
async function runComfyGeneration(
  config: ApiConfig,
  request: AiGenerationRequest
): Promise<AiGenerationResult> {
  if (!config.comfyUiUrl) {
    return { status: 'not_configured', error: 'COMFYUI_URL is not configured.' };
  }
  if (request.kind !== 'video') {
    return {
      status: 'failed',
      error: 'ComfyUI/LTX adapter currently supports video generation only.',
    };
  }
  // Call managed ComfyUI/LTX endpoint
  let requestPayload: unknown = { prompt: request.prompt, kind: request.kind };
  try {
    // Parse structured motion payload
    requestPayload = {
      ...(JSON.parse(request.prompt) as Record<string, unknown>),
      kind: request.kind,
    };
  } catch {
    // Keep plain prompt payload
  }
  // Send ComfyUI request
  const response = await fetch(config.comfyUiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.comfyUiToken ? { Authorization: `Bearer ${config.comfyUiToken}` } : {}),
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) {
    // Return provider error
    const text = await response.text();
    return { status: 'failed', error: `ComfyUI request failed: ${text.slice(0, 200)}` };
  }
  // Parse ComfyUI response
  const payload = (await response.json()) as {
    outputUrl?: string;
    url?: string;
    video_url?: string;
  };
  const outputUrl = payload.outputUrl ?? payload.url ?? payload.video_url;
  if (outputUrl) {
    return { status: 'completed', resultUrl: outputUrl };
  }
  return { status: 'failed', error: 'ComfyUI returned no video URL.' };
}

/**
 * Runs ElevenLabs generation.
 *
 * @param config - API config.
 * @param request - Request.
 * @returns Result.
 */
async function runElevenLabsGeneration(
  config: ApiConfig,
  request: AiGenerationRequest
): Promise<AiGenerationResult> {
  if (!config.elevenLabsApiKey) {
    return { status: 'not_configured', error: 'ELEVENLABS_API_KEY is not configured.' };
  }
  if (request.kind !== 'tts' && request.kind !== 'sfx') {
    return { status: 'failed', error: 'ElevenLabs adapter supports tts/sfx only.' };
  }
  // Use ElevenLabs text-to-speech endpoint for TTS (SFX uses sound-generation API when available)
  const endpoint =
    request.kind === 'sfx'
      ? 'https://api.elevenlabs.io/v1/sound-generation'
      : 'https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM';
  const body =
    request.kind === 'sfx'
      ? { text: request.prompt }
      : { text: request.prompt, model_id: 'eleven_multilingual_v2' };
  // Call ElevenLabs API
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(60000),
    method: 'POST',
    headers: {
      'xi-api-key': config.elevenLabsApiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    // Return provider error
    const text = await response.text();
    return { status: 'failed', error: `ElevenLabs request failed: ${text.slice(0, 200)}` };
  }
  // Return audio bytes for storage
  const bytes = Buffer.from(await response.arrayBuffer());
  return {
    status: 'completed',
    resultBytes: bytes,
    mimeType: response.headers.get('content-type') ?? 'audio/mpeg',
  };
}
