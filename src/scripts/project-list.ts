import { PROJECT_SELECT_EVENT, URL_CHANGE_EVENT } from '@/lib/events';

const PROJECT_CARD_SELECTOR = 'a.project-card[data-project-slug]';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readSlug(): string | null {
  return new URLSearchParams(window.location.search).get('project');
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function syncCurrentProject(slug: string | null, shouldScroll: boolean): void {
  const cards = Array.from(document.querySelectorAll<HTMLAnchorElement>(PROJECT_CARD_SELECTOR));
  const currentCard = cards.find((card) => slug !== null && card.dataset.projectSlug === slug);

  cards.forEach((card) => {
    if (card === currentCard) {
      card.setAttribute('aria-current', 'true');
    } else {
      card.removeAttribute('aria-current');
    }
  });

  if (shouldScroll && currentCard && !currentCard.closest('[hidden]')) {
    currentCard.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }
}

let lastSlug = readSlug();
syncCurrentProject(lastSlug, false);

const handleUrlChange = (): void => {
  const nextSlug = readSlug();
  syncCurrentProject(nextSlug, nextSlug !== null && nextSlug !== lastSlug);
  lastSlug = nextSlug;
};

window.addEventListener(URL_CHANGE_EVENT, handleUrlChange);
window.addEventListener('popstate', handleUrlChange);

document.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const target =
    event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>(PROJECT_CARD_SELECTOR)
      : null;
  const slug = target?.dataset.projectSlug;
  if (!target || !slug) {
    return;
  }

  const selectEvent = new CustomEvent(PROJECT_SELECT_EVENT, {
    detail: { slug, trigger: target },
    bubbles: true,
    cancelable: true,
  });

  // The cube island prevents default and opens the panel in place. Without the
  // island, the anchor's href performs a normal deep-link navigation.
  if (!window.dispatchEvent(selectEvent)) {
    event.preventDefault();
  }
});
