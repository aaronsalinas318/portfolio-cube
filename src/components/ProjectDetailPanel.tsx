import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';

import { describeFilter, isFilteredOut, type ProjectFilter } from '@/lib/filters';
import { CATEGORY_LABELS, getAdjacentProjects, getSlots, type Project } from '@/lib/projects';

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ProjectDetailPanelProps {
  project: Project;
  activeFilter: ProjectFilter | null;
  onClearFilter: () => void;
  onClose: () => void;
  onNavigate: (slug: string) => void;
}

export default function ProjectDetailPanel({
  project,
  activeFilter,
  onClearFilter,
  onClose,
  onNavigate,
}: ProjectDetailPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const { previous, next } = useMemo(() => getAdjacentProjects(project.slug), [project.slug]);
  const glyph = useMemo(
    () => getSlots().find((slot) => slot.project?.slug === project.slug)?.glyph ?? '--',
    [project.slug],
  );
  const filterMismatch = activeFilter !== null && isFilteredOut(project, activeFilter);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    if (!panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }
  }, [project.slug]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Tab') {
      return;
    }

    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (element) => element.getAttribute('aria-hidden') !== 'true',
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      panel.focus({ preventScroll: true });
      return;
    }

    const active = document.activeElement;
    const focusIsInside = panel.contains(active);

    if (event.shiftKey) {
      if (active === first || active === panel || !focusIsInside) {
        event.preventDefault();
        last.focus();
      }
      return;
    }

    if (active === last || active === panel || !focusIsInside) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <aside
      ref={panelRef}
      className="project-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="project-panel-title"
      aria-describedby="project-panel-summary"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <div className="project-panel__handle" aria-hidden="true" />
      <div className="project-panel__body">
        <header className="project-panel__header">
          <p className="project-panel__meta">
            <span className="project-panel__index tabular-nums">{glyph}</span>
            <span className="tabular-nums">{project.year}</span>
            <span className="project-panel__category" data-category={project.category}>
              <span className="category-swatch" aria-hidden="true" />
              {CATEGORY_LABELS[project.category]}
            </span>
          </p>
          <button
            type="button"
            className="project-panel__close"
            onClick={onClose}
            aria-label="Close project details"
          >
            Close
          </button>
        </header>

        <h2 id="project-panel-title" className="project-panel__title">
          {project.title}
        </h2>
        <p id="project-panel-summary" className="project-panel__summary">
          {project.summary}
        </p>

        {filterMismatch && activeFilter ? (
          <div className="project-panel__filter-hint" role="status">
            <p className="project-panel__filter-message">
              This project does not match the active filter{' '}
              <strong>{describeFilter(activeFilter)}</strong>.
            </p>
            <button type="button" className="project-panel__filter-clear" onClick={onClearFilter}>
              Clear filter
            </button>
          </div>
        ) : null}

        {project.cover ? (
          <img
            className="project-panel__cover"
            src={project.cover.src}
            alt={project.cover.alt}
            loading="lazy"
          />
        ) : null}

        <div className="project-panel__description">
          {project.description.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        {project.tech.length > 0 ? (
          <section className="project-panel__section" aria-labelledby="project-panel-tech">
            <h3 id="project-panel-tech" className="project-panel__section-title">
              Technologies
            </h3>
            <ul className="tag-list" aria-label={`Technologies used in ${project.title}`}>
              {project.tech.map((tech) => (
                <li className="tag" key={tech}>
                  {tech}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {project.url || project.repoUrl ? (
          <div className="project-panel__links">
            {project.url ? (
              <a
                className="project-panel__link project-panel__link--primary"
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Visit project
              </a>
            ) : null}
            {project.repoUrl ? (
              <a
                className="project-panel__link"
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View source
              </a>
            ) : null}
          </div>
        ) : null}

        <nav className="project-panel__nav" aria-label="Project navigation">
          <button
            type="button"
            className="project-panel__nav-button"
            onClick={() => previous && onNavigate(previous.slug)}
            disabled={!previous}
          >
            <span className="project-panel__nav-label">Previous</span>
            <span className="project-panel__nav-title">{previous?.title ?? 'None'}</span>
          </button>
          <button
            type="button"
            className="project-panel__nav-button project-panel__nav-button--next"
            onClick={() => next && onNavigate(next.slug)}
            disabled={!next}
          >
            <span className="project-panel__nav-label">Next</span>
            <span className="project-panel__nav-title">{next?.title ?? 'None'}</span>
          </button>
        </nav>
      </div>
    </aside>
  );
}
