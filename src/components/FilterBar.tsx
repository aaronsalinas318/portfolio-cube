import { deriveTags } from '@/lib/filters';
import {
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_LABELS,
  getProjects,
  type ProjectCategory,
} from '@/lib/projects';

const projects = getProjects();
const { categories, tech } = deriveTags(projects);
const countByCategory = new Map<string, number>(
  categories.map((category) => [category.value, category.count]),
);
const orderedCategories = CATEGORY_DISPLAY_ORDER.flatMap((category) => {
  const count = countByCategory.get(category);
  return count === undefined
    ? []
    : [{ category: category as ProjectCategory, label: CATEGORY_LABELS[category], count }];
});

export default function FilterBar() {
  return (
    <div className="filter-bar" data-filter-bar role="group" aria-label="Project filters">
      <div className="filter-group" role="group" aria-labelledby="filter-category-label">
        <span id="filter-category-label" className="filter-group__label">
          Category
        </span>
        <div className="filter-list">
          <button
            type="button"
            className="filter-chip"
            data-filter-control="all"
            aria-pressed="true"
          >
            All <span className="tabular-nums">{projects.length}</span>
          </button>
          {orderedCategories.map((item) => (
            <button
              key={item.category}
              type="button"
              className="filter-chip"
              data-filter-kind="category"
              data-filter-value={item.category}
              data-filter-label={item.label}
              data-category={item.category}
              aria-pressed="false"
            >
              {item.label} <span className="tabular-nums">{item.count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="filter-group" role="group" aria-labelledby="filter-tech-label">
        <span id="filter-tech-label" className="filter-group__label">
          Tech
        </span>
        <div className="filter-list">
          {tech.map((tag) => (
            <button
              key={tag.value}
              type="button"
              className="filter-chip"
              data-filter-kind="tech"
              data-filter-value={tag.value}
              data-filter-label={tag.value}
              aria-pressed="false"
            >
              {tag.value} <span className="tabular-nums">{tag.count}</span>
            </button>
          ))}
        </div>
      </div>
      <p
        className="filter-status"
        data-filter-status
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {projects.length} projects
      </p>
    </div>
  );
}
