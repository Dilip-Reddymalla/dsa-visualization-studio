# Curated Themes & Micro-Effects Design Guide

This guide compiles the top developer/mathematical UI themes and creative micro-interaction patterns found across the web, adapted specifically for a **100% frontend DSA Visualization Studio**.

---

## Part 1: Two-Layer Token Architecture (`tweakcn` + Tailwind CSS v4)

To make every theme work across **both** UI panels and **every** DSA renderer (DOM, SVG, Canvas 2D/PixiJS, Three.js), separate CSS variables into two layers:

1. **UI Chrome Tokens** (managed via `tweakcn` presets + Tailwind v4 `@theme`)
   - `--background`, `--surface`, `--surface-elevated`, `--border`, `--foreground`, `--muted-foreground`, `--primary`, `--ring`
2. **Semantic DSA State Tokens** (consumed by DOM via `var(--dsa-*)` and read once per theme change by Canvas/Pixi/Three via `getComputedStyle`)
   - `--dsa-idle`: Default node/element fill
   - `--dsa-active`: Currently executing element/pointer
   - `--dsa-compare`: Elements being compared (pair)
   - `--dsa-swap`: Elements mid-swap or mutated
   - `--dsa-pivot`: Pivot / root / anchor element
   - `--dsa-visited`: Explored graph/grid node
   - `--dsa-frontier`: Queue / Priority Queue / Stack boundary
   - `--dsa-sorted`: Finalized / shortest-path confirmed
   - `--dsa-error`: Pruned branch / cycle / collision / overflow

---

## Part 2: 10 Curated Themes (Dark, Math & Daylight Modes)

| # | Theme Name | Aesthetic & Origin | Background / Surface | Signature DSA Accents | Best Used For |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Manim Blackboard** *(Default)* | Inspired by 3Blue1Brown / Manim math animations | `#14171F` / `#1C202B` | Teal `#5CD0B3`, Blue `#58C4DD`, Gold `#F0AC5F`, Maroon `#C55F73`, Yellow `#F7E05A` | Maximum mathematical clarity; glowing vector strokes on deep slate. |
| 2 | **Catppuccin Mocha** | Community pastel standard (`catppuccin/shadcn-ui`) | `#1E1E2E` / `#313244` | Mauve `#CBA6F7`, Sapphire `#74C7EC`, Peach `#FAB387`, Green `#A6E3A1`, Red `#F38BA8` | Long study sessions with soft, zero-glare contrast. |
| 3 | **Catppuccin Latte** | Pastel daylight counterpart | `#EFF1F5` / `#E6E9EF` | Mauve `#8839EF`, Blue `#1E66F5`, Peach `#FE640B`, Green `#40A02B` | Warm daytime study without harsh pure white. |
| 4 | **Tokyo Night Storm** | Neon-lit developer dark mode | `#1A1B26` / `#24283B` | Cyan `#7DCFFF`, Purple `#BB9AF7`, Amber `#E0AF68`, Teal `#73DACA` | High-energy dark studio feel for graphs & pathfinding. |
| 5 | **Kanagawa Wave** | Hokusai ink & sumi-e tones | `#1F1F28` / `#2A2A37` | Wave Blue `#7E9CD8`, Carp Yellow `#E6C384`, Spring Green `#98BB6C`, Autumn Red `#E46876` | Organic, calm contrast for heavy reading + recursion trees. |
| 6 | **Rosé Pine / Dawn** | Cozy Soho editorial palette (dark + light) | `#191724` / `#FAF4ED` | Iris `#C4A7E7`, Foam `#9CCFD8`, Gold `#F6C177`, Love `#EB6F92` | Minimalist, low-fatigue aesthetic in both dark and light modes. |
| 7 | **Vercel Geist** | Ultra-minimalist stark monochrome + precision accent | `#000000` / `#0A0A0A` (or `#FFFFFF`) | Electric Blue `#0070F3`, Amber `#F5A623`, Emerald `#10B981`, Crimson `#EE0000` | Razor-sharp `1px` borders, studio-grade focus. |
| 8 | **Nord Arctic** | Polar night slates & frost blues | `#2E3440` / `#3B4252` | Frost Cyan `#88C0D0`, Aurora Green `#A3BE8C`, Aurora Yellow `#EBCB8B`, Red `#BF616A` | Clean tiling workspace aesthetic. |
| 9 | **Gruvbox Material** | Retro-groove earthy terminal | `#282828` / `#32302F` | Aqua `#8EC07C`, Yellow `#FABD2F`, Orange `#FE8019`, Purple `#D3869B` | Warm vintage vibe with zero harsh blue light. |
| 10 | **Swiss Paper & Ink** | High-contrast editorial & lecture projector theme | `#FAF9F6` / `#F2F0EA` | Ink `#111111`, Cobalt `#1D4ED8`, Vermilion `#DC2626`, Emerald `#059669` | Classrooms, projectors, bright daylight, and crisp PDF/PNG exports. |

### Typography & Accessibility Rules
- **UI & Headings:** `Geist Sans` / `Inter` (clean hierarchy) + optional `Space Grotesk` or `Instrument Serif` on Landing Hero.
- **Numbers, Array Cells & Code:** `JetBrains Mono` or `Geist Mono` with **`font-variant-numeric: tabular-nums`** so values never jitter horizontally during sorting swaps.
- **Colorblind-Safe Mode (Toggleable):** Pairs semantic colors with distinct border styles (`dashed` = compare, `double` = pivot, `dotted` = frontier) and tiny icon glyphs.

