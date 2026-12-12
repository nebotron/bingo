// Illustrated border of Pacific Northwest plants and animals: thimbleberry,
// sword ferns, mushrooms, a song sparrow and a cedar waxwing.
//
// PnwArt.drawBorder(ctx, W, H, layout) draws with a subset of the canvas 2D
// API (paths, arcs, ellipses, transforms, clip, solid colors, globalAlpha),
// so it works on a real canvas and on the PDF recorder in app.js, which turns
// it into vector paths. PnwArt.metrics(W, H) gives the padding the card
// content should keep, in the same units.
(function () {
  "use strict";

  const C = {
    leaf: "#6f9140", leafLight: "#93b25f", leafDark: "#4b6a27", vein: "#e6efcf", veinDark: "#3f5a20",
    cane: "#8b6a4b", caneDark: "#5e4430", caneLight: "#c9b298",
    sepal: "#71883f",
    fern: "#2c5a39", fernLight: "#3d7049", fernDark: "#1b3d27", stipe: "#6a5236",
    berry: "#c8323a", berryLight: "#f08a86", berryDark: "#86202a",
    petal: "#fffdf8", petalShade: "#d9d6cb", stamen: "#e2b43a", stamenDark: "#a98220", pistil: "#cfd07a",
    moss: "#7b9445", mossDark: "#5b7232",
    cedar: "#5f8a2e", cedarLight: "#7da43e", cedarDark: "#43661f", bark: "#6b4a33",
  };

  function rng(seed) {
    let x = seed % 2147483647 || 1;
    return () => (x = (x * 16807) % 2147483647) / 2147483647;
  }

  function quad(p0, c, p1) {
    const at = (t) => {
      const u = 1 - t;
      return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
    };
    const tan = (t) => {
      const u = 1 - t;
      const dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
      const dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
      return Math.atan2(dy, dx);
    };
    return { at, tan };
  }

  // `band` and `floor` are how far the artwork reaches in from the sides/top
  // and the bottom; `top`, `side` and `bottom` are the padding the card
  // content keeps; `corner` keeps the title clear of the birds.
  function metrics(W, H) {
    const s = Math.min(W, H) / 600;
    const band = 46 * s, floor = 64 * s;
    return { s, band, floor, top: band + 10 * s, side: band + 14 * s, bottom: floor + 8 * s, corner: 118 * s };
  }

  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  // ---------- thimbleberry (Rubus parviflorus) ----------

  // A leaf on its stalk, growing from (0, 0) toward -y. L is the blade length.
  // Five palmate lobes with pointed tips, a doubly toothed edge and a
  // heart-shaped base; the main veins fan out from the top of the stalk.
  function thimbleLeaf(ctx, L, seed, stalk = 0.45) {
    const r = rng(seed * 7 + 3);
    const deg = Math.PI / 180;
    const jy = -stalk * L;
    const J = [0, jy - 0.1 * L];
    const P = (a, rad) => [J[0] + Math.sin(a) * rad, J[1] - Math.cos(a) * rad];
    const jit = () => (r() - 0.5) * 0.07;
    const tips = [[-122, 0.5], [-62, 0.76], [0, 0.86], [62, 0.76], [122, 0.5]]
      .map(([a, l]) => [a * deg + jit(), l * L * (0.95 + r() * 0.1)]);
    const sinus = [[-180, 0.1], [-92, 0.36], [-31, 0.46], [31, 0.46], [92, 0.36], [180, 0.1]]
      .map(([a, l]) => [a * deg, l * L * (0.95 + r() * 0.1)]);
    const tooth = (u, n) => Math.pow((u * n) % 1, 1.6);

    const pts = [];
    for (let k = 0; k < 5; k++) {
      for (const [[a0, r0], [a1, r1], up] of [[sinus[k], tips[k], true], [tips[k], sinus[k + 1], false]]) {
        const N = 30;
        for (let i = 0; i < N; i++) {
          const t = i / N;
          const e = up ? 0.55 * t + 0.45 * (1 - (1 - t) * (1 - t)) : 1 - (0.55 * (1 - t) + 0.45 * (1 - t * t));
          const a = a0 + (a1 - a0) * t;
          let rad = r0 + (r1 - r0) * e;
          const dir = up ? t : 1 - t;
          const fade = Math.sin(Math.min(1, dir * 1.15) * Math.PI / 2);
          rad += L * fade * (0.03 * tooth(dir, 7) + 0.012 * tooth(dir, 21));
          pts.push(P(a, rad));
        }
      }
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = C.cane;
    ctx.lineWidth = L * 0.035;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(L * 0.03, jy * 0.5, 0, J[1] + 0.02 * L);
    ctx.stroke();

    poly(ctx, pts);
    ctx.fillStyle = C.leaf;
    ctx.fill();
    ctx.lineWidth = L * 0.012;
    ctx.strokeStyle = C.leafDark;
    ctx.stroke();

    ctx.save();
    poly(ctx, pts);
    ctx.clip();
    // soft light toward the middle of the blade
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = C.leafLight;
    ctx.beginPath();
    ctx.ellipse(J[0], J[1] - L * 0.22, L * 0.42, L * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    tips.forEach(([a, len], k) => {
      const end = P(a, len * 0.93);
      const bend = (k - 2) * 0.04 * L;
      const mid = [(J[0] + end[0]) / 2 + bend * Math.cos(a), (J[1] + end[1]) / 2 + bend * Math.sin(a)];
      ctx.strokeStyle = C.veinDark;
      ctx.lineWidth = L * 0.02;
      ctx.beginPath();
      ctx.moveTo(...J);
      ctx.quadraticCurveTo(...mid, ...end);
      ctx.stroke();
      ctx.strokeStyle = C.vein;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = L * 0.008;
      ctx.stroke();
      ctx.globalAlpha = 1;
      const q = quad(J, mid, end);
      ctx.strokeStyle = C.veinDark;
      ctx.lineWidth = L * 0.0075;
      for (let t = 0.24; t < 0.9; t += 0.17) {
        const [x, y] = q.at(t);
        const ta = q.tan(t);
        for (const sd of [-1, 1]) {
          const b = ta + sd * 0.75;
          const l = len * 0.24 * (1 - t * 0.6);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.cos(b) * l * 0.5, y + Math.sin(b) * l * 0.5, x + Math.cos(b - sd * 0.25) * l, y + Math.sin(b - sd * 0.25) * l);
          ctx.stroke();
        }
      }
    });
    ctx.restore();
  }

  // An open flower facing the viewer, D across. Five crinkled, tissue-thin
  // petals; long-tailed sepals between them; a dense ring of yellow stamens.
  function thimbleFlower(ctx, D, seed) {
    const r = rng(seed * 13 + 5);
    const rot = r() * Math.PI * 2;
    ctx.fillStyle = C.sepal;
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate(rot + ((i + 0.5) / 5) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-D * 0.07, -D * 0.08);
      ctx.quadraticCurveTo(-D * 0.05, -D * 0.4, 0, -D * 0.64);
      ctx.quadraticCurveTo(D * 0.05, -D * 0.4, D * 0.07, -D * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) {
      const ph = r() * 10;
      ctx.save();
      ctx.rotate(rot + (i / 5) * Math.PI * 2 + (r() - 0.5) * 0.15);
      const pts = [];
      for (let k = 0; k <= 48; k++) {
        const th = (k / 48) * Math.PI * 2;
        let x = Math.sin(th) * D * 0.23, y = -D * 0.27 - Math.cos(th) * D * 0.24;
        if (y < -D * 0.06) {
          const crinkle = 1 + 0.045 * Math.sin(th * 9 + ph) + 0.025 * Math.sin(th * 17 + ph * 2);
          x *= crinkle;
          y = -D * 0.27 + (y + D * 0.27) * crinkle;
        }
        const narrow = Math.max(0, 1 - (-y) / (D * 0.22));
        x *= 1 - 0.55 * narrow;
        pts.push([x, y]);
      }
      poly(ctx, pts);
      ctx.fillStyle = C.petal;
      ctx.fill();
      ctx.strokeStyle = C.petalShade;
      ctx.lineWidth = D * 0.014;
      ctx.stroke();
      ctx.lineWidth = D * 0.007;
      for (const dx of [-0.11, -0.05, 0, 0.05, 0.11]) {
        ctx.beginPath();
        ctx.moveTo(dx * D * 0.3, -D * 0.12);
        ctx.quadraticCurveTo(dx * D * 0.8, -D * 0.3, dx * D * 1.35, -D * 0.46);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.strokeStyle = C.stamenDark;
    ctx.lineWidth = D * 0.008;
    const tips = [];
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + r() * 0.1;
      const r0 = D * 0.07, r1 = D * (0.12 + r() * 0.04);
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      tips.push([Math.cos(a) * r1, Math.sin(a) * r1]);
    }
    ctx.stroke();
    ctx.fillStyle = C.stamen;
    ctx.beginPath();
    if (!ctx.ink) for (const [x, y] of tips) {
      ctx.moveTo(x + D * 0.016, y);
      ctx.arc(x, y, D * 0.016, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = C.pistil;
    ctx.beginPath();
    ctx.arc(0, 0, D * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // A flower bud wrapped in tailed sepals, opening toward -y.
  function thimbleBud(ctx, D) {
    ctx.fillStyle = "#f2f0e2";
    ctx.beginPath();
    ctx.ellipse(0, -D * 0.35, D * 0.3, D * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.sepal;
    for (const a of [-0.5, 0, 0.5]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-D * 0.14, 0);
      ctx.quadraticCurveTo(-D * 0.12, -D * 0.5, 0, -D * 0.95);
      ctx.quadraticCurveTo(D * 0.12, -D * 0.5, D * 0.14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // A ripe berry hanging from its stalk at (0, 0), extending toward +y: a
  // broad, shallow red cap (hollow underneath, like a thimble) of small
  // drupelets.
  function thimbleBerry(ctx, Wd) {
    const h = Wd * 0.62;
    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(-Wd / 2, 0);
      ctx.bezierCurveTo(-Wd / 2, h * 0.72, -Wd * 0.26, h, 0, h);
      ctx.bezierCurveTo(Wd * 0.26, h, Wd / 2, h * 0.72, Wd / 2, 0);
      ctx.quadraticCurveTo(0, -h * 0.12, -Wd / 2, 0);
      ctx.closePath();
    };
    ctx.save();
    outline();
    ctx.fillStyle = C.berryDark;
    ctx.fill();
    outline();
    ctx.clip();
    const dr = Wd * 0.075;
    const cells = [];
    for (let row = 0; row < 7; row++) {
      for (let col = -4; col <= 4; col++) cells.push([(col + (row % 2 ? 0.5 : 0)) * dr * 1.75, dr * 0.7 + row * dr * 1.5]);
    }
    ctx.fillStyle = C.berry;
    ctx.beginPath();
    if (!ctx.ink) for (const [x, y] of cells) { ctx.moveTo(x + dr, y); ctx.arc(x, y, dr, 0, Math.PI * 2); }
    ctx.fill();
    ctx.fillStyle = C.berryLight;
    ctx.beginPath();
    if (!ctx.ink) for (const [x, y] of cells) { ctx.moveTo(x - dr * 0.1, y - dr * 0.35); ctx.arc(x - dr * 0.35, y - dr * 0.35, dr * 0.25, 0, Math.PI * 2); }
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.sepal;
    for (const a of [-1.1, -0.5, 0.5, 1.1]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-Wd * 0.05, 0);
      ctx.quadraticCurveTo(-Wd * 0.03, -Wd * 0.2, 0, -Wd * 0.34);
      ctx.quadraticCurveTo(Wd * 0.03, -Wd * 0.2, Wd * 0.05, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // A thornless cane along points [{x, y}], with a darker edge and a pale
  // highlight for its papery bark.
  function strokeCane(ctx, pts, w) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const path = () => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    };
    if (ctx.ink) { // line art: one outlined stem
      path();
      ctx.strokeStyle = C.cane;
      ctx.lineWidth = w * 1.3;
      ctx.stroke();
      return;
    }
    path();
    ctx.strokeStyle = C.caneDark;
    ctx.lineWidth = w * 1.3;
    ctx.stroke();
    path();
    ctx.strokeStyle = C.cane;
    ctx.lineWidth = w;
    ctx.stroke();
    path();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = C.caneLight;
    ctx.lineWidth = w * 0.28;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Flowers, buds or berries on long stalks fanning out from (x, y) toward
  // `ang`.
  function cluster(ctx, x, y, ang, s, items, seed) {
    const r = rng(seed);
    items.forEach((kind, i) => {
      const a = ang + (i - (items.length - 1) / 2) * 0.55 + (r() - 0.5) * 0.2;
      const len = (kind === "berry" ? 12 : 16) * s * (0.8 + r() * 0.4);
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      ctx.strokeStyle = C.sepal;
      ctx.lineWidth = 0.9 * s;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a - 0.3) * len * 0.6, y + Math.sin(a - 0.3) * len * 0.6, ex, ey);
      ctx.stroke();
      ctx.save();
      ctx.translate(ex, ey);
      if (kind === "flower") thimbleFlower(ctx, 22 * s, seed + i);
      else if (kind === "bud") { ctx.rotate(a + Math.PI / 2); thimbleBud(ctx, 7 * s); }
      else thimbleBerry(ctx, 12 * s); // berries hang straight down
      ctx.restore();
    });
  }

  // ---------- sword fern (Polystichum munitum) ----------

  // One leaflet: x runs out from the stem, -y points toward the frond tip.
  // Lance-shaped and curving slightly toward the tip, with the "hilt" lobe on
  // the tip side of its base and fine bristle-tipped teeth.
  function pinna(ctx, pl, fill) {
    const w = pl * 0.17;
    const pts = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      let y = -w * (0.75 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8) - w * 0.25 * t;
      y -= w * 0.95 * Math.exp(-((t - 0.1) ** 2) / 0.003);
      y += w * 0.55 * t * t;
      if (t > 0.18 && t < 0.97) y -= w * 0.14 * (i % 2);
      pts.push([t * pl, y]);
    }
    for (let i = N; i >= 0; i--) {
      const t = i / N;
      let y = w * 0.62 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.9 - w * 0.25 * t;
      y += w * 0.55 * t * t;
      if (t > 0.1 && t < 0.97) y += w * 0.12 * (i % 2);
      pts.push([t * pl, y]);
    }
    poly(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = C.fernDark;
    ctx.lineWidth = w * 0.09;
    ctx.stroke();
    ctx.lineWidth = w * 0.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(pl * 0.5, -w * 0.05, pl * 0.97, w * 0.3);
    ctx.stroke();
  }

  // A frond from p0 along a curve to p1; L is its length.
  function swordFrond(ctx, p0, c, p1, L, s, seed) {
    const q = quad(p0, c, p1);
    const r = rng(seed);
    ctx.lineCap = "round";
    ctx.strokeStyle = C.stipe;
    ctx.lineWidth = Math.max(0.8 * s, L * 0.012);
    ctx.beginPath();
    ctx.moveTo(...p0);
    ctx.lineTo(...q.at(0.12));
    ctx.stroke();
    ctx.strokeStyle = C.fernDark;
    ctx.lineWidth = Math.max(0.6 * s, L * 0.009);
    ctx.beginPath();
    ctx.moveTo(...q.at(0.12));
    for (let t = 0.14; t <= 1.001; t += 0.02) ctx.lineTo(...q.at(t));
    ctx.stroke();
    const maxPl = Math.min(L * 0.13, 21 * s);
    // Close-set, alternating leaflets that nearly touch along each side.
    const count = Math.floor((L * 0.86) / (maxPl * 0.15));
    for (let i = 0; i < count; i++) {
      const t = 0.12 + (i / count) * 0.87;
      const [x, y] = q.at(t);
      const a = q.tan(t);
      const tip = t > 0.62 ? 1 - ((t - 0.62) / 0.38) ** 1.2 * 0.9 : 1;
      const base = t < 0.22 ? 0.78 + (t - 0.12) * 2.2 : 1;
      const pl = maxPl * tip * base * (0.96 + r() * 0.08);
      const side = i % 2 ? 1 : -1;
      const T = [Math.cos(a), Math.sin(a)];
      const out = a + side * (1.38 - t * 0.45);
      const Pv = [Math.cos(out), Math.sin(out)];
      const dot = T[0] * Pv[0] + T[1] * Pv[1];
      let yv = [-(T[0] - dot * Pv[0]), -(T[1] - dot * Pv[1])];
      const yl = Math.hypot(...yv) || 1;
      yv = [yv[0] / yl, yv[1] / yl];
      ctx.save();
      ctx.transform(Pv[0], Pv[1], yv[0], yv[1], x, y);
      pinna(ctx, pl, (i >> 1) % 2 ? C.fernLight : C.fern);
      ctx.restore();
    }
  }

  // A clump of fronds rising from a crown at (x, y). Each frond is
  // [angle from vertical toward the inside (degrees), length, arch].
  function fernClump(ctx, x, y, s, dir, fronds) {
    fronds.forEach(([deg, len, arch], i) => {
      const a = ((-90 + dir * deg) * Math.PI) / 180;
      const L = len * s;
      const p1 = [x + Math.cos(a) * L, y + Math.sin(a) * L];
      const nx = -Math.sin(a) * dir, ny = Math.cos(a) * dir;
      const c = [x + Math.cos(a) * L * 0.5 - nx * arch * s, y + Math.sin(a) * L * 0.5 - ny * arch * s];
      swordFrond(ctx, [x, y], c, [p1[0] + nx * arch * s * 0.6, p1[1] + ny * arch * s * 0.6], L, s, 40 + i * 7);
    });
  }

  // ---------- mushrooms ----------

  // Fly agaric (Amanita muscaria): red cap with white warts, a skirt on the
  // stem and a swollen base ringed with scaly bands.
  function amanita(ctx, x, y, h, lean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean || 0);
    const w = h * 0.9;
    ctx.lineJoin = "round";
    ctx.fillStyle = "#f4efe3";
    ctx.strokeStyle = "#b9ae98";
    ctx.lineWidth = h * 0.02;
    ctx.beginPath();
    ctx.moveTo(-h * 0.08, -h * 0.72);
    ctx.quadraticCurveTo(-h * 0.09, -h * 0.35, -h * 0.15, -h * 0.16);
    ctx.bezierCurveTo(-h * 0.22, -h * 0.07, -h * 0.17, 0, 0, 0);
    ctx.bezierCurveTo(h * 0.17, 0, h * 0.22, -h * 0.07, h * 0.15, -h * 0.16);
    ctx.quadraticCurveTo(h * 0.09, -h * 0.35, h * 0.08, -h * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#cfc4ad";
    for (const yy of [-0.06, -0.11, -0.16]) {
      ctx.beginPath();
      ctx.moveTo(-h * 0.17, h * yy);
      ctx.quadraticCurveTo(0, h * (yy + 0.03), h * 0.17, h * yy);
      ctx.stroke();
    }
    ctx.fillStyle = "#f8f4ea";
    ctx.strokeStyle = "#b9ae98";
    ctx.beginPath();
    ctx.moveTo(-h * 0.1, -h * 0.58);
    ctx.quadraticCurveTo(0, -h * 0.5, h * 0.1, -h * 0.58);
    ctx.lineTo(h * 0.13, -h * 0.47);
    ctx.quadraticCurveTo(0, -h * 0.4, -h * 0.13, -h * 0.47);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const cap = () => {
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h * 0.72);
      ctx.bezierCurveTo(-w / 2, -h * 1.12, w / 2, -h * 1.12, w / 2, -h * 0.72);
      ctx.quadraticCurveTo(0, -h * 0.64, -w / 2, -h * 0.72);
      ctx.closePath();
    };
    cap();
    ctx.fillStyle = "#c22e1f";
    ctx.fill();
    ctx.strokeStyle = "#7d1a16";
    ctx.stroke();
    ctx.save();
    cap();
    ctx.clip();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#ec6a45";
    ctx.beginPath();
    ctx.ellipse(-w * 0.12, -h * 0.95, w * 0.28, h * 0.12, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.fillStyle = "#fbf7ec";
    const warts = [[-0.3, -0.82], [-0.1, -0.94], [0.12, -0.92], [0.3, -0.83], [0.0, -0.8], [-0.2, -0.76], [0.22, -0.76], [-0.38, -0.75], [0.38, -0.76], [-0.18, -0.88], [0.04, -0.86], [0.2, -0.88]];
    ctx.beginPath();
    for (const [wx, wy] of warts) {
      ctx.moveTo(wx * w + h * 0.03, wy * h);
      ctx.ellipse(wx * w, wy * h, h * 0.03, h * 0.022, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // Pacific golden chanterelle (Cantharellus formosus): a wavy, funnel-shaped
  // cap with blunt, forking ridges running down the stem.
  function chanterelle(ctx, x, y, h, lean, seed) {
    const r = rng(seed || 9);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean || 0);
    const w = h * 0.85;
    const wav = [0.06, -0.04, 0.05, -0.03, 0.04].map((v) => v * (0.7 + r() * 0.6));
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-h * 0.08, 0);
    ctx.quadraticCurveTo(-h * 0.1, -h * 0.45, -w / 2, -h * 0.8);
    ctx.bezierCurveTo(-w * 0.35, -h * (0.92 + wav[0]), -w * 0.18, -h * (0.88 + wav[1]), 0, -h * (0.93 + wav[2]));
    ctx.bezierCurveTo(w * 0.18, -h * (0.98 + wav[3]), w * 0.35, -h * (0.9 + wav[4]), w / 2, -h * 0.82);
    ctx.quadraticCurveTo(h * 0.1, -h * 0.45, h * 0.08, 0);
    ctx.closePath();
    ctx.fillStyle = "#e29b30";
    ctx.fill();
    ctx.strokeStyle = "#9a5f17";
    ctx.lineWidth = h * 0.022;
    ctx.stroke();
    ctx.fillStyle = "#f1b447";
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.87, w * 0.44, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b8741f";
    ctx.lineWidth = h * 0.012;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      const x0 = i * w * 0.1;
      ctx.moveTo(x0, -h * 0.8);
      ctx.quadraticCurveTo(x0 * 0.45, -h * 0.55, i * h * 0.012, -h * 0.25);
      if (i % 2 === 0) {
        ctx.moveTo(x0 * 0.62, -h * 0.62);
        ctx.lineTo(x0 * 0.62 + w * 0.05, -h * 0.79);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Bonnet mushrooms (Mycena): small bell-shaped grey-brown caps with fine
  // radial lines, on long thin stems.
  function mycena(ctx, x, y, h, lean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean || 0);
    ctx.strokeStyle = "#cdbfa8";
    ctx.lineWidth = h * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(h * 0.06, -h * 0.45, 0, -h * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-h * 0.2, -h * 0.76);
    ctx.bezierCurveTo(-h * 0.2, -h * 1.0, -h * 0.08, -h * 1.12, 0, -h * 1.12);
    ctx.bezierCurveTo(h * 0.08, -h * 1.12, h * 0.2, -h * 1.0, h * 0.2, -h * 0.76);
    ctx.quadraticCurveTo(0, -h * 0.8, -h * 0.2, -h * 0.76);
    ctx.closePath();
    ctx.fillStyle = "#9c8268";
    ctx.fill();
    ctx.strokeStyle = "#5a4433";
    ctx.lineWidth = h * 0.02;
    ctx.stroke();
    ctx.fillStyle = "#6e5440";
    ctx.beginPath();
    ctx.ellipse(0, -h * 1.06, h * 0.07, h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6e5440";
    ctx.lineWidth = h * 0.012;
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      ctx.moveTo(i * h * 0.012, -h * 1.06);
      ctx.lineTo(i * h * 0.055, -h * 0.78);
    }
    ctx.stroke();
    ctx.restore();
  }

  function mossMound(ctx, x, y, w, h, seed) {
    const r = rng(seed);
    ctx.fillStyle = C.mossDark;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.moss;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = Math.PI + r() * Math.PI, rr = Math.sqrt(r());
      const cx = x + Math.cos(a) * w / 2 * rr, cy = y + Math.sin(a) * h * rr, rad = h * 0.12 * (0.5 + r());
      ctx.moveTo(cx + rad, cy);
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // ---------- western redcedar ----------

  // A flat spray of scale-like leaves: a braided green axis with alternate
  // side branchlets, curving as it goes.
  function cedarSpray(ctx, x, y, ang, len, s, depth, curl, seed) {
    const steps = Math.max(4, Math.round(len / (2.6 * s)));
    let px = x, py = y, a = ang;
    const w = (1.9 + depth * 1.0) * s;
    const light = [], dark = [];
    const subs = [];
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      a += curl / steps;
      const nx = px + Math.cos(a) * len / steps, ny = py + Math.sin(a) * len / steps;
      for (const sd of [-1, 1]) {
        ((i + (sd > 0 ? 1 : 0)) % 2 ? dark : light).push([(px + nx) / 2 - Math.sin(a) * sd * w * 0.35, (py + ny) / 2 + Math.cos(a) * sd * w * 0.35,
          w * 0.85 * (1 - t * 0.5), w * 0.42 * (1 - t * 0.4), a + sd * 0.35]);
      }
      if (depth > 0 && i % 3 === 1 && t < 0.8) {
        const sd = (i / 3) % 2 ? 1 : -1;
        subs.push([nx, ny, a + sd * 0.75, len * 0.42 * (1 - t * 0.6), -sd * 0.3 + curl * 0.3, seed + i * 31]);
      }
      px = nx;
      py = ny;
    }
    for (const [list, col] of [[light, C.cedarLight], [dark, C.cedar]]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (const [ex, ey, rx, ry, rot] of list) {
        ctx.moveTo(ex + Math.cos(rot) * rx, ey + Math.sin(rot) * rx);
        ctx.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    for (const sub of subs) cedarSpray(ctx, sub[0], sub[1], sub[2], sub[3], s, depth - 1, sub[4], sub[5]);
  }

  // ---------- birds ----------
  // Both are drawn facing right, standing at (0, 0) on their perch; one unit
  // is s, and a bird is about 70 units from beak to tail.

  function streaks(ctx, list, len, ang, w) {
    ctx.beginPath();
    for (const [x, y] of list) {
      const c = Math.cos(ang), sn = Math.sin(ang);
      const P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
      ctx.moveTo(...P(0, -len / 2));
      ctx.quadraticCurveTo(...P(w, 0), ...P(0, len / 2));
      ctx.quadraticCurveTo(...P(-w, 0), ...P(0, -len / 2));
    }
    ctx.fill();
  }

  // Song sparrow, Pacific Northwest form: dark, rusty brown with heavy,
  // blurry streaks, a central breast spot, grey brow and a long rounded tail.
  function songSparrow(ctx) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = "#5e3b25";
    ctx.strokeStyle = "#3d2616";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.quadraticCurveTo(-24, -9, -36, 3);
    ctx.quadraticCurveTo(-36, 8.5, -30, 7.5);
    ctx.quadraticCurveTo(-20, -2, -2, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#7e5638";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(-10 - i * 2, -16 + i);
      ctx.lineTo(-33 + i * 2, 4 + i);
    }
    ctx.stroke();
    ctx.strokeStyle = "#c29a80";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const lx of [-2, 4]) {
      ctx.moveTo(lx, -14);
      ctx.lineTo(lx + 1, -1);
      ctx.moveTo(lx + 1, 0);
      ctx.lineTo(lx + 5, 0.5);
      ctx.moveTo(lx + 1, 0);
      ctx.lineTo(lx - 3, 0.5);
    }
    ctx.stroke();
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(18, -40);
      ctx.bezierCurveTo(26, -32, 20, -16, 8, -13);
      ctx.bezierCurveTo(-2, -11, -12, -14, -16, -21);
      ctx.bezierCurveTo(-18, -30, -6, -40, 6, -44);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = "#77492c";
    ctx.fill();
    ctx.strokeStyle = "#3d2616";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.save();
    body();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(24, -38);
    ctx.bezierCurveTo(26, -24, 16, -12, 0, -11);
    ctx.bezierCurveTo(-6, -11, -10, -14, -10, -16);
    ctx.bezierCurveTo(0, -18, 10, -26, 14, -40);
    ctx.closePath();
    ctx.fillStyle = "#e9dfcc";
    ctx.fill();
    ctx.fillStyle = "#5a3319";
    streaks(ctx, [[16, -32], [19, -28], [12, -27], [15, -23], [8, -22], [11, -18], [4, -17], [18, -24], [6, -14], [-2, -15], [20, -34], [13, -31]], 5, 0.35, 1.3);
    ctx.beginPath();
    ctx.ellipse(17, -28, 3, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(10, -38);
    ctx.bezierCurveTo(2, -36, -14, -28, -22, -16);
    ctx.bezierCurveTo(-12, -16, 0, -20, 8, -26);
    ctx.closePath();
    ctx.fillStyle = "#8a4b26";
    ctx.fill();
    ctx.strokeStyle = "#3d2616";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = "#33200f";
    streaks(ctx, [0, 1, 2, 3].map((i) => [2 - i * 5.5, -31 + i * 3.6]), 6, 1.0, 1.2);
    ctx.strokeStyle = "#cdb595";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(4 - i * 5.5, -28 + i * 3.6);
      ctx.lineTo(-2 - i * 5.5, -25 + i * 3.6);
    }
    ctx.stroke();
    const head = () => {
      ctx.beginPath();
      ctx.arc(16, -44, 9, 0, Math.PI * 2);
      ctx.closePath();
    };
    head();
    ctx.fillStyle = "#7d736a";
    ctx.fill();
    ctx.save();
    head();
    ctx.clip();
    ctx.fillStyle = "#6b3f22";
    ctx.beginPath();
    ctx.ellipse(13, -52, 10, 5.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#958d84";
    ctx.beginPath();
    ctx.ellipse(14, -53, 7, 1.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#aaa298";
    ctx.beginPath();
    ctx.ellipse(15, -47.5, 7.5, 1.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5e3a20";
    ctx.beginPath();
    ctx.ellipse(11, -44, 5.5, 1.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9dfcc";
    ctx.beginPath();
    ctx.ellipse(21, -38, 5, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3e2512";
    streaks(ctx, [[17.5, -38.5]], 6, 1.0, 1.4);
    ctx.restore();
    head();
    ctx.strokeStyle = "#3d2616";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = "#1c140d";
    ctx.beginPath();
    ctx.arc(18.5, -45, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(19, -45.6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(23.5, -46.5);
    ctx.quadraticCurveTo(28, -44.5, 30, -43);
    ctx.quadraticCurveTo(27, -41.5, 23.5, -41.5);
    ctx.closePath();
    ctx.fillStyle = "#857262";
    ctx.fill();
    ctx.strokeStyle = "#4e3a2a";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(23.5, -43.5);
    ctx.lineTo(29.5, -43.1);
    ctx.stroke();
  }

  // Cedar waxwing: silky brown with a swept-back crest, a black mask edged
  // above and below in white, red waxy wing tips and a yellow-tipped tail.
  function cedarWaxwing(ctx, withBerry = true) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.lineTo(-29, -2);
    ctx.lineTo(-24, 3.5);
    ctx.lineTo(-2, -14);
    ctx.closePath();
    ctx.fillStyle = "#5f6168";
    ctx.fill();
    ctx.strokeStyle = "#3b3c41";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-25.8, -4.6);
    ctx.lineTo(-29, -2);
    ctx.lineTo(-24, 3.5);
    ctx.lineTo(-21, 0.6);
    ctx.closePath();
    ctx.fillStyle = "#f3c937";
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2efe6";
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.quadraticCurveTo(-10, -9, -16, -6);
    ctx.quadraticCurveTo(-8, -10, -2, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#2c2a2a";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const lx of [0, 5]) {
      ctx.moveTo(lx, -13);
      ctx.lineTo(lx + 1, -1);
      ctx.moveTo(lx + 1, 0);
      ctx.lineTo(lx + 5, 0.5);
      ctx.moveTo(lx + 1, 0);
      ctx.lineTo(lx - 3, 0.5);
    }
    ctx.stroke();
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(20, -44);
      ctx.bezierCurveTo(27, -34, 22, -16, 9, -12);
      ctx.bezierCurveTo(0, -10, -10, -13, -14, -20);
      ctx.bezierCurveTo(-14, -30, 0, -42, 10, -48);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = "#b08b62";
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    // warm brown breast fading to a pale yellow belly
    ctx.fillStyle = "#cdb27f";
    ctx.beginPath();
    ctx.ellipse(10, -16, 16, 13, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9d98b";
    ctx.beginPath();
    ctx.ellipse(6, -11, 14, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    body();
    ctx.strokeStyle = "#5c4630";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -44);
    ctx.bezierCurveTo(4, -40, -12, -30, -22, -16);
    ctx.bezierCurveTo(-10, -15, 2, -20, 10, -28);
    ctx.bezierCurveTo(12, -34, 13, -40, 12, -44);
    ctx.closePath();
    ctx.fillStyle = "#7a7471";
    ctx.fill();
    ctx.strokeStyle = "#45403c";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = "#3d3d42";
    ctx.beginPath();
    ctx.moveTo(-2, -24);
    ctx.bezierCurveTo(-10, -20, -16, -17, -22, -16);
    ctx.bezierCurveTo(-14, -17, -6, -19, 0, -21);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d0352b";
    ctx.beginPath();
    for (const [x, y] of [[-4, -25.5], [-8, -23.5], [-12, -21.5]]) {
      ctx.moveTo(x + 1.6, y);
      ctx.ellipse(x, y, 1.6, 0.9, -0.5, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -46);
    ctx.bezierCurveTo(26, -53, 20, -57, 12, -57);
    ctx.lineTo(-2, -60);
    ctx.bezierCurveTo(4, -55, 7, -50, 8, -45);
    ctx.bezierCurveTo(12, -40, 22, -38, 26, -46);
    ctx.closePath();
    ctx.fillStyle = "#a9835a";
    ctx.fill();
    ctx.strokeStyle = "#5c4630";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = "#fbfaf6";
    ctx.beginPath();
    ctx.moveTo(29, -50);
    ctx.quadraticCurveTo(18, -52.5, 7, -49.5);
    ctx.lineTo(7.5, -48.5);
    ctx.quadraticCurveTo(18, -50.8, 29, -48.4);
    ctx.closePath();
    ctx.moveTo(27.5, -44.6);
    ctx.quadraticCurveTo(21, -43.4, 13, -45);
    ctx.lineTo(12.5, -44);
    ctx.quadraticCurveTo(21, -42.2, 27.5, -43.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#151313";
    ctx.beginPath();
    ctx.moveTo(29, -48.6);
    ctx.quadraticCurveTo(18, -51, 8, -48.4);
    ctx.quadraticCurveTo(12, -45.2, 17, -45);
    ctx.quadraticCurveTo(23, -45, 28.5, -45.4);
    ctx.closePath();
    ctx.moveTo(26, -44);
    ctx.quadraticCurveTo(25, -40.5, 22.5, -40);
    ctx.quadraticCurveTo(22.3, -42, 23, -43.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3a2c22";
    ctx.beginPath();
    ctx.arc(20, -47.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(20.5, -48, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(28, -48.8);
    ctx.lineTo(33.5, -46.6);
    ctx.lineTo(28, -45);
    ctx.closePath();
    ctx.fillStyle = "#1d1b1b";
    ctx.fill();
    if (withBerry) {
      ctx.save();
      ctx.translate(34, -47.5);
      thimbleBerry(ctx, 6.5);
      ctx.restore();
    }
  }

  // ---------- shared pieces of the layouts ----------

  // A path in from the bottom of one side, round the top corner and part way
  // along the top. dir = 1 for the left side, -1 for the right. Each point
  // carries its tangent and the inward normal.
  function edgePath(W, H, m, dir, from, to, wobbleSeed) {
    const { s } = m;
    const inset = m.band * 0.48;
    const rad = 70 * s;
    const pts = [];
    const step = 3 * s;
    for (let y = from; y > inset + rad; y -= step) pts.push([inset, y]);
    for (let a = Math.PI; a < Math.PI * 1.5; a += step / rad) pts.push([inset + rad + Math.cos(a) * rad, inset + rad + Math.sin(a) * rad]);
    for (let x = inset + rad; x < to; x += step) pts.push([x, inset]);
    const out = [];
    let d = 0;
    const ph = (wobbleSeed || 0) * 1.7;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const w = Math.sin(d / (36 * s) + ph) * 4 * s + Math.sin(d / (13 * s) + ph) * 1 * s;
      const x = p[0] + nx * w, y = p[1] + ny * w;
      out.push({ x: dir > 0 ? x : W - x, y, nx: dir * nx, ny, tx: (dir * tx) / tl, ty: ty / tl, d });
    }
    return out;
  }

  // Points along a quadratic curve, with tangents and distances. `inward`
  // gives the inward normal's x sign (+1 on the left edge, -1 on the right).
  function curvePath(p0, c, p1, inward, step) {
    const q = quad(p0, c, p1);
    const out = [];
    let d = 0;
    for (let t = 0; t <= 1.0001; t += step || 0.01) {
      const [x, y] = q.at(t);
      const a = q.tan(t);
      if (out.length) d += Math.hypot(x - out[out.length - 1].x, y - out[out.length - 1].y);
      let nx = -Math.sin(a), ny = Math.cos(a);
      if (nx * inward < 0 || (nx === 0 && ny < 0)) { nx = -nx; ny = -ny; }
      out.push({ x, y, tx: Math.cos(a), ty: Math.sin(a), nx, ny, d });
    }
    return out;
  }

  function pointAt(path, d) {
    const total = path[path.length - 1].d;
    return path[Math.min(path.length - 1, Math.max(0, Math.round((d / total) * (path.length - 1))))];
  }

  // Leaves on long stalks, alternating sides, along a cane. They lean forward
  // along the cane and out to either side. Returns the nodes.
  function leavesAlong(ctx, path, s, opts) {
    const r = rng(opts.seed || 1);
    const total = path[path.length - 1].d;
    const nodes = [];
    let side = 1, n = 0;
    for (let d = opts.start || 18 * s; d < total - (opts.end || 12 * s); d += (opts.gap || 44) * s * (0.85 + r() * 0.3), n++) {
      const p = pointAt(path, d);
      side = opts.outward ? 1 : -side;
      nodes.push({ p, side, n });
      if (opts.skip && opts.skip(p)) continue;
      // Turn the stalk forward along the cane and toward the chosen side.
      const fwd = Math.atan2(p.ty, p.tx);
      const inA = Math.atan2(p.ny, p.nx);
      let diff = (side < 0 ? inA : inA + Math.PI) - fwd;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const a = fwd + diff * (opts.lean || 0.55);
      const size = (opts.outward ? 27.5 : side < 0 ? 30 : 25) * s * (opts.scale || 1) * (0.85 + r() * 0.3);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a + Math.PI / 2);
      thimbleLeaf(ctx, size, (opts.seed || 1) * 100 + n, 0.42);
      ctx.restore();
    }
    return nodes;
  }

  function groundLayer(ctx, W, H, m) {
    const { s } = m;
    const base = H - 6 * s;
    mossMound(ctx, 72 * s, base + 2 * s, 150 * s, 10 * s, 5);
    mossMound(ctx, W - 72 * s, base + 2 * s, 150 * s, 10 * s, 6);
    mossMound(ctx, W / 2, base + 2 * s, 110 * s, 7 * s, 7);
    const clump = [[2, 168, 4], [9, 128, 6], [20, 96, 6], [40, 70, 6], [60, 88, 8], [80, 155, 5], [71, 115, 7]];
    fernClump(ctx, 22 * s, base, s, 1, clump);
    fernClump(ctx, W - 22 * s, base, s, -1, clump);
    fernClump(ctx, W / 2 - 16 * s, base, s, -1, [[80, 112, 5], [66, 82, 7]]);
    fernClump(ctx, W / 2 + 16 * s, base, s, 1, [[80, 112, 5], [66, 82, 7]]);
    amanita(ctx, 94 * s, base, 44 * s, 0.05);
    amanita(ctx, 122 * s, base + 1 * s, 26 * s, -0.12);
    mycena(ctx, 70 * s, base, 14 * s, -0.15);
    chanterelle(ctx, W - 98 * s, base, 34 * s, -0.05, 3);
    chanterelle(ctx, W - 122 * s, base + 1 * s, 24 * s, 0.15, 4);
    chanterelle(ctx, W - 76 * s, base, 21 * s, 0.1, 5);
    mycena(ctx, W / 2 - 8 * s, base, 20 * s, -0.08);
    mycena(ctx, W / 2 + 4 * s, base + 1 * s, 15 * s, 0.1);
    mycena(ctx, W / 2 + 14 * s, base + 1 * s, 11 * s, 0.22);
  }

  // A short perch reaching in from the side below a top corner, with a bird
  // standing on it. kind "cedar" makes it a redcedar twig.
  function perchedBird(ctx, W, m, dir, bird, kind) {
    const { s } = m;
    const px = (v) => (dir > 0 ? v : W - v);
    const inset = m.band * 0.48;
    const p0 = [px(inset), 134 * s], c = [px(inset + 14 * s), 82 * s], p1 = [px(126 * s), 77 * s];
    const path = curvePath(p0, c, p1, dir, 0.02);
    if (kind === "cedar") {
      ctx.strokeStyle = C.bark;
      ctx.lineCap = "round";
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      cedarSpray(ctx, p1[0], p1[1], dir > 0 ? 0.35 : Math.PI - 0.35, 34 * s, s, 2, dir * 0.5, 77 + dir);
      for (const t of [0.3, 0.55]) {
        const p = path[Math.round(t * (path.length - 1))];
        cedarSpray(ctx, p.x, p.y, Math.PI / 2 + dir * 0.4, 26 * s, s, 1, -dir * 0.5, 88 + Math.round(t * 100));
      }
    } else {
      strokeCane(ctx, path, 2 * s);
      ctx.save();
      ctx.translate(...p1);
      ctx.rotate(dir > 0 ? 1.75 : -1.75);
      thimbleLeaf(ctx, 22 * s, dir > 0 ? 901 : 902, 0.4);
      ctx.restore();
    }
    let best = path[0];
    for (const p of path) if (Math.abs(p.x - px(78 * s)) < Math.abs(best.x - px(78 * s))) best = p;
    ctx.save();
    ctx.translate(best.x, best.y - 1.2 * s);
    ctx.scale(dir * s * 1.05, s * 1.05);
    bird(ctx);
    ctx.restore();
  }

  const nearBirds = (W, s) => (p) => p.y < 125 * s && (p.x < 150 * s || p.x > W - 150 * s);

  // ---------- layouts ----------

  // A: a thimbleberry vine running up both sides and across the top.
  function layoutVine(ctx, W, H, m) {
    const { s } = m;
    for (const dir of [1, -1]) {
      const path = edgePath(W, H, m, dir, H - 150 * s, W / 2 + 6 * s, dir > 0 ? 1 : 2);
      strokeCane(ctx, path, 2.2 * s);
      const nodes = leavesAlong(ctx, path, s, { seed: dir > 0 ? 3 : 4, gap: 42, skip: nearBirds(W, s) });
      nodes.forEach(({ p, n }) => {
        if (nearBirds(W, s)(p)) return;
        const inA = Math.atan2(p.ny, p.nx);
        if (n % 4 === 1) cluster(ctx, p.x, p.y, inA, s, ["flower", "bud", "flower"], 500 + n * dir);
        else if (n % 4 === 3) cluster(ctx, p.x, p.y, inA + 0.3 * dir, s, ["berry", "berry"], 600 + n * dir);
      });
    }
    groundLayer(ctx, W, H, m);
    perchedBird(ctx, W, m, 1, songSparrow);
    perchedBird(ctx, W, m, -1, cedarWaxwing);
  }

  // B: thimbleberry as it grows: canes rising from shrubs in the bottom
  // corners, arching up the sides and over the top, ending in flower
  // clusters, with ripe berries along the way and a young shoot beside them.
  function layoutCanes(ctx, W, H, m) {
    const { s } = m;
    for (const dir of [1, -1]) {
      const path = edgePath(W, H, m, dir, H - 40 * s, W / 2 - 22 * s, dir > 0 ? 5 : 6);
      strokeCane(ctx, path, 2.6 * s);
      const nodes = leavesAlong(ctx, path, s, { seed: dir > 0 ? 7 : 8, gap: 50, start: 130 * s, end: 30 * s, scale: 1.08, skip: nearBirds(W, s) });
      nodes.forEach(({ p, n }) => {
        if (nearBirds(W, s)(p)) return;
        if (n % 3 === 2) cluster(ctx, p.x, p.y, Math.atan2(p.ny, p.nx), s, ["berry", "berry", "berry"], 700 + n * dir);
      });
      const tip = path[path.length - 1];
      cluster(ctx, tip.x, tip.y, Math.atan2(tip.ty, tip.tx) + 0.7 * dir, s, ["bud", "flower", "flower", "bud"], 800 + dir);
      const x0 = dir > 0 ? 34 * s : W - 34 * s;
      const young = curvePath([x0, H - 30 * s], [x0 + dir * 4 * s, H - 150 * s], [x0 - dir * 6 * s, H - 230 * s], dir);
      strokeCane(ctx, young, 1.8 * s);
      const yt = young[young.length - 1];
      ctx.save();
      ctx.translate(yt.x, yt.y);
      ctx.rotate(-dir * 0.2);
      thimbleLeaf(ctx, 30 * s, 950 + dir, 0.35);
      ctx.restore();
    }
    groundLayer(ctx, W, H, m);
    perchedBird(ctx, W, m, 1, songSparrow);
    perchedBird(ctx, W, m, -1, cedarWaxwing);
  }

  // C: a western redcedar bough across the top for the birds (the cedar
  // waxwing's namesake), thimbleberry canes rising up the sides.
  function layoutCedar(ctx, W, H, m) {
    const { s } = m;
    const inset = m.band * 0.42;
    const bough = quad([-4 * s, inset + 6 * s], [W / 2, inset + 2 * s], [W + 4 * s, inset + 6 * s]);
    const r = rng(21);
    for (let t = 0.02; t < 0.99; t += 0.032) {
      const [x, y] = bough.at(t);
      const down = Math.PI / 2 + (t < 0.5 ? -0.75 : 0.75) + (r() - 0.5) * 0.4;
      const len = (t < 0.18 || t > 0.82 ? 52 : 36) * s * (0.8 + r() * 0.3);
      cedarSpray(ctx, x, y, down, len, s, 2, (t < 0.5 ? 1 : -1) * -0.6, 300 + Math.round(t * 1000));
    }
    ctx.strokeStyle = C.bark;
    ctx.lineCap = "round";
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const [x, y] = bough.at(t);
      t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (let t = 0.04; t < 0.99; t += 0.09) {
      const [x, y] = bough.at(t);
      cedarSpray(ctx, x, y, -Math.PI / 2 + (t < 0.5 ? -1.0 : 1.0), 14 * s, s, 1, 0.3, 900 + Math.round(t * 1000));
    }
    for (const dir of [1, -1]) {
      const x0 = dir > 0 ? m.band * 0.48 : W - m.band * 0.48;
      const path = curvePath([x0, H - 40 * s], [x0 + dir * 8 * s, H * 0.55], [x0 - dir * 2 * s, H * 0.3], dir, 0.005);
      strokeCane(ctx, path, 2.4 * s);
      const nodes = leavesAlong(ctx, path, s, { seed: dir > 0 ? 11 : 12, gap: 46, start: 120 * s, scale: 1.05 });
      nodes.forEach(({ p, n }) => {
        if (n % 3 === 1) cluster(ctx, p.x, p.y, dir > 0 ? 0.2 : Math.PI - 0.2, s, ["berry", "berry"], 1000 + n * dir);
      });
      const tip = path[path.length - 1];
      cluster(ctx, tip.x, tip.y, dir > 0 ? -0.9 : Math.PI + 0.9, s, ["bud", "flower", "flower"], 1100 + dir);
    }
    groundLayer(ctx, W, H, m);
    perchedBird(ctx, W, m, 1, songSparrow, "cedar");
    perchedBird(ctx, W, m, -1, cedarWaxwing, "cedar");
  }

  // D: four corner pieces, leaving the middle of each side open.
  function layoutCorners(ctx, W, H, m) {
    const { s } = m;
    for (const dir of [1, -1]) {
      const X = (x) => (dir > 0 ? x : W - x);
      const across = curvePath([X(12 * s), 30 * s], [X(70 * s), 4 * s], [X(196 * s), 30 * s], dir);
      across.forEach((p) => { p.nx = 0; p.ny = 1; });
      const down = curvePath([X(14 * s), 26 * s], [X(30 * s), 120 * s], [X(16 * s), 240 * s], dir);
      strokeCane(ctx, across, 2.2 * s);
      strokeCane(ctx, down, 2.2 * s);
      leavesAlong(ctx, across, s, { seed: dir > 0 ? 13 : 14, gap: 30, start: 20 * s, skip: (p) => p.y > 40 * s && nearBirds(W, s)(p) });
      leavesAlong(ctx, down, s, { seed: dir > 0 ? 15 : 16, gap: 32, start: 30 * s, skip: nearBirds(W, s) });
      const ta = across[across.length - 1];
      cluster(ctx, ta.x, ta.y, dir > 0 ? 0.6 : Math.PI - 0.6, s, dir > 0 ? ["bud", "flower", "flower"] : ["berry", "flower", "berry"], 1200 + dir);
      const td = down[down.length - 1];
      cluster(ctx, td.x, td.y, dir > 0 ? 1.0 : Math.PI - 1.0, s, ["berry", "berry", "berry"], 1300 + dir);
    }
    groundLayer(ctx, W, H, m);
    perchedBird(ctx, W, m, 1, songSparrow);
    perchedBird(ctx, W, m, -1, cedarWaxwing);
  }


  // ---------- line art ----------

  // Wraps a canvas context so the art comes out as black-and-white line art,
  // like a colouring book: every filled shape is painted white with a black
  // outline, strokes turn black (wide ones become outlined bands), soft
  // shading is dropped and only the darkest fills (eyes, the waxwing's mask)
  // stay solid black. `lw` is the outline width in the target's units.
  function inkCtx(base, lw) {
    let M = [1, 0, 0, 1, 0, 0];
    const stack = [];
    const mul = (n) => {
      const a = M;
      M = [a[0] * n[0] + a[2] * n[1], a[1] * n[0] + a[3] * n[1], a[0] * n[2] + a[2] * n[3],
        a[1] * n[2] + a[3] * n[3], a[0] * n[4] + a[2] * n[5] + a[4], a[1] * n[4] + a[3] * n[5] + a[5]];
    };
    const scale = () => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
    const lum = (c) => {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || "");
      if (!m) return 1;
      return (0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16)) / 255;
    };
    // The extent of the current path, so small shapes get finer outlines.
    let box = [Infinity, Infinity, -Infinity, -Infinity];
    const add = (x, y) => {
      const X = M[0] * x + M[2] * y + M[4], Y = M[1] * x + M[3] * y + M[5];
      box = [Math.min(box[0], X), Math.min(box[1], Y), Math.max(box[2], X), Math.max(box[3], Y)];
    };
    let fill = "#000000", strokeC = "#000000", width = 1, alpha = 1;
    const outline = (w) => {
      base.strokeStyle = "#000000";
      base.lineWidth = w / scale();
      base.stroke();
    };
    const ctx = {
      ink: true,
      save() { stack.push({ M: M.slice(), fill, strokeC, width, alpha }); base.save(); },
      restore() {
        const o = stack.pop();
        if (o) ({ M, fill, strokeC, width, alpha } = o);
        base.restore();
      },
      translate(x, y) { mul([1, 0, 0, 1, x, y]); base.translate(x, y); },
      rotate(a) { const c = Math.cos(a), s = Math.sin(a); mul([c, s, -s, c, 0, 0]); base.rotate(a); },
      scale(x, y) { mul([x, 0, 0, y, 0, 0]); base.scale(x, y); },
      transform(a, b, c, d, e, f) { mul([a, b, c, d, e, f]); base.transform(a, b, c, d, e, f); },
      beginPath() { box = [Infinity, Infinity, -Infinity, -Infinity]; base.beginPath(); },
      closePath() { base.closePath(); },
      moveTo(x, y) { add(x, y); base.moveTo(x, y); },
      lineTo(x, y) { add(x, y); base.lineTo(x, y); },
      bezierCurveTo(...a) { add(a[4], a[5]); base.bezierCurveTo(...a); },
      quadraticCurveTo(...a) { add(a[2], a[3]); base.quadraticCurveTo(...a); },
      arc(...a) { add(a[0] - a[2], a[1] - a[2]); add(a[0] + a[2], a[1] + a[2]); base.arc(...a); },
      ellipse(...a) { const r = Math.max(a[2], a[3]); add(a[0] - r, a[1] - r); add(a[0] + r, a[1] + r); base.ellipse(...a); },
      clip() { base.clip(); },
      fill() {
        if (alpha < 0.9) return;
        base.lineJoin = "round";
        if (lum(fill) < 0.13) { base.fillStyle = "#000000"; base.fill(); return; }
        base.fillStyle = "#ffffff";
        base.fill();
        const size = Math.min(box[2] - box[0], box[3] - box[1]);
        outline(Math.min(lw, Math.max(lw * 0.35, size * 0.1)));
      },
      stroke() {
        if (alpha < 0.9) return;
        const wd = width * scale();
        if (wd > lw * 2.4) {
          outline(wd);
          base.strokeStyle = "#ffffff";
          base.lineWidth = (wd - 2 * lw) / scale();
          base.stroke();
        } else {
          outline(Math.min(Math.max(wd, lw * 0.4), lw));
        }
      },
    };
    const prop = (name, get, set) => Object.defineProperty(ctx, name, { get, set });
    prop("fillStyle", () => fill, (v) => { fill = v; });
    prop("strokeStyle", () => strokeC, (v) => { strokeC = v; });
    prop("lineWidth", () => width, (v) => { width = v; });
    prop("globalAlpha", () => alpha, (v) => { alpha = v; });
    prop("lineCap", () => base.lineCap, (v) => { base.lineCap = v; });
    prop("lineJoin", () => base.lineJoin, (v) => { base.lineJoin = v; });
    return ctx;
  }

  // ---------- birds as line art ----------

  // Smooth curve through points (Catmull-Rom as Béziers).
  function smooth(ctx, pts, closed) {
    const n = pts.length;
    const at = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  const WHITE = "#ffffff", BLACK = "#111111";
  function shape(ctx, pts, color) { smooth(ctx, pts, true); ctx.fillStyle = color || WHITE; ctx.fill(); }
  function line(ctx, pts, w) { smooth(ctx, pts, false); ctx.lineWidth = w || 6; ctx.stroke(); }
  function dot(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }

  // Drawn in the units of a ~900px reference photo, facing right, the bird
  // upright with its tail down to the left; (450, 575) is where its feet grip.
  function birdFrame(ctx) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = BLACK;
    ctx.scale(1 / 17, 1 / 17);
    ctx.translate(-450, -575);
  }

  // Toes wrapped round a perch running up to the right through the grip point.
  function feet(ctx, hip) {
    line(ctx, [hip, [462, 568], [452, 576]], 9);
    line(ctx, [[452, 574], [472, 566], [486, 552], [484, 540]], 6);
    line(ctx, [[452, 574], [470, 574], [482, 566]], 6);
    line(ctx, [[452, 574], [440, 586], [446, 600], [458, 598]], 6);
  }

  // Cedar waxwing: sleek, with a swept-back crest, a black mask edged in
  // white, a folded wing with a pale stripe and a square, yellow-tipped tail.
  function waxwingLine(ctx) {
    ctx.save();
    birdFrame(ctx);
    // tail, behind the body
    shape(ctx, [[262, 585], [246, 680], [228, 770], [208, 830], [222, 842], [238, 844], [252, 800], [270, 710], [302, 620]]);
    shape(ctx, [[210, 822], [242, 830], [238, 846], [207, 842]]);
    line(ctx, [[276, 620], [250, 720], [226, 822]], 5);
    line(ctx, [[292, 640], [266, 730], [244, 818]], 4);
    // head and body in one outline, crest included
    shape(ctx, [
      [598, 208], [622, 192], [636, 184], [630, 160], [606, 142], [584, 128],
      [572, 108], [552, 90], [544, 98], [528, 72], [516, 82], [496, 58], [486, 72], [462, 66], [458, 80], [432, 90], [424, 98],
      [452, 112], [474, 136], [470, 165], [442, 215], [396, 285], [340, 372], [288, 460], [254, 540], [250, 598],
      [292, 626], [342, 640], [402, 612], [468, 576], [528, 540], [568, 480], [586, 400], [592, 320], [590, 252],
    ]);
    feet(ctx, [474, 566]);
    // crest strands
    for (const pts of [[[588, 140], [560, 112], [522, 86]], [[566, 136], [520, 102], [478, 78]], [[546, 140], [498, 108], [446, 94]], [[530, 146], [492, 124], [458, 112]]]) line(ctx, pts, 4);
    // the folded wing
    shape(ctx, [[468, 292], [458, 360], [436, 432], [398, 502], [340, 560], [282, 602], [236, 632], [244, 590], [262, 520], [300, 440], [350, 362], [404, 302], [442, 282]]);
    line(ctx, [[454, 380], [404, 468], [334, 540], [262, 600]], 5);   // edge of the grey flight feathers
    line(ctx, [[424, 410], [360, 500], [292, 572], [246, 615]], 4);
    line(ctx, [[392, 450], [324, 530], [264, 590]], 4);
    shape(ctx, [[282, 452], [272, 486], [256, 528], [248, 552], [258, 520], [270, 482]]); // pale stripe
    for (const [x, y] of [[452, 318], [434, 340], [414, 362]]) line(ctx, [[x, y], [x - 10, y + 18], [x - 28, y + 22]], 4); // coverts
    // flank and belly
    line(ctx, [[548, 470], [520, 512], [482, 548]], 4);
    line(ctx, [[392, 612], [340, 632], [300, 628]], 4);
    for (const [x, y] of [[572, 300], [566, 352], [556, 404], [532, 454], [574, 250]]) line(ctx, [[x, y], [x - 8, y + 14], [x - 20, y + 20]], 3.5);
    // mask, edged in white above the bill and below the cheek
    shape(ctx, [[508, 146], [536, 146], [572, 152], [610, 154], [632, 160], [640, 182], [612, 190], [584, 198], [552, 196], [530, 184], [514, 166]], BLACK);
    shape(ctx, [[606, 148], [630, 156], [626, 160], [602, 153]]);
    shape(ctx, [[530, 188], [558, 200], [598, 196], [596, 204], [556, 208], [528, 196]]);
    dot(ctx, 558, 172, 15, WHITE);
    dot(ctx, 558, 172, 12, BLACK);
    dot(ctx, 553, 167, 4, WHITE);
    // bill
    shape(ctx, [[630, 160], [656, 162], [676, 172], [650, 178], [636, 180]]);
    shape(ctx, [[636, 180], [664, 176], [650, 186], [634, 188]]);
    ctx.restore();
  }

  // Song sparrow: plump and round-headed, with a stout conical bill, striped
  // head, dark whisker stripe, a streaked breast with a central spot and a
  // long rounded tail.
  function sparrowLine(ctx) {
    ctx.save();
    birdFrame(ctx);
    shape(ctx, [[270, 585], [248, 690], [228, 790], [214, 846], [226, 870], [248, 868], [262, 830], [284, 720], [310, 622]]);
    line(ctx, [[288, 612], [256, 740], [232, 862]], 5);
    line(ctx, [[274, 640], [246, 750], [222, 850]], 4);
    for (let y = 680; y < 850; y += 34) line(ctx, [[262 - (y - 680) * 0.2, y], [278 - (y - 680) * 0.2, y + 6]], 3);
    shape(ctx, [
      [596, 214], [604, 204], [600, 184], [586, 164], [558, 144], [522, 140], [490, 152], [466, 184],
      [430, 240], [380, 312], [330, 392], [290, 472], [262, 552], [258, 600],
      [300, 628], [360, 640], [430, 612], [496, 576], [552, 534], [590, 468], [606, 390], [604, 312], [594, 256], [590, 230],
    ]);
    feet(ctx, [480, 566]);
    // head stripes: crown, brow, the stripe behind the eye, whisker
    line(ctx, [[588, 166], [556, 158], [520, 160], [488, 170]], 4);
    line(ctx, [[598, 182], [572, 176], [540, 178], [496, 190]], 4);
    shape(ctx, [[574, 194], [544, 196], [510, 204], [482, 210], [512, 198], [546, 190]], BLACK);
    line(ctx, [[600, 208], [572, 222], [536, 230], [506, 226]], 4);
    shape(ctx, [[594, 226], [584, 252], [570, 282], [582, 258], [590, 238]], BLACK);
    dot(ctx, 563, 186, 15, WHITE);
    dot(ctx, 563, 186, 12, BLACK);
    dot(ctx, 558, 181, 4, WHITE);
    // bill
    shape(ctx, [[600, 184], [624, 188], [644, 198], [604, 201]]);
    shape(ctx, [[604, 201], [640, 200], [624, 208], [602, 211]]);
    // wing with scalloped coverts and long tertials
    shape(ctx, [[472, 270], [456, 340], [430, 412], [390, 482], [336, 546], [284, 592], [252, 618], [262, 576], [280, 500], [320, 420], [370, 340], [420, 282], [452, 262]]);
    for (let k = 0; k < 4; k++) {
      const x = 462 - k * 20, y = 330 + k * 24;
      line(ctx, [[x, y], [x - 10, y + 16], [x - 28, y + 18]], 4);
    }
    line(ctx, [[436, 400], [380, 476], [318, 550], [262, 606]], 4);
    line(ctx, [[414, 408], [356, 484], [296, 556]], 4);
    line(ctx, [[392, 420], [334, 494], [280, 560]], 4);
    line(ctx, [[372, 520], [330, 566], [282, 600]], 4);
    for (const [x, y] of [[452, 232], [424, 262], [404, 292], [382, 322]]) line(ctx, [[x, y], [x - 8, y + 16]], 4); // back streaks
    // breast streaks round a central spot
    shape(ctx, [[566, 300], [584, 302], [586, 322], [570, 330], [560, 316]], BLACK);
    for (const [x, y] of [[590, 270], [560, 262], [534, 292], [598, 340], [548, 340], [520, 354], [584, 386], [556, 398], [524, 410],
      [494, 428], [566, 440], [534, 458], [502, 474], [472, 500], [540, 500], [508, 516]]) {
      shape(ctx, [[x, y - 16], [x + 5, y], [x, y + 12], [x - 5, y]], BLACK);
    }
    line(ctx, [[400, 612], [350, 630], [304, 626]], 4);
    ctx.restore();
  }

  // ---------- the bingo board ----------

  // Padding for the card content when the art frames the board: wider sides
  // for the leaves.
  function boardMetrics(W, H) {
    const m = metrics(W, H);
    return { ...m, side: 70 * m.s };
  }

  // A thimbleberry cane that frames the board: it rises from the ground up
  // each side, just outside the board, turns the top corners and meets over
  // the middle. Leaves, flowers and berries grow only on its outer side; the
  // top stays bare, and a bird clings to each top corner.
  function layoutBoard(ctx, W, H, m, b) {
    const { s } = m;
    const off = 8 * s, rad = 16 * s, step = 2.5 * s;
    const top = b.y - off;
    const groundY = H - 8 * s;
    for (const dir of [1, -1]) {
      // Built for the left side, mirrored for the right.
      const x0 = dir > 0 ? b.x - off : W - (b.x + b.w + off);
      const xEnd = W / 2 + 4 * s;
      const raw = [];
      for (let y = groundY; y > top + rad; y -= step) raw.push([x0, y]);
      for (let a = Math.PI; a < Math.PI * 1.5; a += step / rad) raw.push([x0 + rad + Math.cos(a) * rad, top + rad + Math.sin(a) * rad]);
      for (let x = x0 + rad; x < xEnd; x += step) raw.push([x, top]);
      const path = [];
      let d = 0;
      for (let i = 0; i < raw.length; i++) {
        const p = raw[i], q = raw[Math.min(i + 1, raw.length - 1)], o = raw[Math.max(i - 1, 0)];
        if (i) d += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
        const tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1;
        const nx = -ty / tl, ny = tx / tl; // inward normal
        const w = Math.sin(d / (40 * s) + dir) * 1.3 * s;
        const x = p[0] + nx * w, y = p[1] + ny * w;
        path.push({ x: dir > 0 ? x : W - x, y, nx: dir * nx, ny, tx: (dir * tx) / tl, ty: ty / tl, d });
      }
      strokeCane(ctx, path, 2.2 * s);
      const leafy = (p) => p.y > top + 70 * s && p.y < b.y + b.h - 10 * s;
      const nodes = leavesAlong(ctx, path, s, {
        seed: dir > 0 ? 41 : 42, gap: 38, start: 20 * s, outward: true, lean: 0.45, scale: 1.45,
        skip: (p) => !leafy(p),
      });
      nodes.forEach(({ p, n }) => {
        if (!leafy(p) || p.y < top + 100 * s) return;
        const out = Math.atan2(-p.ny, -p.nx) + dir * 0.5;
        if (n % 3 === 1) cluster(ctx, p.x, p.y, out, s, n % 2 ? ["flower", "bud"] : ["bud", "flower"], 1500 + n * dir);
        else if (n % 6 === 2) cluster(ctx, p.x, p.y, out, s, ["berry", "berry"], 1600 + n * dir);
      });
    }
    groundLayer(ctx, W, H, m);
    clingingBird(ctx, W, m, b, 1, sparrowLine);
    clingingBird(ctx, W, m, b, -1, waxwingLine);
  }

  // A bird gripping a top corner of the frame, leaning in over the board.
  function clingingBird(ctx, W, m, b, dir, bird) {
    const { s } = m;
    const off = 8 * s, rad = 16 * s;
    const cx = dir > 0 ? b.x - off + rad : b.x + b.w + off - rad, cy = b.y - off + rad;
    const a = dir > 0 ? Math.PI * 1.25 : Math.PI * 1.75;
    const fx = cx + Math.cos(a) * rad, fy = cy + Math.sin(a) * rad;
    ctx.save();
    ctx.translate(fx - dir * 1 * s, fy);
    ctx.rotate(dir * BIRD_TILT);
    ctx.scale(dir * s * BIRD_SCALE, s * BIRD_SCALE);
    bird(ctx);
    ctx.restore();
  }
  const BIRD_TILT = 0, BIRD_SCALE = 2.1;

  const LAYOUTS = { vine: layoutVine, canes: layoutCanes, cedar: layoutCedar, corners: layoutCorners };

  // ---------- floral frame (used by the name cards) ----------

  // The thimbleberry vine alone, running all the way round, with more
  // flowers. Its band is the same width on every side.
  function floralMetrics(W, H) {
    const m = metrics(W, H);
    const pad = m.band + 8 * m.s;
    return { ...m, floor: m.band, top: pad, bottom: pad, side: pad, corner: m.band };
  }

  function drawFloralFrame(ctx, W, H) {
    drawFitted(ctx, `floral:${W}x${H}`, W, H, metrics(W, H).s, (c) => floralFrame(c, W, H));
  }

  function floralFrame(ctx, W, H) {
    const m = floralMetrics(W, H);
    const { s } = m;
    const inset = m.band * 0.48, rad = 40 * s, step = 3 * s;
    const raw = [];
    for (let y = H / 2; y > inset + rad; y -= step) raw.push([inset, y]);
    const arc = (cx, cy, a0) => { for (let a = a0; a < a0 + Math.PI / 2; a += step / rad) raw.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); };
    arc(inset + rad, inset + rad, Math.PI);
    for (let x = inset + rad; x < W - inset - rad; x += step) raw.push([x, inset]);
    arc(W - inset - rad, inset + rad, Math.PI * 1.5);
    for (let y = inset + rad; y < H - inset - rad; y += step) raw.push([W - inset, y]);
    arc(W - inset - rad, H - inset - rad, 0);
    for (let x = W - inset - rad; x > inset + rad; x -= step) raw.push([x, H - inset]);
    arc(inset + rad, H - inset - rad, Math.PI / 2);
    for (let y = H - inset - rad; y > H / 2; y -= step) raw.push([inset, y]);
    const path = [];
    let d = 0;
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i], q = raw[Math.min(i + 1, raw.length - 1)], o = raw[Math.max(i - 1, 0)];
      if (i) d += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
      const tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const w = Math.sin(d / (36 * s)) * 3 * s;
      path.push({ x: p[0] + nx * w, y: p[1] + ny * w, nx, ny, tx: tx / tl, ty: ty / tl, d });
    }
    ctx.save();
    strokeCane(ctx, path, 2.2 * s);
    const nodes = leavesAlong(ctx, path, s, { seed: 31, gap: 40, start: 10 * s, end: 10 * s });
    nodes.forEach(({ p, n }) => {
      const inA = Math.atan2(p.ny, p.nx);
      if (n % 2 === 1) cluster(ctx, p.x, p.y, inA, s, n % 4 === 1 ? ["flower", "bud"] : ["flower"], 2000 + n);
      else if (n % 8 === 4) cluster(ctx, p.x, p.y, inA + 0.3, s, ["berry", "berry"], 2100 + n);
    });
    ctx.restore();
  }

  // ---------- keeping the art on the card ----------

  // A stand-in for the canvas context that draws nothing and records how far
  // the paint reaches. Curves count their control points, which bound them.
  function boundsCtx() {
    let M = [1, 0, 0, 1, 0, 0];
    let st = { lw: 1 };
    const stack = [];
    let pts = [];
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
    const mul = (n) => {
      const a = M;
      M = [a[0] * n[0] + a[2] * n[1], a[1] * n[0] + a[3] * n[1], a[0] * n[2] + a[2] * n[3],
        a[1] * n[2] + a[3] * n[3], a[0] * n[4] + a[2] * n[5] + a[4], a[1] * n[4] + a[3] * n[5] + a[5]];
    };
    const add = (x, y) => pts.push(T(x, y));
    const paint = (pad) => {
      for (const [x, y] of pts) {
        b.x0 = Math.min(b.x0, x - pad); b.x1 = Math.max(b.x1, x + pad);
        b.y0 = Math.min(b.y0, y - pad); b.y1 = Math.max(b.y1, y + pad);
      }
    };
    const arc = (cx, cy, rx, ry, rot, a0, a1, ccw) => {
      let sweep = a1 - a0;
      if (!ccw && sweep < 0) sweep = sweep % (2 * Math.PI) + 2 * Math.PI;
      if (ccw && sweep > 0) sweep = sweep % (2 * Math.PI) - 2 * Math.PI;
      if (Math.abs(sweep) >= 2 * Math.PI) sweep = ccw ? -2 * Math.PI : 2 * Math.PI;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      for (let i = 0; i <= 48; i++) {
        const a = a0 + (sweep * i) / 48, x = rx * Math.cos(a), y = ry * Math.sin(a);
        add(cx + x * cr - y * sr, cy + x * sr + y * cr);
      }
    };
    const ctx = {
      bounds: b,
      save() { stack.push({ M: M.slice(), st: { ...st } }); },
      restore() { const o = stack.pop(); if (o) { M = o.M; st = o.st; } },
      translate(x, y) { mul([1, 0, 0, 1, x, y]); },
      rotate(a) { const c = Math.cos(a), s = Math.sin(a); mul([c, s, -s, c, 0, 0]); },
      scale(x, y) { mul([x, 0, 0, y, 0, 0]); },
      transform(a, b2, c, d, e, f) { mul([a, b2, c, d, e, f]); },
      beginPath() { pts = []; },
      closePath() {},
      moveTo: add,
      lineTo: add,
      bezierCurveTo(x1, y1, x2, y2, x, y) { add(x1, y1); add(x2, y2); add(x, y); },
      quadraticCurveTo(qx, qy, x, y) { add(qx, qy); add(x, y); },
      arc(cx, cy, r, a0, a1, ccw) { arc(cx, cy, r, r, 0, a0, a1, ccw); },
      ellipse: arc,
      fill() { paint(0); },
      stroke() { paint((st.lw / 2) * Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]))); },
      clip() {},
      fillStyle: "", strokeStyle: "", lineCap: "butt", lineJoin: "miter", globalAlpha: 1,
    };
    Object.defineProperty(ctx, "lineWidth", { get: () => st.lw, set: (v) => { st.lw = v; } });
    return ctx;
  }

  // Leaves and fronds along the edges reach past the card. Measure the art,
  // then squeeze it just enough to stay `gap` inside every edge, so nothing
  // is clipped at the card's edge or lost to an imprecise cut.
  const fits = {};
  function drawFitted(ctx, key, W, H, s, paint) {
    if (!fits[key]) {
      const bc = boundsCtx();
      paint(bc);
      const { x0, y0, x1, y1 } = bc.bounds, gap = 4 * s;
      const fx = Math.min(1, (W - 2 * gap) / (x1 - x0)), fy = Math.min(1, (H - 2 * gap) / (y1 - y0));
      // Where the art already fits on an axis, only shift it back in.
      const ox = fx < 1 ? gap - x0 * fx : Math.min(Math.max(0, gap - x0), W - gap - x1);
      const oy = fy < 1 ? gap - y0 * fy : Math.min(Math.max(0, gap - y0), H - gap - y1);
      fits[key] = [fx, fy, ox, oy];
    }
    const [fx, fy, ox, oy] = fits[key];
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(fx, fy);
    paint(ctx);
    ctx.restore();
  }

  // With `board` (the grid's rectangle on the card), the art is line art
  // framing that board; without it, the coloured border of `layout`.
  function drawBorder(ctx, W, H, layout, board) {
    if (board) {
      const m = boardMetrics(W, H), b = board;
      const key = `board:${W}x${H}:${[b.x, b.y, b.w, b.h].map((v) => v.toFixed(1))}`;
      drawFitted(ctx, key, W, H, m.s, (c) => layoutBoard(c.ink ? c : inkCtx(c, 1.25 * m.s), W, H, m, b));
      return;
    }
    const m = metrics(W, H);
    const fn = LAYOUTS[layout || window.PnwArt.layout] || layoutVine;
    drawFitted(ctx, `${fn.name}:${W}x${H}`, W, H, m.s, (c) => fn(c, W, H, m));
  }

  window.PnwArt = {
    drawBorder, metrics, boardMetrics, drawFloralFrame, floralMetrics, layout: "vine",
    parts: { thimbleLeaf, thimbleFlower, thimbleBud, thimbleBerry, swordFrond, amanita, chanterelle, mycena, songSparrow, cedarWaxwing, cedarSpray },
  };
})();
