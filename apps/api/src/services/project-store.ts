import { randomUUID } from 'node:crypto';

/** Provenance lifecycle status for a project. */
export type ProvenanceStatus = 'local' | 'hashed' | 'anchored' | 'minted';

/** A studio project owned by a creator. */
export interface ProjectRecord {
  /** Stable unique identifier. */
  id: string;
  /** Owner user id. */
  ownerId: string;
  /** Project title. */
  title: string;
  /** Short premise or prompt. */
  premise: string;
  /** Visual/style direction. */
  style: string;
  /** Content hash for provenance, when computed. */
  contentHash: string | null;
  /** Provenance lifecycle status. */
  provenanceStatus: ProvenanceStatus;
  /** Target chain id, when anchored/minted. */
  chainId: string | null;
  /** On-chain token id, when minted. */
  tokenId: string | null;
  /** ISO creation timestamp. */
  createdAt: string;
  /** ISO last-update timestamp. */
  updatedAt: string;
}

/** An evolution signal recorded against a project. */
export interface EvolutionSignalRecord {
  /** Stable unique identifier. */
  id: string;
  /** Project id this signal belongs to. */
  projectId: string;
  /** Signal kind (e.g. prompt, layout, feedback). */
  kind: string;
  /** Human-readable note. */
  note: string;
  /** ISO creation timestamp. */
  createdAt: string;
}

/** A manga page within a project. */
export interface PageRecord {
  /** Stable unique identifier. */
  id: string;
  /** Project id this page belongs to. */
  projectId: string;
  /** Zero-based page index. */
  pageIndex: number;
  /** Page title. */
  title: string;
  /** Serialized drawing data (data URL). */
  drawingData: string | null;
  /** ISO creation timestamp. */
  createdAt: string;
}

/** A panel within a page. */
export interface PanelRecord {
  /** Stable unique identifier. */
  id: string;
  /** Page id this panel belongs to. */
  pageId: string;
  /** Panel ordering within the page. */
  order: number;
  /** X position (0-100 percentage space). */
  x: number;
  /** Y position (0-100 percentage space). */
  y: number;
  /** Width (0-100 percentage space). */
  width: number;
  /** Height (0-100 percentage space). */
  height: number;
  /** Prompt/notes for this panel. */
  prompt: string;
  /** Dialogue text for this panel. */
  dialogue: string;
  /** ISO creation timestamp. */
  createdAt: string;
}

/**
 * In-memory project store for the P0 studio foundation.
 * Replace with a Prisma/Postgres repository when persistence lands.
 */
export class InMemoryProjectStore {
  /** Projects indexed by id. */
  private readonly projectsById = new Map<string, ProjectRecord>();

  /** Evolution signals indexed by project id. */
  private readonly signalsByProjectId = new Map<string, EvolutionSignalRecord[]>();

  /** Pages indexed by project id. */
  private readonly pagesByProjectId = new Map<string, PageRecord[]>();

  /** Panels indexed by page id. */
  private readonly panelsByPageId = new Map<string, PanelRecord[]>();

