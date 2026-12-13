// VENDING MACHINE: the song buys snacks.
// A stem is a section with its own kind of snack. A pitch is a shelf, with the note on the price tag: higher notes are on
// higher shelves. The machine starts dark. A note lights its slot, the coil turns once and the snack is pushed forward while it sounds. The slot
// then stays lit, so the song switches the machine on piece by piece. Drums press the big buttons, and the kick rattles
// the cabinet. Vocals come out of its loudspeaker: the face sings every word and the lamps above the speaker show the frequencies. On the bars a snack falls into the tray, which is as full as the song is far along.

(() => {
  const LOOKS = {
    light: {                                                       // in a shop by day
      PAPER: '#f3efe4', INK: '#22303a', QUIET: '#5f6968', CARD: '#ffffff', TAG: '#22303a', BODY: '#8fc0b4', EDGE: '#5e9488', PANE: '#d3d9d2', LIT: '#fffdf4', STEEL: '#9aa8a6', FLOOR: '#e0d9c7', FACE: '#ffd469', HOLE: '#3a4a50', GLOW: '#f3efe4', DRUMS: '#b8790a',
      COLORS: ['#d63d34', '#2468bd', '#1c8750', '#d06a0e', '#7c48b0', '#0c8790', '#cb4586', '#86592f'],
    },
    dark: {                                                        // alone in a dark street
      PAPER: '#0b0f18', INK: '#f1f1ea', QUIET: '#8f9aab', CARD: '#e9ecf2', TAG: '#131a27', BODY: '#263a5c', EDGE: '#4a6596', PANE: '#0f1521', LIT: '#2b3448', STEEL: '#56637a', FLOOR: '#101623', FACE: '#ffcb52', HOLE: '#070a11', GLOW: '#4d6ea8', DRUMS: '#ffcb52',
      COLORS: ['#ff6d60', '#64a8ff', '#4fd48c', '#ffa24e', '#c08ffa', '#3fd0da', '#ff8cc4', '#d6a878'],
    },
  };
  let PAPER, INK, QUIET, CARD, TAG, BODY, EDGE, PANE, LIT, STEEL, FLOOR, FACE, HOLE, GLOW, DRUMS, COLORS;
  const wear = look => { ({ PAPER, INK, QUIET, CARD, TAG, BODY, EDGE, PANE, LIT, STEEL, FLOOR, FACE, HOLE, GLOW, DRUMS, COLORS } = LOOKS[look]); };
  const FONT = '"Segoe UI", system-ui, sans-serif';

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length), count = stems.length;
    const head = headerSize(count + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };
    const floor = view.h - 35, glass = { x: 84, y: 78, w: 744, h: floor - 290 }, tray = { x: 84, y: floor - 172, w: 744, h: 112 }, wide = glass.w / (count || 1);
    const lines = stems.map((stem, i) => {
      const line = { ...spreadPitches(stem, stems, { high: glass.y + 168, low: glass.y + glass.h - 14 }), color: COLORS[stem.tint], kind: stem.tint, opens: stem.notes[0].start, board: boardOf(stem.notes) };
      line.left = glass.x + i * wide; line.x = line.left + wide / 2;
      // Two lanes side by side where there is width for it, so neighbouring pitches have room to be big
      const lanes = line.ys.length > 1 && wide > 170 ? 2 : 1, lane = wide / lanes;
      const room = line.ys.reduce((least, y, k) => k >= lanes ? Math.min(least, line.ys[k - lanes] - y) : least, 130);
      line.tag = clamp(room * 0.32, 12, 36);
      line.size = clamp(Math.min(room - line.tag - 8, lane * 0.74, count > 2 ? 92 : 140), 12, 140);
      line.cell = lane - 10;
      line.spots = spotsOf(line).map(s => {
        const x = line.left + lane * ((lanes - 1 - (s.k + i) % lanes) + 0.5), shelf = s.y - line.tag;
        return { ...s, x, shelf, y: shelf - line.size / 2 };
      });
      return line;
    });

    // Snacks fall onto the bar lines (and half bars in short loops), eight at most
    let ticks = midi.bars.flatMap((b, i, all) => all.length < 7 && i + 1 < all.length ? [b, (b + all[i + 1]) / 2] : [b]).filter(b => b > 0.6 && b < duration - 0.1);
    const step = Math.ceil(ticks.length / 8);
    ticks = ticks.filter((_, i) => i % step === step - 1);
    const drops = ticks.flatMap((t, i) => {
      const played = lines.map(l => { const n = l.notes[countUntil(l.notes, t - 0.5, 'start') - 1]; return n && { line: l, spot: l.spots[l.at.get(n.pitch)] }; });
      const from = played[i % count] || played.find(Boolean);
      return from ? [{ ...from, t, x: tray.x + 62 + (tray.w - 124) * ((i * 0.618 + 0.3) % 1), turn: ((i * 7) % 5 - 2) * 0.14 }] : [];
    });
    drops.map(d => d.x).sort((a, b) => a - b).forEach((x, i, all) => { drops.find(d => d.x === x).rest = tray.x + 62 + (tray.w - 124) * (all.length > 1 ? i / (all.length - 1) : 0.5); });

    const keys = [...lines, ...extraKeys(midi, voice, drums, COLORS, DRUMS)], spots = lines.flatMap(l => l.spots), buttons = drumKit(drums).map((d, i) => ({ ...d, x: 928, y: 560 + i * 128 }));
    const high = drums.length ? 900 : 540, speaker = voice && { ...voice, color: COLORS[voice.tint], x: 928, y: high, h: floor - 52 - high };
    const camera = planCamera({
      view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1],
      grow: [...spots.map(s => ({ t: s.opens, box: [s.x - 130, s.y - 90, s.x + 130, s.y + 90] })), ...buttons.map(b => ({ t: b.opens, box: [b.x - 110, b.y - 110, b.x + 100, b.y + 110] })), ...(speaker ? [{ t: speaker.opens, box: [830, speaker.y - 40, 1030, speaker.y + 320] }] : [])],
      targets: [...stayPut(voice, 850, speaker?.y + 130), ...rideAlong(lines).map(who => ({ ...who, at: t => { const p = who.at(t); return p && [lerp(p[0], w / 2, 0.35), p[1]]; } }))],      // keeps the machine in the close-ups, not the wall
    });
    return { view, head, keys, lines, speaker, buttons, drops, glass, tray, floor, wide, opened: spots.map(s => ({ t: s.opens })).sort((a, b) => a.t - b.t), camera, beats: beatsOf(midi) };
  }

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view, floor, glass, tray } = m, cam = cameraAt(m.camera, f.camera, t, m.beats);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = g.lineJoin = 'round';

    const power = m.opened.length ? countUntil(m.opened, t, 't') / m.opened.length : 1;      // how much of the machine is on
    g.fillStyle = FLOOR; g.fillRect(-900, floor - 30, w + 1800, 2400);
    const spill = g.createRadialGradient(w / 2, floor - 20, 60, w / 2, floor - 20, 780);      // its light on the ground
    spill.addColorStop(0, GLOW); spill.addColorStop(1, GLOW + '00');
    g.globalAlpha = 0.55 * power; g.fillStyle = spill; g.fillRect(-900, floor - 30, w + 1800, 900); g.globalAlpha = 1;

    const kick = m.buttons.find(b => b.name === 'Kick');
    if (kick) g.translate(0, -9 * struck(kick.hits, t, 14));
    g.fillStyle = EDGE; for (const x of [90, 890]) g.fillRect(x, floor - 30, 100, 30);
    g.fillStyle = BODY; g.strokeStyle = EDGE; g.lineWidth = 6;
    g.beginPath(); g.roundRect(45, 40, w - 90, floor - 62, 34); g.fill(); g.stroke();

    g.fillStyle = PANE; g.beginPath(); g.roundRect(glass.x, glass.y, glass.w, glass.h, 14); g.fill();
    g.save(); g.beginPath(); g.roundRect(glass.x, glass.y, glass.w, glass.h, 14); g.clip();
    if (!m.lines.length) { g.fillStyle = STEEL; for (let y = glass.y + 200; y < glass.y + glass.h; y += 190) g.fillRect(glass.x, y, glass.w, 6); }
    for (const line of m.lines) shelves(g, line, t, m);
    g.restore();
    const busy = s => s.visits.some(v => t >= v.t && t < v.note.end + 0.2);
    for (const on of [false, true]) for (const line of m.lines) for (const s of line.spots) if (busy(s) === on) slot(g, line, s, t);
    g.strokeStyle = EDGE; g.lineWidth = 6; g.beginPath(); g.roundRect(glass.x, glass.y, glass.w, glass.h, 14); g.stroke();

    g.fillStyle = HOLE; g.beginPath(); g.roundRect(tray.x, tray.y, tray.w, tray.h, 14); g.fill();
    for (const d of m.drops) {
      const k = (t - d.t + 0.5) / 0.5;
      if (k <= 0) continue;
      const bump = k > 1 ? Math.exp(-(t - d.t) * 12) : 0, size = lerp(d.line.size, 78, Math.min(1, k));
      g.save();
      g.translate(lerp(d.spot.x, d.rest, Math.min(1, k)), lerp(d.spot.shelf, tray.y + tray.h - 10, Math.min(1, k) ** 2));
      g.rotate(d.turn * Math.min(1, k)); g.scale(1 + 0.15 * bump, 1 - 0.2 * bump);
      snack(g, d.line.kind, size, d.line.color);
      g.restore();
    }
    g.beginPath(); g.roundRect(tray.x, tray.y, tray.w, tray.h, 14); g.stroke();
    panel(g, f, m);
    g.restore();

    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  // Everything behind the snacks: lamp, slots and shelves of one column
  function shelves(g, line, t, { glass, wide }) {
    const lamp = t < line.opens ? 0 : line.energy ? 0.25 + 0.75 * line.energy(t) : 0.6;
    g.fillStyle = mix(PANE, line.color, lamp);
    g.beginPath(); g.roundRect(line.left + 12, glass.y + 12, wide - 24, 12, 6); g.fill();
    for (const s of line.spots) {
      const visit = s.visits[countUntil(s.visits, t, 't') - 1], swell = visit ? notePulse(visit.note, t).swell : 0;
      if (visit) {
        g.globalAlpha = easeOut((t - s.opens) / 0.1);
        g.fillStyle = mix(LIT, line.color, 0.9 * swell);
        g.fillRect(s.x - line.cell / 2, s.shelf - line.size - 8, line.cell, line.size + 8);
        g.globalAlpha = 1;
      }
      g.fillStyle = visit ? STEEL : mix(PANE, STEEL, 0.6); g.fillRect(s.x - line.cell / 2, s.shelf, line.cell, 5);
    }
  }

  function slot(g, line, s, t) {
    const visit = s.visits[countUntil(s.visits, t, 't') - 1], size = line.size, { swell, ring } = visit ? notePulse(visit.note, t) : { swell: 0, ring: 1 };
    const turn = visit ? Math.PI * 2 * easeOut((t - visit.t) / 0.4) : 0;
    g.strokeStyle = visit ? STEEL : mix(PANE, STEEL, 0.5); g.lineWidth = Math.max(2, size * 0.05);
    for (const r of [0.5, 0.39]) { g.beginPath(); g.arc(s.x, s.shelf - size * 0.5, size * r, turn - 0.9, turn + 4.6); g.stroke(); }      // the coil, seen from the front
    if (ring < 1) { g.strokeStyle = line.color; g.globalAlpha = (1 - ring) ** 1.5; g.lineWidth = 8 * (1 - ring) + 1; g.beginPath(); g.arc(s.x, s.y, size * (0.75 + 0.7 * easeOut(ring)), 0, 7); g.stroke(); g.globalAlpha = 1; }
    g.save(); g.translate(s.x, s.shelf + size * 0.1 * swell);
    snack(g, line.kind, size * 0.94 * (1 + 0.75 * swell), visit ? mix(mix(line.color, PANE, 0.28), line.color, swell * 3) : mix(PANE, INK, 0.1), !visit);
    g.restore();
    if (!visit || line.tag < 18) return;
    const grow = 1 + 0.35 * swell, tall = line.tag * grow, across = Math.min(line.cell, line.tag * (s.name.length > 2 ? 2.5 : 1.9)) * grow;      // the price tag
    g.fillStyle = CARD; g.beginPath(); g.roundRect(s.x - across / 2, s.shelf + 4, across, tall, 6); g.fill();
    g.fillStyle = TAG; g.font = `700 ${tall * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s.name, s.x, s.shelf + 5 + tall / 2);
  }

  // One snack standing on 0, 0, `s` tall. Flat ones are only an outline in the dark.
  function snack(g, kind, s, color, flat) {
    const dark = flat ? color : mix(color, '#000000', 0.22), pale = flat ? color : mix(color, '#ffffff', 0.4);
    const box = (x, y, w, h, r, fill = color) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x * s, y * s, w * s, h * s, r * s); g.fill(); };
    const shape = (points, fill = color) => { g.fillStyle = fill; g.beginPath(); points.forEach(([x, y]) => g.lineTo(x * s, y * s)); g.closePath(); g.fill(); };
    if (kind === 0) {                                              // crisps
      const teeth = (y, d) => Array.from({ length: 9 }, (_, i) => [-0.4 + i * 0.1, y + (i % 2 ? d : 0)]);
      shape([...teeth(-0.98, 0.05), [0.36, -0.82], [0.43, -0.5], [0.36, -0.16], ...teeth(-0.02, -0.05).reverse(), [-0.36, -0.16], [-0.43, -0.5], [-0.36, -0.82]]);
      box(-0.36, -0.87, 0.72, 0.05, 0.02, dark); box(-0.36, -0.15, 0.72, 0.05, 0.02, dark);
    } else if (kind === 1) {                                       // can
      box(-0.36, -1, 0.72, 1, 0.12, dark); box(-0.39, -0.9, 0.78, 0.8, 0.08); box(-0.31, -0.99, 0.62, 0.06, 0.03, pale);
    } else if (kind === 2) {                                       // juice carton with a straw
      box(0.1, -1.08, 0.06, 0.3, 0.02, pale); shape([[-0.38, -0.8], [-0.24, -0.95], [0.24, -0.95], [0.38, -0.8]], dark); box(-0.38, -0.82, 0.76, 0.82, 0.03);
    } else if (kind === 3) {                                       // bottle
      box(-0.13, -1.06, 0.26, 0.12, 0.03, dark); shape([[-0.1, -0.95], [0.1, -0.95], [0.36, -0.72], [-0.36, -0.72]]); box(-0.37, -0.78, 0.74, 0.78, 0.1);
    } else if (kind === 4) {                                       // biscuit
      g.fillStyle = dark; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; g.moveTo(0, -0.47 * s); g.arc(0.41 * s * Math.cos(a), (-0.47 + 0.41 * Math.sin(a)) * s, 0.085 * s, 0, 7); } g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(0, -0.47 * s, 0.42 * s, 0, 7); g.fill();
    } else if (kind === 5) {                                       // cup noodles
      shape([[-0.42, -0.86], [0.42, -0.86], [0.31, 0], [-0.31, 0]]); box(-0.46, -0.94, 0.92, 0.11, 0.04, dark);
    } else if (kind === 6) {                                       // wrapped sweet
      shape([[-0.3, -0.47], [-0.64, -0.74], [-0.6, -0.2]], dark); shape([[0.3, -0.47], [0.64, -0.74], [0.6, -0.2]], dark);
      g.fillStyle = color; g.beginPath(); g.arc(0, -0.47 * s, 0.44 * s, 0, 7); g.fill();
    } else {                                                       // chocolate box
      box(-0.46, -0.86, 0.92, 0.86, 0.04); box(-0.46, -0.86, 0.92, 0.13, 0.04, dark);
    }
  }

  function panel(g, f, { buttons, speaker, floor }) {
    const { t } = f, voice = speaker ? sung(speaker, t) : { on: false }, x = 928, w = 144, top = 78;
    g.fillStyle = HOLE; g.beginPath(); g.roundRect(x - w / 2, top, w, 92, 12); g.fill();      // a small screen with a face: it blinks on its own
    const blink = t % 3.4 > 3.25 ? 0.15 : 1;
    g.fillStyle = FACE; for (const dx of [-27, 27]) { g.beginPath(); g.ellipse(x + dx, top + 38, 8, 10 * blink, 0, 0, 7); g.fill(); }
    if (voice.on) { g.beginPath(); g.ellipse(x, top + 64, 10 + 7 * voice.level, 5 + 14 * Math.max(voice.level * 0.8, voice.hit), 0, 0, 7); g.fill(); }      // singing
    else { g.strokeStyle = FACE; g.lineWidth = 5; g.beginPath(); g.arc(x, top + 48, 16, 0.5, Math.PI - 0.5); g.stroke(); }
    g.fillStyle = EDGE;                                            // keypad and coin slot
    for (let i = 0; i < 12; i++) { g.beginPath(); g.roundRect(x - 64 + (i % 3) * 46, 206 + Math.floor(i / 3) * 46, 36, 34, 7); g.fill(); }
    g.fillStyle = HOLE; g.beginPath(); g.roundRect(x - 30, 418, 60, 12, 6); g.fill();
    for (const b of buttons) {
      const hit = t >= b.opens ? struck(b.hits, t) : 0, r = 46 * { Kick: 1, Snare: 0.86, Hat: 0.7 }[b.name];
      g.fillStyle = EDGE; g.beginPath(); g.arc(b.x, b.y + 8, r + 5, 0, 7); g.fill();
      g.fillStyle = mix(mix(BODY, DRUMS, t >= b.opens ? 0.45 : 0), DRUMS, hit * 1.6); g.beginPath(); g.arc(b.x, b.y + 7 * hit, r, 0, 7); g.fill();
    }
    if (speaker) loudspeaker(g, speaker, f, voice);
    else if (!buttons.length) { g.fillStyle = EDGE; for (let y = 520; y < floor - 330; y += 34) { g.beginPath(); g.roundRect(x - 60, y, 120, 12, 6); g.fill(); } }      // a vent instead
  }

  function loudspeaker(g, s, f, { hit, ring, level }) {
    const W = 150, cone = s.y + s.h - 84, rows = Math.floor((s.h - 190) / 19), on = f.t >= s.opens;
    g.fillStyle = HOLE; g.beginPath(); g.roundRect(s.x - W / 2, s.y, W, s.h, 16); g.fill();
    voiceBars(f, s, 6).forEach((v, i) => { for (let k = 0; k < rows; k++) { g.fillStyle = mix(HOLE, s.color, k < v * rows * 1.15 ? 1 : on ? 0.2 : 0.08); g.beginPath(); g.roundRect(s.x - 63 + i * 21.5, s.y + 14 + (rows - 1 - k) * 19, 17, 13, 3); g.fill(); } });
    if (ring < 1) { g.globalAlpha = (1 - ring) ** 1.5; g.strokeStyle = s.color; g.lineWidth = 9 * (1 - ring) + 1; g.beginPath(); g.arc(s.x, cone, 62 + 46 * easeOut(ring), 0, 7); g.stroke(); g.globalAlpha = 1; }
    for (const [r, color] of [[64, EDGE], [55 + 5 * hit, mix(HOLE, s.color, on ? 0.35 + 0.65 * Math.max(level, hit) : 0.12)], [24 * (1 + 0.45 * hit + 0.15 * level), HOLE]]) { g.fillStyle = color; g.beginPath(); g.arc(s.x, cone, r, 0, 7); g.fill(); }
  }

  SCENES.push({ id: 'vending', name: 'Vending machine', starts: 'dark', prepare, draw });
})();
