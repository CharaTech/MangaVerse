import { create } from 'zustand';

/**
 * Tools exposed by the studio tool rail.
 */
type StudioTool = 'prompt' | 'brush' | 'panels' | 'animate';

/**
 * Shape of the studio workspace store.
 */
interface StudioState {
  /** Currently selected tool in the rail. */
  activeTool: StudioTool;
  /** Number of evolution cycles the studio has recorded this session. */
  evolutionCycles: number;
  /**
   * Selects a tool in the studio rail.
   *
   * @param tool - The tool to activate.
   */
  setActiveTool: (tool: StudioTool) => void;
  /** Records one evolution cycle as the studio learns from feedback. */
  recordEvolution: () => void;
}

/**
 * Zustand store backing the evolving art studio workspace.
 */
export const useStudioStore = create<StudioState>((set) => ({
  // The prompt tool is the default entry point into creation
  activeTool: 'prompt',
  evolutionCycles: 0,
  setActiveTool: (tool: StudioTool) => set({ activeTool: tool }),
  recordEvolution: () => set((state) => ({ evolutionCycles: state.evolutionCycles + 1 })),
}));
