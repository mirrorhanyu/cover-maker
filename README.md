# Cover Maker 🎨

An elegant, agent-triggered, human-operated cover image editor CLI tool. Designed for seamless collaboration between AI coding agents and human users.

The Agent launches the CLI, the CLI sets up a local Fastify server and opens a gorgeous React-based editor in the browser. The user designs their layout, types headings, clicks export, and the process completes, saving the output files and returning control to the Agent with structured NDJSON telemetry.

---

## Key Features

- **Double-buffered CLI Output Modes:** Colored logs for human operators, strict NDJSON events (ready, editing, completed, cancelled, error) for parsing AI agents.
- **Path-Traversal Guards:** Safe middleware defending against directory attacks.
- **On-the-fly Image Resizing:** High-performance caching LRU thumbnail server backed by `sharp`.
- **Advanced Konva Canvas Editing:**
  - Full positioning, scale, tilt, rotation handles.
  - Text formatting (Bold, Italic, Underline), custom sizes, fonts (Outfit, Inter, Arial, Impact).
  - Rich shadow glows, outlining thickness, layer transparency controls.
  - Multi-dimensional depth arrangements (Z-index top/bottom/up/down sorting).
- **Premium Design & UX Engine:**
  - **Heavy Typography Support:** Pre-loaded Alibaba PuHuiTi 3.0 Black (115) font for ultra-heavy, high-impact marketing designs.
  - **In-place Double-Click Text Editing:** Double-click any text layer to spawn a scaled, HTML-based editor textarea. The bounding box and yellow backgrounds stretch and resize in real-time as you type.
  - **Magnetic Snap-to-Align Guidelines:** Dotted snap guides appear dynamically when dragging items close to canvas edges or the geometric center, enabling instant pixel-perfect layouts.
  - **Delete Keyboard Shortcut:** Simply press `Delete` or `Backspace` to remove selected items (with automatic focus-protection inside edit forms).
- **Auto-arrangement Presets:** 3x1 grids, grid divisions, and a highly customizable yellow badge preset that auto-sizes to any dynamic content.
- **State Restoration & History:** Smooth undo/redo stack tracking canvas updates.

---

## Quickstart

### Prerequisites
- Node.js >= 20
- pnpm

### Installation & Build

```bash
# Clone the repository and install dependencies
pnpm install

# Build both Fastify backend server and React frontend bundle
pnpm build
```

### Running the CLI

Since the package is linked globally (via `npm link`), you can run it directly from any directory using the `cover-maker` command!

It supports two input styles:

#### Style 1: Positional Arguments
```bash
cover-maker <input_dir> <output_dir> [options]
```

Example:
```bash
cover-maker ./my-photos ./my-covers
```

#### Style 2: Option Flags
```bash
cover-maker -i <input_dir> -o <output_dir> [options]
```

Example:
```bash
cover-maker -i ./my-photos -o ./my-covers
```

---

## Local Development

You can run the backend server and frontend development client in hot-reload mode:

```bash
# Terminal 1: Launch Fastify backend on port 5173
pnpm dev:server

# Terminal 2: Launch Vite React client on port 5174 (automatically proxying /api to 5173)
cd web
pnpm dev
```

---

## License

MIT
