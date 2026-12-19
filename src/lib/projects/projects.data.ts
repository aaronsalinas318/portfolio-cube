import type { Project } from './types';

/**
 * Real project dataset in slot order (U, D, F, B, R, L row-major).
 * One category per face; unbound slots stay reserved on the cube.
 */
export const projects: Project[] = [
  // F — web
  {
    slug: 'l-efecs-site',
    title: 'L-EFCS Site',
    summary:
      'A dark product site for L-EFCS with a live signal-chain playground and SysEx engineering notes.',
    description: [
      'The L-EFCS site presents the native Linux pedal editor with a dark, rule-based layout built in React, TypeScript, Vite and Tailwind CSS v4. It moves from a full-height hero through a canvas wordmark band, an app preview, an interactive signal chain and a SysEx reverse-engineering breakdown.',
      'Interactive sections reproduce the 11-block chain with reorderable pedals, rotary knobs and preset samples, alongside copyable CLI tabs and NAM/IR import details. GSAP ScrollTrigger and Motion drive reveal and scroll-linked animations with reduced-motion fallbacks, while Oxlint keeps the codebase checked.',
    ],
    year: 2026,
    category: 'web',
    tech: ['react', 'typescript', 'vite', 'tailwind-css', 'gsap', 'motion'],
    url: 'https://l-efecs.vercel.app/',
    repoUrl: 'https://github.com/ezerfrlux/l-efecs-site',
    cover: {
      src: '/projects/l-efecs-site.webp',
      alt: 'L-EFCS site hero reading Editor nativo para Linux del pedal M-VAVE MK-300.',
    },
    slot: 'F00',
  },

  // F — web
  {
    slug: 'ezer-worship',
    title: 'Ezer Worship',
    summary:
      'An in-progress worship media storefront for loops, multitracks and visual presets, built with Astro and React.',
    description: [
      'Ezer Worship is a dark, atmospheric storefront for church worship media: motion loops, multitracks and visual presets organised by category, with product detail pages, audio waveform previews powered by WaveSurfer and a persistent cart drawer.',
      'The storefront in Astro and React includes a scroll-scrubbed frame sequence, responsive layouts and accessible dialog navigation. The frontend is live while the checkout and backend are still under construction.',
    ],
    year: 2026,
    category: 'web',
    tech: ['astro', 'react', 'typescript', 'wavesurfer'],
    url: 'https://ezer-worship.vercel.app/',
    repoUrl: 'https://github.com/aaronsalinas318/ezer-worship',
    cover: {
      src: '/projects/ezer-worship.webp',
      alt: 'Ezer Worship hero reading Set the room before the first note above a multitrack waveform preview.',
    },
    slot: 'F01',
  },

  // R — open source
  {
    slug: 'l-efecs',
    title: 'L-EFCS',
    summary:
      'Native Linux editor for the M-VAVE MK-300 pedal, written in Rust with egui and USB-MIDI.',
    description: [
      'L-EFCS is a free, native Linux replacement for the Windows M-EFCS editor. It talks to the M-VAVE MK-300 over ALSA USB-MIDI with midir, reads all 160 preset slots, edits the 448-byte edit buffer and reorders the 11-block signal chain without leaving Linux.',
      'Built in Rust with egui and eframe, it reverse-engineers the firmware v76 SysEx protocol, embeds a catalog of 359 models with real knob names and defaults, imports NAM A2-Lite captures and WAV cabinet IRs resampled to 44.1 kHz, and adds verified writes, backups and a diagnostic CLI.',
    ],
    year: 2026,
    category: 'open-source',
    tech: ['rust', 'linux'],
    repoUrl: 'https://github.com/ezerfrlux/L-EFECS',
    cover: {
      src: '/projects/l-efecs.webp',
      alt: 'L-EFCS interface showing the 11-block effect chain, preset list and amplifier controls.',
    },
    slot: 'R00',
  },

  // R — open source
  {
    slug: 'omabits',
    title: 'Omabits',
    summary: 'A minimalist, keyboard-first habit tracker and calendar built in Rust for Omarchy.',
    description: [
      'Omabits is a native Linux desktop app that keeps recurring habits and one-off calendar blocks in one flat, dark interface. Built in Rust with egui and eframe, it renders daily and weekly views over an hourly grid, tracks streaks, and persists every change immediately to SQLite.',
      'It follows the active Omarchy theme live, sends desktop reminders through the system notification service with a bundled systemd timer for closed-window alerts, and centres navigation on context-aware keyboard shortcuts. It has no network access or telemetry.',
    ],
    year: 2026,
    category: 'open-source',
    tech: ['rust', 'linux'],
    repoUrl: 'https://github.com/aaronsalinas318/omabits',
    cover: {
      src: '/projects/omabits.webp',
      alt: 'Omabits week view showing a habit rail and scheduled habit blocks across the calendar.',
    },
    slot: 'R01',
  },
];
