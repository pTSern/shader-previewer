# Cocos Shader Preview (v2.4.x Live Material & `.effect` IDE)

Standalone zero-dependency WebGL live shader IDE & reviewer for **Cocos Creator 2.4.x** `.effect` shaders and `.mtl` materials with a VS Code-style Cocos 2.4 IntelliSense editor, priority-queued Large-Icon shader preview baking, dynamic image switching, Split A/B wipe, and built-in MCP live sync.

*(Cocos Creator 3.x backend adapter is reserved in `cocos24-compiler.js` for a future release.)*

## Quick Start

### Local Server + Auto-Scan + Live Hot-Reload + MCP (Recommended)
Double-click `tools/shader-preview/start.bat` or run:
```powershell
node tools/shader-preview/server.js
```
- **Web UI**: `http://127.0.0.1:4178/`
- **MCP (Streamable HTTP)**: `http://127.0.0.1:4178/mcp`
- **MCP (Legacy SSE)**: `http://127.0.0.1:4178/sse`

### Standalone Direct Browser Open
Open `tools/shader-preview/index.html` directly and drop `.effect`, `.mtl`, or image files (`.png`, `.jpg`, `.webp`) onto the window.

## 4-Zone IDE Layout
- **Left Dock — Cocos 2.4 Pro Code Panel**:
  - **`.effect` Hybrid Syntax Highlighting + IntelliSense (`code-intel-24.js` & `code-editor.js`)**: Context-aware autocomplete for `CCEffect` YAML keys & Cocos 2.4 blend/cull/depth enums, `#include <...>` official 2.4 chunks + workspace `.inc`/`.chunk` files, `#if` macros (`USE_TEXTURE`, `USE_ALPHA_TEST`, `USE_TINT`, `CC_USE_MODEL`, ...), GLSL ES built-in functions & signatures, Cocos 2.4 built-ins (`cc_time`, `CCTexture`, `ALPHA_TEST`), live document symbols, and comment-aware member swizzles (`u_timeParams.` -> `.x elapsed`, `.y speed`, ...).
  - **`.mtl` JSON Theme**: Full JSON syntax highlighting with live material completion and two-way Inspector sync.
  - **`GLSL Vert` / `GLSL Frag` Review Tabs + Readonly Library Buffer Tabs**: Read-only syntax-highlighted transpiled WebGL1 output plus on-demand readonly virtual tabs (`<cc-global>`, `<cc-local>`, `<alpha-test>`, `<texture>`, `<gamma>`, `<common>`, workspace `.inc`/`.chunk`, etc.) opened via `gd`.
  - **Wrap Line Mode (`Wrap` toggle / `<Space><Space>w`)**: Soft-wrapping with scrollbar-matched layout width and synchronized wrapped line-number gutter heights.
  - **Neovim-Aligned Vim Mode (`Vim` toggle)**: Full modal editing (Normal, Insert, Visual, V-Line, `:` Ex commands, `/` `?` search, hybrid relative line numbers, block cursor, active-line bar, yank flash, per-buffer Undo/Redo) with Space leader:
    - `K` / `<Space>ch` — Floating code description hover card
    - `gd` — Go to definition (in-file symbol or opens readonly virtual library tab for `<cc-global>`, `cc_time`, `CCTexture`, `ALPHA_TEST`, etc.); `gb` / `Ctrl+O` jumps back
    - `<Space>rn` / `<Space>ri` — Quick rename symbol in file with live occurrence highlighting
    - `Ctrl+K` / `Ctrl+J` (Normal & Visual) — Swap/push current line(s) up or down
    - `<Tab>j` / `<Tab>k` / `<Tab>c` — Switch / close buffer tabs
  - **4 Switchable Themes**: One Dark Pro, VS Code Dark+, Tokyo Night, Monokai Pro.
- **Center — Live WebGL Viewport + Split A/B Wipe (`2`) + Transport Bar**:
  - Exact Cocos Creator 2.4 UV orientation (`uv.y = 0` top, `uv.y = 1` bottom), `a_color` + Spine `a_color0`, multi-sampler support, cursor zoom/pan, and live clock with automatic script-time uniform binding (`u_timeParams.x`, `u_waveParams.x`, `cc_time.x`).
- **Right Dock — Cocos 2.4 Material Inspector (`Properties`, `Stage`, `Info`)**:
  - Live `#if` defines, sampler pickers/wrap/filter/FlipY/PMA, auto-detected color pickers, inline GLSL comment component labels, per-component `⏱` clock binding, quad size presets, Dynamic Atlas `u_uvRect` simulator, and Live Dynamic Text generator.
- **Bottom Dock — Large-Icon Project Assets (`Shaders`, `Images`) & Nearby `Log` Panel**:
  - **Priority-Queued Offscreen Baker (`shader-baker.js`)**: Gently pre-bakes 144×144 visual preview cards for every workspace & built-in shader on a single offscreen WebGL context using idle background slices (pauses automatically while editing). Clicking a shader loads it immediately at Priority 0; hovering promotes unbaked tiles to the front of the queue.
  - **Large-Icon Images Browser**: Built-in dynamic textures + auto-scanned project images with lazy thumbnails, folder filter, search, upload, and `Ctrl+V` paste.
  - **Log Panel**: Timestamped compile telemetry, live hot-reload/save receipts, and **clickable `Jump` buttons** that open the exact error line in the Left Code Panel.
