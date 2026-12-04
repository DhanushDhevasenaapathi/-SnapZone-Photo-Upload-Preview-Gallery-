/* ==========================================================================
   SnapZone — script.js
   Upload handling (FileReader), validation, gallery rendering, viewer modal
   and IndexedDB persistence.
   ========================================================================== */

"use strict";

/* --------------------------------------------------------------------------
   Configuration
   -------------------------------------------------------------------------- */
const ACCEPTED_TYPES = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
};

const ACCEPTED_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const DB_NAME = "snapzone-db";
const DB_VERSION = 1;
const STORE_NAME = "images";

/* --------------------------------------------------------------------------
   DOM references
   -------------------------------------------------------------------------- */
const dom = {
  fileInput: document.getElementById("fileInput"),
  dropzone: document.getElementById("dropzone"),
  browseBtn: document.getElementById("browseBtn"),
  navUploadBtn: document.getElementById("navUploadBtn"),
  heroUploadBtn: document.getElementById("heroUploadBtn"),
  emptyUploadBtn: document.getElementById("emptyUploadBtn"),

  uploadStatus: document.getElementById("uploadStatus"),
  uploadStatusText: document.getElementById("uploadStatusText"),
  uploadStatusFill: document.getElementById("uploadStatusFill"),
  uploadStatusDismiss: document.getElementById("uploadStatusDismiss"),

  statsTotal: document.getElementById("statTotal"),
  statsSize: document.getElementById("statSize"),
  statsLargest: document.getElementById("statLargest"),
  statsLast: document.getElementById("statLast"),

  filterGroup: document.getElementById("filterGroup"),
  sortSelect: document.getElementById("sortSelect"),
  clearAllBtn: document.getElementById("clearAllBtn"),

  galleryGrid: document.getElementById("galleryGrid"),
  emptyState: document.getElementById("emptyState"),
  emptyTitle: document.getElementById("emptyTitle"),
  emptyText: document.getElementById("emptyText"),

  viewer: document.getElementById("viewer"),
  viewerBackdrop: document.getElementById("viewerBackdrop"),
  viewerClose: document.getElementById("viewerClose"),
  viewerPrev: document.getElementById("viewerPrev"),
  viewerNext: document.getElementById("viewerNext"),
  viewerImg: document.getElementById("viewerImg"),
  viewerFilename: document.getElementById("viewerFilename"),
  viewerPosition: document.getElementById("viewerPosition"),

  confirmDialog: document.getElementById("confirmDialog"),
  confirmBackdrop: document.getElementById("confirmBackdrop"),
  confirmCancel: document.getElementById("confirmCancel"),
  confirmAccept: document.getElementById("confirmAccept"),

  toastRegion: document.getElementById("toastRegion"),
};

/* --------------------------------------------------------------------------
   State
   -------------------------------------------------------------------------- */
let galleryImages = []; // [{ id, name, size, type, dataUrl, uploadedAt }]
let activeFilter = "all";
let activeSort = "newest";
let viewerIndex = -1; // index into the currently rendered (visible) list
let visibleImages = [];

/* --------------------------------------------------------------------------
   Utilities
   -------------------------------------------------------------------------- */
function generateId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getFileExtension(filename) {
  const match = /\.([a-z0-9]+)$/i.exec(filename);
  return match ? match[1].toLowerCase() : "";
}

function getFormatLabel(type, filename) {
  const ext = getFileExtension(filename);
  if (type === "image/jpeg") return ext === "jpeg" ? "JPEG" : "JPG";
  if (type === "image/png") return "PNG";
  if (type === "image/webp") return "WEBP";
  return ext.toUpperCase() || "IMG";
}

function getFilterGroup(type, filename) {
  const ext = getFileExtension(filename);
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/jpeg") return "jpg";
  return ["jpg", "jpeg"].includes(ext) ? "jpg" : ext;
}

