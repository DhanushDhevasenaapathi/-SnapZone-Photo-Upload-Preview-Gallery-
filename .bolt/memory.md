# Project memory

## Product intent & audience

- **SnapZone** — premium frontend-only photo upload & preview gallery ("Your moments. Beautifully organized.").
- Academic project graded against a strict spec, but quality bar is commercial SaaS. End user runs it locally in VS Code; no deployment/publishing requested.

## Brand personality & voice

- Professional, polished, premium — not a generic template. Refined, confident, minimal UI copy.

## Visual design & UX direction

- Exact palette: primary purple `#7C3AED`, lavender `#C4B5FD`, charcoal `#1F2937`, bg `#F8FAFC`, white, secondary text `#64748B`, success `#16A34A`, error `#DC2626`.
- Typography: Playfair Display (headings), Inter (body/UI), with system-font fallbacks.
- Premium SaaS aesthetic: subtle shadows, rounded corners, generous spacing, smooth micro-interactions, hover overlays, refined hover states.
- Layout: navbar, hero, drag-and-drop upload zone with custom button, gallery stats + toolbar, responsive CSS Grid gallery, full-screen viewer modal, footer. Responsive desktop→mobile.
- Components/patterns: toast notifications, empty-state design, confirm dialog for Clear All, drag-over visual state, keyboard support in viewer (arrows, Escape).

## Decisions, constraints & rationale

- Vanilla HTML5/CSS3/ES6 JS only (React allowed but not used); no frameworks, TypeScript, backend, paid services, or stock images; inline SVG icons.
- File structure: `SnapZone/` with `index.html`, `style.css`, `script.js`, `README.md`, `.gitignore`; starter files removed; script loaded as module for the Vite bundler in the scaffold.
- Uploads must use `FileReader` + `readAsDataURL()` (onload/onerror) — **not** `URL.createObjectURL()`; validation before preview.
- Validation rules: JPG/JPEG/PNG/WEBP only, ≤5 MB per file; valid files in a mixed batch still process; informative messages; duplicate prevention.
- Persistence: IndexedDB (store image data + metadata; restore on load; delete/remove on delete and Clear All; graceful storage errors). localStorage explicitly avoided for large Base64 collections.
- Gallery: card metadata (filename, size), per-card delete + full preview, 4 sort modes (newest, oldest, filename A–Z, size asc), 4 filters (all/JPG/PNG/WEBP), image count, viewer with prev/next, position indicator, keyboard nav.
- README carries setup + Git/GitHub instructions; commits/push are left to the user (never claim they were done). No placeholders or partial code.
- Testing is code-verified + build-passes only (no browser in env); honest reporting of this limitation to the user.

## Open questions & assumptions

- Masonry layout was optional; CSS Grid baseline assumed sufficient unless user asks otherwise.
- Live-browser verification of uploads, refresh persistence, and viewer keyboard controls is deferred to the user.
- Whether the academic grader requires the plain-files version (no Vite scaffold) is unconfirmed; current setup works both via bundler and as static files.