(function () {
  "use strict";

  const STORAGE_KEY = "half-circle-text:v3";
  const OLD_STORAGE_KEY = "half-circle-text:v2";
  const $ = (id) => document.getElementById(id);
  const SIDES = ["left", "right"];
  // Style controls that each half has its own copy of. The ids are `left-font`,
  // `right-font` and so on; while the halves share a style, the left set is
  // the shared one.
  const STYLE_FIELDS = ["font", "bold", "color", "fontSize", "strokeWidth", "lineHeight", "tracking"];
  const sideId = (side, f) => `${side}-${f}`;
  const fields = ["leftText", "rightText", "radius", "padding", "outline", "divider", "split"];
  for (const side of SIDES) for (const f of STYLE_FIELDS) fields.push(sideId(side, f));

  const { FONT_BY_NAME, DEFAULT_FONT, isStrokeFont, loadFont, shapeLine, fillFontSelect } = window.TextFonts;

  // ---------- text layout ----------

  // The rows of one half of the circle, from the top down. Each has the left
  // edge and width of the space a line can use there, and its baseline.
  function slotsFor(side, g) {
    const { R, pad, r, asc, desc, lh } = g;
    const slots = [];
    for (let k = 0; ; k++) {
      const baseline = pad + asc + k * lh;
      if (baseline + desc > 2 * R - pad) break;
      const dy = Math.max(Math.abs(baseline - asc - R), Math.abs(baseline + desc - R));
      const reach = dy < r ? Math.sqrt(r * r - dy * dy) : 0;
      const width = Math.max(0, reach - pad);
      slots.push(side === "left"
        ? { x: R - pad - width, width, baseline, align: "right" }
        : { x: R + pad, width, baseline, align: "left" });
    }
    return slots;
  }

  // Splits `n` words into exactly `widths.length` lines so that every line is
  // filled to about the same fraction of its width. Returns the break
  // positions, or null if there is no way to do it.
  function balance(ww, sp, widths) {
    const n = ww.length, k = widths.length;
    const P = [0];
    for (const w of ww) P.push(P[P.length - 1] + w);
    const width = (a, b) => P[b] - P[a] + (b - a - 1) * sp;
    const cost = [new Float64Array(n + 1).fill(Infinity)];
    const from = [];
    cost[0][0] = 0;
    for (let j = 1; j <= k; j++) {
      cost[j] = new Float64Array(n + 1).fill(Infinity);
      from[j] = new Int32Array(n + 1);
      const W = widths[j - 1];
      for (let b = j; b <= n - (k - j); b++) {
        for (let a = b - 1; a >= j - 1; a--) {
          const w = width(a, b);
          if (w > W + 1e-6) break;
          if (cost[j - 1][a] === Infinity) continue;
          const slack = 1 - w / W;
          // A lone word can't be stretched to the edge, so avoid one where possible.
          const lone = b - a === 1 && n > 1 ? 1 : 0;
          const c = cost[j - 1][a] + slack * slack + lone;
          if (c < cost[j][b]) { cost[j][b] = c; from[j][b] = a; }
        }
      }
    }
    if (cost[k][n] === Infinity) return null;
    const ends = [];
    for (let j = k, b = n; j > 0; b = from[j][b], j--) ends.unshift(b);
    return ends;
  }

  // Wraps one text into the rows of one half. Lines only break between
  // words. Each paragraph takes as few lines as it can, and its words are then
  // spread so those lines are evenly full.
  function wrap(paras, slots, wordWidth, sp) {
    const lines = [];
    let si = 0, placed = 0;
    for (const words of paras) {
      if (!words.length) {
        if (si >= slots.length) break;
        lines.push({ slot: si++, text: "" });
        continue;
      }
      const ww = words.map(wordWidth);
      // Rows at the top may be too narrow for even the first word.
      while (si < slots.length && slots[si].width < ww[0]) si++;

      // Greedy fill gives the fewest lines this paragraph can use.
      const greedy = [];
      let wi = 0, s = si, gaps = false;
      while (wi < words.length && s < slots.length) {
        let cnt = 0, w = 0;
        while (wi + cnt < words.length) {
          const nw = cnt ? w + sp + ww[wi + cnt] : ww[wi];
          if (nw > slots[s].width + 1e-6) break;
          w = nw;
          cnt++;
        }
        if (!cnt) gaps = true; // a word too wide for this row: leave it empty
        greedy.push([s, wi, wi + cnt]);
        wi += cnt;
        s++;
      }

      let rows = greedy;
      if (wi === words.length && !gaps) {
        const ends = balance(ww, sp, greedy.map(([row]) => slots[row].width));
        if (ends) rows = greedy.map(([row], j) => [row, j ? ends[j - 1] : 0, ends[j]]);
      }
      for (const [row, a, b] of rows) lines.push({ slot: row, text: words.slice(a, b).join(" ") });
      placed += wi;
      si = s;
      if (wi < words.length) break;
    }
    return { lines, placed };
  }

  function layout(font, o, text, side) {
    const scale = o.size / font.unitsPerEm;
    const g = {
      R: o.R, pad: o.pad,
      r: o.R - o.pad,
      asc: font.textBox.asc * scale,
      desc: font.textBox.desc * scale,
      lh: o.size * o.lineHeight,
    };
    const tracking = o.trackingEm / 1000 * o.size;
    const paras = text.replace(/\s+$/, "").split(/\r?\n/).map((p) => p.split(/\s+/).filter(Boolean));
    const totalWords = paras.reduce((s, p) => s + p.length, 0);
    const widths = new Map();
    const wordWidth = (w) => {
      let x = widths.get(w);
      if (x === undefined) { x = shapeLine(font, w, o.size, tracking).width; widths.set(w, x); }
      return x;
    };
    const space = font.charToGlyphIndex(" ") ? font.charToGlyph(" ").advanceWidth * scale : o.size / 4;
    const slots = slotsFor(side, g);
    const res = wrap(paras, slots, wordWidth, space + 2 * tracking);
    return { ...res, slots, totalWords, tracking };
  }

  // SVG path data for the laid-out text.
  function renderPaths(font, lay, size, stretch) {
    const out = [];
    const spaceIdx = font.charToGlyphIndex(" ");
    for (const line of lay.lines) {
      if (!line.text) continue;
      const slot = lay.slots[line.slot];
      const { glyphs, xs, width } = shapeLine(font, line.text, size, lay.tracking);
      // Stretching widens the spaces between words. A line of one word is
      // left as it is, set against the center line, rather than letter-spaced.
      const spaces = glyphs.filter((gl, i) => gl.index === spaceIdx && i < glyphs.length - 1).length;
      let start, extraSpace = 0;
      if (stretch && spaces) {
        extraSpace = Math.max(0, slot.width - width) / spaces;
        start = slot.x;
      } else if (slot.align === "left") start = slot.x;
      else start = slot.x + slot.width - width;

      let shift = 0;
      let d = "";
      for (let i = 0; i < glyphs.length; i++) {
        if (i > 0 && glyphs[i - 1].index === spaceIdx) shift += extraSpace;
        if (glyphs[i].index === spaceIdx) continue;
        d += glyphs[i].getPath(start + xs[i] + shift, slot.baseline, size).toPathData(2);
      }
      if (d) out.push(d);
    }
    return out;
  }

  // ---------- form ----------

  const isSplit = () => $("split").checked;
  // The side whose controls style `side`: its own when split, else the left's.
  const styleSide = (side) => (isSplit() ? side : "left");
  const modeOf = (side) => {
    const r = document.querySelector(`input[name="${sideId(side, "mode")}"]:checked`);
    return r ? r.value : "flat";
  };

  function num(id, def, min, max) {
    const v = parseFloat($(id).value);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  }

  function readStyle(side) {
    const s = styleSide(side);
    const font = $(sideId(s, "font")).value;
    return {
      fontName: FONT_BY_NAME[font] ? font : DEFAULT_FONT,
      bold: $(sideId(s, "bold")).checked,
      color: $(sideId(s, "color")).value || "#000000",
      size: num(sideId(s, "fontSize"), 28, 4, 1000),
      // Line thickness of a single-line font; 0 for outline fonts.
      stroke: isStrokeFont(font) ? num(sideId(s, "strokeWidth"), 2, 0.1, 100) : 0,
      lineHeight: num(sideId(s, "lineHeight"), 1.2, 0.6, 4),
      trackingEm: num(sideId(s, "tracking"), 0, -200, 1000),
      stretch: modeOf(s) === "stretch",
    };
  }

  function readOpts() {
    const R = num("radius", 300, 20, 5000);
    const o = {
      R,
      pad: Math.min(num("padding", 12, 0, 1000), R * 0.45),
      outline: $("outline").checked,
      divider: $("divider").checked,
      text: { left: $("leftText").value, right: $("rightText").value },
      style: {},
    };
    for (const side of SIDES) o.style[side] = readStyle(side);
    // The outline and center line take the left half's color.
    o.lineColor = o.style.left.color;
    return o;
  }

  function fontFileFor(st) {
    const f = FONT_BY_NAME[st.fontName];
    return st.bold && f.bold ? f.bold : f.normal;
  }

  // Lays out one half with its own style. The lines of a single-line font
  // spread half their thickness past the glyphs, so the margin grows by that.
  const layoutSide = (font, o, side, st) =>
    layout(font, { R: o.R, pad: o.pad + st.stroke / 2, ...st }, o.text[side], side);

  const fmt = (n) => +n.toFixed(2);

  // The circle, inset by `e` so a stroke stays inside the frame.
  const circlePath = (R, e) => {
    const a = fmt(R - e);
    return `M${fmt(e)} ${fmt(R)}A${a} ${a} 0 1 1 ${fmt(2 * R - e)} ${fmt(R)}A${a} ${a} 0 1 1 ${fmt(e)} ${fmt(R)}Z`;
  };
  const dividerPath = (R) => `M${fmt(R)} 0V${fmt(2 * R)}`;

  // `paths` is a list of { d, color }.
  function buildSvg(o, paths, preview) {
    const s = fmt(2 * o.R);
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`];
    if (preview) {
      parts.push(`<path class="frame-fill" d="${circlePath(o.R, 0)}"/>`);
      if (!o.outline) parts.push(`<path class="frame-guide" d="${circlePath(o.R, 0.5)}"/>`);
      if (!o.divider) parts.push(`<path class="frame-guide" d="${dividerPath(o.R)}"/>`);
    }
    if (o.outline) parts.push(`<path d="${circlePath(o.R, 0.5)}" fill="none" stroke="${o.lineColor}" stroke-width="1"/>`);
    if (o.divider) parts.push(`<path d="${dividerPath(o.R)}" fill="none" stroke="${o.lineColor}" stroke-width="1"/>`);
    // Outline fonts are filled; single-line fonts are drawn as lines.
    for (const p of paths) {
      parts.push(p.stroke
        ? `<path d="${p.d}" fill="none" stroke="${p.color}" stroke-width="${p.stroke}" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<path d="${p.d}" fill="${p.color}"/>`);
    }
    parts.push("</svg>");
    return parts.join("\n");
  }

  let current = null; // { svg }
  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    const o = readOpts();
    $("status").textContent = "Loading font…";
    let fonts;
    try {
      fonts = await Promise.all(SIDES.map((side) => loadFont(fontFileFor(o.style[side]))));
    } catch (e) {
      if (seq !== renderSeq) return;
      $("status").textContent = "";
      $("warn").textContent = e.message;
      return;
    }
    if (seq !== renderSeq) return;
    $("status").textContent = "";

    const paths = [];
    const warnings = [];
    SIDES.forEach((side, i) => {
      const st = o.style[side];
      const lay = layoutSide(fonts[i], o, side, st);
      for (const d of renderPaths(fonts[i], lay, st.size, st.stretch)) paths.push({ d, color: st.color, stroke: st.stroke });
      const missing = lay.totalWords - lay.placed;
      if (missing) warnings.push(`${missing} word${missing === 1 ? "" : "s"} on the ${side} didn't fit.`);
    });
    $("preview").innerHTML = buildSvg(o, paths, true);
    current = { svg: buildSvg(o, paths, false) };
    $("warn").textContent = warnings.length
      ? warnings.join(" ") + " Use a smaller font size or a larger radius, or press Fit to frame."
      : "";
    $("downloadBtn").disabled = !paths.length;
  }

  // Largest font size (to 0.5px) at which all the text fits, written to the
  // font size box of `controls`. That box sizes both halves while they share
  // a style, and only its own half when they are styled separately.
  async function fitToFrame(controls) {
    const o = readOpts();
    const sides = isSplit() ? [controls] : SIDES;
    const fonts = await Promise.all(sides.map((side) => loadFont(fontFileFor(o.style[side]))));
    const fits = (size) => sides.every((side, i) => {
      const lay = layoutSide(fonts[i], o, side, { ...o.style[side], size });
      return lay.placed === lay.totalWords;
    });
    const box = $(sideId(controls, "fontSize"));
    let lo = 4, hi = Math.min(1000, o.R);
    if (!fits(lo)) { box.value = lo; return; }
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid; else hi = mid;
    }
    box.value = Math.floor(lo * 2) / 2;
  }

  function download() {
    if (!current) return;
    const blob = new Blob([current.svg], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "circle-text.svg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Builds one set of style controls per half from the template.
  function buildStyleControls() {
    const tpl = $("styleTpl");
    for (const side of SIDES) {
      const box = tpl.content.firstElementChild.cloneNode(true);
      box.dataset.side = side;
      box.querySelector(".side-title").textContent = side === "left" ? "Left half" : "Right half";
      for (const el of box.querySelectorAll("[data-f]")) {
        if (el.type === "radio") el.name = sideId(side, el.dataset.f);
        else el.id = sideId(side, el.dataset.f);
      }
      for (const el of box.querySelectorAll("[data-for]")) el.htmlFor = sideId(side, el.dataset.for);
      const sel = box.querySelector('[data-f="font"]');
      fillFontSelect(sel);
      box.querySelector('[data-f="fit"]').addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try { await fitToFrame(side); } finally { btn.disabled = false; }
        onChange();
      });
      $("styles").appendChild(box);
    }
  }

  // Copies the left half's style onto the right half.
  function copyStyleToRight() {
    for (const f of STYLE_FIELDS) {
      const from = $(sideId("left", f)), to = $(sideId("right", f));
      if (from.type === "checkbox") to.checked = from.checked; else to.value = from.value;
    }
    setMode("right", modeOf("left"));
  }

  function setMode(side, value) {
    const radio = document.querySelector(`input[name="${sideId(side, "mode")}"][value="${value}"]`);
    if (radio) radio.checked = true;
  }

  function updateSplit() {
    const split = isSplit();
    $("styles").classList.toggle("split", split);
    for (const box of $("styles").children) {
      box.hidden = !split && box.dataset.side === "right";
      box.querySelector(".side-title").hidden = !split;
    }
  }

  function updateBold() {
    for (const side of SIDES) {
      const f = FONT_BY_NAME[$(sideId(side, "font")).value];
      const has = !!(f && f.bold);
      const strokeBox = $(sideId(side, "strokeWidth")).closest("[data-stroke]");
      strokeBox.hidden = !isStrokeFont($(sideId(side, "font")).value);
      const bold = $(sideId(side, "bold"));
      bold.disabled = !has;
      bold.closest("label").classList.toggle("disabled", !has);
    }
  }

  function saveForm() {
    try {
      const data = {};
      for (const f of fields) data[f] = $(f).type === "checkbox" ? $(f).checked : $(f).value;
      for (const side of SIDES) data[sideId(side, "mode")] = modeOf(side);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable */ }
  }

  // Settings saved before the halves could be styled separately had one set
  // of style controls; they become the shared style.
  function upgradeOld(old) {
    const data = { split: false };
    for (const f of ["leftText", "rightText", "radius", "padding", "outline", "divider"]) {
      if (f in old) data[f] = old[f];
    }
    for (const side of SIDES) {
      for (const f of STYLE_FIELDS) if (f in old) data[sideId(side, f)] = old[f];
      if (old.mode) data[sideId(side, "mode")] = old.mode;
    }
    return data;
  }

  function loadForm() {
    try {
      let data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!data) {
        const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) || "null");
        if (old) data = upgradeOld(old);
      }
      if (!data) return;
      for (const f of fields) {
        if (!(f in data)) continue;
        if ($(f).type === "checkbox") $(f).checked = !!data[f];
        else $(f).value = data[f];
      }
      for (const side of SIDES) {
        if (!FONT_BY_NAME[$(sideId(side, "font")).value]) $(sideId(side, "font")).value = DEFAULT_FONT;
        setMode(side, data[sideId(side, "mode")]);
      }
    } catch (e) { /* ignore bad data */ }
  }

  let timer = null;
  function onChange() {
    updateBold();
    saveForm();
    clearTimeout(timer);
    timer = setTimeout(render, 60);
  }

  buildStyleControls();
  loadForm();
  updateSplit();
  updateBold();
  // Splitting starts both halves from the style they shared.
  $("split").addEventListener("change", () => {
    if (isSplit()) copyStyleToRight();
    updateSplit();
  });
  $("form").addEventListener("input", onChange);
  $("form").addEventListener("change", onChange);
  $("form").addEventListener("submit", (e) => { e.preventDefault(); download(); });
  render();
})();
