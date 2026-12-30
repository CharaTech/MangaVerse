import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

import type {
  EvolutionSignalRecord,
  PageRecord,
  PanelRecord,
  ProjectRecord,
} from './project-store.js';

/** Project row shape from SQLite. */
interface ProjectRow {
  id: string;
  owner_id: string;
  title: string;
  premise: string;
  style: string;
  content_hash: string | null;
  provenance_status: string;
  chain_id: string | null;
  token_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Signal row shape from SQLite. */
interface SignalRow {
  id: string;
  project_id: string;
  kind: string;
  note: string;
  created_at: string;
}

/** Page row shape from SQLite. */
interface PageRow {
  id: string;
  project_id: string;
  page_index: number;
  title: string;
  drawing_data: string | null;
  created_at: string;
}

/** Panel row shape from SQLite. */
interface PanelRow {
  id: string;
  page_id: string;
  panel_order: number;
  x: number;
  y: number;
  width: number;
  height: number;
  prompt: string;
  dialogue: string;
  created_at: string;
}

/**
 * Maps a page row to a record.
 *
 * @param row - Database row.
 * @returns The page record.
 */
function mapPage(row: PageRow): PageRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    pageIndex: Number(row.page_index),
    title: row.title,
    drawingData: row.drawing_data ?? null,
    createdAt: row.created_at,
  };
}

/**
 * Maps a panel row to a record.
 *
 * @param row - Database row.
 * @returns The panel record.
 */
function mapPanel(row: PanelRow): PanelRecord {
  return {
    id: row.id,
    pageId: row.page_id,
    order: Number(row.panel_order),
    x: Number(row.x),
    y: Number(row.y),
    width: Number(row.width),
    height: Number(row.height),
    prompt: row.prompt,
    dialogue: row.dialogue ?? '',
    createdAt: row.created_at,
  };
}

/**
 * Maps a project row to a record.
 *
 * @param row - Database row.
 * @returns The project record.
 */
function mapProject(row: ProjectRow): ProjectRecord {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    premise: row.premise,
    style: row.style,
    contentHash: row.content_hash,
    provenanceStatus: row.provenance_status as ProjectRecord['provenanceStatus'],
    chainId: row.chain_id,
    tokenId: row.token_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Maps a signal row to a record.
 *
 * @param row - Database row.
 * @returns The signal record.
 */
function mapSignal(row: SignalRow): EvolutionSignalRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    note: row.note,
    createdAt: row.created_at,
  };
}

/**
 * SQLite-backed project store for persistent P0 studio data.
 */
export class SqliteProjectStore {
  /** Database connection. */
  private readonly database: DatabaseSync;

