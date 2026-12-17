import { URL_CHANGE_EVENT } from '@/lib/events';
import { isSameFilter, matchesFilter, type ProjectFilter } from '@/lib/filters';
import type { ProjectCategory } from '@/lib/projects/types';
import {
  readFilterUrlState,
  updateFilterSearch,
  updateProjectSearch,
  writeFilter,
} from '@/lib/url-state';

const CARD_SELECTOR = 'a.project-card[data-project-slug]';
const GROUP_SELECTOR = '.project-group';
const FILTER_BUTTON_SELECTOR =
  '[data-filter-bar] button[data-filter-control], [data-filter-bar] button[data-filter-kind]';
const STATUS_SELECTOR = '[data-filter-status]';

function readChipFilter(button: HTMLButtonElement): ProjectFilter | null {
  const kind = button.dataset.filterKind;
  const value = button.dataset.filterValue;
  if ((kind === 'category' || kind === 'tech') && value) {
    return { kind, value };
  }
  return null;
}

function cardMatches(card: HTMLAnchorElement, filter: ProjectFilter | null): boolean {
  const category = card.dataset.category as ProjectCategory | undefined;
  if (!category) {
    return true;
  }
  const tech = card.dataset.tech ? card.dataset.tech.split(' ').filter(Boolean) : [];
  return matchesFilter({ category, tech }, filter);
}

function syncFilterUi(): void {
  const state = readFilterUrlState();
  if (state.invalid) {
    writeFilter(null);
  }
  const activeFilter = state.invalid ? null : state.filter;
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(FILTER_BUTTON_SELECTOR));
  const status = document.querySelector<HTMLElement>(STATUS_SELECTOR);

  let activeLabel = '';
  buttons.forEach((button) => {
    const isAll = button.dataset.filterControl === 'all';
    const chipFilter = readChipFilter(button);
    const pressed = activeFilter === null ? isAll : isSameFilter(chipFilter, activeFilter);
    button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    if (pressed && !isAll) {
      activeLabel = button.dataset.filterLabel ?? activeFilter?.value ?? '';
    }
  });

  const cards = Array.from(document.querySelectorAll<HTMLAnchorElement>(CARD_SELECTOR));
  const visibleByGroup = new Map<HTMLElement, number>();
  const filterSearch = updateFilterSearch('', activeFilter);
  let visibleCount = 0;

  cards.forEach((card) => {
    const visible = cardMatches(card, activeFilter);
    const item = card.closest('li');
    if (item) {
      item.hidden = !visible;
    }
    const slug = card.dataset.projectSlug;
    if (slug) {
      card.href = `/${updateProjectSearch(filterSearch, slug)}`;
    }
    if (visible) {
      visibleCount += 1;
    }
    const group = card.closest<HTMLElement>(GROUP_SELECTOR);
    if (group) {
      visibleByGroup.set(group, (visibleByGroup.get(group) ?? 0) + (visible ? 1 : 0));
    }
  });

  document.querySelectorAll<HTMLElement>(GROUP_SELECTOR).forEach((group) => {
    const visible = visibleByGroup.get(group) ?? 0;
    group.hidden = visible === 0;
    const count = group.querySelector<HTMLElement>('[data-group-count]');
    if (count) {
      count.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
    }
  });

  if (status) {
    const total = cards.length;
    const nextStatus =
      activeFilter === null
        ? `${total} ${total === 1 ? 'project' : 'projects'}`
        : `${visibleCount} of ${total} projects match ${activeLabel || activeFilter.value}`;
    if (status.textContent !== nextStatus) {
      status.textContent = nextStatus;
    }
  }
}

syncFilterUi();

window.addEventListener(URL_CHANGE_EVENT, syncFilterUi);
window.addEventListener('popstate', syncFilterUi);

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

  const button =
    event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>(FILTER_BUTTON_SELECTOR)
      : null;
  if (!button) {
    return;
  }

  const currentFilter = readFilterUrlState().filter;
  const clickedFilter = readChipFilter(button);
  const nextFilter =
    clickedFilter !== null && isSameFilter(clickedFilter, currentFilter) ? null : clickedFilter;
  writeFilter(nextFilter);
});
