import { Box, LayoutGrid, UserRound, type LucideIcon } from 'lucide-react';

import RubikCubeMark from '@/components/RubikCubeMark';
import { Button } from '@/components/ui/button';

export type NavSection = 'cube' | 'projects' | 'about';

const NAV_LINKS: ReadonlyArray<{
  id: NavSection;
  href: string;
  label: string;
  Icon: LucideIcon;
}> = [
  { id: 'cube', href: '/', label: 'Cube', Icon: Box },
  { id: 'projects', href: '/projects', label: 'Projects', Icon: LayoutGrid },
  { id: 'about', href: '/about', label: 'About me', Icon: UserRound },
];

interface SiteNavProps {
  active: NavSection;
}

export default function SiteNav({ active }: SiteNavProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-background">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
      >
        <a
          href="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-sm text-sm font-medium tracking-tight text-foreground"
        >
          <RubikCubeMark className="size-6" />
          <span className="hidden sm:inline">Aaron Salinas</span>
        </a>
        <ul
          role="list"
          className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-end"
        >
          {NAV_LINKS.map(({ id, href, label, Icon }) => {
            const isActive = id === active;
            return (
              <li key={id}>
                <Button
                  asChild
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  className="site-nav__link h-9 px-2 text-sm sm:px-3"
                >
                  <a
                    href={href}
                    data-section={id}
                    data-active={isActive ? 'true' : undefined}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon aria-hidden="true" className="hidden size-4 sm:block" />
                    {label}
                  </a>
                </Button>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
