import { CATEGORY_DISPLAY_ORDER, CATEGORY_LABELS, getProjects, getSlots } from '@/lib/projects';

const projects = getProjects();
const glyphBySlug = new Map<string, string>();

for (const slot of getSlots()) {
  if (slot.project) {
    glyphBySlug.set(slot.project.slug, slot.glyph);
  }
}

const groups = CATEGORY_DISPLAY_ORDER.map((category) => ({
  category,
  label: CATEGORY_LABELS[category],
  projects: projects.filter((project) => project.category === category),
})).filter((group) => group.projects.length > 0);

export default function ProjectList() {
  return (
    <div className="project-groups">
      {groups.map((group) => {
        const headingId = `category-${group.category}`;

        return (
          <section
            className="project-group"
            key={group.category}
            aria-labelledby={headingId}
            data-category={group.category}
          >
            <header className="project-group__header">
              <span className="category-swatch" aria-hidden="true" />
              <h3 id={headingId}>{group.label}</h3>
              <span className="project-group__count tabular-nums" data-group-count>
                {group.projects.length} {group.projects.length === 1 ? 'project' : 'projects'}
              </span>
            </header>
            <ul className="project-grid" role="list">
              {group.projects.map((project) => (
                <li key={project.slug}>
                  <a
                    className="project-card"
                    href={`/?project=${project.slug}`}
                    data-project-slug={project.slug}
                    data-category={project.category}
                    data-tech={project.tech.join(' ')}
                  >
                    <span className="project-card__top">
                      <span className="project-card__index tabular-nums">
                        {glyphBySlug.get(project.slug) ?? '--'}
                      </span>
                      <span className="project-card__year tabular-nums">{project.year}</span>
                    </span>
                    <h4 className="project-card__title">{project.title}</h4>
                    <p className="project-card__summary">{project.summary}</p>
                    <ul className="tag-list" aria-label={`Technologies used in ${project.title}`}>
                      {project.tech.map((tech) => (
                        <li className="tag" key={tech}>
                          {tech}
                        </li>
                      ))}
                    </ul>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