  /**
   * Creates a new project for an owner.
   *
   * @param input - Project creation fields.
   * @param input.ownerId - Owner user id.
   * @param input.title - Project title.
   * @param input.premise - Short premise.
   * @param input.style - Style direction.
   * @returns The created project.
   */
  create(input: { ownerId: string; title: string; premise: string; style: string }): ProjectRecord {
    // Build the project record with generated identity and timestamps
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: randomUUID(),
      ownerId: input.ownerId,
      title: input.title.trim(),
      premise: input.premise.trim(),
      style: input.style.trim(),
      contentHash: null,
      provenanceStatus: 'local',
      chainId: null,
      tokenId: null,
      createdAt: now,
      updatedAt: now,
    };
    // Store the project by its id
    this.projectsById.set(project.id, project);
    // Initialize an empty evolution signal list for the project
    this.signalsByProjectId.set(project.id, []);
    return project;
  }

  /**
   * Lists projects owned by a user, newest first.
   *
   * @param ownerId - Owner user id.
   * @returns The owner's projects.
   */
  listByOwner(ownerId: string): ProjectRecord[] {
    // Collect and sort projects belonging to the owner
    return [...this.projectsById.values()]
      .filter((project) => project.ownerId === ownerId)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  /**
   * Finds a project by id.
   *
   * @param projectId - Project id.
   * @returns The project, or null.
   */
  findById(projectId: string): ProjectRecord | null {
    return this.projectsById.get(projectId) ?? null;
  }

  /**
   * Appends an evolution signal to a project.
   *
   * @param input - Signal fields.
   * @param input.projectId - Project id.
   * @param input.kind - Signal kind.
   * @param input.note - Human-readable note.
   * @returns The created signal, or null when the project does not exist.
   */
  addSignal(input: {
    projectId: string;
    kind: string;
    note: string;
  }): EvolutionSignalRecord | null {
    // Resolve the target project before recording the signal
    const project = this.projectsById.get(input.projectId);
    if (!project) {
      return null;
    }
    // Build the signal record
    const signal: EvolutionSignalRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      kind: input.kind.trim(),
      note: input.note.trim(),
      createdAt: new Date().toISOString(),
    };
    // Append the signal to the project's evolution history
    const signals = this.signalsByProjectId.get(input.projectId) ?? [];
    // Record the new signal in memory
    signals.push(signal);
    // Persist the updated signal list for the project
    this.signalsByProjectId.set(input.projectId, signals);
    // Touch the project update timestamp
    project.updatedAt = signal.createdAt;
    // Persist the updated project record
    this.projectsById.set(project.id, project);
    return signal;
  }

  /**
   * Lists evolution signals for a project, newest first.
   *
   * @param projectId - Project id.
   * @returns The project's evolution signals.
   */
  listSignals(projectId: string): EvolutionSignalRecord[] {
    // Return a newest-first copy of the signal list
    const signals = this.signalsByProjectId.get(projectId) ?? [];
    return [...signals].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  /**
   * Updates a project.
   *
   * @param projectId - Project id.
   * @param input - Fields to update.
   * @returns Updated project or null.
   */
  update(
    projectId: string,
    input: Partial<
      Pick<
        ProjectRecord,
        'contentHash' | 'provenanceStatus' | 'chainId' | 'tokenId' | 'title' | 'premise' | 'style'
      >
    >
  ): ProjectRecord | null {
    // Resolve project
    const project = this.projectsById.get(projectId);
    if (!project) {
      return null;
    }
    // Merge patch
    const next: ProjectRecord = { ...project, ...input, updatedAt: new Date().toISOString() };
    // Store updated project
    this.projectsById.set(projectId, next);
    return next;
  }

  /**
   * Updates a project's provenance metadata.
   *
   * @param projectId - Project id.
   * @param provenance - Provenance fields to set.
   * @param provenance.contentHash
   * @param provenance.provenanceStatus
   * @param provenance.chainId
   * @param provenance.tokenId
   * @returns The updated project, or null.
   */
  setProvenance(
    projectId: string,
    provenance: {
      contentHash: string | null;
      provenanceStatus: ProvenanceStatus;
      chainId: string | null;
      tokenId: string | null;
    }
  ): ProjectRecord | null {
    // Resolve the project
    const project = this.projectsById.get(projectId);
    if (!project) {
      return null;
    }
    // Apply provenance metadata
    project.contentHash = provenance.contentHash;
    project.provenanceStatus = provenance.provenanceStatus;
    project.chainId = provenance.chainId;
    project.tokenId = provenance.tokenId;
    project.updatedAt = new Date().toISOString();
    // Persist the updated project record
    this.projectsById.set(project.id, project);
    return project;
  }

  /**
   * Creates a page in a project.
   *
   * @param input - Page fields.
   * @param input.projectId - Project id.
   * @param input.title - Page title.
   * @returns The created page, or null if project missing.
   */
  createPage(input: { projectId: string; title: string }): PageRecord | null {
    // Resolve the target project
    const project = this.projectsById.get(input.projectId);
    if (!project) {
      return null;
    }
    // Build the page record
    const pages = this.pagesByProjectId.get(input.projectId) ?? [];
    const page: PageRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      pageIndex: pages.length,
      title: input.title.trim(),
      drawingData: null,
      createdAt: new Date().toISOString(),
    };
    // Store the page
    pages.push(page);
    // Index pages by project
    this.pagesByProjectId.set(input.projectId, pages);
    // Initialize panel list for the page
    this.panelsByPageId.set(page.id, []);
    return page;
  }

  /**
   * Lists pages for a project.
   *
   * @param projectId - Project id.
   * @returns The pages.
   */
  listPages(projectId: string): PageRecord[] {
    // Return pages in index order
    const pages = this.pagesByProjectId.get(projectId) ?? [];
    return [...pages].sort((left, right) => left.pageIndex - right.pageIndex);
  }

  /**
   * Updates a page drawing.
   *
   * @param pageId - Page id.
   * @param drawingData - Drawing data URL.
   * @returns Updated page or null.
   */
  updatePageDrawing(pageId: string, drawingData: string | null): PageRecord | null {
    // Find the page
    for (const [projectId, pages] of this.pagesByProjectId.entries()) {
      const index = pages.findIndex((candidate) => candidate.id === pageId);
      if (index >= 0) {
        const current = pages[index];
        if (!current) {
          return null;
        }
        // Update drawing data
        const updated: PageRecord = { ...current, drawingData };
        pages[index] = updated;
        // Perform action
        this.pagesByProjectId.set(projectId, pages);
        return updated;
      }
    }
    return null;
  }

  /**
   * Finds a page by id.
   *
   * @param pageId - Page id.
   * @returns The page or null.
   */
  findPageById(pageId: string): PageRecord | null {
    // Scan pages across projects
    for (const pages of this.pagesByProjectId.values()) {
      const page = pages.find((candidate) => candidate.id === pageId);
      if (page) {
        return page;
      }
    }
    return null;
  }

  /**
   * Creates a panel on a page.
   *
   * @param input - Panel fields.
   * @param input.pageId - Page id.
   * @param input.prompt - Panel prompt.
   * @param input.dialogue - Panel dialogue.
   * @param input.x
   * @param input.y
   * @param input.width
   * @param input.height
   * @returns The created panel, or null.
   */
  createPanel(input: {
    pageId: string;
    prompt: string;
    dialogue?: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  }): PanelRecord | null {
    // Resolve the page by scanning projects
    const page = this.findPageById(input.pageId);
    if (!page) {
      return null;
    }
    // Build the panel record with a default layout slot
    const panels = this.panelsByPageId.get(input.pageId) ?? [];
    const order = panels.length;
    const panel: PanelRecord = {
      id: randomUUID(),
      pageId: input.pageId,
      order,
      x: input.x ?? (order % 2) * 50,
      y: input.y ?? Math.floor(order / 2) * 50,
      width: input.width ?? 50,
      height: input.height ?? 50,
      prompt: input.prompt.trim(),
      dialogue: (input.dialogue ?? '').trim(),
      createdAt: new Date().toISOString(),
    };
    // Store the panel
    panels.push(panel);
    // Index panels by page
    this.panelsByPageId.set(input.pageId, panels);
    return panel;
  }

  /**
   * Updates a panel.
   *
   * @param panelId - Panel id.
   * @param input - Fields to update.
   * @param input.prompt - Prompt text.
   * @param input.dialogue - Dialogue text.
   * @param input.x - X position.
   * @param input.y - Y position.
   * @param input.width - Width.
   * @param input.height - Height.
   * @returns The updated panel or null.
   */
  updatePanel(
    panelId: string,
    input: {
      prompt?: string;
      dialogue?: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
    }
  ): PanelRecord | null {
    // Find the panel across pages
    for (const [pageId, panels] of this.panelsByPageId.entries()) {
      const index = panels.findIndex((candidate) => candidate.id === panelId);
      if (index >= 0) {
        const current = panels[index];
        if (!current) {
          return null;
        }
        // Merge updates into the panel
        const updated: PanelRecord = {
          ...current,
          prompt: input.prompt !== undefined ? input.prompt.trim() : current.prompt,
          dialogue: input.dialogue !== undefined ? input.dialogue.trim() : current.dialogue,
          x: input.x ?? current.x,
          y: input.y ?? current.y,
          width: input.width ?? current.width,
          height: input.height ?? current.height,
        };
        panels[index] = updated;
        // Persist updated panel list
        this.panelsByPageId.set(pageId, panels);
        return updated;
      }
    }
    return null;
  }

  /**
   * Deletes a panel.
   *
   * @param panelId - Panel id.
   * @returns True when deleted.
   */
  deletePanel(panelId: string): boolean {
    // Find and remove the panel
    for (const [pageId, panels] of this.panelsByPageId.entries()) {
      const index = panels.findIndex((candidate) => candidate.id === panelId);
      if (index >= 0) {
        // Remove the panel from the list
        panels.splice(index, 1);
        // Persist remaining panels
        this.panelsByPageId.set(pageId, panels);
        return true;
      }
    }
    return false;
  }

  /**
   * Lists panels for a page.
   *
   * @param pageId - Page id.
   * @returns The panels.
   */
  listPanels(pageId: string): PanelRecord[] {
    // Return panels in order
    const panels = this.panelsByPageId.get(pageId) ?? [];
    return [...panels].sort((left, right) => left.order - right.order);
  }
}
