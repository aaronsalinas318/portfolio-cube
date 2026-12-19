import { Image as ImageIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

export default function ProjectGrid() {
  return (
    <div className="space-y-14">
      {groups.map((group) => {
        const headingId = `category-${group.category}`;
        return (
          <section key={group.category} aria-labelledby={headingId} data-category={group.category}>
            <div className="mb-4 flex items-center gap-2.5">
              <span className="category-swatch" aria-hidden="true" />
              <h2 id={headingId} className="m-0 text-lg font-medium tracking-tight text-foreground">
                {group.label}
              </h2>
              <span className="ml-auto text-sm tabular-nums text-muted-foreground">
                {group.projects.length} {group.projects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>
            <ul role="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.projects.map((project) => (
                <li key={project.slug} className="h-full">
                  <a
                    href={`/?project=${project.slug}`}
                    className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <Card className="h-full gap-3 bg-card pt-0 ring-border transition-shadow group-hover:ring-foreground/30">
                      {project.cover ? (
                        <img
                          className="aspect-video w-full border-b border-border object-cover"
                          src={project.cover.src}
                          alt={project.cover.alt}
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="flex aspect-video w-full items-center justify-center border-b border-border bg-muted"
                          aria-hidden="true"
                        >
                          <ImageIcon className="size-5 text-muted-foreground/60" />
                        </div>
                      )}
                      <CardHeader className="gap-2">
                        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                          <span className="tabular-nums">
                            {glyphBySlug.get(project.slug) ?? '--'}
                          </span>
                          <span className="tabular-nums">{project.year}</span>
                        </div>
                        <CardTitle className="text-base font-medium tracking-tight text-foreground">
                          {project.title}
                        </CardTitle>
                        <CardDescription className="leading-relaxed">
                          {project.summary}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="mt-auto">
                        <ul
                          className="flex flex-wrap gap-1.5"
                          aria-label={`Technologies used in ${project.title}`}
                        >
                          {project.tech.map((tech) => (
                            <li key={tech}>
                              <Badge
                                variant="outline"
                                className="font-normal text-muted-foreground"
                              >
                                {tech}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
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
