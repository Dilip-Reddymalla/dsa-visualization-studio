# Skills, UI Libraries & Visualization Ecosystem Catalog

A complete, internet-researched breakdown of all **15 tools/skills you listed**, plus **high-impact additions** discovered across GitHub, `skills.sh`, `21st.dev`, and the modern React/WebGL ecosystem — mapped directly to their role in the DSA Visualization Studio.

---

## Part 1: Evaluation of Your 15 Listed Tools & Skills

| # | Tool / Skill | Source / Repository | Verdict for DSA Studio | Exact Role & Install / Usage |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Playwright** | `microsoft/playwright` & `microsoft/playwright-cli` | **KEEP (Core QA)** | E2E visual regression, keyboard navigation checks, and step-trace verification across themes. Agent skill: `npm i -g @playwright/cli@latest` + `playwright-cli install --skills`. |
| 2 | **Taste Skill** | `Leonxlnx/taste-skill` | **KEEP (Core Design Guardrail)** | Prevents generic AI "slop" (cookie-cutter cards, purple gradients); enforces `DESIGN_VARIANCE`, `MOTION_INTENSITY`, `VISUAL_DENSITY` dials + `gate.mjs` viewport checks. Install: `npx skills add Leonxlnx/taste-skill`. |
| 3 | **shadcn/ui** | `shadcn-ui/ui` | **KEEP (Core UI Shell)** | Copy-paste accessible UI shell (command palette, drawers, tabs, sliders, theme controls). Works with `shadcn` MCP (`shadcn-labs/mcpcn` / `ymadd/shadcn-ui-mcp-server`). |
| 4 | **Motion** | `motiondivision/motion` | **KEEP (Core UI & Engine A)** | Declarative React animations (`layoutId` for array swaps/reordering, spring physics, WAAPI compositor acceleration). |
| 5 | **UI UX Pro Max** | `nextlevelbuilder/ui-ux-pro-max-skill` | **KEEP (Design Intelligence)** | Local BM25 searchable DB (~80 UI styles, 190+ palettes, 74 font pairings, 100+ UX rules) + persistent `MASTER.md` blueprint. Install: `npm i -g ui-ux-pro-max-cli` + `uipro init`. |
| 6 | **Sonner** | `emilkowalski/sonner` | **KEEP (Feedback Toasts)** | Stacked, swipeable toasts for algorithm completion, cycle detection alerts, invalid graph warnings, and URL share confirmations. |
| 7 | **Penpot** | `penpot/penpot` & `montevive/penpot-mcp` | **OPTIONAL (Design Wireframing)** | Open-source Figma alternative with CSS-native tokens; connect via `penpot-mcp` if you want bidirectional visual wireframes before coding. |
| 8 | **Impeccable** | `pbakaus/impeccable` | **KEEP (Design Critique & Polish)** | Gives agents structured sub-commands (`shape`, `critique`, `audit`, `polish`, `bolder`, `quieter`, `extract`) for heuristic UX reviews. Install: `npx impeccable install`. |
| 9 | **Lucide** | `lucide-icons/lucide` | **KEEP (Core Iconography)** | Crisp, uniform stroke icons for playback controls (`Play`, `Pause`, `SkipForward`, `RotateCcw`, `GitBranch`, `Binary`). |
| 10 | **Storybook** | `storybookjs/storybook` & `storybookjs/mcp` | **KEEP (Component & Theme Lab)** | Essential for previewing every DSA node, edge, array bar, and DP cell across all 10+ themes in isolation without navigating the whole app. |
| 11 | **Emil Kowalski Skills** | `emilkowalski/skills` | **KEEP (Must-Have Motion Craft)** | 12 surgical design-engineering skills (`emil-design-eng`, `animate`, `review-animations`, `choreograph`, `animation-performance`, `remove-animations`, `break-ui`). Install: `npx skills add emilkowalski/skills`. |
| 12 | **Tailwind CSS** | `tailwindlabs/tailwindcss` | **KEEP (Core Styling)** | Tailwind v4 `@theme` + CSS custom properties for instant zero-flicker theme switching across dark/light/math themes. |
| 13 | **Magic UI** | `magicuidesign/magicui` | **SELECTIVE (Landing / Empty States)** | 150+ animated effects (border beams, shimmering buttons, particles, bento grids). Install via shadcn registry (`npx shadcn@latest add @magicui/...`). Use on landing/hub, **keep off active algorithm canvases**. |
| 14 | **Radix UI** | `radix-ui/primitives` | **KEEP (Core Accessibility)** | Headless dialogs, sliders (speed control), tabs (code languages), popovers, and keyboard focus management underneath `shadcn/ui`. |
| 15 | **Floating UI** | `floating-ui/floating-ui` | **KEEP (Inspector Popovers)** | Anchors node tooltips, DP recurrence formula cards, and edge-weight editors to SVG/Canvas coordinates without viewport clipping. |

---

