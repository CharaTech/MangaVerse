import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import { Link } from 'react-router-dom';

import { SelectField } from '../components/StudioFields';
import { useAiStore } from '../stores/ai';
import { useProjectsStore } from '../stores/projects';
import { useSessionStore } from '../stores/session';
import { useStudioStore } from '../stores/studio';
import type { StudioTool } from '../stores/studio';

const PANEL_TEMPLATES: Array<{
  label: string;
  panels: Array<{ x: number; y: number; width: number; height: number }>;
}> = [
  { label: '1 panel', panels: [{ x: 2, y: 2, width: 96, height: 96 }] },
  {
    label: '2 vert',
    panels: [
      { x: 2, y: 2, width: 96, height: 47 },
      { x: 2, y: 51, width: 96, height: 47 },
    ],
  },
  {
    label: '2 horiz',
    panels: [
      { x: 2, y: 2, width: 47, height: 96 },
      { x: 51, y: 2, width: 47, height: 96 },
    ],
  },
  {
    label: '4 grid',
    panels: [
      { x: 2, y: 2, width: 47, height: 47 },
      { x: 51, y: 2, width: 47, height: 47 },
      { x: 2, y: 51, width: 47, height: 47 },
      { x: 51, y: 51, width: 47, height: 47 },
    ],
  },
];

const TOOLS: Array<{ id: StudioTool; label: string }> = [
  { id: 'select', label: 'Select' },
  { id: 'pencil', label: 'Pencil' },
  { id: 'brush', label: 'Brush' },
  { id: 'eraser', label: 'Eraser' },
  { id: 'line', label: 'Line' },
  { id: 'rect', label: 'Rect' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'bubble', label: 'Bubble' },
  { id: 'tone', label: 'Tone' },
  { id: 'speedline', label: 'Speed' },
  { id: 'fx', label: 'FX' },
  { id: 'sfx', label: 'SFX' },
];

const SFX_PRESETS = [
  'BOOM!',
  'WHAM!',
  'CRASH!',
  'SLASH!',
  'WHOOSH!',
  'THUD!',
  'KRAK!',
  'BANG!',
  'ZAP!',
  'FWOOOSH!',
] as const;
const FONT_PRESETS = [
  'Impact, sans-serif',
  'Arial Black, sans-serif',
  'Georgia, serif',
  'Courier New, monospace',
] as const;

/**
 * Gets canvas point from pointer event.
 *
 * @param event - Pointer event.
 * @param canvas - Canvas element.
 * @returns Point coordinates.
 */
