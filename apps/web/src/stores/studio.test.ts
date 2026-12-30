import { beforeEach, describe, expect, it } from 'vitest';

import { useStudioStore } from './studio';

describe('useStudioStore', () => {
  beforeEach(() => {
    // Reset the workspace to its initial state before each case
    useStudioStore.setState({ activeTool: 'select', evolutionCycles: 0 });
  });

  it('defaults to the select tool with zero evolution cycles', () => {
    const { activeTool, evolutionCycles } = useStudioStore.getState();
    expect(activeTool).toBe('select');
    expect(evolutionCycles).toBe(0);
  });

  it('selects a different tool', () => {
    // Pick the panels tool from the rail
    useStudioStore.getState().setActiveTool('panels');
    expect(useStudioStore.getState().activeTool).toBe('panels');
  });

  it('increments evolution cycles as the studio learns', () => {
    // Record two evolution cycles
    useStudioStore.getState().recordEvolution();
    useStudioStore.getState().recordEvolution();
    expect(useStudioStore.getState().evolutionCycles).toBe(2);
  });
});
