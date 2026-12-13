// BASIC NOTES
// Four bars at a time on a grid: across is time, up is higher, length is length, colour is the stem. The line
// sweeps through and each note fills in as it plays, so a page ends fully coloured. Drums have rows of their
// own underneath, and vocals a lane that fills with the shape of their sound, pulsing at the line on every word. A four-bar loop is one page; longer songs turn the page.

(() => {
  const LOOKS = {
    light: {
      PAPER: '#f7f6f1', INK: '#1d2129', QUIET: '#69707c', RULE: '#dcdcd6', DRUMS: '#c08a00',
      COLORS: ['#d8432f', '#2766d2', '#178450', '#cf6a0c', '#7c45c6', '#0b8a93', '#c8468a', '#8a6136'],
    },
    dark: {
      PAPER: '#171a21', INK: '#f3f1ea', QUIET: '#939bab', RULE: '#2a2f3a', DRUMS: '#e9c46a',
      COLORS: ['#f2705d', '#6ea8ff', '#5fcf94', '#f6a04d', '#b68cf0', '#4fc9cf', '#f08fc0', '#c9a27a'],
    },
  };
  let PAPER, INK, QUIET, RULE, DRUMS, COLORS;
  const wear = look => { ({ PAPER, INK, QUIET, RULE, DRUMS, COLORS } = LOOKS[look]); };
  const FONT = '"Segoe UI", system-ui, sans-serif';
  const LEFT = 160, RIGHT = 1008;

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length);
    const head = headerSize(stems.length + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };

    // Rows: one per semitone, or only the pitches in use when that would make them too thin
    const pitched = stems.flatMap(s => s.notes), used = [...new Set(pitched.map(n => n.pitch))].sort((a, b) => a - b);
    const squeeze = used[used.length - 1] - used[0] > 44;
    const row = new Map(used.map((p, i) => [p, squeeze ? i : p - used[0]])), count = used.length ? row.get(used[used.length - 1]) + 1 : 0;
    const kinds = ['Hat', 'Snare', 'Kick'].filter(k => drums.some(n => drumName(n) === k)), rows = kinds.length ? kinds.length * 62 + 40 : 0, below = rows + (voice ? 150 : 0);
    const size = Math.min(76, (view.h - 50 - below) / (count || 1)), bottom = (view.h - below + size * count) / 2;
    const yOf = n => n.drum ? view.h - rows + 62 + kinds.indexOf(drumName(n)) * 62 : bottom - (row.get(n.pitch) + 0.5) * size;

    const labels = [];
    for (const p of used) {                                       // names down the side, skipping any that would touch
      const n = pitched.find(x => x.pitch === p), y = yOf(n);
      if (!labels.length || labels[labels.length - 1].y - y >= 27) labels.push({ y, pitch: p, text: noteName(n) });
    }
    for (const k of kinds) labels.push({ y: yOf(drums.find(n => drumName(n) === k)), text: k, kind: k });

    const lane = voice && { ...voice, color: COLORS[voice.tint], y: used.length ? view.h - rows - 62 : view.h / 2 - 60 };
    if (voice) labels.push({ y: lane.y, text: voice.name, kind: 'voice' });

    const starts = [0, ...midi.bars.filter((b, i) => i % 4 === 0 && b > 0.05 && b < duration - 0.3)];
    const pages = starts.map((from, i) => {
      const to = starts[i + 1] ?? duration, inside = t => t > from - 0.01 && t < to - 0.01;
      const beats = beatsOf({ ...midi, notes: [] }).filter(b => inside(b.t));
      const step = (to - from) / 71, shape = voice ? Array.from({ length: 71 }, (_, k) => { const t = from + (k + 0.5) * step; return { t, level: Math.max(...[-0.3, 0, 0.3].map(d => voice.level(clamp(t + d * step, 0, duration)))) }; }) : [];
      return { t: from, to, beats, shape, notes: [] };
    });
    const xOf = (t, page) => LEFT + (t - page.t) / (page.to - page.t) * (RIGHT - LEFT);
    const pageAt = t => pages[Math.max(0, countUntil(pages, t + 1e-4, 't') - 1)];
    const all = [...stems.flatMap(s => s.notes.map(n => ({ n, color: COLORS[s.tint] }))), ...drums.map(n => ({ n, color: DRUMS }))];
    for (const { n, color } of all) for (const page of pages) {
      const end = n.drum ? n.start : n.end;
      if (n.start >= page.to - 1e-4 || (n.drum ? n.start < page.t - 1e-4 : end <= page.t + 1e-3)) continue;
      page.notes.push({ n, color, y: yOf(n), x0: xOf(Math.max(n.start, page.t), page), x1: xOf(Math.min(end, page.to), page) });
    }

    const targets = stems.map(s => {
      const groups = onsets(s.notes).map(g => ({ t: g[0].start, y: g.reduce((sum, n) => sum + yOf(n), 0) / g.length }));
      return { part: s.part, notes: s.notes, at: t => { const i = countUntil(groups, t, 't'); return i ? [xOf(t, pageAt(t)), groups[i - 1].y] : null; } };
    });
    const grow = pages.flatMap(p => p.notes.map(b => ({ t: Math.max(b.n.start, p.t), box: [b.x0 - 60, b.y - 60, b.x1 + 60, b.y + 60] })));
    if (voice) { grow.push({ t: voice.opens, box: [LEFT, lane.y - 80, RIGHT, lane.y + 80] }); targets.push(...stayPut(voice, w / 2, lane.y)); }
    const keys = [...stems.map(s => ({ name: s.name, color: COLORS[s.tint], opens: s.notes[0].start, board: boardOf(s.notes) })), ...extraKeys(midi, voice, drums, COLORS, DRUMS)];
    return {
      view, head, keys, labels, lane, pages, pageAt, xOf, size, beats: beatsOf(midi),
      camera: planCamera({ grow, targets, view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1] }),
    };
  }

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view, size } = m, cam = cameraAt(m.camera, f.camera, t, m.beats), page = m.pageAt(t), now = m.xOf(t, page);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = 'round';

    for (const b of page.beats) {                                 // bar lines stronger than beats
      g.strokeStyle = RULE; g.lineWidth = b.size === 1 ? 4 : 1.5;
      const x = m.xOf(b.t, page);
      g.beginPath(); g.moveTo(x, 10); g.lineTo(x, view.h - 10); g.stroke();
    }
    const lit = new Map(), sounding = n => t >= n.start && t < (n.drum ? n.start + 0.15 : n.end);
    for (const b of page.notes) if (sounding(b.n)) lit.set(b.n.drum ? drumName(b.n) : b.n.pitch, b.color);
    const voice = m.lane && sung(m.lane, t);
    if (voice?.on) lit.set('voice', m.lane.color);
    g.textBaseline = 'middle'; g.textAlign = 'right';
    g.lineWidth = 1.5; g.strokeStyle = RULE;
    for (const l of m.labels) {
      const color = lit.get(l.kind ?? l.pitch);
      g.beginPath(); g.moveTo(LEFT, l.y); g.lineTo(RIGHT, l.y); g.stroke();
      g.fillStyle = color || QUIET; g.font = `${color ? 700 : 500} 27px ${FONT}`;
      g.fillText(fitText(g, l.text, LEFT - 40), LEFT - 20, l.y + 1);
    }

    const fresh = page.t ? clamp((t - page.t) / 0.25, 0, 1) : 1;  // a new page fades in
    for (const b of page.notes) if (!sounding(b.n)) drawNote(g, b, t, now, size, fresh);
    if (m.lane) {
      g.fillStyle = m.lane.color;
      for (const s of page.shape) {
        const x = m.xOf(s.t, page), tall = 6 + 104 * s.level * (1 + 0.35 * voice.hit * Math.exp(-(((x - now) / 26) ** 2)));
        g.globalAlpha = s.t <= t ? 1 : 0.25 * fresh; g.beginPath(); g.roundRect(x - 4, m.lane.y - tall / 2, 8, tall, 4); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = INK; g.lineWidth = 4;
    g.beginPath(); g.moveTo(now, 10); g.lineTo(now, view.h - 10); g.stroke();
    for (const b of page.notes) if (sounding(b.n)) drawNote(g, b, t, now, size, 1, true);
    if (m.lane && t >= m.lane.opens) {                             // the word being sung
      g.strokeStyle = m.lane.color;
      if (voice.ring < 1) { g.globalAlpha = (1 - voice.ring) ** 1.5; g.lineWidth = 8 * (1 - voice.ring) + 1; g.beginPath(); g.arc(now, m.lane.y, 20 + 46 * easeOut(voice.ring), 0, 7); g.stroke(); g.globalAlpha = 1; }
      g.fillStyle = m.lane.color; g.beginPath(); g.arc(now, m.lane.y, 11 + 9 * voice.level + 14 * voice.hit, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    }
    g.restore();

    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  function drawNote(g, { n, color, y, x0, x1 }, t, now, size, fresh, on = false) {
    const since = t - n.start, hit = on ? Math.exp(-since * 9) : 0;
    g.fillStyle = color;
    if (n.drum) {
      g.globalAlpha = since >= 0 ? 1 : 0.25 * fresh;
      g.beginPath(); g.arc(x0, y, 10 + 8 * n.vel + 12 * hit, 0, 7); g.fill();
      const ring = since / 0.4;
      if (ring > 0 && ring < 1) { g.globalAlpha = (1 - ring) ** 1.5; g.strokeStyle = color; g.lineWidth = 6 * (1 - ring) + 1; g.beginPath(); g.arc(x0, y, 18 + 24 * easeOut(ring), 0, 7); g.stroke(); }
      g.globalAlpha = 1;
      return;
    }
    const tall = Math.min(size * 0.8, 52) * (on ? 1.12 + 0.2 * hit : 1), wide = Math.max(8, x1 - x0 - 4), r = Math.min(tall / 2, wide / 2, 10);
    const bar = width => { g.beginPath(); g.roundRect(x0, y - tall / 2, width, tall, Math.min(r, width / 2)); };
    g.globalAlpha = 0.25 * fresh; bar(wide); g.fill();             // still to come
    const done = since < 0 ? 0 : clamp(now - x0, 0, wide);
    g.globalAlpha = 1;
    if (done > 0) { bar(done); g.fill(); }
    if (!on) return;
    bar(wide); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    const type = clamp(tall * 0.72, 22, 34);
    g.font = `700 ${type}px ${FONT}`; g.textAlign = 'left';
    const name = noteName(n), long = g.measureText(name).width, after = x0 + wide + 12;
    const x = long + 16 < wide ? x0 + 10 : after + long < RIGHT + 50 ? after : x0 - 12 - long;      // inside, after, or before at the edge
    g.lineJoin = 'round'; g.strokeStyle = PAPER; g.lineWidth = 8;
    g.strokeText(name, x, y + 1);
    g.fillStyle = INK; g.fillText(name, x, y + 1);
  }

  SCENES.push({ id: 'basic-notes', name: 'Basic notes', starts: 'dark', prepare, draw });
})();
