// ── State ────────────────────────────────────────────────────
const state = {
  cols: 8,
  rows: 10,
  pixelSize: 28,
  density: 0.4,
  symmetryX: 1.0, // 0..1  chance of horizontal mirror
  symmetryY: 0.0, // 0..1  chance of vertical mirror
  spine: 0.7, // 0..1  vertical spine strength
  crossbars: 2, // 0..8  number of horizontal bars
  serifs: 0.5, // 0..1  serif probability
  erosion: 0.0, // 0..1  remove isolated pixels
  noise: 0.0, // 0..1  random flip after generation
  fgColor: "#00ff88",
  bgColor: "#0a0a1a",
  showGrid: false,
  rounded: false,
  grid: [],
  gallery: [],
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// ── Helpers ──────────────────────────────────────────────────
function rand() {
  return Math.random();
}
function chance(p) {
  return rand() < p;
}

function emptyGrid(c, r) {
  return Array.from({ length: r }, () => new Uint8Array(c));
}

// ── Unified Parametric Generator ─────────────────────────────
function generateGlyph(cols, rows, params) {
  const {
    density,
    symmetryX,
    symmetryY,
    spine,
    crossbars,
    serifs,
    erosion,
    noise,
  } = params;
  const g = emptyGrid(cols, rows);
  const midX = Math.floor(cols / 2);
  const midY = Math.floor(rows / 2);
  const halfW = Math.ceil(cols / 2);
  const halfH = Math.ceil(rows / 2);

  // 1. Base random fill
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      g[y][x] = chance(density) ? 1 : 0;
    }
  }

  // 2. Vertical spine
  if (spine > 0) {
    for (let y = 0; y < rows; y++) {
      if (chance(spine)) g[y][midX] = 1;
      if (cols % 2 === 0 && chance(spine * 0.8)) g[y][midX - 1] = 1;
    }
  }

  // 3. Horizontal crossbars
  for (let i = 0; i < crossbars; i++) {
    const y = 1 + Math.floor(rand() * (rows - 2));
    const len = 1 + Math.floor(rand() * (halfW - 1));
    const x0 = midX - len;
    const x1 = midX + len;
    for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) {
      g[y][x] = 1;
    }
  }

  // 4. Serifs (horizontal strokes at top and bottom edges)
  if (serifs > 0) {
    const serifLen = 1 + Math.floor(serifs * (halfW - 1));
    // Top serifs
    for (let x = midX - serifLen; x <= midX + serifLen; x++) {
      if (x >= 0 && x < cols && chance(serifs)) g[0][x] = 1;
    }
    // Bottom serifs
    for (let x = midX - serifLen; x <= midX + serifLen; x++) {
      if (x >= 0 && x < cols && chance(serifs)) g[rows - 1][x] = 1;
    }
  }

  // 5. Apply X symmetry (left-right mirror)
  if (symmetryX > 0) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < halfW; x++) {
        if (chance(symmetryX)) {
          g[y][cols - 1 - x] = g[y][x];
        }
      }
    }
  }

  // 6. Apply Y symmetry (top-bottom mirror)
  if (symmetryY > 0) {
    for (let y = 0; y < halfH; y++) {
      for (let x = 0; x < cols; x++) {
        if (chance(symmetryY)) {
          g[rows - 1 - y][x] = g[y][x];
        }
      }
    }
  }

  // 7. Erosion: remove pixels with few neighbors
  if (erosion > 0) {
    const copy = g.map((r) => new Uint8Array(r));
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!copy[y][x]) continue;
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dy === 0 && dx === 0) continue;
            const ny = y + dy,
              nx = x + dx;
            if (ny >= 0 && ny < rows && nx >= 0 && nx < cols && copy[ny][nx])
              neighbors++;
          }
        }
        if (neighbors <= 1 && chance(erosion)) g[y][x] = 0;
      }
    }
  }

  // 8. Noise: random pixel flips
  if (noise > 0) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (chance(noise * 0.15)) g[y][x] = g[y][x] ? 0 : 1;
      }
    }
  }

  return g;
}