/* --------------------------------------------------------------------------
   IndexedDB layer
   -------------------------------------------------------------------------- */
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("uploadedAt", "uploadedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore(mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const store = transaction.objectStore(STORE_NAME);
        const request = operation(store);

        transaction.oncomplete = () => resolve(request ? request.result : undefined);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      })
  );
}

function dbGetAll() {
  return withStore("readonly", (store) => store.getAll());
}

function dbPut(record) {
  return withStore("readwrite", (store) => store.put(record));
}

function dbDelete(id) {
  return withStore("readwrite", (store) => store.delete(id));
}

function dbClear() {
  return withStore("readwrite", (store) => store.clear());
}

/* --------------------------------------------------------------------------
   Toast notifications
   -------------------------------------------------------------------------- */
const TOAST_ICONS = {
  success:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>',
  error:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8h.01M12 12v4"/></svg>',
};

function showToast(message, variant = "info", duration = 4200) {
  const toast = document.createElement("div");
  toast.className = `toast toast--${variant}`;
  toast.setAttribute("role", "status");

  const icon = document.createElement("span");
  icon.className = "toast__icon";
  icon.innerHTML = TOAST_ICONS[variant] || TOAST_ICONS.info;

  const text = document.createElement("span");
  text.textContent = message;

  toast.append(icon, text);
  dom.toastRegion.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add("toast--leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, duration);
}

/* --------------------------------------------------------------------------
   File validation
   -------------------------------------------------------------------------- */
function validateFile(file) {
  const extension = getFileExtension(file.name);

  if (!ACCEPTED_EXTENSIONS.includes(extension) || !ACCEPTED_TYPES[file.type]) {
    return `“${file.name}” was skipped: unsupported format. Please use JPG, JPEG, PNG or WEBP.`;
  }

  if (file.size > MAX_FILE_SIZE) {
    return `“${file.name}” was skipped: it is ${formatFileSize(file.size)}, above the 5 MB limit.`;
  }

  if (file.size === 0) {
    return `“${file.name}” was skipped: the file appears to be empty.`;
  }

  return null;
}

function isDuplicate(file, incomingRecords) {
  return galleryImages.concat(incomingRecords).some(
    (img) => img.name === file.name && img.size === file.size
  );
}

/* --------------------------------------------------------------------------
   FileReader upload pipeline
   -------------------------------------------------------------------------- */
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(reader.error || new Error(`The file “${file.name}” could not be read.`));
    reader.onabort = () => reject(new Error(`Reading “${file.name}” was cancelled.`));

    reader.readAsDataURL(file);
  });
}

function handleFiles(fileList) {
  const files = Array.from(fileList);
  if (files.length === 0) return;

  const incoming = [];
  const skipped = [];

  // Validate every file first; valid ones continue even when others fail.
  for (const file of files) {
    const error = validateFile(file);
    if (error) {
      skipped.push(error);
    } else if (isDuplicate(file, incoming)) {
      skipped.push(`“${file.name}” was skipped: it is already in your gallery.`);
    } else {
      incoming.push(file);
    }
  }

  skipped.slice(0, 3).forEach((message) => showToast(message, "error", 5200));
  if (skipped.length > 3) {
    showToast(`${skipped.length - 3} more file(s) were skipped.`, "info");
  }

  if (incoming.length === 0) return;

  showUploadStatus(`Processing 0 / ${incoming.length} image(s)…`, 0);

  let processed = 0;
  let added = 0;
  let failed = 0;

  incoming.forEach((file, position) => {
    readFileAsDataUrl(file)
      .then((dataUrl) => {
        const record = {
          id: generateId(),
          name: file.name,
          size: file.size,
          type: file.type,
          dataUrl,
          uploadedAt: Date.now() + position, // stable ordering within a batch
        };
        return dbPut(record).then(() => {
          galleryImages.push(record);
          added += 1;
        });
      })
      .catch(() => {
        failed += 1;
      })
      .finally(() => {
        processed += 1;
        const percent = Math.round((processed / incoming.length) * 100);
        showUploadStatus(`Processing ${processed} / ${incoming.length} image(s)…`, percent);

        if (processed === incoming.length) {
          finishBatch(incoming.length, added, failed);
        }
      });
  });
}

