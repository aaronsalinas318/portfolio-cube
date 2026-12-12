# Portfolio Cube — Documentation

An interactive portfolio for the browser: a 3D Rubik's cube whose 54 stickers double as
portfolio project tiles. Hovering, filtering and selecting a sticker surfaces the project it
represents; the cube can be orbited with a pointer without accidentally opening a project.

This `docs/` folder is the source of truth for the build. **No application code is written until
the plan below is approved.**

## Reading order

| Document | What it answers |
| --- | --- |
| [architecture.md](./architecture.md) | Repository layout, Astro islands model, rendering strategy, state ownership, data flow, performance and accessibility strategy. |
| [design-decisions.md](./design-decisions.md) | ADR-style trade-offs: raw Three.js vs `@react-three/fiber`, where TanStack Query earns its place, orbit-only vs layer turns, 54-slot mapping, dependency pinning. |
| [data-model.md](./data-model.md) | Project type, sticker/slot indexing scheme, dataset conventions, validation rules, how a CMS or API can replace the static file later. |
| [rubik-interaction.md](./rubik-interaction.md) | Cube geometry, camera model, pointer pipeline, drag-vs-click classification, hover/active/filter visual states, mobile and keyboard behaviour. |
| [implementation-guide.md](./implementation-guide.md) | Step-by-step, atomic features with target files, state/data flow, 3D interaction work, mobile/fallback work, verification criteria and commit message per step. |

## Current state (at plan time)

- Branch `master`, single commit (`first commit`), working tree clean, no remote push performed by us.
- Only `README.md` exists (empty) plus `.freebuff/`. No `package.json`, no Astro app yet.
- Node `v26.13.1`, npm `11.20.0`.

## Stack snapshot (verified against the npm registry on 2026-12-11)

| Package | Version to install | Note |
| --- | --- | --- |
| `astro` | `7.5.1` | Static-first output. |
| `@astrojs/react` | `7.1.10` | Peer: React 17/18/19. |
| `react`, `react-dom` | `19.3.1` (pinned) | `@react-three/fiber` 9 requires `>=19 <19.4`. |
| `three` | `0.187.0` | Peer `>=0.156`. |
| `@react-three/fiber` | `9.8.2` | Peer: React 19, three `>=0.156`. |
| `@react-three/drei` | `10.7.9` | Peer: R3F `^9`, three `>=0.159`. |
| `@tanstack/react-query` | `5.108.7` | Deliberately deferred, see ADR-002. |

TypeScript, ESLint (flat config) and Vitest are added in Step 0.

## Definition of done for every feature step

A step is complete only when all of the following hold:

1. `npm run check` passes (Astro + TypeScript diagnostics, zero errors).
2. `npm run lint` passes (zero errors; warnings reviewed).
3. `npm run build` succeeds and the new route renders in `npm run preview`.
4. The step's own verification criteria in [implementation-guide.md](./implementation-guide.md) are met.
5. The behaviour works with the list/fallback path (no WebGL, small screen, reduced motion) where relevant.
6. Exactly one local commit is created, using the message given in the guide. **`git push` is never run.**

## Ground rules

- All UI copy, identifiers, comments, commit messages and docs are in English.
- One small feature per commit, each commit independently buildable and revertable.
- No remote pushes, no force operations, no rebase of published history. `git log` is the review surface.
- No feature is started before the previous one is verified and committed.