// ── Render ────────────────────────────────────────────────────
function render() {
  const { cols, rows, pixelSize, bgColor, fgColor, showGrid, rounded, grid } =
    state;
  const gap = showGrid ? 1 : 0;
  const w = cols * (pixelSize + gap) + gap;
  const h = rows * (pixelSize + gap) + gap;
  canvas.width = w;
  canvas.height = h;

  // Background
  ctx.fillStyle = showGrid ? "#1a1a2e" : bgColor;
  ctx.fillRect(0, 0, w, h);

  const r = rounded ? Math.max(2, pixelSize * 0.2) : 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = gap + x * (pixelSize + gap);
      const py = gap + y * (pixelSize + gap);

      if (grid[y]?.[x]) {
        ctx.fillStyle = fgColor;
      } else {
        ctx.fillStyle = bgColor;
      }

      if (r > 0) {
        roundRect(ctx, px, py, pixelSize, pixelSize, r);
        ctx.fill();
      } else {
        ctx.fillRect(px, py, pixelSize, pixelSize);
      }
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Generate ─────────────────────────────────────────────────
function generate() {
  state.grid = generateGlyph(state.cols, state.rows, {
    density: state.density,
    symmetryX: state.symmetryX,
    symmetryY: state.symmetryY,
    spine: state.spine,
    crossbars: state.crossbars,
    serifs: state.serifs,
    erosion: state.erosion,
    noise: state.noise,
  });
  render();
  saveToGallery();
}

// ── Gallery ──────────────────────────────────────────────────
function saveToGallery() {
  // Create a small thumbnail
  const thumbSize = 4;
  const tc = document.createElement("canvas");
  const gap = 0;
  tc.width = state.cols * thumbSize;
  tc.height = state.rows * thumbSize;
  const tctx = tc.getContext("2d");
  tctx.fillStyle = state.bgColor;
  tctx.fillRect(0, 0, tc.width, tc.height);
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (state.grid[y]?.[x]) {
        tctx.fillStyle = state.fgColor;
        tctx.fillRect(x * thumbSize, y * thumbSize, thumbSize, thumbSize);
      }
    }
  }

  const dataUrl = tc.toDataURL();
  state.gallery.push({
    dataUrl,
    grid: state.grid.map((r) => new Uint8Array(r)),
    cols: state.cols,
    rows: state.rows,
  });

  renderGallery();
}

function renderGallery() {
  const container = document.getElementById("gallery");
  container.innerHTML = "";
  state.gallery.forEach((item, i) => {
    const img = document.createElement("img");
    img.src = item.dataUrl;
    img.className = "gallery-item";
    img.title = `#${i + 1} (${item.cols}×${item.rows})`;
    img.addEventListener("click", () => {
      state.cols = item.cols;
      state.rows = item.rows;
      state.grid = item.grid.map((r) => new Uint8Array(r));
      document.getElementById("cols").value = item.cols;
      document.getElementById("rows").value = item.rows;
      document.getElementById("cols-val").textContent = item.cols;
      document.getElementById("rows-val").textContent = item.rows;
      render();
    });
    container.appendChild(img);
  });
}

// ── Canvas click to toggle pixels ────────────────────────────
canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;

  const gap = state.showGrid ? 1 : 0;
  const step = state.pixelSize + gap;
  const col = Math.floor((mx - gap) / step);
  const row = Math.floor((my - gap) / step);

  if (
    row >= 0 &&
    row < state.rows &&
    col >= 0 &&
    col < state.cols &&
    state.grid[row]
  ) {
    state.grid[row][col] = state.grid[row][col] ? 0 : 1;
    render();
  }
});

// ── Export ────────────────────────────────────────────────────
function exportPng() {
  const link = document.createElement("a");
  link.download = "symbol.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

// ── Wire up controls ─────────────────────────────────────────
function bindSlider(id, prop, suffix = "", transform) {
  const input = document.getElementById(id);
  const display = document.getElementById(id + "-val");
  input.addEventListener("input", () => {
    const raw = parseInt(input.value);
    state[prop] = transform ? transform(raw) : raw;
    display.textContent = input.value + suffix;
  });
}

bindSlider("cols", "cols");
bindSlider("rows", "rows");
bindSlider("pixelSize", "pixelSize", "px");
bindSlider("density", "density", "%", (v) => v / 100);
bindSlider("symmetryX", "symmetryX", "%", (v) => v / 100);
bindSlider("symmetryY", "symmetryY", "%", (v) => v / 100);
bindSlider("spine", "spine", "%", (v) => v / 100);
bindSlider("crossbars", "crossbars");
bindSlider("serifs", "serifs", "%", (v) => v / 100);
bindSlider("erosion", "erosion", "%", (v) => v / 100);
bindSlider("noise", "noise", "%", (v) => v / 100);

document.getElementById("fgColor").addEventListener("input", (e) => {
  state.fgColor = e.target.value;
  render();
});
document.getElementById("bgColor").addEventListener("input", (e) => {
  state.bgColor = e.target.value;
  render();
});
document.getElementById("showGrid").addEventListener("change", (e) => {
  state.showGrid = e.target.checked;
  render();
});
document.getElementById("rounded").addEventListener("change", (e) => {
  state.rounded = e.target.checked;
  render();
});

document.getElementById("generate").addEventListener("click", generate);
document.getElementById("exportPng").addEventListener("click", exportPng);
document.getElementById("clearGallery").addEventListener("click", () => {
  state.gallery = [];
  renderGallery();
});

// Keyboard shortcut
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && e.target.tagName !== "INPUT") {
    e.preventDefault();
    generate();
  }
});

// Initial generation
generate();
