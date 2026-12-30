import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useParams } from 'react-router-dom';

import { apiRequest } from '../lib/api';
import type { StudioPage, StudioPanel, StudioProject } from '../stores/projects';
import { useSessionStore } from '../stores/session';

/** Page bundle for reader. */
interface PageBundle {
  /** Page. */
  page: StudioPage;
  /** Panels. */
  panels: StudioPanel[];
}

/**
 * Reader page for viewing a project.
 *
 * @returns Reader page element.
 */
export function ReaderPage(): ReactElement {
  const { projectId } = useParams();
  const token = useSessionStore((state) => state.token);
  const [project, setProject] = useState<StudioProject | null>(null);
  const [pages, setPages] = useState<PageBundle[]>([]);

  useEffect(() => {
    if (!projectId || !token) {
      return;
    }
    // Load project for reading
    void (async () => {
      // Fetch project
      const detail = await apiRequest<{ project: StudioProject }>(
        `/api/v1.0/projects/${projectId}`,
        {
          headers: { authorization: `Bearer ${token}` },
        }
      );
      setProject(detail.project);
      // Fetch pages
      const pageList = await apiRequest<{ pages: StudioPage[] }>(
        `/api/v1.0/projects/${projectId}/pages`,
        {
          headers: { authorization: `Bearer ${token}` },
        }
      );
      const bundles: PageBundle[] = [];
      for (const page of pageList.pages) {
        // Fetch page panels
        const full = await apiRequest<{ page: StudioPage; panels: StudioPanel[] }>(
          `/api/v1.0/projects/${projectId}/pages/${page.id}`,
          { headers: { authorization: `Bearer ${token}` } }
        );
        // Add page bundle
        bundles.push({ page: full.page, panels: full.panels });
      }
      // Set pages
      setPages(bundles);
    })();
  }, [projectId, token]);

  return (
    <main className="min-h-[calc(100vh-140px)] px-4 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <p className="text-xs text-primary tracking-[0.2em] uppercase">Reader / Preview</p>
          <h1 className="font-display text-3xl font-bold">{project?.title ?? 'Project Reader'}</h1>
          <p className="text-sm text-gray-500 mt-1">Read-only preview (MVX-backed project data).</p>
        </div>
        {!token && <p className="text-sm text-gray-400">Sign in to load your project.</p>}
        {pages.map((bundle) => (
          <section
            key={bundle.page.id}
            className="bg-brand-surface border border-white/10 rounded-xl p-4"
          >
            <h2 className="text-sm text-gray-300 mb-3">
              {bundle.page.pageIndex + 1}. {bundle.page.title}
            </h2>
            <div className="overflow-auto flex justify-center">
              <div
                className="relative bg-white rounded-sm shadow-2xl"
                style={{ width: '720px', height: '1020px' }}
              >
                {(() => {
                  const drawingData = bundle.page.drawingData;
                  if (!drawingData) {
                    return null;
                  }
                  try {
                    // Parse layered drawing
                    const parsed = JSON.parse(drawingData) as {
                      v?: number;
                      layers?: Record<string, string | null>;
                    };
                    if (parsed.v === 2 && parsed.layers) {
                      return (['sketch', 'tones', 'ink'] as const).map((name) => {
                        const source = parsed.layers?.[name];
                        if (!source) {
                          return null;
                        }
                        return (
                          <img
                            key={name}
                            src={source}
                            alt={`${bundle.page.title}-${name}`}
                            className="absolute inset-0 w-full h-full"
                          />
                        );
                      });
                    }
                  } catch {
                    // Legacy drawing format
                  }
                  return (
                    <img
                      src={drawingData}
                      alt={bundle.page.title}
                      className="absolute inset-0 w-full h-full"
                    />
                  );
                })()}
                {bundle.panels.map((panel) => (
                  <div
                    key={panel.id}
                    className="absolute border-2 border-black/80 rounded-sm p-2 overflow-hidden"
                    style={{
                      left: `${panel.x}%`,
                      top: `${panel.y}%`,
                      width: `${panel.width}%`,
                      height: `${panel.height}%`,
                    }}
                  >
                    {panel.prompt && (
                      <p className="text-[11px] text-gray-800 bg-white/60">{panel.prompt}</p>
                    )}
                    {panel.dialogue && (
                      <p className="text-[10px] mt-2 italic text-gray-700 bg-white/70">
                        “{panel.dialogue}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
