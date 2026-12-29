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

/**
 * In-memory project store for the P0 studio foundation.
 * Replace with a Prisma/Postgres repository when persistence lands.
 */
export class InMemoryProjectStore {
  /** Projects indexed by id. */
  private readonly projectsById = new Map<string, ProjectRecord>();

  /** Evolution signals indexed by project id. */
  private readonly signalsByProjectId = new Map<string, EvolutionSignalRecord[]>();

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
}
