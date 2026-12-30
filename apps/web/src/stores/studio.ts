import { create } from 'zustand';

/**
 * Tools exposed by the studio tool rail.
 */
export type StudioTool =
  | 'select'
  | 'pencil'
  | 'brush'
  | 'eraser'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'bubble'
  | 'tone'
  | 'speedline'
  | 'fx'
  | 'sfx'
  | 'panels';

/**
 * Shape of the studio workspace store.
 */
interface StudioState {
  /** Currently selected tool in the rail. */
  activeTool: StudioTool;
  /** Number of evolution cycles the studio has recorded this session. */
  evolutionCycles: number;
  /** Active stroke color. */
  strokeColor: string;
  /** Active stroke size. */
  strokeSize: number;
  /**
   * Selects a tool in the studio rail.
   *
   * @param tool - The tool to activate.
   */
  setActiveTool: (tool: StudioTool) => void;
  /** Records one evolution cycle as the studio learns from feedback. */
  recordEvolution: () => void;
  /**
   * Sets stroke color.
   *
   * @param color - Color value.
   */
  setStrokeColor: (color: string) => void;
  /**
   * Sets stroke size.
   *
   * @param size - Size value.
   */
  setStrokeSize: (size: number) => void;
}

/**
 * Zustand store backing the evolving art studio workspace.
 */
export const useStudioStore = create<StudioState>((set) => ({
  activeTool: 'select',
  evolutionCycles: 0,
  strokeColor: '#111111',
  strokeSize: 3,
  // Set the active tool
  setActiveTool: (tool: StudioTool) => {
    // Update active tool
    set({ activeTool: tool });
  },
  // Record an evolution cycle
  recordEvolution: () => {
    // Increment evolution cycles
    set((state) => ({ evolutionCycles: state.evolutionCycles + 1 }));
  },
  // Set stroke color
  setStrokeColor: (color: string) => {
    // Update stroke color
    set({ strokeColor: color });
  },
  // Set stroke size
  setStrokeSize: (size: number) => {
    // Update stroke size
    set({ strokeSize: size });
  },
}));
