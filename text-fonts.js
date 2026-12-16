// Fonts shared by the Circle Text and Ring Text tools: the font list, loading
// with opentype.js, kerning and line shaping.
(function () {
  "use strict";

  // ---------- fonts ----------

  // Files live in fonts/. A font without a bold file has no bold option.
  const FONTS = [
    ["Sans serif", [
      ["Montserrat", "Montserrat-Regular.ttf", "Montserrat-Bold.ttf"],
      ["Open Sans", "OpenSans-Regular.ttf", "OpenSans-Bold.ttf"],
      ["Roboto", "Roboto-Regular.ttf", "Roboto-Bold.ttf"],
      ["Lato", "Lato-Regular.ttf", "Lato-Bold.ttf"],
      ["Poppins", "Poppins-Regular.ttf", "Poppins-Bold.ttf"],
      ["Raleway", "Raleway-Regular.ttf", "Raleway-Bold.ttf"],
      ["Josefin Sans", "JosefinSans-Regular.ttf", "JosefinSans-Bold.ttf"],
      ["League Spartan", "LeagueSpartan-Regular.ttf", "LeagueSpartan-Bold.ttf"],
      ["Nunito", "Nunito-Regular.ttf", "Nunito-Bold.ttf"],
      ["Quicksand", "Quicksand-Regular.ttf", "Quicksand-Bold.ttf"],
    ]],
    ["Serif", [
      ["Playfair Display", "PlayfairDisplay-Regular.ttf", "PlayfairDisplay-Bold.ttf"],
      ["Lora", "Lora-Regular.ttf", "Lora-Bold.ttf"],
      ["Merriweather", "Merriweather-Regular.ttf", "Merriweather-Bold.ttf"],
      ["Libre Baskerville", "LibreBaskerville-Regular.ttf", "LibreBaskerville-Bold.ttf"],
      ["Cormorant Garamond", "CormorantGaramond-Medium.ttf", "CormorantGaramond-Bold.ttf"],
      ["EB Garamond", "EBGaramond-Regular.ttf", "EBGaramond-Bold.ttf"],
      ["DM Serif Display", "DMSerifDisplay-Regular.ttf"],
      ["Cinzel", "Cinzel-Regular.ttf", "Cinzel-Bold.ttf"],
    ]],
    ["Display", [
      ["Bebas Neue", "BebasNeue-Regular.ttf"],
      ["Anton", "Anton-Regular.ttf"],
      ["Oswald", "Oswald-Regular.ttf", "Oswald-Bold.ttf"],
      ["Abril Fatface", "AbrilFatface-Regular.ttf"],
      ["Archivo Black", "ArchivoBlack-Regular.ttf"],
      ["Alfa Slab One", "AlfaSlabOne-Regular.ttf"],
      ["Righteous", "Righteous-Regular.ttf"],
    ]],
    ["Script", [
      ["Great Vibes", "GreatVibes-Regular.ttf"],
      ["Pinyon Script", "PinyonScript-Regular.ttf"],
      ["Parisienne", "Parisienne-Regular.ttf"],
      ["Allura", "Allura-Regular.ttf"],
      ["Alex Brush", "AlexBrush-Regular.ttf"],
      ["Dancing Script", "DancingScript-Medium.ttf", "DancingScript-Bold.ttf"],
      ["Sacramento", "Sacramento-Regular.ttf"],
      ["Satisfy", "Satisfy-Regular.ttf"],
      ["Pacifico", "Pacifico-Regular.ttf"],
      ["Lobster", "Lobster-Regular.ttf"],
      ["Kaushan Script", "KaushanScript-Regular.ttf"],
    ]],
    ["Handwritten", [
      ["Caveat", "Caveat-Regular.ttf", "Caveat-Bold.ttf"],
      ["Amatic SC", "AmaticSC-Regular.ttf", "AmaticSC-Bold.ttf"],
      ["Shadows Into Light", "ShadowsIntoLight-Regular.ttf"],
    ]],
    ["Monospace", [
      ["Courier Prime", "CourierPrime-Regular.ttf", "CourierPrime-Bold.ttf"],
      ["Space Mono", "SpaceMono-Regular.ttf", "SpaceMono-Bold.ttf"],
    ]],
    // SVG fonts drawn with single open strokes rather than filled outlines,
    // as for pen plotters and engraving. Their text is drawn as lines.
    ["Single line", [
      ["EMS Allure", "single-line/EMSAllure.svg"],
      ["EMS Elfin", "single-line/EMSElfin.svg"],
      ["EMS Felix", "single-line/EMSFelix.svg"],
      ["EMS Nixish", "single-line/EMSNixish.svg"],
      ["EMS Nixish Italic", "single-line/EMSNixishItalic.svg"],
      ["EMS Osmotron", "single-line/EMSOsmotron.svg"],
      ["EMS Readability", "single-line/EMSReadability.svg"],
      ["EMS Readability Italic", "single-line/EMSReadabilityItalic.svg"],
      ["EMS Tech", "single-line/EMSTech.svg"],
      ["Hershey Gothic English", "single-line/HersheyGothEnglish.svg"],
      ["Hershey Sans 1-stroke", "single-line/HersheySans1.svg"],
      ["Hershey Sans Medium", "single-line/HersheySansMed.svg"],
      ["Hershey Script 1-stroke", "single-line/HersheyScript1.svg"],
      ["Hershey Script Medium", "single-line/HersheyScriptMed.svg"],
      ["Hershey Serif Bold", "single-line/HersheySerifBold.svg"],
      ["Hershey Serif Bold Italic", "single-line/HersheySerifBoldItalic.svg"],
      ["Hershey Serif Medium", "single-line/HersheySerifMed.svg"],
      ["Hershey Serif Medium Italic", "single-line/HersheySerifMedItalic.svg"],
    ]],
  ];
  const FONT_BY_NAME = {};
  for (const [, list] of FONTS) for (const [name, normal, bold] of list) FONT_BY_NAME[name] = { normal, bold };
  const DEFAULT_FONT = "Playfair Display";

  const fontCache = {}; // file -> Promise<font>

  function loadFont(file) {
    if (!fontCache[file]) {
      fontCache[file] = fetch("fonts/" + file)
        .then((r) => {
          if (!r.ok) throw new Error(`Could not load font ${file}`);
          return r.arrayBuffer();
        })
        .then((buf) => {
          if (/\.svg$/i.test(file)) return parseSvgFont(new TextDecoder().decode(buf));
          const font = opentype.parse(buf);
          font.gposKern = readGposKerning(buf);
          font.textBox = metricsOf(font);
          font.kernCache = new Map();
          return font;
        });
      fontCache[file].catch(() => delete fontCache[file]);
    }
    return fontCache[file];
  }

  const isStrokeFont = (name) => /\.svg$/i.test((FONT_BY_NAME[name] || {}).normal || "");

  // Reads an SVG font into an object with the parts of opentype.js's font
  // that the tools use. Its glyphs are open strokes, marked by `stroke`.
  function parseSvgFont(xml) {
    const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
    const fontEl = doc.querySelector("font");
    const face = doc.querySelector("font-face");
    if (!fontEl || !face) throw new Error("Not an SVG font");
    const unitsPerEm = parseFloat(face.getAttribute("units-per-em")) || 1000;
    const defaultAdv = parseFloat(fontEl.getAttribute("horiz-adv-x")) || unitsPerEm / 2;

    // Glyph outlines use only absolute M, L, C and Z, with y pointing up.
    function parsePath(d) {
      const cmds = [];
      const re = /([MLCZmlcz])([^MLCZmlcz]*)/g;
      let m;
      while ((m = re.exec(d || ""))) {
        const n = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
        const t = m[1].toUpperCase();
        if (t === "Z") { cmds.push({ type: "Z" }); continue; }
        const step = t === "C" ? 6 : 2;
        for (let i = 0; i + step <= n.length; i += step) {
          // Further pairs after M are line-tos.
          const type = t === "M" && i ? "L" : t;
          if (type === "C") cmds.push({ type, x1: n[i], y1: n[i + 1], x2: n[i + 2], y2: n[i + 3], x: n[i + 4], y: n[i + 5] });
          else cmds.push({ type, x: n[i], y: n[i + 1] });
        }
      }
      return cmds;
    }

    function makeGlyph(index, adv, d) {
      const cmds = parsePath(d);
      let yMin = 0, yMax = 0;
      for (const c of cmds) {
        if (c.y == null) continue;
        yMin = Math.min(yMin, c.y);
        yMax = Math.max(yMax, c.y);
      }
      return {
        index, advanceWidth: adv, yMin, yMax,
        getPath(x, y, size) {
          const k = size / unitsPerEm;
          const commands = cmds.map((c) => {
            const o = { type: c.type };
            if (c.x != null) { o.x = x + c.x * k; o.y = y - c.y * k; }
            if (c.x1 != null) { o.x1 = x + c.x1 * k; o.y1 = y - c.y1 * k; o.x2 = x + c.x2 * k; o.y2 = y - c.y2 * k; }
            return o;
          });
          const f = (n, dec) => +n.toFixed(dec);
          return {
            commands,
            toPathData(dec) {
              let s = "";
              for (const c of commands) {
                if (c.type === "Z") s += "Z";
                else if (c.type === "C") s += `C${f(c.x1, dec)} ${f(c.y1, dec)} ${f(c.x2, dec)} ${f(c.y2, dec)} ${f(c.x, dec)} ${f(c.y, dec)}`;
                else s += `${c.type}${f(c.x, dec)} ${f(c.y, dec)}`;
              }
              return s;
            },
          };
        },
      };
    }

    const missing = doc.querySelector("missing-glyph");
    const glyphs = [makeGlyph(0, parseFloat(missing && missing.getAttribute("horiz-adv-x")) || defaultAdv, "")];
    const byChar = new Map();
    for (const el of doc.querySelectorAll("glyph")) {
      const u = el.getAttribute("unicode");
      if (!u || [...u].length !== 1 || byChar.has(u)) continue;
      const adv = parseFloat(el.getAttribute("horiz-adv-x"));
      const g = makeGlyph(glyphs.length, Number.isFinite(adv) ? adv : defaultAdv, el.getAttribute("d"));
      glyphs.push(g);
      byChar.set(u, g);
    }

    const font = {
      stroke: true,
      unitsPerEm,
      charToGlyphIndex: (ch) => (byChar.has(ch) ? byChar.get(ch).index : 0),
      charToGlyph: (ch) => byChar.get(ch) || glyphs[0],
      stringToGlyphs: (text) => [...text].map((ch) => byChar.get(ch) || glyphs[0]),
      getKerningValue: () => 0,
      gposKern: null,
      kernCache: new Map(),
      tables: {},
    };
    font.textBox = metricsOf(font);
    return font;
  }

  // How far typical text rises above and falls below the baseline, in font units.
  function metricsOf(font) {
    let asc = 0, desc = 0;
    for (const g of font.stringToGlyphs("HdlbkfÀ")) {
      if (g.yMax != null) asc = Math.max(asc, g.yMax);
      else asc = Math.max(asc, g.getMetrics().yMax);
    }
    for (const g of font.stringToGlyphs("gpqyj")) {
      const yMin = g.yMin != null ? g.yMin : g.getMetrics().yMin;
      desc = Math.max(desc, -yMin);
    }
    // À reaches above most text; keep it from dominating.
    const cap = (font.tables.os2 && font.tables.os2.sCapHeight) || font.unitsPerEm * 0.7;
    asc = Math.min(asc, cap * 1.25);
    if (!asc) asc = cap;
    if (!desc) desc = font.unitsPerEm * 0.2;
    return { asc, desc };
  }

  // opentype.js 1.3 can't read most GPOS kerning (extension lookups), so read
  // pair-adjustment kerning straight from the font file.
  function readGposKerning(buf) {
    try {
      const v = new DataView(buf);
      const u16 = (o) => v.getUint16(o);
      const u32 = (o) => v.getUint32(o);
      const tag = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
      let gpos = -1;
      const numTables = u16(4);
      for (let i = 0; i < numTables; i++) {
        const rec = 12 + i * 16;
        if (tag(rec) === "GPOS") gpos = u32(rec + 8);
      }
      if (gpos < 0) return null;
      const scriptList = gpos + u16(gpos + 4);
      const featureList = gpos + u16(gpos + 6);
      const lookupList = gpos + u16(gpos + 8);

      // Features for the Latin script (or the default), default language.
      let featureIdx = null;
      const scripts = {};
      for (let i = 0, n = u16(scriptList); i < n; i++) {
        const rec = scriptList + 2 + i * 6;
        scripts[tag(rec)] = scriptList + u16(rec + 4);
      }
      const script = scripts.latn || scripts.DFLT;
      if (script && u16(script)) {
        const ls = script + u16(script);
        featureIdx = [];
        for (let i = 0, n = u16(ls + 4); i < n; i++) featureIdx.push(u16(ls + 6 + i * 2));
      }
      const lookups = new Set();
      const nFeatures = u16(featureList);
      for (let i = 0; i < nFeatures; i++) {
        if (featureIdx && !featureIdx.includes(i)) continue;
        const rec = featureList + 2 + i * 6;
        if (tag(rec) !== "kern") continue;
        const feat = featureList + u16(rec + 4);
        for (let j = 0, n = u16(feat + 2); j < n; j++) lookups.add(u16(feat + 4 + j * 2));
      }
      if (!lookups.size) return null;

      const coverage = (o, g) => {
        if (u16(o) === 1) {
          let lo = 0, hi = u16(o + 2) - 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1, x = u16(o + 4 + mid * 2);
            if (x === g) return mid;
            if (x < g) lo = mid + 1; else hi = mid - 1;
          }
        } else {
          for (let i = 0, n = u16(o + 2); i < n; i++) {
            const r = o + 4 + i * 6;
            if (g >= u16(r) && g <= u16(r + 2)) return u16(r + 4) + g - u16(r);
          }
        }
        return -1;
      };
      const classOf = (o, g) => {
        if (u16(o) === 1) {
          const start = u16(o + 2);
          return g >= start && g < start + u16(o + 4) ? u16(o + 6 + (g - start) * 2) : 0;
        }
        for (let i = 0, n = u16(o + 2); i < n; i++) {
          const r = o + 4 + i * 6;
          if (g >= u16(r) && g <= u16(r + 2)) return u16(r + 4);
        }
        return 0;
      };
      const bits = (f) => { let c = 0; for (; f; f >>= 1) c += f & 1; return c; };
      // XAdvance of a value record, or 0.
      const xAdvance = (o, fmt) => {
        if (!(fmt & 4)) return 0;
        return v.getInt16(o + 2 * bits(fmt & 3));
      };

      const subtables = [];
      for (const li of [...lookups].sort((a, b) => a - b)) {
        const lk = lookupList + u16(lookupList + 2 + li * 2);
        let type = u16(lk);
        const list = [];
        for (let s = 0, n = u16(lk + 4); s < n; s++) {
          let st = lk + u16(lk + 6 + s * 2);
          if (type === 9) {
            if (u16(st + 2) !== 2) continue;
            st = st + u32(st + 4);
          } else if (type !== 2) continue;
          list.push(st);
        }
        if (list.length) subtables.push(list);
      }

      return function (a, b) {
        let total = 0;
        for (const list of subtables) {
          for (const st of list) {
            const ci = coverage(st + u16(st + 2), a);
            if (ci < 0) continue;
            const vf1 = u16(st + 4), vf2 = u16(st + 6);
            const size = 2 * (bits(vf1) + bits(vf2));
            if (u16(st) === 1) {
              const ps = st + u16(st + 10 + ci * 2);
              let lo = 0, hi = u16(ps) - 1, found = false;
              while (lo <= hi) {
                const mid = (lo + hi) >> 1, r = ps + 2 + mid * (2 + size), g = u16(r);
                if (g === b) { total += xAdvance(r + 2, vf1); found = true; break; }
                if (g < b) lo = mid + 1; else hi = mid - 1;
              }
              if (!found) continue;
            } else {
              const c1 = classOf(st + u16(st + 8), a);
              const c2 = classOf(st + u16(st + 10), b);
              const n2 = u16(st + 14);
              total += xAdvance(st + 16 + (c1 * n2 + c2) * size, vf1);
            }
            break;
          }
        }
        return total;
      };
    } catch (e) {
      return null;
    }
  }

  function kerning(font, a, b) {
    const key = a.index * 65536 + b.index;
    let k = font.kernCache.get(key);
    if (k === undefined) {
      k = font.gposKern ? font.gposKern(a.index, b.index) : font.getKerningValue(a, b);
      font.kernCache.set(key, k);
    }
    return k;
  }

  // Glyphs and their natural x offsets for one line, starting at 0.
  function shapeLine(font, text, size, tracking) {
    const scale = size / font.unitsPerEm;
    const glyphs = font.stringToGlyphs(text);
    const xs = [];
    let x = 0;
    for (let i = 0; i < glyphs.length; i++) {
      if (i > 0) x += kerning(font, glyphs[i - 1], glyphs[i]) * scale + tracking;
      xs.push(x);
      x += (glyphs[i].advanceWidth || 0) * scale;
    }
    return { glyphs, xs, width: x };
  }

  // Fills a <select> with the fonts, grouped.
  function fillFontSelect(sel) {
    for (const [group, list] of FONTS) {
      const og = document.createElement("optgroup");
      og.label = group;
      for (const [name] of list) {
        const opt = document.createElement("option");
        opt.value = opt.textContent = name;
        og.appendChild(opt);
      }
      sel.appendChild(og);
    }
    sel.value = DEFAULT_FONT;
  }

  window.TextFonts = { FONTS, FONT_BY_NAME, DEFAULT_FONT, isStrokeFont, loadFont, kerning, shapeLine, fillFontSelect };
})();
