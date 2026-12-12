# Portfolio Cube

An interactive portfolio for the browser: a 3D Rubik's cube whose 54 stickers double as
portfolio project tiles. Hovering, filtering and selecting a sticker surfaces the project it
represents; the cube can be orbited with a pointer without accidentally opening a project.

## Stack

`astro`
`@astrojs/react`
`react`, `react-dom`
`three`
`@react-three/fiber`
`@react-three/drei`
`@tanstack/react-query`

TypeScript, ESLint (flat config) and Vitest are wired up in Step 0.

## Documentation

- `docs/README.md` — index and reading order
- `docs/theming-and-design-system.md` — typed theme contract, Editorial Obsidian & Gold tokens, the CSS/3D bridge and Rubik typography/loading
- `docs/architecture.md` — folder layout, rendering strategy, state ownership
- `docs/design-decisions.md` — ADRs and their revisit triggers
- `docs/data-model.md` — project data and cube slot mapping
- `docs/rubik-interaction.md` — camera, pointer and visual-state spec
- `docs/implementation-guide.md` — the atomic step plan
- `AGENTS.md` — rules and constraints for AI agents working in this repo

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
