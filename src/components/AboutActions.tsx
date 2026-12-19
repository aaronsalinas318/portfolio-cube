import { GitBranch, LayoutGrid, Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';

export default function AboutActions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild size="lg" className="rubik-button rubik-button--green h-10 px-4 text-sm">
        <a href="/projects">
          <LayoutGrid aria-hidden="true" className="size-4" />
          View projects
        </a>
      </Button>
      <Button
        asChild
        variant="outline"
        size="lg"
        className="rubik-button rubik-button--blue h-10 px-4 text-sm"
      >
        <a href="https://github.com/aaronsalinas318" target="_blank" rel="noopener noreferrer">
          <GitBranch aria-hidden="true" className="size-4" />
          GitHub
        </a>
      </Button>
      <Button
        asChild
        variant="outline"
        size="lg"
        className="rubik-button rubik-button--red h-10 px-4 text-sm"
      >
        <a href="mailto:aaron.salinas318@gmail.com">
          <Mail aria-hidden="true" className="size-4" />
          Email
        </a>
      </Button>
    </div>
  );
}
