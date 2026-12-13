// PRINT SHOP: the song runs a small poster press.
// A bar is a poster. A stem is an ink with its own shape, big for low stems and small for high ones. Left to right is the
// time within the bar, and higher notes are stamped higher up. The stamp comes down on the note: solid ink while it
// sounds, then it dries to a halftone. Shapes get smaller where it is crowded, so inks only mix at the edges, and every ink is slightly out of line, as on a real
// press. Drums are the black plate along the bottom, and vocals a row of
// comic-book shouts above it, whose spikes are the frequencies of the voice. On the bar line a fresh sheet snaps in, and the finished poster is
// pegged up to dry, so the line fills up as the song goes.

(() => {
  const LOOKS = {
    light: {                                                       // cream stock
      PAPER: '#e8e1d2', INK: '#26242b', QUIET: '#645f5a', SHEET: '#fcf8ec', DRUMS: '#34313a', SHADE: '#8a7f6a', BLEND: 'multiply',
      COLORS: ['#f0485c', '#1c74d6', '#cb7500', '#1d9a5b', '#8a52b8', '#00929c', '#e0489c', '#8a6238'],
    },
    dark: {                                                        // fluorescent ink on black stock
      PAPER: '#0d0d10', INK: '#f6f3ea', QUIET: '#9a979f', SHEET: '#1c1b21', DRUMS: '#dedbd0', SHADE: '#000000', BLEND: 'screen',
      COLORS: ['#ff4a6a', '#2f8fff', '#ffb01f', '#22d07a', '#a566ff', '#12c8d4', '#ff54b4', '#d09a62'],
    },
  };
  let PAPER, INK, QUIET, SHEET, DRUMS, SHADE, BLEND, COLORS;
  const wear = look => { ({ PAPER, INK, QUIET, SHEET, DRUMS, SHADE, BLEND, COLORS } = LOOKS[look]); };
  const FONT = '"Arial Black", "Franklin Gothic Heavy", "Segoe UI Black", sans-serif', FEED = 0.13, PRESS = 0.08;

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length), kit = drumKit(drums);
    const head = headerSize(stems.length + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };

    let starts = midi.bars.filter(b => b > 0.05 && b < duration - 0.1);
    if (barAt(midi.bars, 0).length < 1.2) starts = starts.filter((_, i) => i % 2);      // very short bars share a poster
    const sheets = [0, ...starts].map((from, i, all) => ({ from, to: all[i + 1] ?? duration, stamps: [], drums: [], shouts: [] }));
    const slots = Math.min(4, sheets.length - 1), big = { x: 72, y: 14, w: w - 144, h: slots ? 1122 : view.h - 60 };
    const area = { x: big.x + 56, y: big.y + 84, w: big.w - 112, h: big.h - 150 - (drums.length ? 110 : 0) - (voice ? 135 : 0) };
    const sheetAt = t => Math.max(0, countUntil(sheets, t + 0.002, 'from') - 1);

    const centre = s => s.notes.reduce((sum, n) => sum + n.pitch, 0) / s.notes.length, ranks = [...stems].sort((a, b) => centre(a) - centre(b)), next = chance(11);
    const lines = stems.map((stem, i) => {
      const line = { ...spreadPitches(stem, stems, { high: area.y + 85, low: area.y + area.h - 130 }), color: COLORS[stem.tint], kind: stem.tint, opens: stem.notes[0].start, board: boardOf(stem.notes) };
      const most = sheets.reduce((top, s) => Math.max(top, onsets(stem.notes.filter(n => n.start >= s.from && n.start < s.to)).length), 1);
      line.size = Math.max(34, Math.min(lerp(215, 130, stems.length > 1 ? ranks.indexOf(stem) / (stems.length - 1) : 0.4), area.w / most * 1.3));
      line.off = [lerp(-6, 6, next()), lerp(-6, 6, next())];
      line.dots = halftone(line.color, 0.26 + i * 0.52);
      for (const note of stem.notes) {
        const first = sheetAt(note.start);
        for (let k = first; k < sheets.length && (k === first || sheets[k].from < note.end - 0.3); k++) {      // a note held over the bar line is printed on the next poster too
          const s = sheets[k], t = Math.max(note.start, s.from), wide = clamp((Math.min(note.end, s.to) - t) / (s.to - s.from) * area.w, line.size * 0.8, area.w);
          const left = area.x + clamp((t - s.from) / (s.to - s.from), 0, 1) * area.w, x = line.kind === 2 ? left + wide / 2 : left + line.size * 0.55;
          s.stamps.push({ t, note, line, wide, size: line.kind === 2 ? line.size * 0.65 : line.size, x: Math.min(x, big.x + big.w - 40 - (line.kind === 2 ? wide / 2 : line.size * 0.4)), y: line.ys[line.at.get(note.pitch)], name: noteName(note) });
        }
      }
      return line;
    });
    for (const d of kit) for (const hit of d.hits) { const s = sheets[sheetAt(hit.t)]; s.drums.push({ ...hit, name: d.name, x: area.x + 16 + (hit.t - s.from) / (s.to - s.from) * (area.w - 32) }); }
    for (const s of sheets) makeRoom(s.stamps);
    const shout = voice && { ...voice, color: COLORS[voice.tint], y: big.y + big.h - (drums.length ? 232 : 130) };
    if (voice) for (const hit of voice.hits) { const s = sheets[sheetAt(hit.t)]; s.shouts.push({ ...hit, x: area.x + 40 + (hit.t - s.from) / (s.to - s.from) * (area.w - 60) }); }
    for (const s of sheets) s.shouts.forEach((hit, i) => { hit.size = clamp(Math.min(hit.x - (s.shouts[i - 1]?.x ?? -999), (s.shouts[i + 1]?.x ?? 9999) - hit.x) * 0.62, 24, 62) * (0.7 + 0.3 * hit.vel); });
    const heavy = s => ranks.indexOf(stems.find(x => x.part === s.line.part && x.name === s.line.name));
    for (const s of sheets) s.stamps.sort((a, b) => heavy(a) - heavy(b) || a.t - b.t);      // big shapes underneath

    const keys = [...lines, ...extraKeys(midi, voice, drums, COLORS, DRUMS)];
    const all = sheets.flatMap(s => s.stamps);
    const camera = planCamera({
      view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1],
      grow: [{ t: 0, box: [big.x + 60, big.y + 200, big.x + big.w - 60, big.y + big.h - 100] }, ...all.map(s => ({ t: s.t, box: [s.x - 130, s.y - 130, s.x + 130, s.y + 130] })), ...(shout ? [{ t: shout.opens, box: [big.x + 60, shout.y - 80, big.x + big.w - 60, shout.y + 80] }] : [])],
      targets: [...stayPut(voice, w / 2, shout?.y - 60), ...lines.map(line => {
        const own = all.filter(s => s.line === line).sort((a, b) => a.t - b.t), groups = [];
        for (const s of own) { const g = groups[groups.length - 1]; g && s.t - g.t < 0.03 ? (g.n++, g.x += s.x, g.y += s.y) : groups.push({ t: s.t, n: 1, x: s.x, y: s.y }); }
        return { part: line.part, notes: line.notes, at: t => { const p = groups[countUntil(groups, t, 't') - 1]; return p ? [p.x / p.n, p.y / p.n] : null; } };
      })],
    });
    return { view, head, keys, lines, shout, sheets, sheetAt, slots, big, dried: new Map(), grain: speckle(256, 1500, SHEET, 1.5, 4), camera, beats: beatsOf(midi) };
  }

  // Neighbours on a poster shrink until they hardly touch. Bars only get thinner: their length is the note's.
  function makeRoom(stamps) {
    const tall = s => s.size * (s.line.kind === 2 ? 0.42 : 0.86), across = s => s.line.kind === 2 ? s.wide / 2 : s.size * 0.86;
    for (let pass = 0; pass < 12; pass++) for (let i = 0; i < stamps.length; i++) for (let j = i + 1; j < stamps.length; j++) {
      const a = stamps[i], b = stamps[j], touch = a.line === b.line ? 1.04 : 0.9, up = Math.abs(a.y - b.y) / (tall(a) + tall(b)) / touch, side = Math.abs(a.x - b.x) / (across(a) + across(b)) / touch;
      if (up >= 1 || side >= 1) continue;
      const k = Math.max(0.8, a.line.kind === 2 || b.line.kind === 2 ? up : Math.max(up, side));
      for (const s of [a, b]) s.size = Math.max(Math.min(s.size, 46), s.size * k);
    }
  }

  // Dots on a grid turned by `turn`, as a pattern that works on any canvas
  function halftone(color, turn) {
    const tile = document.createElement('canvas'), c = tile.getContext('2d');
    tile.width = tile.height = 32;
    c.fillStyle = color; c.beginPath(); c.arc(16, 16, 12.6, 0, 7); c.fill();
    const dots = c.createPattern(tile, 'repeat');
    dots.setTransform(new DOMMatrix().rotate(turn * 180 / Math.PI).scale(0.5));
    return dots;
  }

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view, big, sheets } = m, cam = cameraAt(m.camera, f.camera, t, m.beats), now = m.sheetAt(t);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = g.lineJoin = 'round';

    if (m.slots) dryingLine(g, w, t, now, m);
    poster(g, sheets[now], t, m, f);
    const after = sheets[now + 1], feed = after ? 1 - (after.from - t) / FEED : 0;
    if (feed > 0) { g.save(); g.translate((1 - easeOut(feed)) * (w + 80), 0); poster(g, after, t, m, f); g.restore(); }      // in place exactly on the bar line
    g.restore();

    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  function poster(g, sheet, t, { big, lines, shout, grain }, f) {
    g.fillStyle = SHADE; g.globalAlpha = 0.28; g.fillRect(big.x + 9, big.y + 12, big.w, big.h); g.globalAlpha = 1;
    g.fillStyle = SHEET; g.fillRect(big.x, big.y, big.w, big.h);
    g.save(); g.beginPath(); g.rect(big.x, big.y, big.w, big.h); g.clip();

    g.strokeStyle = QUIET; g.lineWidth = 2;                        // register marks, and a test patch of every ink
    for (const x of [big.x + 30, big.x + big.w - 30]) for (const y of [big.y + 30, big.y + big.h - 30]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.moveTo(x, y - 16); g.lineTo(x, y + 16); g.stroke(); }
    g.globalCompositeOperation = BLEND;
    [...lines, ...(shout ? [shout] : [])].forEach((line, i, all) => { g.fillStyle = line.color; g.beginPath(); g.arc(big.x + big.w / 2 + (i - (all.length - 1) / 2) * 22, big.y + 30, 15, 0, 7); g.fill(); });

    const seen = sheet.stamps.map(s => {
      const down = clamp((t - s.t + PRESS) / PRESS, 0, 1), { swell } = t >= s.t ? notePulse(s.note, t) : { swell: 0 };
      const loud = s.line.energy && swell ? 0.12 * s.line.energy(t) : 0;
      return { s, down, solid: t >= s.t ? clamp(swell * 2.2, 0, 1) : down, size: lerp(1.35, 1, down) + 0.16 * swell + loud };
    }).filter(p => p.down > 0);
    for (const { s, down, solid, size } of seen) {
      const { line } = s;
      g.globalAlpha = down * (1 - 0.85 * solid);
      g.save(); g.translate(s.x + line.off[0], s.y + line.off[1]); g.scale(size, size); shape(g, line.kind, s.size, s.wide); g.restore();
      g.fillStyle = line.dots; g.fill('evenodd');
      if (!solid) continue;
      g.globalAlpha = down * solid;
      g.save(); g.translate(s.x, s.y); g.scale(size, size); shape(g, line.kind, s.size, s.wide); g.restore();
      g.fillStyle = line.color; g.fill('evenodd');
    }
    for (const s of sheet.shouts) {                                // a burst per word: alive while it is sung, then it keeps its shape
      const down = clamp((t - s.t + PRESS) / PRESS, 0, 1), since = t - s.t, live = f && since >= 0 ? Math.exp(-Math.max(0, t - s.end) * 10) : 0;
      if (!down) continue;
      const bars = live > 0.05 ? voiceBars(f, shout, 9) : null, r = s.size * (lerp(1.4, 1, down) + 0.4 * (since >= 0 ? Math.exp(-since * 9) : 0));
      g.beginPath();
      for (let i = 0; i < 36; i++) { const n = i >> 1, v = bars ? bars[n < 9 ? n : 17 - n] : 0, rest = 0.95 + 0.14 * Math.sin(n * 2.4 + s.x), out = i % 2 ? 0.62 : lerp(rest, 0.85 + 0.75 * v, live), a = i * Math.PI / 18; g.lineTo(s.x + r * out * Math.cos(a), shout.y + r * out * Math.sin(a)); }
      g.closePath(); g.fillStyle = shout.color; g.globalAlpha = down * lerp(0.55, 1, live); g.fill();
    }
    g.globalAlpha = 1; g.fillStyle = DRUMS;
    for (const d of sheet.drums) {
      const down = clamp((t - d.t + PRESS) / PRESS, 0, 1), k = (lerp(1.5, 1, down) + 0.7 * Math.exp(-Math.max(0, t - d.t) * 10)) * (0.7 + 0.3 * d.vel), y = big.y + big.h - 108;
      if (!down) continue;
      g.globalAlpha = down; g.beginPath();
      if (d.name === 'Kick') g.arc(d.x, y, 30 * k, 0, 7); else if (d.name === 'Snare') g.rect(d.x - 11 * k, y - 32 * k, 22 * k, 64 * k); else { g.moveTo(d.x, y - 15 * k); g.lineTo(d.x + 13 * k, y + 10 * k); g.lineTo(d.x - 13 * k, y + 10 * k); g.closePath(); }
      g.fill();
    }
    g.globalAlpha = 0.55; g.globalCompositeOperation = 'source-over';      // where the ink did not take
    g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(big.x, big.y, big.w, big.h);
    g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = SHEET; g.fillStyle = INK;
    for (const { s, down, solid } of seen) {
      const size = Math.min(s.size * 0.5, 56) * (s.name.length > 2 ? 0.8 : 1);
      if (size < 14 || !solid) continue;                           // only while it sounds, so the finished poster is pure shapes
      g.globalAlpha = down * solid; g.font = `700 ${size}px ${FONT}`; g.lineWidth = size * 0.28;
      const y = s.y + (s.line.kind === 1 ? s.size * 0.14 : 0);
      g.strokeText(s.name, s.x, y); g.fillText(s.name, s.x, y);
    }
    g.globalAlpha = 1;
    g.restore();
  }

  function shape(g, kind, r, wide) {
    g.beginPath();
    if (kind === 0) g.arc(0, 0, r * 0.82, 0, 7);
    else if (kind === 1) { g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.72); g.lineTo(-r * 0.95, r * 0.72); g.closePath(); }
    else if (kind === 2) g.rect(-wide / 2, -r * 0.42, wide, r * 0.84);
    else if (kind === 3) { g.arc(0, r * 0.4, r, Math.PI, 0); g.closePath(); }
    else if (kind === 4) { g.arc(0, 0, r * 0.9, 0, 7); g.moveTo(r * 0.45, 0); g.arc(0, 0, r * 0.45, 0, 7); }
    else if (kind === 5) { g.moveTo(0, -r); g.lineTo(r * 0.8, 0); g.lineTo(0, r); g.lineTo(-r * 0.8, 0); g.closePath(); }
    else if (kind === 6) { const a = r * 0.34, b = r * 0.95; for (const [x, y] of [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]) g.lineTo(x, y); g.closePath(); }
    else { g.arc(0, -r * 0.1, r * 0.72, Math.PI, 0); g.lineTo(r * 0.72, r * 0.8); g.lineTo(-r * 0.72, r * 0.8); g.closePath(); }
  }

  function dryingLine(g, w, t, now, m) {
    const { big, slots, sheets } = m, small = { h: 252, w: 252 * big.w / big.h }, y = big.y + big.h + 48, gap = Math.min(300, (w - 110) / slots), sag = x => y + 14 * (1 - ((x - w / 2) / 600) ** 2);
    g.strokeStyle = QUIET; g.lineWidth = 3; g.beginPath(); for (let x = -700; x <= w + 700; x += 50) g.lineTo(x, sag(x)); g.stroke();
    const first = Math.max(0, now - slots);
    for (let k = first; k < now; k++) {
      const fresh = k === now - 1 ? popIn((t - sheets[now].from) / 0.35) : 1, x = w / 2 + (k - first - (slots - 1) / 2) * gap;
      if (!m.dried.has(k)) {                                       // a finished poster never changes, so it is drawn once
        const c = document.createElement('canvas'); c.width = big.w * 0.55; c.height = big.h * 0.55;
        const to = c.getContext('2d'); to.scale(0.55, 0.55); to.translate(-big.x, -big.y); poster(to, sheets[k], 1e9, m);
        m.dried.set(k, c);
      }
      g.save(); g.translate(x, sag(x)); g.rotate(0.035 * Math.sin(t * 1.83 * Math.PI / 3.4 + k * 2) * (k === now - 1 ? 1 + 3 * Math.exp(-(t - sheets[now].from) * 3) : 1)); g.scale(fresh, fresh);
      g.fillStyle = SHADE; g.globalAlpha = 0.25; g.fillRect(-small.w / 2 + 5, 6, small.w, small.h); g.globalAlpha = 1;
      g.drawImage(m.dried.get(k), -small.w / 2, 0, small.w, small.h);
      g.fillStyle = QUIET; for (const side of [-1, 1]) { g.beginPath(); g.roundRect(side * small.w * 0.36 - 6, -13, 12, 34, 4); g.fill(); }
      g.restore();
    }
  }

  SCENES.push({ id: 'printshop', name: 'Print shop', starts: 'light', prepare, draw });
})();