### Starter CSS Token Snippet (Manim Blackboard)
```css
:root[data-theme="manim-blackboard"] {
  --background: #14171f;
  --surface: #1c202b;
  --surface-elevated: #252b3b;
  --border: rgba(255, 255, 255, 0.1);
  --foreground: #f1f5f9;
  --muted-foreground: #94a3b8;

  /* Semantic DSA Tokens */
  --dsa-idle: #2b3245;
  --dsa-active: #58c4dd;
  --dsa-compare: #f0ac5f;
  --dsa-swap: #c55f73;
  --dsa-pivot: #bb9af7;
  --dsa-visited: #3b4b6b;
  --dsa-frontier: #f7e05a;
  --dsa-sorted: #5cd0b3;
  --dsa-error: #ef4444;
}
```

---

## Part 3: Micro-Effects Catalog & DSA Placement Map

> **Golden Rule (from Emil Kowalski & Taste Skill):**
> High-craft micro-effects belong in **navigation, theme switches, hero showcases, and tactile feedback** — **never** let decorative shaders or heavy blurs obscure node labels, edge weights, or array indices during algorithm execution.

### Your 10 Named Micro-Effects

| # | Micro-Effect | Implementation Stack | Where to Use in DSA Studio | Craft & Performance Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Liquid cursor reveal** | **Three.js / R3F + GLSL Fragment Shader** (Simplex noise UV distortion between two textures) | **Landing Hero / "Under the Hood" Card**: Hovering reveals raw memory addresses, pointers & byte offsets beneath a high-level array/node diagram. | Lazy-load WebGL canvas only on Hero; disable on touch devices & `prefers-reduced-motion`. |
| 2 | **3D page flythrough** | **Three.js + GSAP `ScrollTrigger` + Lenis** | **Interactive Tour / Concept Intro**: Optional guided scroll journey flying from `Array -> Tree -> Graph` in 3D space. | Provide an instant `"Skip to Studio"` / `Cmd+K` bypass so power users go straight to tools. |
| 3 | **Object click momentum** | **Motion** (`drag`, `dragMomentum`, spring physics) or **GSAP `Draggable` + Inertia** | **Interactive Graph Nodes & Floating Playback Dock**: Dragging a graph vertex or floating toolbar carries natural velocity & soft bounce. | Clamp momentum bounds inside the viewport so nodes never fly off-screen. |
| 4 | **Particle disintegration** | **HTML5 Canvas pixel-grid burst** or **Three.js `Points` / `BufferGeometry`** | **Node Deletion / Heap Pop / Clear Grid**: Removing a BST/Linked-List node or clearing a maze gently scatters its outline into theme-colored particles (~300ms). | Cap particle count (`<= 120` per node) and skip entirely when stepping faster than `2x`. |
| 5 | **Genie scroll** | **GSAP `Flip` + SVG Cubic-Bézier / CSS `clip-path`** | **Docking Inspector Panels**: Minimizing the Code Tracer or Call Stack panel funnels smoothly into its bottom-bar dock pill. | Keep duration `<= 280ms` with ease-out curve (`cubic-bezier(0.22, 1, 0.36, 1)`). |
| 6 | **3D product flip** | **CSS `perspective: 1000px` + `preserve-3d` + Motion spring `rotateY(180deg)`** | **Algorithm Explorer Cards**: Front shows live mini-preview & Big-O; clicking/flipping reveals trade-offs, invariants & real-world uses. | Ensure `backface-visibility: hidden` and keyboard `Enter`/`Space` flip parity. |
| 7 | **Hyperspace tunnel** | **Three.js Z-axis instanced streak field** or **CSS `animation-timeline: scroll()`** | **Warp Portal / "10,000-Element Benchmark" Intro**: Subtle warp transition when launching massive Web Worker benchmarks. | Keep opacity low (`<= 0.25`) behind UI text to preserve WCAG AA contrast. |
| 8 | **Clip-path reveal** | **View Transitions API** (`document.startViewTransition`) + CSS `clip-path: circle(...)` | **Theme Switcher & Category Transitions**: Switching from *Manim Dark* to *Swiss Paper Light* expands radially from the clicked theme button! | Fallback cleanly to instant swap if View Transitions API is unsupported. |
| 9 | **Cylinder carousel** | **GSAP `Draggable` + CSS `preserve-3d` (`cos`/`sin` ring math)** | **Explore Hub "Pick a Data Structure" Wheel**: Interactive 3D cylinder showcasing all 11 DSA families. | Pair with a flat keyboard-accessible search grid (`Cmd+K`) for fast direct selection. |
| 10 | **Agentic build** | **Motion staggered springs + `motion-primitives` text scramble + Shiki progressive reveal** | **"Auto-Construct / Maze & Tree Builder"**: When generating a random AVL tree, Trie, or maze, nodes/walls assemble sequentially with live narration as if constructed by an agent. | Allow instant `"Complete Now"` skip button. |

### 6 Bonus DSA-Specific Micro-Interactions
1. **Shared-Element Array Swaps (`Motion layoutId`)**: Array items physically arc past each other rather than teleporting.
2. **Elastic SVG Pointer Curves**: Linked-list and tree edges use cubic Bézier paths that smoothly morph during AVL/Red-Black rotations.
3. **Rolling Tabular Metrics (`motion-primitives` Sliding Number)**: Live comparison/swap counters tick smoothly without layout shift.
4. **BFS / Dijkstra Wavefront Pulse**: Newly visited grid cells trigger a short radial ring ripple tinted by `--dsa-frontier -> --dsa-visited`.
5. **Synthesized Algorithmic Sound (Web Audio API — Optional Mute Toggle)**: Maps array bar height or tree depth to soft pentatonic sine/marimba notes (classic sorting visualizer feel).
6. **Constraint Error Shake + Sonner Toast**: Attempting invalid operations (e.g., Dijkstra with negative edges, popping an empty stack) triggers a subtle `4px` spring shake + actionable Sonner toast.
