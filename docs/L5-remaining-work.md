# L5 Animation/Video — Remaining Work (to revisit)

Status: L5 foundation implemented (no fake outputs). Remaining items require real managed ComfyUI/LTX infrastructure/credentials.

## Implemented (done)

- Motion panel in Studio: FPS, frame duration, transition, camera presets.
- Local page-sequence playback preview (real canvas/page cycling).
- Motion manifest export (`.motion.json`) with project/pages/timing/transition/camera.
- Structured ComfyUI/LTX job payload (`workflow: ltx-motion-sequence`, manifest included).
- Config-gated ComfyUI adapter (`COMFYUI_URL`, `COMFYUI_TOKEN`) with `not_configured` fallback (no fake).
- Video job kind/provider in AI job system + Studio AI panel.
- Job polling/preview for queued/running/completed video jobs.

## Remaining (revisit when infra/keys available)

- Real managed ComfyUI/LTX workflow templates/IDs (production workflow graph, not generic prompt payload).
- Long-render orchestration: provider-side job submission/status polling/webhooks, retries, cancellation.
- Frame/asset packaging for render input (upload page renders/assets to render service/storage).
- Motion presets library (camera moves, transitions, timing curves) mapped to real workflow parameters.
- Render output handling: store video artifact (Cloudinary/IPFS/object storage), attach provenance metadata.
- Player/export polish: timeline editor, clip sequencing, audio sync, downloadable rendered video from stored asset.
- Observability/quotas for video jobs (cost/time limits).

## Required config/infra

- `COMFYUI_URL` (managed ComfyUI/LTX endpoint)
- `COMFYUI_TOKEN` (optional auth)
- Storage creds (Cloudinary/IPFS/object storage) for render artifacts
