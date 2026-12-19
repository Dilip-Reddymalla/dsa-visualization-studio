# DSA Visualization Studio (Architecture & Design Blueprint)

A **100% frontend-only**, zero-backend interactive studio designed to visualize **all Data Structures & Algorithms (DSA)** concepts at 60 FPS using a deterministic **Trace-Tape Execution Engine**, a **Multi-Renderer Adapter Layer**, curated developer/math themes, and design-engineered micro-interactions.

## Blueprint Documents

1. **[01 — Frontend-Only Architecture](./docs/01-architecture.md)**
   - Zero-backend static/PWA setup (Vite + React 19 + TypeScript + Zustand + Web Workers)
   - Decoupled `TraceStep[]` time-travel execution engine (play, pause, step back, scrub, compare mode)
   - Multi-engine renderer routing (DOM+Motion, SVG+D3/ELK/XYFlow, Canvas/PixiJS, Three.js)
   - Full DSA concept coverage matrix & TypeScript plugin contract
2. **[02 — Skills, UI Libraries & Ecosystem Catalog](./docs/02-skills-and-libraries.md)**
   - Evaluation of all 15 requested tools/skills (`Playwright`, `Taste Skill`, `shadcn/ui`, `Motion`, `UI UX Pro Max`, `Sonner`, `Penpot`, `Impeccable`, `Lucide`, `Storybook`, `Emil Kowalski Skills`, `Tailwind CSS`, `Magic UI`, `Radix UI`, `Floating UI`)
   - Additional internet-discovered skills (`jakubkrehel/skills`, `vercel-labs/agent-skills`, `react-bits`, `motion-primitives`, `aceternity-ui`, `cult-ui`, `21st.dev`, `elkjs`, `d3-hierarchy`, `@xyflow/react`, `pixi.js`, `gsap`, `animejs`, `lenis`, `rive`)
   - Copy-paste skill & CLI installation commands
3. **[03 — Curated Themes & Micro-Effects Guide](./docs/03-themes-and-micro-effects.md)**
   - Two-layer `tweakcn` + Tailwind v4 CSS variable architecture (UI Chrome + Semantic DSA State tokens)
   - 10 curated themes (`Manim Blackboard`, `Catppuccin Mocha/Latte`, `Tokyo Night`, `Kanagawa`, `Rosé Pine`, `Vercel Geist`, `Nord`, `Gruvbox`, `Swiss Paper & Ink`)
   - Implementation recipes & DSA placement map for all 10 named micro-effects (`Liquid cursor reveal`, `3D page flythrough`, `Object click momentum`, `Particle disintegration`, `Genie scroll`, `3D product flip`, `Hyperspace tunnel`, `Clip-path reveal`, `Cylinder carousel`, `Agentic build`) + motion restraint rules

## Quick Next Steps

Once you review and confirm the stack/theme defaults in `docs/`, we can immediately:
1. Initialize the **Vite + React + TypeScript + Tailwind v4 + shadcn/ui** project scaffold here.
2. Build the **Core Trace-Tape Playback Engine** + **Theme Token System** (`Manim Blackboard`, `Catppuccin`, `Tokyo Night`, `Swiss Paper`).
3. Implement the first vertical slice across all 4 renderers (e.g., **QuickSort**, **AVL Tree Rotations**, **Dijkstra Graph**, and **A* Grid Pathfinding**) + **Storybook** & **Playwright** checks.
