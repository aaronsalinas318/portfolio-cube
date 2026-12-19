# Portfolio Cube

An interactive portfolio for the browser: a 3D Rubik's cube whose 54 stickers double as
portfolio project tiles. The cube is the home page; hovering and selecting a sticker surfaces the
project it represents, and the cube can be orbited with a pointer without accidentally opening a
project. A shared navbar links to the cube home, a projects index rendered as cards, and an about
page. The same project content is always available as a server-rendered, accessible and indexable
index at `/projects`.

## Setup

Requires Node `>=22.23.4` and npm.

```bash
npm install
npm run dev
```

The dev server runs at `http://localhost:4321`.

## Scripts

| Command           | What it does                                |
| ----------------- | ------------------------------------------- |
| `npm run dev`     | Astro dev server at `http://localhost:4321` |
| `npm run check`   | Astro + TypeScript diagnostics              |
| `npm run lint`    | ESLint with zero warnings allowed           |
| `npm run test`    | Vitest unit tests for pure logic            |
| `npm run build`   | Static production build into `dist/`        |
| `npm run preview` | Serve the built `dist/` locally             |
| `npm run format`  | Prettier write                              |

A step is not complete until `check`, `lint`, `test` and `build` all pass.

## Editing content

- **Projects:** edit `src/lib/projects/projects.data.ts`. Each project needs a unique slug, copy,
  category, tech tags and a unique sticker slot such as `F12` (`face + row + col`, row/col `0–2`).
  Invalid or duplicate slots fail the build.
- **Categories and slots:** `src/lib/projects/types.ts` defines categories and the face each
  category maps to; `src/lib/projects/slots.ts` validates the dataset and builds the 54 slots.
- **Theme and cube colours:** theme files in `src/theme/themes/` are the only files that own hex
  colour values. `scandinavian.ts` is the active default and `editorial-obsidian-gold.ts` remains
  registered as an alternate. Faces use the classic Rubik scheme in the committed palette, and
  every component or 3D material reads tokens from there.
- **Copy and layout:** `src/pages/index.astro` is the cube home, `src/pages/projects.astro` is the
  card index and `src/pages/about.astro` is the about page. The shared navbar lives in
  `src/components/SiteNav.tsx` and is rendered by `src/layouts/BaseLayout.astro`; components live
  in `src/components/`; design and interaction contracts live in `docs/`.

## Stack

`astro` and `@astrojs/react`, `react` and `react-dom` (pinned `19.3.1`), `three`,
`@react-three/fiber`, `@react-three/drei`, Tailwind CSS v4 with `shadcn/ui` components (Radix) and
`lucide-react` icons,
and `@tanstack/react-query` (installed but unused until the optional Step 10). TypeScript, ESLint
(flat config), Prettier and Vitest are configured in the repo.

## Documentation

- `docs/README.md` — index and reading order
- `docs/theming-and-design-system.md` — typed theme contract, tokens, the CSS/3D bridge and Rubik typography
- `docs/architecture.md` — folder layout, rendering strategy, state ownership
- `docs/design-decisions.md` — ADRs and their revisit triggers
- `docs/data-model.md` — project data and cube slot mapping
- `docs/rubik-interaction.md` — camera, pointer and visual-state spec
- `docs/implementation-guide.md` — the atomic step plan
- `AGENTS.md` — rules and constraints for AI agents working in this repo

## Commits

Work stays local: commits are created on the local repository for the owner to review, inspect and
check out, and **nothing is pushed** (`git push` is never run as part of this workflow).

## License

MIT License

Copyright (c) 2026 Aaron Salinas

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