  /**
   * Creates the store.
   *
   * @param database - Initialized SQLite database.
   */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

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
    // Insert the project row
    this.database
      .prepare(
        `INSERT INTO projects (id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        project.id,
        project.ownerId,
        project.title,
        project.premise,
        project.style,
        project.contentHash,
        project.provenanceStatus,
        project.chainId,
        project.tokenId,
        project.createdAt,
        project.updatedAt
      );
    return project;
  }

  /**
   * Lists projects owned by a user, newest first.
   *
   * @param ownerId - Owner user id.
   * @returns The owner's projects.
   */
  listByOwner(ownerId: string): ProjectRecord[] {
    // Query projects for the owner ordered by most recently updated
    const rows = this.database
      .prepare(
        `SELECT id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at
         FROM projects WHERE owner_id = ? ORDER BY updated_at DESC`
      )
      .all(ownerId) as unknown as ProjectRow[];
    return rows.map(mapProject);
  }

  /**
   * Finds a project by id.
   *
   * @param projectId - Project id.
   * @returns The project, or null.
   */
  findById(projectId: string): ProjectRecord | null {
    // Query the project by id
    const row = this.database
      .prepare(
        `SELECT id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at
         FROM projects WHERE id = ?`
      )
      .get(projectId) as unknown as ProjectRow | undefined;
    return row ? mapProject(row) : null;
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
    const project = this.findById(input.projectId);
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
    // Insert the signal row
    this.database
      .prepare(
        'INSERT INTO evolution_signals (id, project_id, kind, note, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(signal.id, signal.projectId, signal.kind, signal.note, signal.createdAt);
    // Touch the project update timestamp
    this.database
      .prepare('UPDATE projects SET updated_at = ? WHERE id = ?')
      .run(signal.createdAt, signal.projectId);
    return signal;
  }

  /**
   * Lists evolution signals for a project, newest first.
   *
   * @param projectId - Project id.
   * @returns The project's evolution signals.
   */
  listSignals(projectId: string): EvolutionSignalRecord[] {
    // Query signals for the project ordered newest first
    const rows = this.database
      .prepare(
        'SELECT id, project_id, kind, note, created_at FROM evolution_signals WHERE project_id = ? ORDER BY created_at DESC'
      )
      .all(projectId) as unknown as SignalRow[];
    return rows.map(mapSignal);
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
      provenanceStatus: ProjectRecord['provenanceStatus'];
      chainId: string | null;
      tokenId: string | null;
    }
  ): ProjectRecord | null {
    // Resolve the project
    const project = this.findById(projectId);
    if (!project) {
      return null;
    }
    // Update provenance metadata
    const updatedAt = new Date().toISOString();
    // Persist provenance fields
    this.database
      .prepare(
        `UPDATE projects
         SET content_hash = ?, provenance_status = ?, chain_id = ?, token_id = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        provenance.contentHash,
        provenance.provenanceStatus,
        provenance.chainId,
        provenance.tokenId,
        updatedAt,
        projectId
      );
    return this.findById(projectId);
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
    // Find existing project
    const existing = this.findById(projectId);
    if (!existing) {
      return null;
    }
    // Merge patch
    const next: ProjectRecord = { ...existing, ...input, updatedAt: new Date().toISOString() };
    // Persist update
    this.database
      .prepare(
        `UPDATE projects
         SET title = ?, premise = ?, style = ?, content_hash = ?, provenance_status = ?, chain_id = ?, token_id = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        next.title,
        next.premise,
        next.style,
        next.contentHash,
        next.provenanceStatus,
        next.chainId,
        next.tokenId,
        next.updatedAt,
        next.id
      );
    return next;
  }

  /**
   * Creates a page in a project.
   *
   * @param input - Page fields.
   * @param input.projectId - Project id.
   * @param input.title - Page title.
   * @returns The created page or null.
   */
  createPage(input: { projectId: string; title: string }): PageRecord | null {
    // Resolve the target project
    const project = this.findById(input.projectId);
    if (!project) {
      return null;
    }
    // Compute page index
    const countRow = this.database
      .prepare('SELECT COUNT(*) as count FROM pages WHERE project_id = ?')
      .get(input.projectId) as { count: number };
    const page: PageRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      pageIndex: Number(countRow.count ?? 0),
      title: input.title.trim(),
      drawingData: null,
      createdAt: new Date().toISOString(),
    };
    // Insert the page row
    this.database
      .prepare(
        'INSERT INTO pages (id, project_id, page_index, title, drawing_data, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(page.id, page.projectId, page.pageIndex, page.title, page.drawingData, page.createdAt);
    return page;
  }

  /**
   * Lists pages for a project.
   *
   * @param projectId - Project id.
   * @returns The pages.
   */
  listPages(projectId: string): PageRecord[] {
    // Query pages ordered by index
    const rows = this.database
      .prepare(
        'SELECT id, project_id, page_index, title, drawing_data, created_at FROM pages WHERE project_id = ? ORDER BY page_index ASC'
      )
      .all(projectId) as unknown as PageRow[];
    return rows.map(mapPage);
  }

  /**
   * Finds a page by id.
   *
   * @param pageId - Page id.
   * @returns The page or null.
   */
  findPageById(pageId: string): PageRecord | null {
    // Query the page row
    const row = this.database
      .prepare(
        'SELECT id, project_id, page_index, title, drawing_data, created_at FROM pages WHERE id = ?'
      )
      .get(pageId) as unknown as PageRow | undefined;
    return row ? mapPage(row) : null;
  }

  /**
   * Updates a page drawing.
   *
   * @param pageId - Page id.
   * @param drawingData - Drawing data URL.
   * @returns Updated page or null.
   */
  updatePageDrawing(pageId: string, drawingData: string | null): PageRecord | null {
    // Resolve page
    const page = this.findPageById(pageId);
    if (!page) {
      return null;
    }
    // Persist drawing data
    this.database
      .prepare('UPDATE pages SET drawing_data = ? WHERE id = ?')
      .run(drawingData, pageId);
    return this.findPageById(pageId);
  }

  /**
   * Creates a panel on a page.
   *
   * @param input - Panel fields.
   * @param input.pageId - Page id.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   * @param input.x
   * @param input.y
   * @param input.width
   * @param input.height
   * @returns The created panel or null.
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
    // Resolve the page
    const page = this.findPageById(input.pageId);
    if (!page) {
      return null;
    }
    // Compute panel order
    const countRow = this.database
      .prepare('SELECT COUNT(*) as count FROM panels WHERE page_id = ?')
      .get(input.pageId) as { count: number };
    // Perform action
    const order = Number(countRow.count ?? 0);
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
    // Insert the panel row
    this.database
      .prepare(
        'INSERT INTO panels (id, page_id, panel_order, x, y, width, height, prompt, dialogue, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        panel.id,
        panel.pageId,
        panel.order,
        panel.x,
        panel.y,
        panel.width,
        panel.height,
        panel.prompt,
        panel.dialogue,
        panel.createdAt
      );
    return panel;
  }

  /**
   * Updates a panel.
   *
   * @param panelId - Panel id.
   * @param input - Fields to update.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   * @param input.x - X.
   * @param input.y - Y.
   * @param input.width - Width.
   * @param input.height - Height.
   * @returns Updated panel or null.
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
    // Resolve existing panel
    const row = this.database
      .prepare(
        'SELECT id, page_id, panel_order, x, y, width, height, prompt, dialogue, created_at FROM panels WHERE id = ?'
      )
      .get(panelId) as unknown as PanelRow | undefined;
    if (!row) {
      return null;
    }
    // Perform action
    const current = mapPanel(row);
    const updated: PanelRecord = {
      ...current,
      prompt: input.prompt !== undefined ? input.prompt.trim() : current.prompt,
      dialogue: input.dialogue !== undefined ? input.dialogue.trim() : current.dialogue,
      x: input.x ?? current.x,
      y: input.y ?? current.y,
      width: input.width ?? current.width,
      height: input.height ?? current.height,
    };
    // Persist panel updates
    this.database
      .prepare(
        'UPDATE panels SET prompt = ?, dialogue = ?, x = ?, y = ?, width = ?, height = ? WHERE id = ?'
      )
      .run(
        updated.prompt,
        updated.dialogue,
        updated.x,
        updated.y,
        updated.width,
        updated.height,
        panelId
      );
    return updated;
  }

  /**
   * Deletes a panel.
   *
   * @param panelId - Panel id.
   * @returns True when deleted.
   */
  deletePanel(panelId: string): boolean {
    // Delete the panel row
    const runResult = this.database.prepare('DELETE FROM panels WHERE id = ?').run(panelId);
    return Number(runResult.changes) > 0;
  }

  /**
   * Lists panels for a page.
   *
   * @param pageId - Page id.
   * @returns The panels.
   */
  listPanels(pageId: string): PanelRecord[] {
    // Query panels ordered by panel_order
    const rows = this.database
      .prepare(
        'SELECT id, page_id, panel_order, x, y, width, height, prompt, dialogue, created_at FROM panels WHERE page_id = ? ORDER BY panel_order ASC'
      )
      .all(pageId) as unknown as PanelRow[];
    return rows.map(mapPanel);
  }
}
