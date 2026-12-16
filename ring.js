(function () {
  "use strict";

  const STORAGE_KEY = "ring-text:v1";
  const $ = (id) => document.getElementById(id);
  const { FONT_BY_NAME, DEFAULT_FONT, isStrokeFont, loadFont, shapeLine, fillFontSelect } = window.TextFonts;
  const fields = ["text", "repeat", "separator", "font", "bold", "color", "fontSize", "strokeWidth", "tracking", "radius", "padding", "rotate", "outline"];
  const radios = ["side", "spacing"];

  // ---------- form ----------

  function num(id, def, min, max) {
    const v = parseFloat($(id).value);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  }
  const radio = (name, def) => {
    const r = document.querySelector(`input[name="${name}"]:checked`);
    return r ? r.value : def;
  };

  function readOpts() {
    const R = num("radius", 200, 20, 5000);
    const font = $("font").value;
    return {
      R,
      pad: Math.min(num("padding", 8, 0, 1000), R * 0.45),
      text: $("text").value.replace(/\s+/g, " ").trim(),
      repeat: Math.round(num("repeat", 1, 1, 50)),
      separator: $("separator").value.replace(/\s+/g, " "),
      fontName: FONT_BY_NAME[font] ? font : DEFAULT_FONT,
      bold: $("bold").checked,
      color: $("color").value || "#000000",
      size: num("fontSize", 40, 4, 1000),
      stroke: isStrokeFont(font) ? num("strokeWidth", 2, 0.1, 100) : 0,
      trackingEm: num("tracking", 0, -200, 2000),
      rotate: num("rotate", 0, -360, 360) * Math.PI / 180,
      inside: radio("side", "outside") === "inside",
      fill: radio("spacing", "fill") === "fill",
      outline: $("outline").checked,
    };
  }

  function fontFileFor(o) {
    const f = FONT_BY_NAME[o.fontName];
    return o.bold && f.bold ? f.bold : f.normal;
  }

  // ---------- layout ----------

  // The full run of text set around the ring. When it fills the ring, a
  // separator follows every copy, so the last one also parts the end of the
  // text from its start.
  function sequence(o) {
    if (!o.text) return "";
    const copies = Array(o.repeat).fill(o.text);
    return o.fill ? copies.map((t) => t + o.separator).join("") : copies.join(o.separator);
  }

  // How far the letters reach out from the baseline, toward the edge.
  const outerReach = (font, o, size) =>
    (o.inside ? font.textBox.desc : font.textBox.asc) * size / font.unitsPerEm;
  // Lines of a single-line font spread half their thickness past the glyph.
  const baselineRadius = (font, o, size) => o.R - o.pad - o.stroke / 2 - outerReach(font, o, size);

  // Length the text takes along its baseline. A ring that the text fills
  // also has the gap from its last letter back to its first.
  function runLength(font, o, size) {
    const tracking = o.trackingEm / 1000 * size;
    const run = shapeLine(font, sequence(o), size, tracking);
    return run.width + (o.fill ? tracking : 0);
  }

  // Each glyph with its angle: clockwise from the top for text outside, and
  // from the bottom for text inside.
  function layout(font, o) {
    const seq = sequence(o);
    const rb = baselineRadius(font, o, o.size);
    if (!seq || rb <= 0) return { glyphs: [], rb, overflow: false };
    const tracking = o.trackingEm / 1000 * o.size;
    const scale = o.size / font.unitsPerEm;
    const run = shapeLine(font, seq, o.size, tracking);
    const n = run.glyphs.length;
    const circ = 2 * Math.PI * rb;
    const length = run.width + (o.fill ? tracking : 0);
    const extra = o.fill ? (circ - length) / n : 0;

    const adv = (g) => (g.advanceWidth || 0) * scale;
    const at = (i) => run.xs[i] + i * extra; // start of glyph i along the baseline
    const centers = run.glyphs.map((g, i) => at(i) + adv(g) / 2);

    // The point set at the rotation angle: the middle of the first copy of
    // the text when it fills the ring, otherwise the middle of the whole run.
    let anchor;
    if (o.fill) {
      const last = font.stringToGlyphs(o.text).length - 1;
      anchor = (at(0) + at(last) + adv(run.glyphs[last])) / 2;
    } else {
      anchor = run.width / 2;
    }

    const glyphs = run.glyphs.map((g, i) => ({
      glyph: g,
      half: adv(g) / 2,
      angle: (centers[i] - anchor) / rb,
    }));
    return { glyphs, rb, overflow: length > circ + 0.5, crowded: o.fill && extra < -tracking - 0.01 * o.size };
  }

  const fmt = (n) => +n.toFixed(2);

  // SVG path data for the text, each glyph turned to face out from the center.
  function renderPath(font, lay, o) {
    const C = o.R;
    let d = "";
    for (const { glyph, half, angle } of lay.glyphs) {
      const path = glyph.getPath(-half, 0, o.size);
      if (!path.commands.length) continue;
      // Turn the glyph about the center: outside text stands on top of the
      // ring at angle 0, inside text hangs at the bottom.
      const phi = o.rotate + (o.inside ? -angle : angle);
      const cos = Math.cos(phi), sin = Math.sin(phi);
      const lift = o.inside ? lay.rb : -lay.rb;
      const pt = (x, y) => {
        const yy = y + lift;
        return `${fmt(C + x * cos - yy * sin)} ${fmt(C + x * sin + yy * cos)}`;
      };
      for (const c of path.commands) {
        if (c.type === "M") d += "M" + pt(c.x, c.y);
        else if (c.type === "L") d += "L" + pt(c.x, c.y);
        else if (c.type === "Q") d += "Q" + pt(c.x1, c.y1) + " " + pt(c.x, c.y);
        else if (c.type === "C") d += "C" + pt(c.x1, c.y1) + " " + pt(c.x2, c.y2) + " " + pt(c.x, c.y);
        else if (c.type === "Z") d += "Z";
      }
    }
    return d;
  }

  const circlePath = (C, r) => {
    const a = fmt(r);
    return `M${fmt(C - r)} ${fmt(C)}A${a} ${a} 0 1 1 ${fmt(C + r)} ${fmt(C)}A${a} ${a} 0 1 1 ${fmt(C - r)} ${fmt(C)}Z`;
  };

  // Outline fonts are filled; single-line fonts are drawn as lines.
  const textPath = (d, color, stroke) => stroke
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="${d}" fill="${color}"/>`;

  function buildSvg(o, d, rb, preview) {
    const s = fmt(2 * o.R);
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`];
    if (preview) {
      parts.push(`<path class="frame-fill" d="${circlePath(o.R, o.R)}"/>`);
      if (!o.outline) parts.push(`<path class="frame-guide" d="${circlePath(o.R, o.R - 0.5)}"/>`);
      if (rb > 0) parts.push(`<path class="frame-guide" d="${circlePath(o.R, rb)}"/>`);
    }
    if (o.outline) parts.push(`<path d="${circlePath(o.R, o.R - 0.5)}" fill="none" stroke="${o.color}" stroke-width="1"/>`);
    if (d) parts.push(textPath(d, o.color, o.stroke));
    parts.push("</svg>");
    return parts.join("\n");
  }

  // ---------- rendering ----------

  let current = null; // { svg }
  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    const o = readOpts();
    $("status").textContent = "Loading font…";
    let font;
    try {
      font = await loadFont(fontFileFor(o));
    } catch (e) {
      if (seq !== renderSeq) return;
      $("status").textContent = "";
      $("warn").textContent = e.message;
      return;
    }
    if (seq !== renderSeq) return;
    $("status").textContent = "";

    const lay = layout(font, o);
    const d = renderPath(font, lay, o);
    $("preview").innerHTML = buildSvg(o, d, lay.rb, true);
    current = d ? { svg: buildSvg(o, d, lay.rb, false) } : null;
    let warn = "";
    if (o.text && lay.rb <= 0) warn = "The letters are too tall for this radius. Use a smaller font size or a larger radius.";
    else if (lay.overflow && !o.fill) warn = "The text is longer than the ring, so its ends overlap. Use a smaller font size or a larger radius, or press Fit to ring.";
    else if (lay.crowded) warn = "The text is longer than the ring, so the letters are squeezed together. Use a smaller font size or a larger radius, or press Fit to ring.";
    $("warn").textContent = warn;
    $("downloadBtn").disabled = !current;
  }

  // The font size (to 0.5px) at which the text, at its own letter spacing,
  // just goes once around the ring. The run's length grows in step with the
  // size and the baseline's circumference shrinks in step with it, so the
  // size can be worked out directly.
  async function fitToRing() {
    const o = readOpts();
    if (!sequence(o)) return;
    const font = await loadFont(fontFileFor(o));
    const perPx = runLength(font, o, 1);
    const reachPerPx = outerReach(font, o, 1);
    if (perPx <= 0) return;
    const size = 2 * Math.PI * (o.R - o.pad - o.stroke / 2) / (perPx + 2 * Math.PI * reachPerPx);
    $("fontSize").value = Math.max(4, Math.min(1000, Math.floor(size * 2) / 2));
  }

  function download() {
    if (!current) return;
    const blob = new Blob([current.svg], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ring-text.svg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function updateBold() {
    $("strokeBox").hidden = !isStrokeFont($("font").value);
    const f = FONT_BY_NAME[$("font").value];
    const has = !!(f && f.bold);
    $("bold").disabled = !has;
    $("bold").closest("label").classList.toggle("disabled", !has);
  }

  function saveForm() {
    try {
      const data = {};
      for (const f of fields) data[f] = $(f).type === "checkbox" ? $(f).checked : $(f).value;
      for (const r of radios) data[r] = radio(r, "");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable */ }
  }

  function loadForm() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!data) return;
      for (const f of fields) {
        if (!(f in data)) continue;
        if ($(f).type === "checkbox") $(f).checked = !!data[f];
        else $(f).value = data[f];
      }
      if (!FONT_BY_NAME[$("font").value]) $("font").value = DEFAULT_FONT;
      for (const r of radios) {
        const el = document.querySelector(`input[name="${r}"][value="${data[r]}"]`);
        if (el) el.checked = true;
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

  fillFontSelect($("font"));
  loadForm();
  updateBold();
  $("fit").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await fitToRing(); } finally { btn.disabled = false; }
    onChange();
  });
  $("form").addEventListener("input", onChange);
  $("form").addEventListener("change", onChange);
  $("form").addEventListener("submit", (e) => { e.preventDefault(); download(); });
  render();
})();
