import { useLayoutEffect, useRef, type RefObject } from 'react';

import type { StickerLogoDefinition } from '@/lib/cube/logos';
import { CATEGORY_LABELS, type StickerSlot } from '@/lib/projects';

export interface TooltipAnchor {
  x: number;
  y: number;
}

interface ProjectTooltipProps {
  slot: StickerSlot;
  anchorRef: RefObject<TooltipAnchor>;
  logo?: StickerLogoDefinition | null;
}

const VIEWPORT_MARGIN = 8;
const ANCHOR_GAP = 14;

/**
 * Ephemeral hover tooltip. It is decorative (aria-hidden) because selection
 * announces the project through the list and detail panel instead.
 */
export default function ProjectTooltip({ slot, anchorRef, logo = null }: ProjectTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const project = slot.project;
  const hasContent = project !== null || logo !== null;

  useLayoutEffect(() => {
    const element = tooltipRef.current;
    if (!element || !hasContent) {
      return;
    }

    const place = (): void => {
      const anchor = anchorRef.current;
      const rect = element.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const maxLeft = Math.max(VIEWPORT_MARGIN, viewportWidth - VIEWPORT_MARGIN - rect.width);
      const maxTop = Math.max(VIEWPORT_MARGIN, viewportHeight - VIEWPORT_MARGIN - rect.height);

      let left = anchor.x + ANCHOR_GAP;
      if (left > maxLeft) {
        left = anchor.x - ANCHOR_GAP - rect.width;
      }
      left = Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft);

      let top = anchor.y + ANCHOR_GAP;
      if (top > maxTop) {
        top = anchor.y - ANCHOR_GAP - rect.height;
      }
      top = Math.min(Math.max(VIEWPORT_MARGIN, top), maxTop);

      element.style.left = `${Math.round(left)}px`;
      element.style.top = `${Math.round(top)}px`;
    };

    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchorRef, hasContent, logo, project, slot.glyph]);

  if (logo) {
    return (
      <div className="project-tooltip" ref={tooltipRef} aria-hidden="true">
        <p className="project-tooltip__meta">
          <span>Face mark</span>
        </p>
        <p className="project-tooltip__title">{logo.label}</p>
        <p className="project-tooltip__summary">{logo.description}</p>
      </div>
    );
  }

  if (!project) {
    return null;
  }

  return (
    <div className="project-tooltip" ref={tooltipRef} aria-hidden="true">
      <p className="project-tooltip__meta">
        <span className="project-tooltip__index tabular-nums">{slot.glyph}</span>
        <span>{CATEGORY_LABELS[project.category]}</span>
      </p>
      <p className="project-tooltip__title">{project.title}</p>
      <p className="project-tooltip__summary">{project.summary}</p>
    </div>
  );
}