function finishBatch(total, added, failed) {
  hideUploadStatus();

  if (added > 0) {
    sortImages();
    renderGallery();
    renderStats();
    showToast(
      `${added} image${added === 1 ? "" : "s"} added to your gallery.`,
      "success"
    );
  }

  if (failed > 0) {
    showToast(
      `${failed} image${failed === 1 ? "" : "s"} could not be saved to browser storage.`,
      "error"
    );
  }

  if (added === 0 && failed === 0 && total > 0) {
    showToast("No new images were added.", "info");
  }
}

/* --------------------------------------------------------------------------
   Upload status indicator
   -------------------------------------------------------------------------- */
let statusHideTimer = null;

function showUploadStatus(text, percent) {
  window.clearTimeout(statusHideTimer);
  dom.uploadStatus.hidden = false;
  dom.uploadStatusText.textContent = text;
  dom.uploadStatusFill.style.width = `${percent}%`;
}

function hideUploadStatus() {
  dom.uploadStatusFill.style.width = "100%";
  statusHideTimer = window.setTimeout(() => {
    dom.uploadStatus.hidden = true;
    dom.uploadStatusFill.style.width = "0%";
  }, 500);
}

/* --------------------------------------------------------------------------
   Sorting and filtering
   -------------------------------------------------------------------------- */
function sortImages() {
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

  switch (activeSort) {
    case "oldest":
      galleryImages.sort((a, b) => a.uploadedAt - b.uploadedAt);
      break;
    case "name":
      galleryImages.sort(byName);
      break;
    case "size":
      galleryImages.sort((a, b) => a.size - b.size);
      break;
    case "newest":
    default:
      galleryImages.sort((a, b) => b.uploadedAt - a.uploadedAt);
  }
}

function getVisibleImages() {
  if (activeFilter === "all") return galleryImages.slice();
  return galleryImages.filter((img) => getFilterGroup(img.type, img.name) === activeFilter);
}

/* --------------------------------------------------------------------------
   Gallery rendering
   -------------------------------------------------------------------------- */
function renderGallery() {
  visibleImages = getVisibleImages();
  dom.galleryGrid.textContent = "";

  const isEmpty = galleryImages.length === 0;
  const isFilteredEmpty = !isEmpty && visibleImages.length === 0;

  dom.emptyState.hidden = !(isEmpty || isFilteredEmpty);
  dom.clearAllBtn.disabled = isEmpty;

  if (isEmpty) {
    dom.emptyTitle.textContent = "Your gallery is waiting";
    dom.emptyText.textContent =
      "Upload your first images to see them beautifully organized here.";
  } else if (isFilteredEmpty) {
    dom.emptyTitle.textContent = "No images in this format";
    dom.emptyText.textContent =
      "There are no images matching this filter. Try another format or upload more photos.";
  }

  const fragment = document.createDocumentFragment();

  visibleImages.forEach((img, index) => {
    fragment.appendChild(createCard(img, index));
  });

  dom.galleryGrid.appendChild(fragment);
}