## Part 2: Additional High-Impact Skills & Libraries Found Online

### A. AI Agent Design & Engineering Skills (`skills.sh` & GitHub)
1. **`jakubkrehel/skills`** (`npx skills add jakubkrehel/skills`)
   - Includes `better-motion` (exact spring/easing/drag parameters), `better-typography` (responsive type scales & `tabular-nums` alignment), and `better-colors` (accessible semantic token contrasts).
2. **`vercel-labs/agent-skills`** (`npx skills add vercel-labs/agent-skills`)
   - Official Vercel skills: `vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns`, `vercel-react-view-transitions`.
3. **`anthropics/frontend-design`** (via `skills.sh` / Anthropic official skills)
   - Guides agents toward intentional editorial/studio layouts rather than generic SaaS templates.
4. **`sickn33/agentic-awesome-skills`** (`antigravity-awesome-skills`)
   - Mega-collection including `frontend-ui-engineering` and architecture/testing playbooks.
5. **Already Installed in Your Antigravity Environment**:
   - **Stitch Design (`stitch` MCP)**: Live 2D design canvas & `DESIGN.md` generator.
   - **Modern Web Guidance (`modern-web-guidance-plugin`)** & **Chrome DevTools (`chrome-devtools-plugin`)**: Live browser inspection & web standards.

### B. Micro-Interaction & Creative Component Registries (`21st.dev` Ecosystem)
- **`DavidHDev/react-bits`** (`reactbits.dev` + MCP): Granular animated React backgrounds, text effects, and interactive cards (supports Tailwind + TS).
- **`ibelick/motion-primitives`** (`motion-primitives.com`): Clean, minimal micro-interactions (text scrambles, smooth tabs, sliding numbers, morphing dialogs) ideal for developer tools!
- **`mannupaaji/ui` (Aceternity UI)**: Heavy visual effects (3D tilt cards, glowing spotlights, canvas/shader backdrops, 3D globes) — great for the DSA Studio Hero & Concept Hub.
- **`nolly-studio/cult-ui`**: Dynamic islands, texture cards, and tactile shadcn extensions.
- **`Origin UI` / `Skiper UI` / `Eldora UI` / `Kokonut UI`**: Copy-paste inputs, liquid gauges, pull-cords, and bento grids aggregated on **`21st.dev`**.

### C. Motion, Shader & Smooth-Scroll Engines
- **GSAP (`gsap`)**: Now completely free for all uses; unbeatable for complex multi-step timelines, `Flip` layout morphing, `Draggable` + inertia, and `ScrollTrigger` walkthroughs.
- **Anime.js v4**: Modular ~3KB tree-shakeable animation toolkit with built-in spring physics and SVG path morphing.
- **Three.js + `@react-three/fiber` + `@react-three/drei`**: WebGL/WebGPU 3D visualizations, custom GLSL shaders (liquid cursor, particle disintegration, hyperspace tunnel).
- **Lenis**: Buttery smooth scroll normalization for tutorial/storytelling pages.
- **Rive (`@rive-app/react-canvas`)**: Stateful vector micro-interactions (interactive mascots, animated toggle state machines).
- **ShaderGradient (`@shadergradient/react`) / Unicorn Studio**: Interactive WebGL gradient meshes for subtle studio ambiance.

### D. Essential DSA Visualization, Layout & Code-Tracing Libraries
- **`d3-hierarchy` + `d3-scale` + `d3-shape`**: Mathematical tree layouts (tidy binary trees, radial trees, cluster trees) and smooth curved edge paths.
- **`elkjs`**: Eclipse Layout Kernel for cyclic graphs, DAGs, topological layers, and automatic non-overlapping edge routing.
- **`@xyflow/react` (XYFlow)**: Interactive node-edge playground (drag nodes, connect edges, minimap, zoom/pan).
- **`cytoscape`**: Dedicated graph theory engine (BFS/DFS/MST/centrality) if you want built-in graph layouts and styling sheets.
- **`pixi.js`**: Ultra-fast 2D WebGL renderer with Canvas fallback for 1,000+ sorting elements or massive A* pathfinding grids.
- **`@uiw/react-codemirror` + `shiki`**: Interactive input/code editor + zero-jank syntax-highlighted step-by-step code tracer.
- **`comlink` + `lz-string` + `zustand`**: Clean Web Worker RPC, compressed URL state sharing, and fast playback state.

---

## Part 3: Recommended Skill Install Stack (Copy-Paste Ready)

If you want to equip your coding agents before implementing the app:

```bash
# 1. Design taste, motion craft & React best practices
npx skills add emilkowalski/skills
npx skills add Leonxlnx/taste-skill
npx skills add jakubkrehel/skills
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add vercel-labs/agent-skills --skill web-design-guidelines

# 2. Design intelligence & heuristic review
npm install -g ui-ux-pro-max-cli
npx impeccable install

# 3. Browser QA skill
npm install -g @playwright/cli@latest
playwright-cli install --skills
```
