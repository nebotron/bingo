(function () {
  "use strict";

  const STORAGE_KEY = "ring-text:v1";
  const $ = (id) => document.getElementById(id);
  const { FONT_BY_NAME, DEFAULT_FONT, isStrokeFont, loadFont, shapeLine, fillFontSelect } = window.TextFonts;
  const fields = ["text", "repeat", "separator", "font", "bold", "color", "fontSize", "strokeWidth", "tracking", "lineHeight", "radius", "padding", "band", "rotate", "outline"];
  const radios = ["shape", "lines", "side", "spacing"];

  // ---------- form ----------

  function num(id, def, min, max) {
    const v = parseFloat($(id).value);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  }
  const radio = (name, def) => {
    const r = document.querySelector(`input[name="${name}"]:checked`);
    return r ? r.value : def;
  };

  // The lines of text that have something in them.
  const readLines = () => $("text").value.split(/\r?\n/).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
  // Whether several lines share one ring. A single line is a ring by itself.
  const isSequential = (lines) => lines.length > 1 && radio("lines", "concentric") === "sequential";

  function readOpts() {
    const lines = readLines();
    const R = num("radius", 200, 20, 5000);
    const font = $("font").value;
    const negative = radio("shape", "text") === "negative";
    return {
      R,
      negative,
      // Clear space from the edge of the circle: the margin, or for a negative
      // the solid band outside the ring.
      pad: negative ? Math.min(num("band", 50, 1, 4000), R * 0.9) : Math.min(num("padding", 8, 0, 1000), R * 0.45),
      lines,
      sequential: isSequential(lines),
      lineHeight: num("lineHeight", 1.2, 0.6, 10),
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

  // The full run of one line set around its own ring. When it fills the ring, a
  // separator follows every copy, so the last one also parts the end of the
  // text from its start.
  function sequence(o, line) {
    const copies = Array(o.repeat).fill(line);
    return o.fill ? copies.map((t) => t + o.separator).join("") : copies.join(o.separator);
  }

  // The lines that share a ring, each followed by a separator (at least a
  // space, so that lines never run together).
  function sequentialParts(o) {
    const sep = o.separator || " ";
    return Array(o.repeat).fill(o.lines).flat().flatMap((line) => [line, sep]);
  }

  // Height of the capitals, which is also the width of a negative's ring.
  function capHeight(font, size) {
    const box = bounds(flattenGlyph(font.charToGlyph("H"), size, size / 100));
    return box ? box.y2 - box.y1 : size * 0.7;
  }

  // How far the letters reach out from the baseline, toward the edge. In a
  // negative the letters are bent to the ring and spaced along its middle.
  const outerReach = (font, o, size) => o.negative
    ? capHeight(font, size) / 2
    : (o.inside ? font.textBox.desc : font.textBox.asc) * size / font.unitsPerEm;
  // The radius the letters can reach. Lines of a single-line font spread half
  // their thickness past the glyph; in a negative that part joins the band.
  const reachRadius = (o) => o.R - o.pad - (o.negative ? 0 : o.stroke / 2);
  // Distance between the baselines of concentric rings. A negative keeps a solid
  // band between its rings, however tight the line spacing.
  const ringPitch = (font, o, size) => Math.max(o.lineHeight * size, o.negative ? capHeight(font, size) * 1.15 : 0);
  // Baseline of a ring, counting inward from 0 at the outside.
  const baselineRadius = (font, o, size, ring) =>
    reachRadius(o) - outerReach(font, o, size) - ring * ringPitch(font, o, size);

  // Lengths the text of each ring takes along its baseline, outermost first. A
  // ring that the text fills also has the gap from its last letter back to its
  // first.
  function runLengths(font, o, size) {
    const tracking = o.trackingEm / 1000 * size;
    const width = (text) => shapeLine(font, text, size, tracking).width;
    if (o.sequential) return [sequentialParts(o).reduce((sum, t) => sum + width(t) + tracking, 0)];
    return o.lines.map((line) => width(sequence(o, line)) + (o.fill ? tracking : 0));
  }

  // One entry per ring, outermost first, with each glyph's angle: clockwise from
  // the top for text outside, and from the bottom for text inside.
  function layout(font, o) {
    if (o.sequential) return [layoutSequential(font, o)];
    return o.lines.map((line, i) => layoutRing(font, o, line, i));
  }

  function layoutRing(font, o, line, ring) {
    const rb = baselineRadius(font, o, o.size, ring);
    if (rb <= 0) return { glyphs: [], rb };
    const tracking = o.trackingEm / 1000 * o.size;
    const scale = o.size / font.unitsPerEm;
    const run = shapeLine(font, sequence(o, line), o.size, tracking);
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
      const last = font.stringToGlyphs(line).length - 1;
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

  // All the lines on one ring at their own letter spacing, with equal gaps
  // between them and a separator in the middle of each gap. The middle of the
  // first line is at the rotation angle.
  function layoutSequential(font, o) {
    const rb = baselineRadius(font, o, o.size, 0);
    if (rb <= 0) return { glyphs: [], rb };
    const tracking = o.trackingEm / 1000 * o.size;
    const scale = o.size / font.unitsPerEm;
    const runs = sequentialParts(o).map((t) => shapeLine(font, t, o.size, tracking));
    const circ = 2 * Math.PI * rb;
    const length = runs.reduce((sum, run) => sum + run.width + tracking, 0);
    const extra = (circ - length) / runs.length; // on each side of a separator

    const glyphs = [];
    let x = -runs[0].width / 2;
    for (const run of runs) {
      run.glyphs.forEach((g, i) => {
        const half = (g.advanceWidth || 0) * scale / 2;
        glyphs.push({ glyph: g, half, angle: (x + run.xs[i] + half) / rb });
      });
      x += run.width + tracking + extra;
    }
    return { glyphs, rb, overflow: length > circ + 0.5 };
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

  // ---------- negative ----------

  // The negative is a disc with a ring cut out of it for each layout, less the
  // letters, which stay solid and join the parts on either side of their ring.

  // A glyph's contours as polylines, with y pointing up from the baseline.
  // Lines are split too, since they become curves when bent to the ring.
  function flattenGlyph(glyph, size, step) {
    const contours = [];
    let pts = null, px = 0, py = 0;
    // Adds a cubic (a line has its control points at its ends).
    const cubic = (x1, y1, x2, y2, x, y) => {
      const x0 = px, y0 = py;
      const length = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2);
      const n = Math.max(1, Math.ceil(length / step));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
        pts.push([a * x0 + b * x1 + c * x2 + d * x, -(a * y0 + b * y1 + c * y2 + d * y)]);
      }
      px = x; py = y;
    };
    const line = (x, y) => cubic(px, py, x, y, x, y);
    for (const c of glyph.getPath(0, 0, size).commands) {
      if (c.type === "M") {
        pts = [[c.x, -c.y]];
        contours.push(pts);
        px = c.x; py = c.y;
      } else if (c.type === "L") line(c.x, c.y);
      else if (c.type === "Z") line(pts[0][0], -pts[0][1]);
      else if (c.type === "C") cubic(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
      else if (c.type === "Q") {
        cubic(px + (c.x1 - px) * 2 / 3, py + (c.y1 - py) * 2 / 3,
          c.x + (c.x1 - c.x) * 2 / 3, c.y + (c.y1 - c.y) * 2 / 3, c.x, c.y);
      }
    }
    return contours;
  }

  function bounds(contours) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const pts of contours) {
      for (const [x, y] of pts) {
        x1 = Math.min(x1, x); x2 = Math.max(x2, x);
        y1 = Math.min(y1, y); y2 = Math.max(y2, y);
      }
    }
    return x1 <= x2 ? { x1, y1, x2, y2 } : null;
  }

  // Maps a glyph's heights onto the ring's width, 0 to `width`, and `over`
  // past it on both sides so the joins have some thickness. Letters and digits
  // are stretched to span the ring; punctuation keeps its size and place.
  function heightMap(glyph, box, width, over) {
    const span = (lo, hi) => (y) => -over + (y - lo) / (hi - lo) * (width + 2 * over);
    const h = box.y2 - box.y1;
    const isLetter = glyph.unicode == null || /[\p{L}\p{N}]/u.test(String.fromCodePoint(glyph.unicode));
    if (h > 0 && (isLetter || h >= width)) return span(box.y1, box.y2);
    // Move marks that stick out of the ring, such as a comma, back into it.
    const shift = Math.max(0, -box.y1) - Math.max(0, box.y2 - width);
    return span(-shift, width - shift);
  }

  // Returns the SVG path of the openings to cut from the disc, and whether the
  // letters hold everything inside the rings to the outer band.
  function renderNegative(font, lays, o) {
    const CL = window.ClipperLib;
    const C = o.R;
    const UNIT = 1e6 / o.R; // Clipper works in whole numbers
    const width = capHeight(font, o.size);
    const over = o.stroke ? 0 : width * 0.04;
    const step = Math.min(o.R, o.size * 2) / 100;
    const P = (x, y) => ({ X: Math.round(x * UNIT), Y: Math.round(y * UNIT) });

    const circle = (r) => Array.from({ length: 360 }, (_, i) => {
      const a = i * Math.PI / 180;
      return P(C + r * Math.cos(a), C + r * Math.sin(a));
    });
    const clip = (type, subject, cutter, out) => {
      const c = new CL.Clipper();
      c.AddPaths(subject, CL.PolyType.ptSubject, true);
      c.AddPaths(cutter, CL.PolyType.ptClip, true);
      c.Execute(type, out, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
      return out;
    };
    const { ctDifference, ctUnion } = CL.ClipType;

    // Each letter bent to the ring: across the letter is along the ring, and
    // up the letter is across it.
    let letters = [];
    for (const lay of lays) {
      const rOut = lay.rb + width / 2, rIn = lay.rb - width / 2;
      for (const { glyph, half, angle } of lay.glyphs) {
        const contours = flattenGlyph(glyph, o.size, step);
        const box = bounds(contours);
        if (!box) continue;
        const height = heightMap(glyph, box, width, over);
        for (const pts of contours) {
          letters.push(pts.map(([x, y]) => {
            const a = angle + (x - half) / lay.rb;
            const phi = o.inside ? o.rotate + Math.PI - a : o.rotate + a;
            const r = o.inside ? rOut - height(y) : rIn + height(y);
            return P(C + r * Math.sin(phi), C - r * Math.cos(phi));
          }));
        }
      }
    }
    if (o.stroke) {
      const off = new CL.ClipperOffset(2, o.R / 20000 * UNIT);
      off.AddPaths(letters, CL.JoinType.jtRound, CL.EndType.etOpenRound);
      letters = new CL.Paths();
      off.Execute(letters, o.stroke / 2 * UNIT);
    }

    const rings = lays.flatMap(({ rb }) =>
      clip(ctDifference, [circle(rb + width / 2)], [circle(rb - width / 2)], new CL.Paths()));
    const cut = () => clip(ctDifference, rings, letters, new CL.Paths());
    // Solid pieces of the disc that aren't joined to the outer band.
    // Those around the center are the disc in the middle or a band between rings.
    const center = P(C, C);
    const isCenter = (p) => CL.Clipper.PointInPolygon(center, p) !== 0;
    const loosePieces = (openings) => {
      const tree = clip(ctDifference, [circle(o.R)], openings, new CL.PolyTree());
      const loose = [];
      const walk = (node, depth) => node.Childs().forEach((n) => {
        if (depth && !n.IsHole()) loose.push(n.Contour());
        walk(n, depth + 1);
      });
      walk(tree, 0);
      return loose;
    };

    let openings = cut();
    let loose = loosePieces(openings);
    const islands = loose.filter((p) => !isCenter(p));
    if (islands.length) {
      // A bullet or dash touches neither side, so it would fall out: hold it
      // with a thin bar across the ring.
      const w = Math.max(o.stroke, width * 0.1) / 2;
      const bars = islands.map((p) => {
        const b = CL.Clipper.GetBounds([p]);
        const x = (b.left + b.right) / 2 / UNIT - C, y = (b.top + b.bottom) / 2 / UNIT - C;
        const a = Math.atan2(y, x);
        const off = (lay) => Math.abs(lay.rb - Math.hypot(x, y));
        const { rb } = lays.reduce((best, lay) => off(lay) < off(best) ? lay : best);
        const at = (r, side) => P(C + r * Math.cos(a) - side * Math.sin(a), C + r * Math.sin(a) + side * Math.cos(a));
        const r1 = Math.max(0, rb - width / 2 - w), r2 = rb + width / 2 + w;
        return [at(r1, -w), at(r2, -w), at(r2, w), at(r1, w)];
      });
      // Union each set by itself first, so opposite windings can't cancel.
      const clean = (paths) => clip(ctUnion, paths, [], new CL.Paths());
      letters = clean(clean(letters).concat(clean(bars)));
      openings = cut();
      loose = loosePieces(openings);
    }

    const f = (n) => fmt(n / UNIT);
    const d = openings.map((p) => "M" + p.map((q) => `${f(q.X)} ${f(q.Y)}`).join("L") + "Z").join("");
    return { d, held: !loose.some(isCenter) };
  }

  const circlePath = (C, r) => {
    const a = fmt(r);
    return `M${fmt(C - r)} ${fmt(C)}A${a} ${a} 0 1 1 ${fmt(C + r)} ${fmt(C)}A${a} ${a} 0 1 1 ${fmt(C - r)} ${fmt(C)}Z`;
  };

  // Outline fonts are filled; single-line fonts are drawn as lines.
  const textPath = (d, color, stroke) => stroke
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="${d}" fill="${color}"/>`;

  function buildSvg(o, d, lays, preview) {
    const s = fmt(2 * o.R);
    const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`;
    if (o.negative) {
      return [open, `<path d="${circlePath(o.R, o.R)}${d}" fill="${o.color}" fill-rule="evenodd"/>`, "</svg>"].join("\n");
    }
    const parts = [open];
    if (preview) {
      parts.push(`<path class="frame-fill" d="${circlePath(o.R, o.R)}"/>`);
      if (!o.outline) parts.push(`<path class="frame-guide" d="${circlePath(o.R, o.R - 0.5)}"/>`);
      for (const { rb } of lays) parts.push(`<path class="frame-guide" d="${circlePath(o.R, rb)}"/>`);
    }
    if (o.outline) parts.push(`<path d="${circlePath(o.R, o.R - 0.5)}" fill="none" stroke="${o.color}" stroke-width="1"/>`);
    if (d) parts.push(textPath(d, o.color, o.stroke));
    parts.push("</svg>");
    return parts.join("\n");
  }

  // ---------- rendering ----------

  let current = null; // { svg, name }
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

    const all = layout(font, o);
    // Rings that are too small for the letters are left out.
    const lays = all.filter((lay) => lay.rb > (o.negative ? outerReach(font, o, o.size) : 0));
    let d = "", held = true;
    if (!o.negative) d = lays.map((lay) => renderPath(font, lay, o)).join("");
    else if (lays.length) ({ d, held } = renderNegative(font, lays, o));
    $("preview").innerHTML = buildSvg(o, d, lays, true);
    current = d ? { svg: buildSvg(o, d, lays, false), name: o.negative ? "ring-negative.svg" : "ring-text.svg" } : null;
    let warn = "";
    const many = all.length > 1;
    const subject = many ? "A line is longer than its ring" : o.sequential ? "The lines are longer than the ring" : "The text is longer than the ring";
    const remedy = "Use a smaller font size or a larger radius, or press Fit to ring.";
    if (lays.length && lays.length < all.length) warn = `Only the first ${lays.length} of ${all.length} lines fit inside the circle. Use a smaller font size, tighter line spacing or a larger radius.`;
    else if (lays.length < all.length) warn = "The letters are too tall for this radius. Use a smaller font size or a larger radius.";
    else if (o.sequential && lays.some((lay) => lay.overflow)) warn = `${subject}, so they overlap. ${remedy}`;
    else if (!o.fill && lays.some((lay) => lay.overflow)) warn = `${subject}, so its ends overlap. ${remedy}`;
    else if (lays.some((lay) => lay.crowded)) warn = `${subject}, so the letters are squeezed together. ${remedy}`;
    else if (!held) warn = many
      ? "A line doesn't reach across its ring, so the part inside it isn't joined to the outside and would fall out."
      : "The text doesn't reach across the ring, so the center isn't joined to the outside and would fall out.";
    $("warn").textContent = warn;
    $("downloadBtn").disabled = !current;
  }

  // The font size (to 0.5px) at which the text, at its own letter spacing,
  // just goes once around the ring, or with concentric rings, at which every
  // line fits its own ring. The run's length grows in step with the
  // size and the baseline's circumference shrinks in step with it, so the
  // size can be worked out directly.
  async function fitToRing() {
    const o = readOpts();
    if (!o.lines.length) return;
    const font = await loadFont(fontFileFor(o));
    const reachPerPx = outerReach(font, o, 1);
    const pitchPerPx = ringPitch(font, o, 1);
    const size = Math.min(...runLengths(font, o, 1).map((perPx, i) =>
      2 * Math.PI * reachRadius(o) / (Math.max(0, perPx) + 2 * Math.PI * (reachPerPx + i * pitchPerPx))));
    if (!(size > 0 && size < Infinity)) return;
    $("fontSize").value = Math.max(4, Math.min(1000, Math.floor(size * 2) / 2));
  }

  function download() {
    if (!current) return;
    const blob = new Blob([current.svg], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = current.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function updateControls() {
    const negative = radio("shape", "text") === "negative";
    for (const el of document.querySelectorAll("[data-shape]")) {
      el.hidden = (el.dataset.shape === "negative") !== negative;
    }
    const lines = readLines();
    $("lineHeightBox").hidden = lines.length < 2 || isSequential(lines);
    $("spacingBox").hidden = isSequential(lines); // lines on one ring keep their letter spacing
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
    updateControls();
    saveForm();
    clearTimeout(timer);
    timer = setTimeout(render, 60);
  }

  fillFontSelect($("font"));
  loadForm();
  updateControls();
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
