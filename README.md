# SnapZone

**Your moments. Beautifully organized.**

SnapZone is a premium, frontend-only photo upload and preview gallery built with
vanilla HTML5, CSS3 and JavaScript (ES6+). No frameworks, no backend, no build
step required — every image is validated, previewed with the `FileReader` API and
persisted in your browser with **IndexedDB**, so your gallery survives a page
refresh and nothing ever leaves your device.

## Features

- **Drag-and-drop or click-to-browse uploads** with multiple file selection
- **Instant browser-side previews** via `FileReader` + `readAsDataURL()`
- **File validation** — JPG / JPEG / PNG / WEBP only, 5 MB maximum per image, duplicate detection, informative rejection messages
- **Responsive CSS Grid gallery** with hover overlays, filename, file size and upload date
- **Sorting** — newest first, oldest first, filename A–Z, size smallest-first
- **Filtering** — all images, JPG/JPEG, PNG, WEBP
- **Full-screen viewer** with previous/next navigation, arrow-key support and Escape to close
- **Gallery statistics** — total images, total size, largest file, last upload
- **Individual delete and confirmed Clear All**
- **IndexedDB persistence** — images are restored automatically on reopen
- **Toast notifications** and loading indicators for every action

## Project structure

```
SnapZone/
  index.html    Page structure, inline SVG icons
  style.css     Design system, layout, responsive rules
  script.js     Upload, validation, gallery, viewer, IndexedDB logic
  README.md     This file
  .gitignore    Files Git should ignore
```

## Getting started

### Option 1 — open directly

1. Download or clone the project folder.
2. Double-click `index.html` (or open it in your browser).
3. That's it — everything runs in the browser.

> Note: the page loads the Inter and Playfair Display fonts from Google Fonts,
> so an internet connection is needed for the exact typography. All app
> functionality is fully offline.

### Option 2 — VS Code + Live Server (recommended for editing)

1. Open the `SnapZone` folder in **VS Code**.
2. Install the **Live Server** extension (Ritwick Dey) if you don't have it.
3. Right-click `index.html` → **Open with Live Server**.
4. Edit any file and the browser reloads automatically.

### Option 3 — Vite dev server (optional)

If you have Node.js installed:

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
npm run preview  # preview the production build
```

## Browser storage

Images and metadata (name, size, type, upload date and the Base64 data URL) are
stored in an IndexedDB database named `snapzone-db`, in an object store called
`images`. Deleting an image removes its record; **Clear All** empties the store.
Clearing your browser's site data will also remove stored images.

## Git and GitHub setup

The commits and push below are **not** performed for you — run them yourself.

### 1. Initialize Git

```bash
cd SnapZone
git init
git add .
git commit -m "Initial commit: SnapZone photo gallery"
```

### 2. Create the GitHub repository

1. Go to <https://github.com/new>.
2. Name the repository (for example `snapzone`), leave it empty (no README),
   and click **Create repository**.

### 3. Connect and push

```bash
git branch -M main
git remote add origin https://github.com/<your-username>/snapzone.git
git push -u origin main
```

Replace `<your-username>` with your GitHub username. Future changes follow the
usual loop:

```bash
git add .
git commit -m "Describe your change"
git push
```

## Tech stack

- HTML5 (semantic markup, inline SVG icons)
- CSS3 (custom properties, CSS Grid, flexbox, animations)
- Vanilla JavaScript (ES6+, `FileReader`, `IndexedDB`, async/`Promise` patterns)

No external frameworks, no backend, no paid services, no external stock images.

## License

Released for educational use. Do whatever you like with it.

## Website Images

![Image 1](1.jpeg)
![Image 2](2.jpeg)
![Image 3](3.jpeg)
![Image 4](4.png)
![Image 5](5.png)
![Image 6](6.png)
![Image 7](7.png)
![Image 8](8.png)
![Image 9](9.png)
![Image 10](10.png)
![Image 11](11.png)
![Image 12](12.png)
![Image 13](13.png)
![Image 14](14.png)
![Image 15](15.png)
![Image 16](16.png)
![Image 17](17.png)
