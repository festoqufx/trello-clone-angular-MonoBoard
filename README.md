# MonoBoard — Trello Clone in Angular

A clean, modern, minimalist **black-and-white Kanban board** built with **Angular 22**, **Angular CDK**, and **Signals**, featuring full **Light Mode & Dark Mode** support, smooth drag-and-drop workflows, rich card management, local persistence, and zero-config **Vercel deployment**.

---

## Highlights & Features

### Minimalist Monochrome Design & Theming
- **Clean Black-and-White Color Palette:** High-contrast architectural surfaces, hairline borders, dot-grid canvas, crisp typography (`Inter` + `JetBrains Mono`), and WCAG-compliant readability in every state.
- **Full Light Mode & Dark Mode Support:** Instant theme switching from the top bar, sidebar, or keyboard shortcut (`T`), backed by `localStorage` persistence, `prefers-color-scheme` system detection, and a zero-flash inline boot script.
- **Responsive Across All Devices:** Adaptive desktop sidebar, collapsible mobile/tablet overlay drawer, smooth horizontal track scrolling with scroll-snap on touch devices, and mobile-friendly modals.
- **Accessibility First:** Semantic landmarks, visible high-contrast focus outlines (`:focus-visible`), focus-trapped dialogs (`@angular/cdk/a11y`), ARIA live notifications, and keyboard-accessible card movement across lists.

### Kanban Productivity Capabilities
- **Multi-Board Workspace:** Switch between multiple boards, create new boards, rename boards inline, duplicate boards, or delete boards.
- **Full Column (List) Management:** Add new lists, reorder columns via horizontal drag-and-drop, inline rename titles, collapse lists into compact vertical strips, sort cards (newest, oldest, priority, A–Z), duplicate lists, or delete lists.
- **Rich Card Management:**
  - Drag-and-drop cards smoothly within or across columns.
  - Inline **Quick Add** at the bottom of every column or full **Card Editor Modal**.
  - Title, detailed description, assignee/speaker with monogram avatar, due date with overdue/due-soon badges, priority levels (`High`, `Medium`, `Low`), and issue types (`Epic`, `Story`, `Task`, `Sub-task`, `Bug`).
  - Interactive **Checklists** with live completion progress bars.
  - Adaptive **Monochrome Tag Tones** (`Ink`, `Charcoal`, `Slate`, `Ash`, `Outline`, `Ghost`) that maintain crisp contrast in both Light and Dark Mode.
  - Optional cover image URL with grayscale monochrome framing and automatic error fallback.
- **Real-Time Search & Filtering:** Filter cards instantly by search query (`/`), issue type, priority, and tag, alongside live board task completion metrics.
- **Persistence, Undo & Portability:** Automatic `localStorage` state persistence, non-blocking **Undo** notifications for deletions, one-click **Export / Import JSON** backups, and **Reset Demo Data**.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `/` | Focus instant card search |
| `N` | Create a new detailed card |
| `T` | Toggle Light Mode / Dark Mode |
| `B` | Toggle workspace sidebar |
| `F` | Toggle filter bar |
| `?` | Open keyboard shortcuts modal |
| `Esc` | Close active modal/menu or clear search |

---

## Tech Stack

- **Runtime:** Node.js `24.x` (LTS)
- **Framework:** Angular `22.x` (Standalone Components, Signals, `@angular/build:application`)
- **Drag & Drop / Accessibility:** `@angular/cdk` (`DragDropModule`, `A11yModule`)
- **Language:** TypeScript `6.0` (Strict Mode + Strict Templates)
- **Testing:** Vitest (`@angular/build:unit-test`)
- **Styling:** Modern SCSS with semantic CSS Custom Properties (zero heavy UI framework bloat)

---

## Getting Started

### Prerequisites

- **Node.js 24.x** (LTS) — `.nvmrc` is included (`nvm use`).
- **npm** (bundled with Node.js).

### Installation & Development

```bash
# Install dependencies
npm install

# Start the development server at http://localhost:4200
npm start
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm start` | Launch local Angular dev server (`http://localhost:4200`) |
| `npm run build` | Create an optimized production build in `dist/trello-clone-angular/browser` |
| `npm run watch` | Build in development mode and watch for file changes |
| `npm test` | Run unit tests once using Vitest |
| `npm run typecheck` | Run strict TypeScript type checking without emitting files |

---

## Deploying to Vercel

This repository is pre-configured for immediate, zero-issue deployment on **Vercel**:

- **`vercel.json`** sets:
  - `framework`: `"angular"`
  - `buildCommand`: `"npm run build"`
  - `outputDirectory`: `"dist/trello-clone-angular/browser"`
  - SPA fallback `rewrites` so all routes resolve cleanly to `/index.html`
- **`package.json`** specifies `"engines": { "node": "24.x" }` so Vercel automatically builds with Node.js 24.x (no legacy OpenSSL flags required).

### Deploy via Vercel Dashboard
1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the auto-detected settings from `vercel.json` and click **Deploy**.

### Deploy via Vercel CLI
```bash
npm i -g vercel
vercel --prod
```

---

## Project Structure

```text
├── vercel.json                        # Vercel build, output path, SPA rewrites & headers
├── .nvmrc                             # Pins Node.js 24 LTS
├── angular.json                       # Modern @angular/build application & unit-test config
├── package.json                       # Angular 22 dependencies & Node 24.x engine
└── src/
    ├── index.html                     # Zero-flash Light/Dark theme boot script & typography
    ├── styles.scss                    # Monochrome Light & Dark CSS custom property tokens
    ├── main.ts                        # Standalone application bootstrap
    └── app/
        ├── app.component.*            # Kanban board canvas, filters, DnD & keyboard shortcuts
        ├── board.service.ts           # Signal-based workspace store, undo & localStorage sync
        ├── data.json                  # Default multi-board seed workspace
        ├── drawer/                    # Collapsible sidebar, multi-board switcher & top bar
        ├── card/                      # Monochrome card UI with checklist & move menu
        ├── edit-talk/                 # Full card editor modal (tags, checklist, priority, due date)
        ├── delete-talk/               # Accessible confirmation dialog
        └── shared/
            ├── appConstants.ts        # Monochrome issue type, priority & tag tone tokens
            ├── models/schema.model.ts # TypeScript domain interfaces
            ├── services/theme.service.ts # Light/Dark mode signal service
            └── components/shortcuts-dialog/ # Keyboard shortcuts modal
```

---

## License

MIT — originally inspired by `sumitvekariya/trello-clone-angular`, modernized and redesigned for Angular 22, Node.js 24, and Vercel.



1234