function createCard(img, index) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = img.id;

  const media = document.createElement("div");
  media.className = "card__media";
  media.setAttribute("role", "button");
  media.setAttribute("tabindex", "0");
  media.setAttribute("aria-label", `Preview ${img.name}`);

  const image = document.createElement("img");
  image.className = "card__img";
  image.src = img.dataUrl;
  image.alt = img.name;
  image.loading = "lazy";
  image.decoding = "async";

  const overlay = document.createElement("div");
  overlay.className = "card__overlay";

  const viewBtn = document.createElement("button");
  viewBtn.className = "icon-btn icon-btn--view";
  viewBtn.type = "button";
  viewBtn.setAttribute("aria-label", `View ${img.name} full size`);
  viewBtn.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.5"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/></svg>';

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "icon-btn icon-btn--delete";
  deleteBtn.type = "button";
  deleteBtn.setAttribute("aria-label", `Delete ${img.name}`);
  deleteBtn.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';

  const format = document.createElement("span");
  format.className = "card__format";
  format.textContent = getFormatLabel(img.type, img.name);

  const body = document.createElement("div");
  body.className = "card__body";

  const name = document.createElement("p");
  name.className = "card__name";
  name.textContent = img.name;
  name.title = img.name;

  const meta = document.createElement("p");
  meta.className = "card__meta";
  const size = document.createElement("span");
  size.textContent = formatFileSize(img.size);
  const date = document.createElement("span");
  date.textContent = formatDate(img.uploadedAt);
  meta.append(size, date);

  overlay.append(viewBtn, deleteBtn);
  media.append(image, overlay, format);
  body.append(name, meta);
  card.append(media, body);

  media.addEventListener("click", (event) => {
    if (event.target.closest(".icon-btn")) return;
    openViewer(index);
  });
  media.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openViewer(index);
    }
  });
  viewBtn.addEventListener("click", () => openViewer(index));
  deleteBtn.addEventListener("click", () => deleteImage(img.id, img.name));

  return card;
}

/* --------------------------------------------------------------------------
   Statistics
   -------------------------------------------------------------------------- */
function renderStats() {
  const total = galleryImages.length;
  const totalSize = galleryImages.reduce((sum, img) => sum + img.size, 0);
  const largest = galleryImages.reduce(
    (max, img) => (max && max.size >= img.size ? max : img),
    null
  );
  const last = galleryImages.reduce(
    (latest, img) => (latest && latest.uploadedAt >= img.uploadedAt ? latest : img),
    null
  );

  dom.statsTotal.textContent = String(total);
  dom.statsSize.textContent = total > 0 ? formatFileSize(totalSize) : "0 B";
  dom.statsLargest.textContent = largest ? formatFileSize(largest.size) : "—";
  dom.statsLast.textContent = last ? formatDate(last.uploadedAt) : "—";
}

/* --------------------------------------------------------------------------
   Deletion and clear-all
   -------------------------------------------------------------------------- */
function deleteImage(id, name) {
  dbDelete(id)
    .then(() => {
      galleryImages = galleryImages.filter((img) => img.id !== id);

      if (viewerIndex >= 0) {
        visibleImages = getVisibleImages();
        if (visibleImages.length === 0) {
          closeViewer();
        } else {
          viewerIndex = Math.min(viewerIndex, visibleImages.length - 1);
          renderViewer();
        }
      }

      sortImages();
      renderGallery();
      renderStats();
      showToast(`“${name}” was deleted.`, "success");
    })
    .catch(() => {
      showToast(`“${name}” could not be deleted from browser storage.`, "error");
    });
}

function openConfirm() {
  dom.confirmDialog.hidden = false;
  dom.confirmAccept.focus();
}

function closeConfirm() {
  dom.confirmDialog.hidden = true;
}

function clearAll() {
  dbClear()
    .then(() => {
      galleryImages = [];
      closeViewer();
      closeConfirm();
      renderGallery();
      renderStats();
      showToast("All images were removed from your gallery.", "success");
    })
    .catch(() => {
      closeConfirm();
      showToast("Your gallery could not be cleared from browser storage.", "error");
    });
}

/* --------------------------------------------------------------------------
   Full-screen viewer
   -------------------------------------------------------------------------- */
function openViewer(index) {
  viewerIndex = index;
  renderViewer();
  dom.viewer.hidden = false;
  document.body.style.overflow = "hidden";
  dom.viewerClose.focus();
}

function renderViewer() {
  const img = visibleImages[viewerIndex];
  if (!img) return;

  dom.viewerImg.src = img.dataUrl;
  dom.viewerImg.alt = img.name;
  dom.viewerFilename.textContent = `${img.name} · ${formatFileSize(img.size)}`;
  dom.viewerPosition.textContent = `${viewerIndex + 1} of ${visibleImages.length}`;
  dom.viewerPrev.disabled = viewerIndex === 0;
  dom.viewerNext.disabled = viewerIndex === visibleImages.length - 1;
}