function getPoint(
  event: ReactPointerEvent<HTMLCanvasElement>,
  canvas: HTMLCanvasElement
): { x: number; y: number } {
  // Compute point in canvas coordinates
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

/**
 * Studio page: real manga creation workspace.
 *
 * @returns The studio page element.
 */
export function StudioPage(): ReactElement {
  const token = useSessionStore((state) => state.token);
  const user = useSessionStore((state) => state.user);
  const recordEvolution = useStudioStore((state) => state.recordEvolution);
  const evolutionCount = useStudioStore((state) => state.evolutionCycles);
  const activeTool = useStudioStore((state) => state.activeTool);
  const setActiveTool = useStudioStore((state) => state.setActiveTool);
  const strokeColor = useStudioStore((state) => state.strokeColor);
  const setStrokeColor = useStudioStore((state) => state.setStrokeColor);
  const strokeSize = useStudioStore((state) => state.strokeSize);
  const setStrokeSize = useStudioStore((state) => state.setStrokeSize);

  const projects = useProjectsStore((state) => state.projects);
  const activeProjectId = useProjectsStore((state) => state.activeProjectId);
  const signals = useProjectsStore((state) => state.signals);
  const pages = useProjectsStore((state) => state.pages);
  const activePageId = useProjectsStore((state) => state.activePageId);
  const panels = useProjectsStore((state) => state.panels);
  const loadProjects = useProjectsStore((state) => state.load);
  const createProject = useProjectsStore((state) => state.createProject);
  const selectProject = useProjectsStore((state) => state.selectProject);
  const recordSignal = useProjectsStore((state) => state.recordSignal);
  const hashProvenance = useProjectsStore((state) => state.hashProvenance);
  const createPage = useProjectsStore((state) => state.createPage);
  const selectPage = useProjectsStore((state) => state.selectPage);
  const createPanel = useProjectsStore((state) => state.createPanel);
  const updatePanel = useProjectsStore((state) => state.updatePanel);
  const deletePanel = useProjectsStore((state) => state.deletePanel);
  const saveDrawing = useProjectsStore((state) => state.saveDrawing);
  const clearProjects = useProjectsStore((state) => state.clear);
  const aiJobs = useAiStore((state) => state.jobs);
  const loadAiJobs = useAiStore((state) => state.load);
  const createAiJob = useAiStore((state) => state.createJob);
  const refreshAiJob = useAiStore((state) => state.refreshJob);

  const [title, setTitle] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [dialogue, setDialogue] = useState('');
  const [zoom, setZoom] = useState(100);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [panelX, setPanelX] = useState(0);
  const [panelY, setPanelY] = useState(0);
  const [panelW, setPanelW] = useState(50);
  const [panelH, setPanelH] = useState(50);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sketchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tonesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    panelId: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originW: number;
    originH: number;
  } | null>(null);
  const [activeLayer, setActiveLayer] = useState<'sketch' | 'ink' | 'tones'>('ink');
  const [visibleLayers, setVisibleLayers] = useState({ sketch: true, ink: true, tones: true });
  const [layerOpacity, setLayerOpacity] = useState({ sketch: 0.6, ink: 1, tones: 1 });
  const [sfxText, setSfxText] = useState('BOOM!');
  const [sfxFont, setSfxFont] = useState<(typeof FONT_PRESETS)[number]>('Impact, sans-serif');
  const [sfxSize, setSfxSize] = useState(64);
  const [sfxColor, setSfxColor] = useState('#111111');
  const [sfxOutline, setSfxOutline] = useState('#ffffff');
  const [sfxOutlineWidth, setSfxOutlineWidth] = useState(4);
  const [sfxRotation, setSfxRotation] = useState(-8);
  const [sfxShadow, setSfxShadow] = useState(true);
  const [fxType, setFxType] = useState<
    'radial-burst' | 'h-speed' | 'v-speed' | 'diagonal' | 'halftone' | 'vignette' | 'impact'
  >('radial-burst');
  const [fxIntensity, setFxIntensity] = useState(24);
  const [fxColor, setFxColor] = useState('#111111');
  const [fxSecondary, setFxSecondary] = useState('#ffffff');
  const [fxOpacity, setFxOpacity] = useState(0.35);
  const [fxWidth, setFxWidth] = useState(2);
  const [toneGap, setToneGap] = useState(6);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiProvider, setAiProvider] = useState<'fal' | 'replicate' | 'elevenlabs' | 'comfyui'>(
    'fal'
  );
  const [aiKind, setAiKind] = useState<'image' | 'tts' | 'sfx' | 'video'>('image');
  const [aiAssetUrls, setAiAssetUrls] = useState<Record<string, string>>({});
  const [mobilePanel, setMobilePanel] = useState<'tools' | 'canvas' | 'inspector'>('canvas');
  const [anchors, setAnchors] = useState<
    Array<{
      id: string;
      chain: string;
      status: string;
      hash: string;
      txId: string | null;
      error: string | null;
    }>
  >([]);
  const [anchorTxInputs, setAnchorTxInputs] = useState<Record<string, string>>({});
  const [motionFps, setMotionFps] = useState(8);
  const [motionDuration, setMotionDuration] = useState(2);
  const [motionPlaying, setMotionPlaying] = useState(false);
  const [motionFrame, setMotionFrame] = useState(0);
  const [motionTransition, setMotionTransition] = useState<'cut' | 'fade' | 'slide'>('cut');
  const [motionCamera, setMotionCamera] = useState<'static' | 'zoom-in' | 'pan-right'>('static');

  useEffect(() => {
    if (token) {
      // Load projects for the signed-in user
      void loadProjects(token);
      // Load AI jobs
      void loadAiJobs(token);
      return;
    }
    // Clear local state when signed out
    clearProjects();
  }, [token, loadProjects, clearProjects, loadAiJobs]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const activePage = pages.find((page) => page.id === activePageId) ?? null;
  const selectedPanel = panels.find((panel) => panel.id === selectedPanelId) ?? null;

  useEffect(() => {
    if (!motionPlaying || pages.length === 0) {
      return;
    }
    // Advance motion frame
    const timer = window.setInterval(
      () => {
        setMotionFrame((prev) => (prev + 1) % pages.length);
      },
      Math.max(100, motionDuration * 1000)
    );
    return () => {
      // Stop timer
      window.clearInterval(timer);
    };
  }, [motionPlaying, pages.length, motionDuration]);

  useEffect(() => {
    if (!motionPlaying) {
      return;
    }
    const framePage = pages[motionFrame];
    if (!framePage) {
      return;
    }
    // Select frame page
    void selectPage(token, framePage.id);
  }, [motionFrame, motionPlaying, pages, selectPage, token]);

  useEffect(() => {
    if (!token) {
      return;
    }
    const hasActive = aiJobs.some((job) => job.status === 'queued' || job.status === 'running');
    if (!hasActive) {
      return;
    }
    // Poll active AI jobs
    const timer = window.setInterval(() => {
      for (const job of aiJobs) {
        if (job.status === 'queued' || job.status === 'running') {
          // Refresh running job
          void refreshAiJob(token, job.id);
        }
      }
    }, 4000);
    return () => {
      // Stop polling
      window.clearInterval(timer);
    };
  }, [aiJobs, refreshAiJob, token]);

  useEffect(() => {
    // Sync editor fields when selected panel changes
    setPrompt(selectedPanel?.prompt ?? '');
    // Sync dialogue field
    setDialogue(selectedPanel?.dialogue ?? '');
    // Sync layout fields
    setPanelX(selectedPanel?.x ?? 0);
    // Sync layout fields
    setPanelY(selectedPanel?.y ?? 0);
    // Sync layout fields
    setPanelW(selectedPanel?.width ?? 50);
    // Sync layout fields
    setPanelH(selectedPanel?.height ?? 50);
  }, [selectedPanel?.id]);

  useEffect(() => {
    const layerCanvases = {
      sketch: sketchCanvasRef.current,
      ink: canvasRef.current,
      tones: tonesCanvasRef.current,
    };
    // Clear all layers
    (Object.keys(layerCanvases) as Array<'sketch' | 'ink' | 'tones'>).forEach((name) => {
      const layerCanvas = layerCanvases[name];
      if (!layerCanvas) {
        return;
      }
      // Get layer context
      const layerContext = layerCanvas.getContext('2d');
      if (!layerContext) {
        return;
      }
      // Clear layer
      layerContext.clearRect(0, 0, layerCanvas.width, layerCanvas.height);
      if (name === 'ink') {
        // Fill ink background
        layerContext.fillStyle = '#ffffff';
        // Fill ink background
        layerContext.fillRect(0, 0, layerCanvas.width, layerCanvas.height);
      }
    });

    const drawingData = activePage?.drawingData;
    if (drawingData) {
      try {
        // Parse layered drawing
        const parsed = JSON.parse(drawingData) as {
          v?: number;
          layers?: Record<string, string | null>;
        };
        if (parsed.v === 2 && parsed.layers) {
          // Load each layer
          (Object.keys(layerCanvases) as Array<'sketch' | 'ink' | 'tones'>).forEach((name) => {
            const source = parsed.layers?.[name];
            const layerCanvas = layerCanvases[name];
            if (!source || !layerCanvas) {
              return;
            }
            // Get layer context
            const layerContext = layerCanvas.getContext('2d');
            if (!layerContext) {
              return;
            }
            // Load layer image
            const image = new Image();
            image.onload = () => {
              // Draw layer image
              layerContext.clearRect(0, 0, layerCanvas.width, layerCanvas.height);
              if (name === 'ink') {
                // Fill ink background
                layerContext.fillStyle = '#ffffff';
                // Fill ink background
                layerContext.fillRect(0, 0, layerCanvas.width, layerCanvas.height);
              }
              // Draw layer image
              layerContext.drawImage(image, 0, 0, layerCanvas.width, layerCanvas.height);
            };
            image.src = source;
          });
        } else {
          throw new Error('legacy');
        }
      } catch {
        // Legacy single-image drawing
        const inkCanvas = canvasRef.current;
        const inkContext = inkCanvas?.getContext('2d');
        if (inkCanvas && inkContext) {
          // Load legacy image
          const image = new Image();
          image.onload = () => {
            // Draw legacy image
            inkContext.drawImage(image, 0, 0, inkCanvas.width, inkCanvas.height);
          };
          image.src = drawingData;
        }
      }
    }
    // Reset history for page switch
    setUndoStack([]);
    // Reset redo stack
    setRedoStack([]);
  }, [activePage?.id, activePage?.drawingData]);

  /**
   * Gets active layer canvas.
   *
   * @returns Active canvas.
   */
  const getActiveCanvas = (): HTMLCanvasElement | null => {
    if (activeLayer === 'sketch') {
      return sketchCanvasRef.current;
    }
    if (activeLayer === 'tones') {
      return tonesCanvasRef.current;
    }
    return canvasRef.current;
  };

  /**
   * Serializes all layers to drawing data.
   *
   * @returns Serialized drawing data.
   */
  const serializeDrawing = (): string => {
    // Build layered drawing payload
    return JSON.stringify({
      v: 2,
      layers: {
        sketch: sketchCanvasRef.current?.toDataURL('image/png') ?? null,
        ink: canvasRef.current?.toDataURL('image/png') ?? null,
        tones: tonesCanvasRef.current?.toDataURL('image/png') ?? null,
      },
    });
  };

  /**
   * Pushes undo snapshot.
   */
  const pushUndo = (): void => {
    // Get active layer canvas
    const canvas = getActiveCanvas();
    if (!canvas) {
      return;
    }
    // Save current canvas state
    setUndoStack((stack) => [...stack.slice(-20), canvas.toDataURL('image/png')]);
    // Reset redo stack
    setRedoStack([]);
  };

  /**
   * Handles undo.
   */
  const handleUndo = (): void => {
    // Get active layer canvas
    const canvas = getActiveCanvas();
    const context = canvas?.getContext('2d');
    if (!canvas || !context || undoStack.length === 0) {
      return;
    }
    const previous = undoStack[undoStack.length - 1];
    if (!previous) {
      return;
    }
    // Save current to redo
    setRedoStack((stack) => [...stack, canvas.toDataURL('image/png')]);
    // Pop undo stack
    setUndoStack((stack) => stack.slice(0, -1));
    // Restore previous
    const image = new Image();
    image.onload = () => {
      // Restore canvas
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (activeLayer === 'ink') {
        // Fill ink background
        context.fillStyle = '#ffffff';
        // Fill ink background
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      // Draw/update canvas
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = previous;
  };

  /**
   * Loads an AI asset preview.
   *
   * @param jobId - Job id.
   * @param resultUrl - Result URL.
   */
  const handleLoadAiAsset = async (jobId: string, resultUrl: string): Promise<void> => {
    if (!token) {
      return;
    }
    // Fetch asset with auth
    // Request asset
    const response = await fetch(resultUrl, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) {
      return;
    }
    // Create object URL
    // Read response blob
    const blob = await response.blob();
    // Create preview URL
    const objectUrl = URL.createObjectURL(blob);
    // Store preview URL
    setAiAssetUrls((prev) => ({ ...prev, [jobId]: objectUrl }));
  };

  /**
   * Applies an AI image result to the active layer.
   *
   * @param resultUrl - Result URL.
   */
  const handleApplyAiImage = async (resultUrl: string): Promise<void> => {
    if (!token) {
      return;
    }
    // Get active canvas
    const canvas = getActiveCanvas();
    const context = canvas?.getContext('2d');
    if (!canvas || !context) {
      return;
    }
    // Fetch image asset
    // Request image asset
    const response = await fetch(resultUrl, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) {
      return;
    }
    // Load image
    // Read response blob
    const blob = await response.blob();
    // Create object URL
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      // Draw image onto active layer
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      // Persist drawing
      void saveDrawing(token, serializeDrawing());
      // Record evolution
      recordEvolution();
      // Persist signal
      void recordSignal(token, { kind: 'generate', note: 'Applied AI image result to canvas' });
      // Release object URL
      URL.revokeObjectURL(objectUrl);
    };
    image.src = objectUrl;
  };

  /**
   * Exports a motion manifest.
   */
  const handleExportMotionManifest = (): void => {
    if (!activeProject) {
      return;
    }
    // Build motion manifest
    const manifest = {
      format: 'mangaverse.motion',
      version: 1,
      projectId: activeProject.id,
      title: activeProject.title,
      fps: motionFps,
      frameDurationSeconds: motionDuration,
      transition: motionTransition,
      camera: motionCamera,
      pages: pages.map((page) => ({ id: page.id, title: page.title, pageIndex: page.pageIndex })),
    };
    // Download manifest
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    // Create download URL
    const url = URL.createObjectURL(blob);
    // Create link element
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.title.replace(/[^a-z0-9-_]+/gi, '_')}.motion.json`;
    // Trigger download
    // Click download link
    link.click();
    // Release object URL
    URL.revokeObjectURL(url);
  };

  /**
   * Loads provenance anchors.
   */
  const handleLoadAnchors = async (): Promise<void> => {
    if (!token) {
      return;
    }
    // Fetch anchors
    const response = await fetch('/api/v1.0/blockchain/anchors', {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      return;
    }
    // Parse anchors
    const payload = (await response.json()) as {
      anchors: Array<{
        id: string;
        chain: string;
        status: string;
        hash: string;
        txId: string | null;
        error: string | null;
      }>;
    };
    // Store anchors
    setAnchors(payload.anchors);
  };

  /**
   * Creates a provenance anchor.
   *
   * @param chain - Chain name.
   */
  const handleCreateAnchor = async (chain: 'algorand' | 'hedera'): Promise<void> => {
    if (!token || !activeProjectId) {
      return;
    }
    // Create anchor
    await fetch('/api/v1.0/blockchain/anchors', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ projectId: activeProjectId, chain }),
    });
    // Reload anchors
    await handleLoadAnchors();
  };

  /**
   * Verifies an anchor on-chain.
   *
   * @param anchorId - Anchor id.
   */
  const handleVerifyAnchor = async (anchorId: string): Promise<void> => {
    if (!token) {
      return;
    }
    // Verify anchor
    await fetch(`/api/v1.0/blockchain/anchors/${anchorId}/verify`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });
    // Reload anchors
    await handleLoadAnchors();
  };

  /**
   * Confirms an anchor with a wallet-submitted tx id.
   *
   * @param anchorId - Anchor id.
   */
  const handleConfirmAnchor = async (anchorId: string): Promise<void> => {
    if (!token) {
      return;
    }
    // Read tx id
    const txId = (anchorTxInputs[anchorId] ?? '').trim();
    if (!txId) {
      return;
    }
    // Confirm anchor
    // Submit confirmation
    await fetch(`/api/v1.0/blockchain/anchors/${anchorId}/confirm`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ txId }),
    });
    // Reload anchors
    await handleLoadAnchors();
  };

  /**
   * Creates an AI job.
   */
  const handleCreateAiJob = async (): Promise<void> => {
    if (!token || !aiPrompt.trim()) {
      return;
    }
    // Create AI job
    await createAiJob(token, {
      provider: aiProvider,
      kind: aiKind,
      prompt: aiPrompt.trim(),
      ...(activeProjectId ? { projectId: activeProjectId } : {}),
      ...(activePageId ? { pageId: activePageId } : {}),
      ...(selectedPanelId ? { panelId: selectedPanelId } : {}),
    });
  };

  /**
   * Clears all artwork layers on the current page.
   */
  const handleResetArtwork = (): void => {
    const layers = [
      { canvas: sketchCanvasRef.current, name: 'sketch' as const },
      { canvas: canvasRef.current, name: 'ink' as const },
      { canvas: tonesCanvasRef.current, name: 'tones' as const },
    ];
    for (const layer of layers) {
      const context = layer.canvas?.getContext('2d');
      if (!layer.canvas || !context) {
        continue;
      }
      // Clear layer canvas
      context.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      if (layer.name === 'ink') {
        // Refill ink background
        context.fillStyle = '#ffffff';
        // Fill ink background
        context.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
      }
    }
    // Reset history
    setUndoStack([]);
    // Reset redo
    setRedoStack([]);
    // Persist cleared drawing
    void saveDrawing(token, serializeDrawing());
    // Record evolution
    recordEvolution();
    // Persist signal
    void recordSignal(token, { kind: 'draw', note: 'Reset page artwork' });
  };

  /**
   * Handles redo.
   */
  const handleRedo = (): void => {
    // Get active layer canvas
    const canvas = getActiveCanvas();
    const context = canvas?.getContext('2d');
    if (!canvas || !context || redoStack.length === 0) {
      return;
    }
    const next = redoStack[redoStack.length - 1];
    if (!next) {
      return;
    }
    // Save current to undo
    setUndoStack((stack) => [...stack, canvas.toDataURL('image/png')]);
    // Pop redo stack
    setRedoStack((stack) => stack.slice(0, -1));
    // Restore next
    const image = new Image();
    image.onload = () => {
      // Restore canvas
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (activeLayer === 'ink') {
        // Fill ink background
        context.fillStyle = '#ffffff';
        // Fill ink background
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      // Draw/update canvas
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = next;
  };

  /**
   * Handles pointer down on canvas.
   *
   * @param event - Pointer event.
   */
  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    // Get active layer canvas
    const canvas = getActiveCanvas();
    const context = canvas?.getContext('2d');
    if (!canvas || !context || activeTool === 'select') {
      return;
    }
    // Capture pointer for stylus/touch freehand drawing
    event.currentTarget.setPointerCapture(event.pointerId);
    // Start drawing
    pushUndo();
    drawingRef.current = true;
    // Perform action
    const point = getPoint(event, canvas);
    startRef.current = point;
    snapshotRef.current = context.getImageData(0, 0, canvas.width, canvas.height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = strokeColor;
    context.fillStyle = strokeColor;
    const pressure = event.pressure > 0 ? event.pressure : 1;
    const baseWidth = activeTool === 'brush' ? strokeSize * 2 : strokeSize;
    context.lineWidth = baseWidth * (activeTool === 'eraser' ? 2 : pressure);
    context.globalCompositeOperation = activeTool === 'eraser' ? 'destination-out' : 'source-over';
    if (activeTool === 'pencil' || activeTool === 'brush' || activeTool === 'eraser') {
      // Begin stroke
      context.beginPath();
      // Draw/update canvas
      context.moveTo(point.x, point.y);
    }
    if (activeTool === 'bubble') {
      // Draw speech bubble
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = '#111111';
      context.lineWidth = 2;
      context.fillStyle = '#ffffff';
      const width = 180;
      const height = 80;
      // Draw/update canvas
      context.beginPath();
      // Perform action
      context.rect(point.x, point.y, width, height);
      // Draw/update canvas
      context.fill();
      // Draw/update canvas
      context.stroke();
      context.fillStyle = '#111111';
      context.font = '16px sans-serif';
      // Draw bubble text
      context.fillText(dialogue || 'Dialogue...', point.x + 10, point.y + 35);
      drawingRef.current = false;
      // Persist bubble drawing
      const drawingDataUrl = canvas.toDataURL('image/png');
      // Save drawing
      void saveDrawing(token, drawingDataUrl);
      // Record evolution
      recordEvolution();
      // Persist signal
      void recordSignal(token, { kind: 'draw', note: 'Added speech bubble' });
    }
    if (activeTool === 'speedline') {
      // Draw speed lines
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = fxColor;
      context.lineWidth = fxWidth;
      const count = Math.max(8, fxIntensity);
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2;
        const inner = 30;
        const outer = 60 + fxIntensity * 4;
        // Draw/update canvas
        context.beginPath();
        // Draw/update canvas
        context.moveTo(point.x + Math.cos(angle) * inner, point.y + Math.sin(angle) * inner);
        // Draw/update canvas
        context.lineTo(point.x + Math.cos(angle) * outer, point.y + Math.sin(angle) * outer);
        // Draw/update canvas
        context.stroke();
      }
      drawingRef.current = false;
      // Persist speedline drawing
      const speedlineDataUrl = serializeDrawing();
      // Save drawing
      void saveDrawing(token, speedlineDataUrl);
      // Record evolution
      recordEvolution();
      // Persist signal
      void recordSignal(token, { kind: 'draw', note: 'Added speedlines' });
    }
    if (activeTool === 'fx') {
      // Draw background/action effect
      context.save();
      context.globalCompositeOperation = 'source-over';
      context.globalAlpha = fxOpacity;
      context.strokeStyle = fxColor;
      context.fillStyle = fxColor;
      const maxR = Math.max(canvas.width, canvas.height);
      if (fxType === 'radial-burst') {
        // Draw radial burst lines
        for (let index = 0; index < fxIntensity * 3; index += 1) {
          const angle = (index / (fxIntensity * 3)) * Math.PI * 2;
          const inner = 40;
          // Draw burst line
          context.beginPath();
          // Move to inner radius
          context.moveTo(point.x + Math.cos(angle) * inner, point.y + Math.sin(angle) * inner);
          // Draw to outer radius
          context.lineTo(point.x + Math.cos(angle) * maxR, point.y + Math.sin(angle) * maxR);
          context.lineWidth = Math.max(1, fxWidth + (index % 2));
          // Stroke burst line
          context.stroke();
        }
      } else if (fxType === 'h-speed') {
        // Draw horizontal speed lines
        for (let index = 0; index < fxIntensity * 4; index += 1) {
          const lineY = (index / (fxIntensity * 4)) * canvas.height;
          // Draw speed line
          context.beginPath();
          // Start line
          context.moveTo(0, lineY);
          // End line
          context.lineTo(canvas.width, lineY + (index % 2 === 0 ? 2 : -2));
          context.lineWidth = Math.max(1, fxWidth - 1);
          // Stroke speed line
          context.stroke();
        }
      } else if (fxType === 'v-speed') {
        // Draw vertical speed lines
        for (let index = 0; index < fxIntensity * 4; index += 1) {
          const lineX = (index / (fxIntensity * 4)) * canvas.width;
          // Draw speed line
          context.beginPath();
          // Start line
          context.moveTo(lineX, 0);
          // End line
          context.lineTo(lineX + (index % 2 === 0 ? 2 : -2), canvas.height);
          context.lineWidth = Math.max(1, fxWidth - 1);
          // Stroke speed line
          context.stroke();
        }
      } else if (fxType === 'diagonal') {
        // Draw diagonal action lines
        for (
          let index = -canvas.height;
          index < canvas.width;
          index += Math.max(4, 24 - Math.floor(fxIntensity / 2))
        ) {
          // Draw diagonal line
          context.beginPath();
          // Start line
          context.moveTo(index, 0);
          // End line
          context.lineTo(index + canvas.height, canvas.height);
          context.lineWidth = Math.max(1, fxWidth - 0.5);
          // Stroke diagonal line
          context.stroke();
        }
      } else if (fxType === 'halftone') {
        // Draw halftone dots
        const gap = Math.max(4, 16 - Math.floor(fxIntensity / 6));
        for (let dotY = 0; dotY < canvas.height; dotY += gap) {
          for (let dotX = 0; dotX < canvas.width; dotX += gap) {
            const dist = Math.hypot(dotX - point.x, dotY - point.y);
            const radius = Math.max(0.5, ((maxR - dist) / maxR) * (gap / 2));
            // Draw halftone dot
            context.beginPath();
            // Draw dot circle
            context.arc(dotX, dotY, radius, 0, Math.PI * 2);
            // Fill dot
            context.fill();
          }
        }
      } else if (fxType === 'vignette') {
        // Draw vignette gradient
        const gradient = context.createRadialGradient(
          point.x,
          point.y,
          40,
          point.x,
          point.y,
          maxR * 0.7
        );
        // Add inner color stop
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        // Add outer color stop
        gradient.addColorStop(1, fxColor);
        context.fillStyle = gradient;
        // Fill vignette
        context.fillRect(0, 0, canvas.width, canvas.height);
      } else if (fxType === 'impact') {
        // Draw impact flash
        context.fillStyle = fxSecondary;
        // Fill impact background
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = fxColor;
        for (let index = 0; index < fxIntensity; index += 1) {
          const angle = (index / fxIntensity) * Math.PI * 2;
          const next = ((index + 0.5) / fxIntensity) * Math.PI * 2;
          // Draw impact spike
          context.beginPath();
          // Move to center
          context.moveTo(point.x, point.y);
          // Draw outer point
          context.lineTo(point.x + Math.cos(angle) * maxR, point.y + Math.sin(angle) * maxR);
          // Draw next outer point
          context.lineTo(point.x + Math.cos(next) * maxR, point.y + Math.sin(next) * maxR);
          // Close spike
          context.closePath();
          // Fill spike
          context.fill();
        }
      }
      // Restore context
      context.restore();
      drawingRef.current = false;
      // Persist FX drawing
      const fxDataUrl = serializeDrawing();
      // Save drawing
      void saveDrawing(token, fxDataUrl);
      // Record evolution
      recordEvolution();
      // Persist signal
      void recordSignal(token, { kind: 'draw', note: `Added FX: ${fxType}` });
    }
    if (activeTool === 'sfx') {
      // Draw SFX text stamp
      // Save canvas state
      context.save();
      context.globalCompositeOperation = 'source-over';
      // Move to stamp point
      context.translate(point.x, point.y);
      // Apply SFX rotation
      context.rotate((sfxRotation * Math.PI) / 180);
      context.font = `bold ${sfxSize}px ${sfxFont}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      if (sfxShadow) {
        // Draw SFX shadow
        context.fillStyle = 'rgba(0,0,0,0.25)';
        // Draw shadow offset
        context.fillText(sfxText, 4, 4);
      }
      if (sfxOutlineWidth > 0) {
        // Draw SFX outline
        context.lineJoin = 'round';
        context.strokeStyle = sfxOutline;
        context.lineWidth = sfxOutlineWidth;
        // Stroke SFX text
        context.strokeText(sfxText, 0, 0);
      }
      // Draw SFX fill
      context.fillStyle = sfxColor;
      // Draw SFX text
      context.fillText(sfxText, 0, 0);
      // Restore context
      context.restore();
      drawingRef.current = false;
      // Persist SFX drawing
      const sfxDataUrl = serializeDrawing();
      // Save drawing
      void saveDrawing(token, sfxDataUrl);
      // Record evolution
      recordEvolution();
      // Persist signal
      void recordSignal(token, { kind: 'draw', note: `Added SFX: ${sfxText}` });
    }
  };

  /**
   * Handles pointer move on canvas.
   *
   * @param event - Pointer event.
   */
  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    // Get active layer canvas
    const canvas = getActiveCanvas();
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !drawingRef.current || !startRef.current) {
      return;
    }
    // Perform action
    const point = getPoint(event, canvas);
    if (activeTool === 'pencil' || activeTool === 'brush' || activeTool === 'eraser') {
      // Continue stroke
      context.lineTo(point.x, point.y);
      // Draw/update canvas
      context.stroke();
      return;
    }
    if (activeTool === 'tone') {
      // Paint screentone dots
      context.fillStyle = strokeColor;
      const radius = strokeSize * 2;
      for (let offsetY = -radius; offsetY <= radius; offsetY += toneGap) {
        for (let offsetX = -radius; offsetX <= radius; offsetX += toneGap) {
          // Draw tone dot
          context.fillRect(
            point.x + offsetX,
            point.y + offsetY,
            Math.max(1, toneGap / 3),
            Math.max(1, toneGap / 3)
          );
        }
      }
      return;
    }
    if (snapshotRef.current) {
      // Restore snapshot for shape preview
      context.putImageData(snapshotRef.current, 0, 0);
    }
    context.globalCompositeOperation = 'source-over';
    context.strokeStyle = strokeColor;
    context.lineWidth = strokeSize;
    const start = startRef.current;
    if (activeTool === 'line') {
      // Draw line preview
      context.beginPath();
      // Draw/update canvas
      context.moveTo(start.x, start.y);
      // Draw/update canvas
      context.lineTo(point.x, point.y);
      // Draw/update canvas
      context.stroke();
    }
    if (activeTool === 'rect') {
      // Draw rect preview
      context.strokeRect(start.x, start.y, point.x - start.x, point.y - start.y);
    }
    if (activeTool === 'ellipse') {
      // Draw ellipse preview
      context.beginPath();
      // Draw/update canvas
      context.ellipse(
        start.x + (point.x - start.x) / 2,
        start.y + (point.y - start.y) / 2,
        Math.abs((point.x - start.x) / 2),
        Math.abs((point.y - start.y) / 2),
        0,
        0,
        Math.PI * 2
      );
      // Draw/update canvas
      context.stroke();
    }
  };

  /**
   * Handles pointer up on canvas.
   */
  const handlePointerUp = async (): Promise<void> => {
    const canvas = canvasRef.current;
    if (!canvas || !drawingRef.current) {
      return;
    }
    drawingRef.current = false;
    startRef.current = null;
    snapshotRef.current = null;
    // Persist drawing
    const drawingDataUrl = canvas.toDataURL('image/png');
    // Save drawing
    await saveDrawing(token, drawingDataUrl);
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'draw', note: `Used ${activeTool} tool` });
  };

  /**
   * Creates a project.
   *
   * @returns Promise resolved when complete.
   */
  const handleCreateProject = async (): Promise<void> => {
    if (!title.trim()) {
      return;
    }
    // Create a real project
    await createProject(token, { title: title.trim(), premise: '', style: 'ink' });
    // Clear title field
    setTitle('');
  };

  /**
   * Creates a page.
   *
   * @returns Promise resolved when complete.
   */
  const handleCreatePage = async (): Promise<void> => {
    if (!activeProjectId) {
      return;
    }
    const name = pageTitle.trim() || `Page ${pages.length + 1}`;
    // Create a new page
    await createPage(token, name);
    // Clear page title field
    setPageTitle('');
  };

  /**
   * Adds a panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleAddPanel = async (): Promise<void> => {
    if (!activePageId) {
      return;
    }
    // Create a default panel
    await createPanel(token, { prompt: 'New panel', dialogue: '' });
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'panel', note: 'Added panel' });
  };

  /**
   * Applies a panel template.
   *
   * @param template - Template to apply.
   * @returns Promise resolved when complete.
   */
  const handleApplyTemplate = async (template: (typeof PANEL_TEMPLATES)[number]): Promise<void> => {
    if (!activePageId) {
      return;
    }
    for (const panel of panels) {
      // Delete existing panel
      await deletePanel(token, panel.id);
    }
    for (const slot of template.panels) {
      // Create panel for each template slot
      await createPanel(token, { prompt: 'Panel', dialogue: '', ...slot });
    }
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'layout', note: `Applied ${template.label} template` });
    // Reload page
    await selectPage(token, activePageId);
  };

  /**
   * Saves selected panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleSavePanel = async (): Promise<void> => {
    if (!selectedPanelId) {
      return;
    }
    // Save panel prompt/dialogue
    await updatePanel(token, selectedPanelId, { prompt, dialogue });
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'edit', note: 'Edited panel' });
  };

  /**
   * Saves selected panel layout.
   *
   * @returns Promise resolved when complete.
   */
  const handleSaveLayout = async (): Promise<void> => {
    if (!selectedPanelId) {
      return;
    }
    // Save panel layout
    await updatePanel(token, selectedPanelId, {
      x: panelX,
      y: panelY,
      width: panelW,
      height: panelH,
    });
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'layout', note: 'Updated panel layout' });
  };

  /**
   * Renders current page as PNG.
   */
  const handleRenderPng = (): void => {
    const inkCanvas = canvasRef.current;
    if (!inkCanvas || !activeProject) {
      return;
    }
    // Create export canvas
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = inkCanvas.width;
    exportCanvas.height = inkCanvas.height;
    // Get render context
    const context = exportCanvas.getContext('2d');
    if (!context) {
      return;
    }
    // Draw base page
    context.fillStyle = '#ffffff';
    // Fill background
    context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    // Draw visible layers in order
    const orderedLayers = [
      { name: 'sketch' as const, canvas: sketchCanvasRef.current },
      { name: 'tones' as const, canvas: tonesCanvasRef.current },
      { name: 'ink' as const, canvas: inkCanvas },
    ];
    for (const layer of orderedLayers) {
      if (visibleLayers[layer.name] && layer.canvas) {
        // Apply layer opacity
        context.globalAlpha = layerOpacity[layer.name];
        // Draw layer
        context.drawImage(layer.canvas, 0, 0);
        // Reset opacity
        context.globalAlpha = 1;
      }
    }
    // Draw panels
    for (const panel of panels) {
      const panelX = (panel.x / 100) * exportCanvas.width;
      const panelY = (panel.y / 100) * exportCanvas.height;
      const panelWidth = (panel.width / 100) * exportCanvas.width;
      const panelHeight = (panel.height / 100) * exportCanvas.height;
      // Draw panel border
      context.strokeStyle = '#111111';
      context.lineWidth = 3;
      // Draw panel border
      context.strokeRect(panelX, panelY, panelWidth, panelHeight);
      if (panel.dialogue) {
        // Draw dialogue
        context.fillStyle = '#111111';
        context.font = '16px sans-serif';
        // Draw dialogue text
        context.fillText(panel.dialogue, panelX + 10, panelY + panelHeight - 14);
      }
    }
    // Download PNG render
    const link = document.createElement('a');
    link.href = exportCanvas.toDataURL('image/png');
    link.download = `${activeProject.title.replace(/[^a-z0-9-_]+/gi, '_')}-page.png`;
    // Trigger download
    // Click download link
    link.click();
  };

  /**
   * Exports the active project as a .mvx bundle.
   *
   * @returns Promise resolved when complete.
   */
  const handleExportMvx = async (): Promise<void> => {
    if (!activeProject) {
      return;
    }
    let bundle: unknown;
    if (token) {
      // Export via API
      const response = await fetch(`/api/v1.0/projects/${activeProject.id}/export`, {
        headers: { authorization: `Bearer ${token}` },
      });
      bundle = await response.json();
    } else {
      // Export local bundle
      bundle = {
        format: 'mangaverse.mvx',
        version: 1,
        exportedAt: new Date().toISOString(),
        project: activeProject,
        pages: pages.map((page) => ({
          ...page,
          panels: page.id === activePageId ? panels : [],
        })),
        signals,
      };
    }
    // Download .mvx file
    // Serialize MVX bundle
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/vnd.mangaverse.mvx+json',
    });
    // Create download URL
    const url = URL.createObjectURL(blob);
    // Create temporary link
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.title.replace(/[^a-z0-9-_]+/gi, '_')}.mvx`;
    // Trigger download
    // Click download link
    link.click();
    // Release object URL
    URL.revokeObjectURL(url);
  };

  /**
   * Imports a .mvx bundle.
   *
   * @param file - MVX file.
   * @returns Promise resolved when complete.
   */
  const handleImportMvx = async (file: File): Promise<void> => {
    // Read MVX file
    const text = await file.text();
    // Parse MVX bundle
    const bundle = JSON.parse(text) as {
      project?: { title?: string; premise?: string; style?: string };
      pages?: Array<{
        title?: string;
        drawingData?: string | null;
        panels?: Array<{
          prompt?: string;
          dialogue?: string;
          x?: number;
          y?: number;
          width?: number;
          height?: number;
        }>;
      }>;
    };
    if (!bundle.project?.title) {
      return;
    }
    // Create project
    await createProject(token, {
      title: bundle.project.title,
      premise: bundle.project.premise ?? '',
      style: bundle.project.style ?? 'ink',
    });
    // Create pages and panels
    for (const page of bundle.pages ?? []) {
      // Create page
      await createPage(token, page.title ?? 'Page');
      const currentPageId = useProjectsStore.getState().activePageId;
      for (const panel of page.panels ?? []) {
        // Create panel
        await createPanel(token, {
          prompt: panel.prompt ?? '',
          dialogue: panel.dialogue ?? '',
          ...(panel.x !== undefined ? { x: panel.x } : {}),
          ...(panel.y !== undefined ? { y: panel.y } : {}),
          ...(panel.width !== undefined ? { width: panel.width } : {}),
          ...(panel.height !== undefined ? { height: panel.height } : {}),
        });
      }
      if (currentPageId && page.drawingData) {
        // Restore drawing
        await saveDrawing(token, page.drawingData);
      }
    }
  };

  /**
   * Starts dragging a panel.
   *
   * @param event - Pointer event.
   * @param panelId - Panel id.
   * @param mode - Drag mode.
   */
  const handlePanelPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    panelId: string,
    mode: 'move' | 'resize'
  ): void => {
    if (activeTool !== 'select') {
      return;
    }
    event.stopPropagation();
    const panel = panels.find((item) => item.id === panelId);
    if (!panel) {
      return;
    }
    // Select panel
    setSelectedPanelId(panelId);
    // Capture pointer
    event.currentTarget.setPointerCapture(event.pointerId);
    // Store drag origin
    dragRef.current = {
      panelId,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      originX: panel.x,
      originY: panel.y,
      originW: panel.width,
      originH: panel.height,
    };
  };

  /**
   * Handles panel drag move.
   *
   * @param event - Pointer event.
   */
  const handlePanelPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    const box = pageRef.current?.getBoundingClientRect();
    if (!drag || !box) {
      return;
    }
    const deltaX = ((event.clientX - drag.startX) / box.width) * 100;
    const deltaY = ((event.clientY - drag.startY) / box.height) * 100;
    const panel = panels.find((item) => item.id === drag.panelId);
    if (!panel) {
      return;
    }
    let next = { x: panel.x, y: panel.y, width: panel.width, height: panel.height };
    if (drag.mode === 'move') {
      // Move panel
      next = {
        ...next,
        x: Math.min(95, Math.max(0, drag.originX + deltaX)),
        y: Math.min(95, Math.max(0, drag.originY + deltaY)),
      };
    } else {
      // Resize panel
      next = {
        ...next,
        width: Math.min(100, Math.max(10, drag.originW + deltaX)),
        height: Math.min(100, Math.max(10, drag.originH + deltaY)),
      };
    }
    // Update local panel position
    useProjectsStore.setState((state) => ({
      panels: state.panels.map((item) => (item.id === drag.panelId ? { ...item, ...next } : item)),
    }));
  };

  /**
   * Ends panel drag.
   */
  const handlePanelPointerUp = async (): Promise<void> => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const panel = useProjectsStore.getState().panels.find((item) => item.id === drag.panelId);
    dragRef.current = null;
    if (!panel) {
      return;
    }
    // Persist layout
    await updatePanel(token, panel.id, {
      x: panel.x,
      y: panel.y,
      width: panel.width,
      height: panel.height,
    });
  };

  /**
   * Deletes selected panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleDeletePanel = async (): Promise<void> => {
    if (!selectedPanelId) {
      return;
    }
    // Delete selected panel
    await deletePanel(token, selectedPanelId);
    // Update selection
    setSelectedPanelId(null);
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'panel', note: 'Deleted panel' });
  };

  return (
    <main className="min-h-[calc(100vh-140px)] px-3 sm:px-4 py-4 sm:py-6">
      <div className="max-w-[1700px] mx-auto">
        <div className="lg:hidden flex gap-2 mb-3">
          {(['tools', 'canvas', 'inspector'] as const).map((panel) => (
            <button
              key={panel}
              type="button"
              onClick={() => {
                // Switch mobile panel
                setMobilePanel(panel);
              }}
              className={`flex-1 px-3 py-2 rounded-lg border text-sm ${mobilePanel === panel ? 'border-primary/50 bg-primary/10 text-primary' : 'border-white/10 text-gray-300'}`}
            >
              {panel}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_320px] gap-4">
          <aside
            className={`bg-brand-surface border border-white/10 rounded-xl p-4 space-y-4 ${mobilePanel === 'tools' ? 'block' : 'hidden'} lg:block`}
          >
            <div>
              <p className="text-xs text-primary tracking-[0.2em] uppercase">Projects</p>
              <p className="text-xs text-gray-500 mt-1">
                {user ? user.displayName : 'Sign in to save work'}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={title}
                onChange={(event) => {
                  // Update title
                  setTitle(event.target.value);
                }}
                placeholder="New project title"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  // Create a new project
                  void handleCreateProject();
                }}
                disabled={!title.trim()}
                className="px-3 py-2 rounded-lg bg-primary/20 text-primary text-sm disabled:opacity-40"
              >
                Add
              </button>
            </div>
            <div className="space-y-2 max-h-40 overflow-auto">
              {projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    // Select a project
                    void selectProject(token, project.id);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${activeProjectId === project.id ? 'border-primary/40 bg-primary/10 text-white' : 'border-white/10 text-gray-300'}`}
                >
                  {project.title}
                </button>
              ))}
              {projects.length === 0 && <p className="text-xs text-gray-500">No projects yet.</p>}
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="text-xs text-secondary tracking-[0.2em] uppercase mb-2">Pages</p>
              <div className="flex gap-2 mb-2">
                <input
                  value={pageTitle}
                  onChange={(event) => {
                    // Update page title
                    setPageTitle(event.target.value);
                  }}
                  placeholder="Page title"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    // Create a new page
                    void handleCreatePage();
                  }}
                  disabled={!activeProjectId}
                  className="px-3 py-2 rounded-lg bg-secondary/20 text-secondary text-sm disabled:opacity-40"
                >
                  +
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-auto">
                {pages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => {
                      // Select a page
                      void selectPage(token, page.id);
                      // Clear panel selection
                      setSelectedPanelId(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${activePageId === page.id ? 'border-secondary/40 bg-secondary/10 text-white' : 'border-white/10 text-gray-300'}`}
                  >
                    {page.pageIndex + 1}. {page.title}
                  </button>
                ))}
                {activeProjectId && pages.length === 0 && (
                  <p className="text-xs text-gray-500">No pages yet.</p>
                )}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">Motion (L5)</p>
              <div className="space-y-2 mb-4">
                <label className="block text-xs text-gray-400">
                  FPS: {motionFps}
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={motionFps}
                    onChange={(event) => {
                      setMotionFps(Number(event.target.value));
                    }}
                    className="w-full"
                  />
                </label>
                <label className="block text-xs text-gray-400">
                  Frame duration: {motionDuration}s
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={motionDuration}
                    onChange={(event) => {
                      setMotionDuration(Number(event.target.value));
                    }}
                    className="w-full"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMotionPlaying((prev) => !prev);
                    }}
                    className="flex-1 px-3 py-2 rounded-lg border border-white/10 text-xs"
                  >
                    {motionPlaying ? 'Stop preview' : 'Play preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMotionFrame(0);
                    }}
                    className="px-3 py-2 rounded-lg border border-white/10 text-xs"
                  >
                    Reset
                  </button>
                </div>
                <p className="text-[10px] text-gray-500">
                  Frame {pages.length === 0 ? 0 : motionFrame + 1}/{pages.length} · {motionDuration}
                  s per frame
                </p>
                <SelectField
                  label="Transition"
                  value={motionTransition}
                  options={[
                    { value: 'cut', label: 'Cut' },
                    { value: 'fade', label: 'Fade' },
                    { value: 'slide', label: 'Slide' },
                  ]}
                  onChange={(value) => {
                    // Update transition
                    setMotionTransition(value as 'cut' | 'fade' | 'slide');
                  }}
                />
                <SelectField
                  label="Camera"
                  value={motionCamera}
                  options={[
                    { value: 'static', label: 'Static' },
                    { value: 'zoom-in', label: 'Zoom in' },
                    { value: 'pan-right', label: 'Pan right' },
                  ]}
                  onChange={(value) => {
                    // Update camera
                    setMotionCamera(value as 'static' | 'zoom-in' | 'pan-right');
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    // Create motion video job
                    const manifest = {
                      format: 'mangaverse.motion',
                      version: 1,
                      projectId: activeProject?.id ?? null,
                      title: activeProject?.title ?? '',
                      fps: motionFps,
                      frameDurationSeconds: motionDuration,
                      transition: motionTransition,
                      camera: motionCamera,
                      pages: pages.map((page) => ({
                        id: page.id,
                        title: page.title,
                        pageIndex: page.pageIndex,
                        drawingData: page.drawingData,
                      })),
                    };
                    // Build structured prompt
                    const prompt = JSON.stringify({ workflow: 'ltx-motion-sequence', manifest });
                    setAiProvider('comfyui');
                    setAiKind('video');
                    setAiPrompt(prompt);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-secondary/20 text-secondary text-xs"
                >
                  Prepare video job
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Export motion manifest
                    handleExportMotionManifest();
                  }}
                  disabled={!activeProjectId}
                  className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 disabled:opacity-40"
                >
                  Export motion manifest
                </button>
                <p className="text-[10px] text-gray-500">
                  Preview cycles pages locally. Video render uses ComfyUI/LTX adapter (config-gated,
                  no fake output).
                </p>
              </div>

              <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">Tools</p>
              <div className="grid grid-cols-2 gap-2">
                {TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      // Set active tool
                      setActiveTool(tool.id);
                    }}
                    className={`px-2 py-2 rounded-lg border text-xs ${activeTool === tool.id ? 'border-primary/50 bg-primary/10 text-white' : 'border-white/10 text-gray-300'}`}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                <label className="block text-xs text-gray-400">
                  Color
                  <input
                    type="color"
                    value={strokeColor}
                    onChange={(event) => {
                      // Update color
                      setStrokeColor(event.target.value);
                    }}
                    className="mt-1 w-full h-8 rounded"
                  />
                </label>
                <label className="block text-xs text-gray-400">
                  Size: {strokeSize}px
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={strokeSize}
                    onChange={(event) => {
                      // Update size
                      setStrokeSize(Number(event.target.value));
                    }}
                    className="w-full"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      // Undo
                      handleUndo();
                    }}
                    className="flex-1 px-2 py-2 rounded-lg border border-white/10 text-xs"
                  >
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      // Redo
                      handleRedo();
                    }}
                    className="flex-1 px-2 py-2 rounded-lg border border-white/10 text-xs"
                  >
                    Redo
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    // Reset artwork
                    handleResetArtwork();
                  }}
                  className="mt-2 w-full px-2 py-2 rounded-lg border border-red-500/30 text-red-300 text-xs hover:bg-red-500/10"
                >
                  Reset page artwork
                </button>
              </div>
            </div>

            {activeTool === 'sfx' && (
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">SFX Studio</p>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1">
                    {SFX_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          // Apply SFX preset
                          setSfxText(preset);
                        }}
                        className={`px-2 py-1 rounded border text-[10px] ${sfxText === preset ? 'border-primary text-primary' : 'border-white/10 text-gray-400'}`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    value={sfxText}
                    onChange={(event) => {
                      // Update SFX text
                      setSfxText(event.target.value);
                    }}
                    placeholder="Custom SFX text"
                    className="w-full px-2 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
                  />
                  <SelectField
                    label="Font"
                    value={sfxFont}
                    options={FONT_PRESETS.map((font) => ({
                      value: font,
                      label: font.split(',')[0] ?? font,
                    }))}
                    onChange={(value) => {
                      // Update SFX font
                      setSfxFont(value as (typeof FONT_PRESETS)[number]);
                    }}
                  />
                  <label className="block text-xs text-gray-400">
                    Size: {sfxSize}px
                    <input
                      type="range"
                      min={24}
                      max={140}
                      value={sfxSize}
                      onChange={(event) => {
                        setSfxSize(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-gray-400">
                      Fill
                      <input
                        type="color"
                        value={sfxColor}
                        onChange={(event) => {
                          setSfxColor(event.target.value);
                        }}
                        className="mt-1 w-full h-8 rounded"
                      />
                    </label>
                    <label className="text-xs text-gray-400">
                      Outline
                      <input
                        type="color"
                        value={sfxOutline}
                        onChange={(event) => {
                          setSfxOutline(event.target.value);
                        }}
                        className="mt-1 w-full h-8 rounded"
                      />
                    </label>
                  </div>
                  <label className="block text-xs text-gray-400">
                    Outline width: {sfxOutlineWidth}
                    <input
                      type="range"
                      min={0}
                      max={12}
                      value={sfxOutlineWidth}
                      onChange={(event) => {
                        setSfxOutlineWidth(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs text-gray-400">
                    Rotation: {sfxRotation}°
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      value={sfxRotation}
                      onChange={(event) => {
                        setSfxRotation(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <label className="text-xs text-gray-400 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={sfxShadow}
                      onChange={(event) => {
                        setSfxShadow(event.target.checked);
                      }}
                    />
                    Shadow
                  </label>
                  <p className="text-[10px] text-gray-500">
                    Select SFX tool, then click canvas to stamp. Configurable text, font, color,
                    outline, rotation, shadow.
                  </p>
                </div>
              </div>
            )}

            {(activeTool === 'fx' || activeTool === 'speedline') && (
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">FX Studio</p>
                <div className="space-y-2">
                  <SelectField
                    label="Effect"
                    value={fxType}
                    options={[
                      { value: 'radial-burst', label: 'Radial burst' },
                      { value: 'h-speed', label: 'Horizontal speed' },
                      { value: 'v-speed', label: 'Vertical speed' },
                      { value: 'diagonal', label: 'Diagonal action' },
                      { value: 'halftone', label: 'Halftone' },
                      { value: 'vignette', label: 'Vignette' },
                      { value: 'impact', label: 'Impact flash' },
                    ]}
                    onChange={(value) => {
                      // Update FX type
                      setFxType(value as typeof fxType);
                    }}
                  />
                  <label className="block text-xs text-gray-400">
                    Intensity: {fxIntensity}
                    <input
                      type="range"
                      min={6}
                      max={60}
                      value={fxIntensity}
                      onChange={(event) => {
                        setFxIntensity(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-gray-400">
                      Color
                      <input
                        type="color"
                        value={fxColor}
                        onChange={(event) => {
                          setFxColor(event.target.value);
                        }}
                        className="mt-1 w-full h-8 rounded"
                      />
                    </label>
                    <label className="text-xs text-gray-400">
                      Secondary
                      <input
                        type="color"
                        value={fxSecondary}
                        onChange={(event) => {
                          setFxSecondary(event.target.value);
                        }}
                        className="mt-1 w-full h-8 rounded"
                      />
                    </label>
                  </div>
                  <label className="block text-xs text-gray-400">
                    Line width: {fxWidth}px
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={fxWidth}
                      onChange={(event) => {
                        // Update FX line width
                        setFxWidth(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs text-gray-400">
                    Opacity: {Math.round(fxOpacity * 100)}%
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={Math.round(fxOpacity * 100)}
                      onChange={(event) => {
                        // Update FX opacity
                        setFxOpacity(Number(event.target.value) / 100);
                      }}
                      className="w-full"
                    />
                  </label>
                  <p className="text-[10px] text-gray-500">
                    Select FX tool, then click canvas to apply background/action effects (burst,
                    speed, halftone, vignette, impact). Use layers for non-destructive composition.
                  </p>
                </div>
              </div>
            )}

            {activeTool === 'tone' && (
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">Tone Studio</p>
                <div className="space-y-2">
                  <label className="block text-xs text-gray-400">
                    Dot gap: {toneGap}px
                    <input
                      type="range"
                      min={3}
                      max={16}
                      value={toneGap}
                      onChange={(event) => {
                        // Update tone gap
                        setToneGap(Number(event.target.value));
                      }}
                      className="w-full"
                    />
                  </label>
                  <p className="text-[10px] text-gray-500">
                    Drag on canvas to paint screentone dots. Size controls brush area; gap controls
                    texture density.
                  </p>
                </div>
              </div>
            )}
            <div className="border-t border-white/10 pt-4">
              <p className="text-xs text-primary tracking-[0.2em] uppercase mb-2">
                AI Studio (adapters)
              </p>
              <div className="space-y-2">
                <SelectField
                  label="Provider"
                  value={aiProvider}
                  options={[
                    { value: 'fal', label: 'Fal (image)' },
                    { value: 'replicate', label: 'Replicate (image)' },
                    { value: 'elevenlabs', label: 'ElevenLabs (tts/sfx)' },
                  ]}
                  onChange={(value) => {
                    // Update AI provider
                    setAiProvider(value as 'fal' | 'replicate' | 'elevenlabs');
                  }}
                />
                <SelectField
                  label="Kind"
                  value={aiKind}
                  options={[
                    { value: 'image', label: 'Image' },
                    { value: 'tts', label: 'TTS' },
                    { value: 'sfx', label: 'Audio SFX' },
                  ]}
                  onChange={(value) => {
                    // Update AI kind
                    setAiKind(value as 'image' | 'tts' | 'sfx');
                  }}
                />
                <textarea
                  value={aiPrompt}
                  onChange={(event) => {
                    // Update AI prompt
                    setAiPrompt(event.target.value);
                  }}
                  placeholder="Describe the image / voice / sound effect..."
                  className="w-full min-h-20 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    // Create AI job
                    void handleCreateAiJob();
                  }}
                  disabled={!token || !aiPrompt.trim()}
                  className="w-full px-3 py-2 rounded-lg bg-primary/20 text-primary text-sm disabled:opacity-40"
                >
                  Run AI job
                </button>
                <p className="text-[10px] text-gray-500">
                  Real adapter-backed jobs only. No fake outputs. If keys are missing, job returns
                  not_configured.
                </p>
                <div className="space-y-2 max-h-56 overflow-auto">
                  {aiJobs.slice(0, 5).map((job) => (
                    <div
                      key={job.id}
                      className="rounded border border-white/10 p-2 text-[11px] text-gray-300 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {job.provider}/{job.kind}
                        </span>
                        <span className="text-gray-500">{job.status}</span>
                      </div>
                      {job.error && <p className="text-red-300">{job.error}</p>}
                      {job.resultUrl && !aiAssetUrls[job.id] && (
                        <button
                          type="button"
                          onClick={() => {
                            // Load AI asset preview
                            void handleLoadAiAsset(job.id, job.resultUrl as string);
                          }}
                          className="text-primary underline"
                        >
                          Load preview
                        </button>
                      )}
                      {aiAssetUrls[job.id] && job.kind === 'image' && (
                        <img
                          src={aiAssetUrls[job.id]}
                          alt="AI result"
                          className="w-full rounded border border-white/10"
                        />
                      )}
                      {aiAssetUrls[job.id] && job.kind === 'video' && (
                        <video
                          controls
                          src={aiAssetUrls[job.id]}
                          className="w-full rounded border border-white/10"
                        />
                      )}
                      {aiAssetUrls[job.id] && job.kind !== 'image' && job.kind !== 'video' && (
                        <audio controls src={aiAssetUrls[job.id]} className="w-full" />
                      )}
                      {job.resultUrl && job.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => {
                            // Apply AI image to active layer
                            void handleApplyAiImage(job.resultUrl as string);
                          }}
                          className="text-secondary underline"
                        >
                          Apply to active layer
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          // Refresh AI job
                          void refreshAiJob(token, job.id);
                        }}
                        className="text-gray-400 underline"
                      >
                        Refresh
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          <section
            className={`${mobilePanel === 'canvas' ? 'block' : 'hidden'} lg:block bg-brand-surface border border-white/10 rounded-xl p-3 sm:p-4`}
          >
            <div className="lg:hidden sticky top-2 z-30 mb-3 rounded-xl border border-white/10 bg-brand-surface/95 backdrop-blur p-2">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {TOOLS.map((tool) => (
                  <button
                    key={`mobile-${tool.id}`}
                    type="button"
                    onClick={() => {
                      // Set active tool
                      setActiveTool(tool.id);
                    }}
                    className={`shrink-0 px-3 py-2 rounded-lg border text-xs ${activeTool === tool.id ? 'border-primary/50 bg-primary/10 text-white' : 'border-white/10 text-gray-300'}`}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    // Undo
                    handleUndo();
                  }}
                  className="flex-1 px-3 py-2 rounded-lg border border-white/10 text-xs"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Redo
                    handleRedo();
                  }}
                  className="flex-1 px-3 py-2 rounded-lg border border-white/10 text-xs"
                >
                  Redo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Reset artwork
                    handleResetArtwork();
                  }}
                  className="flex-1 px-3 py-2 rounded-lg border border-red-500/30 text-red-300 text-xs"
                >
                  Reset
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-xs text-gray-500">Manga Canvas</p>
                <h1 className="font-display text-xl font-bold">
                  {activeProject?.title ?? 'Select or create a project'}
                </h1>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span>Zoom</span>
                <input
                  type="range"
                  min={50}
                  max={140}
                  value={zoom}
                  onChange={(event) => {
                    // Update zoom
                    setZoom(Number(event.target.value));
                  }}
                />
                <span>{zoom}%</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  // Add panel
                  void handleAddPanel();
                }}
                disabled={!activePageId}
                className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm disabled:opacity-40"
              >
                Add panel
              </button>
              {PANEL_TEMPLATES.map((template) => (
                <button
                  key={template.label}
                  type="button"
                  onClick={() => {
                    // Apply template
                    void handleApplyTemplate(template);
                  }}
                  disabled={!activePageId}
                  className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 disabled:opacity-40"
                >
                  {template.label}
                </button>
              ))}
              <span className="text-xs text-gray-500 self-center ml-2">
                Tool: <span className="text-white">{activeTool}</span>
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex gap-2 flex-wrap items-center">
                <span className="text-xs text-gray-500">Layers:</span>
                {(['sketch', 'tones', 'ink'] as const).map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      // Select layer
                      setActiveLayer(name);
                    }}
                    className={`px-2 py-1 rounded border text-xs ${activeLayer === name ? 'border-primary text-primary bg-primary/10' : 'border-white/10 text-gray-400'}`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['sketch', 'tones', 'ink'] as const).map((name) => (
                  <div key={`cfg-${name}`} className="rounded border border-white/10 p-2 space-y-1">
                    <label className="text-[10px] text-gray-400 flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={visibleLayers[name]}
                        onChange={(event) => {
                          // Toggle layer visibility
                          setVisibleLayers((prev) => ({ ...prev, [name]: event.target.checked }));
                        }}
                      />
                      {name}
                    </label>
                    <label className="block text-[10px] text-gray-500">
                      {Math.round(layerOpacity[name] * 100)}%
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(layerOpacity[name] * 100)}
                        onChange={(event) => {
                          // Update layer opacity
                          setLayerOpacity((prev) => ({
                            ...prev,
                            [name]: Number(event.target.value) / 100,
                          }));
                        }}
                        className="w-full"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-auto rounded-xl bg-black/20 border border-white/10 p-2 sm:p-4 flex justify-center max-h-[70vh] sm:max-h-none">
              <div
                ref={pageRef}
                className="relative bg-white rounded-sm shadow-2xl"
                style={{ width: `${(720 * zoom) / 100}px`, height: `${(1020 * zoom) / 100}px` }}
                onPointerMove={(event) => {
                  // Drag panel
                  handlePanelPointerMove(event);
                }}
                onPointerUp={() => {
                  // End panel drag
                  void handlePanelPointerUp();
                }}
              >
                <canvas
                  ref={sketchCanvasRef}
                  width={720}
                  height={1020}
                  className="absolute inset-0 w-full h-full touch-none"
                  style={{
                    pointerEvents:
                      activeTool !== 'select' && activeLayer === 'sketch' ? 'auto' : 'none',
                    opacity: visibleLayers.sketch ? 1 : 0,
                    zIndex: activeLayer === 'sketch' ? 10 : 1,
                  }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                  onPointerLeave={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                />
                <canvas
                  ref={tonesCanvasRef}
                  width={720}
                  height={1020}
                  className="absolute inset-0 w-full h-full touch-none"
                  style={{
                    pointerEvents:
                      activeTool !== 'select' && activeLayer === 'tones' ? 'auto' : 'none',
                    opacity: visibleLayers.tones ? 1 : 0,
                    zIndex: activeLayer === 'tones' ? 10 : 2,
                  }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                  onPointerLeave={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                />
                <canvas
                  ref={canvasRef}
                  width={720}
                  height={1020}
                  className="absolute inset-0 w-full h-full touch-none"
                  style={{
                    pointerEvents:
                      activeTool !== 'select' && activeLayer === 'ink' ? 'auto' : 'none',
                    opacity: visibleLayers.ink ? 1 : 0,
                    zIndex: activeLayer === 'ink' ? 10 : 3,
                  }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                  onPointerLeave={() => {
                    // Finish drawing
                    handlePointerUp();
                  }}
                />
                {panels.map((panel) => (
                  <div
                    key={panel.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      // Select panel
                      setSelectedPanelId(panel.id);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        // Select panel
                        setSelectedPanelId(panel.id);
                      }
                    }}
                    onPointerDown={(event) => {
                      // Start panel move
                      handlePanelPointerDown(event, panel.id, 'move');
                    }}
                    onPointerMove={(event) => {
                      // Drag panel
                      handlePanelPointerMove(event);
                    }}
                    onPointerUp={() => {
                      // End panel drag
                      void handlePanelPointerUp();
                    }}
                    className={`absolute border-2 ${selectedPanelId === panel.id ? 'border-primary bg-primary/5' : 'border-black/80 bg-transparent'} rounded-sm p-2 text-left overflow-hidden`}
                    style={{
                      left: `${panel.x}%`,
                      top: `${panel.y}%`,
                      width: `${panel.width}%`,
                      height: `${panel.height}%`,
                      pointerEvents: activeTool === 'select' ? 'auto' : 'none',
                      zIndex: 20,
                    }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wide text-gray-700 bg-white/70 inline-block px-1">
                      Panel {panel.order + 1}
                    </p>
                    {panel.prompt && (
                      <p className="text-[11px] mt-1 line-clamp-3 text-gray-800 bg-white/60">
                        {panel.prompt}
                      </p>
                    )}
                    {panel.dialogue && (
                      <p className="text-[10px] mt-2 italic text-gray-700 line-clamp-2 bg-white/70">
                        “{panel.dialogue}”
                      </p>
                    )}
                    {selectedPanelId === panel.id && activeTool === 'select' && (
                      <div
                        role="presentation"
                        onPointerDown={(event) => {
                          // Start panel resize
                          handlePanelPointerDown(event, panel.id, 'resize');
                        }}
                        className="absolute right-1 bottom-1 w-4 h-4 bg-primary/80 rounded-sm cursor-se-resize"
                      />
                    )}
                  </div>
                ))}
                {!activePageId && (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm pointer-events-none">
                    Create/select a page to start drawing your story
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside
            className={`${mobilePanel === 'inspector' ? 'block' : 'hidden'} lg:block bg-brand-surface border border-white/10 rounded-xl p-4 space-y-4`}
          >
            <div>
              <p className="text-xs text-primary tracking-[0.2em] uppercase">Panel Editor</p>
              <p className="text-xs text-gray-500 mt-1">Prompt, dialogue, and layout.</p>
            </div>
            {selectedPanel ? (
              <>
                <label className="block">
                  <span className="text-xs text-gray-400">Prompt / scene</span>
                  <textarea
                    value={prompt}
                    onChange={(event) => {
                      // Update prompt
                      setPrompt(event.target.value);
                    }}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm min-h-24"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-gray-400">Dialogue / bubble text</span>
                  <textarea
                    value={dialogue}
                    onChange={(event) => {
                      // Update dialogue
                      setDialogue(event.target.value);
                    }}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm min-h-20"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-gray-400">
                    X
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={panelX}
                      onChange={(event) => {
                        setPanelX(Number(event.target.value));
                      }}
                      className="mt-1 w-full px-2 py-1 rounded bg-black/20 border border-white/10 text-sm"
                    />
                  </label>
                  <label className="text-xs text-gray-400">
                    Y
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={panelY}
                      onChange={(event) => {
                        setPanelY(Number(event.target.value));
                      }}
                      className="mt-1 w-full px-2 py-1 rounded bg-black/20 border border-white/10 text-sm"
                    />
                  </label>
                  <label className="text-xs text-gray-400">
                    W
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={panelW}
                      onChange={(event) => {
                        setPanelW(Number(event.target.value));
                      }}
                      className="mt-1 w-full px-2 py-1 rounded bg-black/20 border border-white/10 text-sm"
                    />
                  </label>
                  <label className="text-xs text-gray-400">
                    H
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={panelH}
                      onChange={(event) => {
                        setPanelH(Number(event.target.value));
                      }}
                      className="mt-1 w-full px-2 py-1 rounded bg-black/20 border border-white/10 text-sm"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleSaveLayout();
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300"
                >
                  Save layout
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      // Save panel
                      void handleSavePanel();
                    }}
                    className="flex-1 px-3 py-2 rounded-lg bg-primary/20 text-primary text-sm"
                  >
                    Save panel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      // Delete panel
                      void handleDeletePanel();
                    }}
                    className="px-3 py-2 rounded-lg bg-red-500/10 text-red-300 text-sm"
                  >
                    Delete
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-500">Select a panel on the canvas to edit it.</p>
            )}

            <div className="border-t border-white/10 pt-4 space-y-2">
              <p className="text-xs text-secondary tracking-[0.2em] uppercase">Studio Status</p>
              <p className="text-xs text-gray-400">
                Evolution signals: <span className="text-white">{signals.length}</span> (session +
                {evolutionCount})
              </p>
              <p className="text-xs text-gray-400">
                Provenance:{' '}
                <span className="text-secondary">{activeProject?.provenanceStatus ?? 'local'}</span>
              </p>
              {activeProject?.contentHash && (
                <p className="text-[10px] text-gray-600 break-all">{activeProject.contentHash}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  // Hash provenance locally
                  void hashProvenance(token);
                }}
                disabled={!activeProjectId}
                className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 disabled:opacity-40"
              >
                Hash provenance (local)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleCreateAnchor('algorand');
                  }}
                  disabled={!activeProjectId || !token}
                  className="px-2 py-2 rounded-lg border border-white/10 text-[11px] text-gray-300 disabled:opacity-40"
                >
                  Anchor (Algorand)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleCreateAnchor('hedera');
                  }}
                  disabled={!activeProjectId || !token}
                  className="px-2 py-2 rounded-lg border border-white/10 text-[11px] text-gray-300 disabled:opacity-40"
                >
                  Anchor (Hedera)
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleLoadAnchors();
                }}
                disabled={!token}
                className="w-full px-2 py-2 rounded-lg border border-white/10 text-[11px] text-gray-400 disabled:opacity-40"
              >
                Refresh anchors
              </button>
              {anchors.slice(0, 3).map((anchor) => (
                <div
                  key={anchor.id}
                  className="text-[10px] text-gray-500 border border-white/10 rounded p-2 space-y-1"
                >
                  <p>
                    {anchor.chain} · {anchor.status}
                  </p>
                  {anchor.txId && <p className="break-all">tx: {anchor.txId}</p>}
                  {anchor.error && <p className="text-red-300">{anchor.error}</p>}
                  {anchor.txId && anchor.status !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => {
                        // Verify anchor
                        void handleVerifyAnchor(anchor.id);
                      }}
                      className="px-2 py-1 rounded border border-white/10 text-[10px]"
                    >
                      Verify on-chain
                    </button>
                  )}
                  {anchor.status !== 'anchored' && (
                    <div className="flex gap-1">
                      <input
                        value={anchorTxInputs[anchor.id] ?? ''}
                        onChange={(event) => {
                          // Update tx input
                          setAnchorTxInputs((prev) => ({
                            ...prev,
                            [anchor.id]: event.target.value,
                          }));
                        }}
                        placeholder="Paste wallet tx id"
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-black/20 border border-white/10 text-[10px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          // Confirm anchor
                          void handleConfirmAnchor(anchor.id);
                        }}
                        className="px-2 py-1 rounded border border-white/10 text-[10px]"
                      >
                        Confirm
                      </button>
                    </div>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  // Render PNG
                  handleRenderPng();
                }}
                disabled={!activeProjectId}
                className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 disabled:opacity-40"
              >
                Render PNG (page)
              </button>
              <button
                type="button"
                onClick={() => {
                  // Export MVX
                  void handleExportMvx();
                }}
                disabled={!activeProjectId}
                className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 disabled:opacity-40"
              >
                Export .mvx (native)
              </button>
              <label className="block w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 text-center cursor-pointer">
                Import .mvx
                <input
                  type="file"
                  accept=".mvx,application/json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      // Import MVX
                      void handleImportMvx(file);
                    }
                  }}
                />
              </label>
              {activeProjectId && (
                <Link
                  to={`/reader/${activeProjectId}`}
                  className="block w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 text-center"
                >
                  Open Reader / Preview
                </Link>
              )}
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="text-xs text-gray-500">
                Tools: pencil/brush/eraser, line/rect/ellipse stencils, bubble stamp, undo/redo,
                panel templates, prompt/dialogue editing. AI/blockchain remain adapter-backed.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
