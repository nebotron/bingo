// The birds that can perch on a name card, and how they find their footing.
//
// To add a bird: put a PNG in birds/ (transparent background, body filled
// white so letters don't show through it) and add an entry to LIST. Nothing
// else needs to change; it appears in the menus and in the random draw.
//   id     saved with a visitor's names, so don't change it later
//   size   height of the whole picture, in ems of the name's lettering
//   faces  the way the bird looks in the picture, "left" or "right"
//   front, back   where each foot grips, in pixels of the picture: the point
//                 under the foot, between the front toes and the back one
(function () {
  "use strict";

  const LIST = [
    { id: "cedar-waxwing", label: "Cedar Waxwing", src: "birds/cedar-waxwing.png", size: 1.45, faces: "right", front: [690, 1216], back: [390, 1431] },
    { id: "song-sparrow", label: "Song Sparrow", src: "birds/song-sparrow.png", size: 1, faces: "left", front: [427, 861], back: [664, 1139] },
  ];

  // Pictures are fetched with this script's own ?v= version.
  const VERSION = (/\?.*$/.exec((document.currentScript || {}).src || "") || [""])[0];
  const url = (bird) => bird.src + VERSION;
  const get = (id) => LIST.find((b) => b.id === id) || null;

  // ---------- pictures ----------

  const loaded = {}; // id -> Promise<{ bird, w, h, data, body }>

  function load(id) {
    if (!loaded[id]) {
      loaded[id] = read(get(id));
      loaded[id].catch(() => delete loaded[id]);
    }
    return loaded[id];
  }

  async function read(bird) {
    const r = await fetch(url(bird));
    if (!r.ok) throw new Error(`Could not load the ${bird.label} picture`);
    const data = await r.blob().then((blob) => new Promise((done, fail) => {
      const f = new FileReader();
      f.onload = () => done(f.result);
      f.onerror = () => fail(f.error);
      f.readAsDataURL(blob);
    }));
    const img = new Image();
    img.src = data;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    // Points spread evenly over the bird, leaving out the feet, which are
    // meant to touch the letters. Used to keep it from covering any.
    const step = h / 36, cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    const c = document.createElement("canvas");
    c.width = cols;
    c.height = rows;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, w / step, h / step);
    const px = ctx.getImageData(0, 0, cols, rows).data;
    const body = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const p = [(x + 0.5) * step, (y + 0.5) * step];
        const foot = [bird.front, bird.back].some((f) => Math.hypot(p[0] - f[0], p[1] - f[1]) < h * 0.08);
        if (px[(y * cols + x) * 4 + 3] > 100 && !foot) body.push(p);
      }
    }
    return { bird, w, h, data, body, cell: step * step };
  }

  // ---------- lettering ----------

  const RES = 80; // pixels per em

  // The name drawn at RES pixels per em. `lines` are { chars: [[char, x]], y }
  // with x and the baseline y in ems. Returns the ink and its bounds.
  function inkOf(lines, family) {
    const pad = 1.2;
    const xs = lines.flatMap((l) => l.chars.map((c) => c[1])), ys = lines.map((l) => l.y);
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad - 0.5;
    const w = Math.ceil((Math.max(...xs) + 2 * pad - x0) * RES), h = Math.ceil((Math.max(...ys) + pad - y0) * RES);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.font = `${RES}px ${family}`;
    for (const l of lines) for (const [ch, x] of l.chars) ctx.fillText(ch, (x - x0) * RES, (l.y - y0) * RES);
    const px = ctx.getImageData(0, 0, w, h).data;
    const ink = new Uint8Array(w * h);
    let left = w, right = -1, top = h, bottom = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] < 110) continue;
        ink[y * w + x] = 1;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    if (right < 0) return null;
    return { ink, w, h, x0, y0, left, right, top, bottom,
      bounds: { x0: x0 + left / RES, x1: x0 + (right + 1) / RES, y0: y0 + top / RES, y1: y0 + (bottom + 1) / RES } };
  }

  // Distance in pixels from every pixel to the nearest ink (3-4 chamfer).
  function distances({ ink, w, h }) {
    const d = new Float32Array(w * h).fill(1e6);
    const a = 1, b = Math.SQRT2;
    for (let i = 0; i < d.length; i++) if (ink[i]) d[i] = 0;
    for (let y = 1; y < h; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        d[i] = Math.min(d[i], d[i - 1] + a, d[i - w] + a, d[i - w - 1] + b, d[i - w + 1] + b);
      }
    }
    for (let y = h - 2; y >= 0; y--) {
      for (let x = w - 2; x > 0; x--) {
        const i = y * w + x;
        d[i] = Math.min(d[i], d[i + 1] + a, d[i + w] + a, d[i + w + 1] + b, d[i + w - 1] + b);
      }
    }
    return d;
  }

  // ---------- perching ----------

  // Finds where a bird stands at the end of a name: the front foot on top of
  // a letter, the back foot against one too, and the body clear of the rest.
  // Every bird holds its feet differently, so each lands in its own place.
  // It may turn to face either way, lean a little and vary slightly in size.
  // Returns an affine map from picture pixels to ems, and the bounds.
  function perch(pic, text) {
    const { bird, w: pw, h: ph, body } = pic;
    const { ink, w, h, right, x0, y0 } = text;
    const dist = distances(text);
    const topInk = new Int32Array(w).fill(h), rightInk = new Int32Array(h).fill(-1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!ink[y * w + x]) continue;
        if (y < topInk[x]) topInk[x] = y;
        rightInk[y] = x;
      }
    }
    // How badly a foot at (x, y) misses: its distance from the ink, plus a
    // penalty for being tucked under or between letters.
    const miss = (x, y) => {
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) return 1;
      const reach = Math.max(0, dist[yi * w + xi] / RES - 0.015);
      const open = yi <= topInk[xi] + 3 || xi >= rightInk[yi] - 3;
      return reach + (open ? 0 : 0.25);
    };

    let best = null;
    const natural = bird.size * RES / ph;
    for (const turn of [false, true]) {
      const outward = (bird.faces === "right") !== turn;
      for (const lean of [0, -7, 7, -14, 14, -21, 21]) {
        for (const grow of [1, 0.88, 1.12, 0.78]) {
          const a = lean * Math.PI / 180, k = natural * grow, m = turn ? -k : k;
          // Picture offsets from the front foot, to canvas pixels.
          const A = Math.cos(a) * m, B = Math.sin(a) * m, C = -Math.sin(a) * k, D = Math.cos(a) * k;
          const off = ([x, y]) => [A * (x - bird.front[0]) + C * (y - bird.front[1]), B * (x - bird.front[0]) + D * (y - bird.front[1])];
          const back = off(bird.back), pts = body.map(off);
          const cellArea = pic.cell * k * k / (RES * RES);
          const base = (outward ? 0.03 : 0) + Math.abs(lean) * 0.002 + Math.abs(grow - 1) * 0.15;
          for (let fx = Math.max(0, right - Math.round(1.5 * RES)); fx <= right; fx += 2) {
            const fy = topInk[fx];
            if (fy >= h) continue;
            const mid = fx + back[0] / 2;
            let cost = base + miss(fx + back[0], fy + back[1]) * 2.5 + Math.abs(right - mid) / RES * 0.4;
            if (best && cost >= best.cost) continue;
            // Counted within 2 px of the ink, or the thinnest strokes would slip
            // between the points.
            let hidden = 0;
            for (const [px, py] of pts) {
              const xi = Math.round(fx + px), yi = Math.round(fy + py);
              if (xi >= 0 && yi >= 0 && xi < w && yi < h && dist[yi * w + xi] <= 2) hidden++;
            }
            cost += hidden * cellArea * 120;
            if (!best || cost < best.cost) best = { cost, A, B, C, D, fx, fy };
          }
        }
      }
    }
    const e = best.fx - best.A * bird.front[0] - best.C * bird.front[1];
    const f = best.fy - best.B * bird.front[0] - best.D * bird.front[1];
    const map = (x, y) => [x0 + (best.A * x + best.C * y + e) / RES, y0 + (best.B * x + best.D * y + f) / RES];
    const all = body.map(([x, y]) => map(x, y)).concat([map(...bird.front), map(...bird.back)]);
    const slack = 0.03;
    return {
      cost: best.cost,
      corners: { tl: map(0, 0), bl: map(0, ph), br: map(pw, ph) },
      bounds: {
        x0: Math.min(...all.map((p) => p[0])) - slack, x1: Math.max(...all.map((p) => p[0])) + slack,
        y0: Math.min(...all.map((p) => p[1])) - slack, y1: Math.max(...all.map((p) => p[1])) + slack,
      },
    };
  }

  // Draws the picture in a jsPDF document with its corners at the given page
  // points (top-left, bottom-left, bottom-right; y down), however turned.
  function place(doc, pic, tl, bl, br) {
    const H = doc.internal.pageSize.getHeight();
    doc.saveGraphicsState();
    doc.setCurrentTransformationMatrix(new doc.Matrix(br[0] - bl[0], bl[1] - br[1], tl[0] - bl[0], bl[1] - tl[1], bl[0], H - bl[1]));
    doc.addImage(pic.data, "PNG", 0, H - 1, 1, 1, "bird-" + pic.bird.id, "FAST");
    doc.restoreGraphicsState();
  }

  window.Birds = { LIST, get, url, load, inkOf, perch, place };
})();