function closeViewer() {
  dom.viewer.hidden = true;
  viewerIndex = -1;
  document.body.style.overflow = "";
}

function stepViewer(direction) {
  if (viewerIndex < 0) return;
  const next = viewerIndex + direction;
  if (next < 0 || next >= visibleImages.length) return;
  viewerIndex = next;
  renderViewer();
}

/* --------------------------------------------------------------------------
   Event wiring
   -------------------------------------------------------------------------- */
function openFilePicker() {
  dom.fileInput.click();
}

dom.fileInput.addEventListener("change", () => {
  handleFiles(dom.fileInput.files);
  dom.fileInput.value = ""; // allow re-selecting the same file
});

dom.dropzone.addEventListener("click", openFilePicker);
dom.browseBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  openFilePicker();
});
dom.dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openFilePicker();
  }
});

["dragenter", "dragover"].forEach((type) =>
  dom.dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    event.stopPropagation();
    dom.dropzone.classList.add("is-dragover");
  })
);

["dragleave", "drop"].forEach((type) =>
  dom.dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (type === "dragleave" && event.relatedTarget) return;
    dom.dropzone.classList.remove("is-dragover");
    if (type === "drop" && event.dataTransfer.files.length > 0) {
      handleFiles(event.dataTransfer.files);
    }
  })
);

// Keep the page itself from opening files when a drop misses the dropzone.
["dragover", "drop"].forEach((type) =>
  document.addEventListener(type, (event) => event.preventDefault())
);

dom.navUploadBtn.addEventListener("click", () => {
  document.getElementById("upload").scrollIntoView({ behavior: "smooth" });
  window.setTimeout(openFilePicker, 450);
});
dom.heroUploadBtn.addEventListener("click", openFilePicker);
dom.emptyUploadBtn.addEventListener("click", openFilePicker);
dom.uploadStatusDismiss.addEventListener("click", () => {
  window.clearTimeout(statusHideTimer);
  dom.uploadStatus.hidden = true;
});

dom.filterGroup.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  activeFilter = chip.dataset.filter;
  dom.filterGroup
    .querySelectorAll(".chip")
    .forEach((c) => c.classList.toggle("chip--active", c === chip));
  renderGallery();
});

dom.sortSelect.addEventListener("change", () => {
  activeSort = dom.sortSelect.value;
  sortImages();
  renderGallery();
});

dom.clearAllBtn.addEventListener("click", openConfirm);
dom.confirmCancel.addEventListener("click", closeConfirm);
dom.confirmBackdrop.addEventListener("click", closeConfirm);
dom.confirmAccept.addEventListener("click", clearAll);

dom.viewerClose.addEventListener("click", closeViewer);
dom.viewerBackdrop.addEventListener("click", closeViewer);
dom.viewerPrev.addEventListener("click", () => stepViewer(-1));
dom.viewerNext.addEventListener("click", () => stepViewer(1));

document.addEventListener("keydown", (event) => {
  if (!dom.confirmDialog.hidden) {
    if (event.key === "Escape") closeConfirm();
    return;
  }
  if (dom.viewer.hidden) return;

  switch (event.key) {
    case "Escape":
      closeViewer();
      break;
    case "ArrowLeft":
      stepViewer(-1);
      break;
    case "ArrowRight":
      stepViewer(1);
      break;
    default:
      break;
  }
});

/* --------------------------------------------------------------------------
   Startup: restore persisted images
   -------------------------------------------------------------------------- */
function start() {
  dbGetAll()
    .then((records) => {
      galleryImages = Array.isArray(records) ? records : [];
      sortImages();
      renderGallery();
      renderStats();
      if (galleryImages.length > 0) {
        showToast(
          `Restored ${galleryImages.length} image${galleryImages.length === 1 ? "" : "s"} from your last visit.`,
          "info"
        );
      }
    })
    .catch(() => {
      renderGallery();
      renderStats();
      showToast("Stored images could not be loaded from browser storage.", "error");
    });
}

start();
