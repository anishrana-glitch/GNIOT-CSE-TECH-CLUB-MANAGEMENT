---
applyTo: "frontend/**"
---

# Frontend Instructions

- Use React, JavaScript, Vite, and Tailwind CSS. Follow the existing structure and do not migrate to another framework.
- Use React Router for navigation, TanStack Query for server state, and React Hook Form with Zod for forms when those libraries are needed.
- Reuse existing components and styles before adding new abstractions.
- Keep components focused and accessible. Use semantic HTML and meaningful labels.
- Use Axios or Fetch consistently with the project's established API client pattern; do not add a competing HTTP library.
- Keep public, verified-student, and administrator concerns clearly separated in routes and UI components.
- Do not implement authentication assumptions without coordinated backend contracts.
- Preserve existing behavior and run `npm run lint` and `npm run build` for applicable frontend changes.
- Add Vitest coverage when meaningful behavior is introduced or corrected.

## GNIOT Scroll Film

Apply this section when implementing the Scroll Film experience. It is a feature-specific design and structure guide; it does not by itself authorize replacing the existing React/Vite application shell or restructuring unrelated frontend code. Coordinate any such migration with the project lead.

### Target Structure

```text
frontend/
├── index.html              Page shell (canvas and HUD)
├── public/
│   └── fonts/              .woff2 font files
├── src/
│   ├── main.js             Starts the site and registers scenes
│   ├── styles/
│   │   ├── fonts.css        Font declarations
│   │   ├── tokens.css       Colors, fonts, and spacing
│   │   └── hud.css          Navigation, panels, dialog, and mobile sheet
│   ├── data/
│   │   └── events.js        Monthly events list
│   ├── core/                scroll.js, loop.js, utils.js
│   ├── scenes/              _blank.js, globe-river.js
│   └── ui/                  calendar.js, detail.js, sheet.js
├── sandbox/
│   └── index.html            Single-scene test page with progress slider
└── README.md                 Setup and contributor rules
```

Treat this as the Scroll Film target structure, not a description of files that already exist. Keep changes scoped to the approved feature.

### Fonts

Store `.woff2` files in `public/fonts/` and declare them in `src/styles/fonts.css`.

| Font | Role | Usage | Weights |
| --- | --- | --- | --- |
| Syne | Brand and headings | Wordmark and titles | 500, 700 |
| Cormorant Garamond | Month names | Large month text | 500 |
| Hanken Grotesk | Body | Paragraphs and dialog buttons | 400, 600 |
| JetBrains Mono | HUD labels | Navigation, captions, and calendar numbers | 400, 500 |

Canvas text must wait for its fonts before the first frame:

```js
await Promise.all([
  document.fonts.load('700 32px Syne'),
  document.fonts.load('500 16px "JetBrains Mono"'),
]);
```

### Design Tokens

Define tokens in `src/styles/tokens.css` and use tokens rather than raw colors or font names in scenes.

| Token | Value | Meaning |
| --- | --- | --- |
| `--bg` | `#000000` | Page background |
| `--gold` | `#ffb000` | Main accent |
| `--orange` | `#ff7a00` | Secondary accent |
| `--text` | `#f3ede4` | Body text |
| `--mute` | `rgba(243,237,228,0.62)` | Secondary text |
| `--line` | `rgba(255,255,255,0.16)` | Borders |
| `--glass` | `rgba(255,255,255,0.06)` | Panel fill |
| `--brand` | `Syne` | Brand and heading font stack |
| `--serif` | `Cormorant Garamond` | Month-name font stack |
| `--mono` | `JetBrains Mono` | HUD font stack |
| `--body` | `Hanken Grotesk` | Body font stack |

### Existing Code Placement

When migrating the current Scroll Film implementation, place related code as follows:

| Existing code | Target file |
| --- | --- |
| `MONTHS`, `MON`, `EVENTS` | `src/data/events.js` |
| `clamp`, `ease`, `lerp`, `rgb`, `mix`, `rnd` | `src/core/utils.js` |
| `onScroll`, `snap`, `goP`, `step` | `src/core/scroll.js` |
| `draw`, `resize`, `buildLUT`, `pathAt` | `src/scenes/globe-river.js` |
| `renderMonth`, `overlay` | `src/ui/calendar.js` |
| `openDetail`, `closeDetail` | `src/ui/detail.js` |
| `openSheet`, `closeSheet` | `src/ui/sheet.js` |

### Blank Scene Contract

New scenes should follow this lifecycle and be registered from `main.js`:

```js
export default {
  id: 'blank',
  range: [0.0, 0.2],
  init(ctx) {},
  draw(p, t, ctx) {
    ctx.c2d.clearRect(0, 0, ctx.width, ctx.height);
  },
  destroy() {},
};

scenes.register(blank);
```

`init` runs once to create objects or load assets; `draw` runs each frame (`p` is scene progress from 0 to 1 and `t` is elapsed seconds); `destroy` releases listeners and resources when leaving the scene.

### Scroll Film Contributor Rules

1. Keep one scene per file and one owner per file.
2. Use design tokens in scenes; do not hard-code colors or font names there.
3. Clean up listeners and resources in `destroy()`.
4. Disable continuous motion when `prefers-reduced-motion` is enabled.
5. Test at desktop width and at 760px or less.
6. Only admins may edit `tokens.css`, `events.js`, and files under `core/`.
