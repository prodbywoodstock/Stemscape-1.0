// PAPER MOUNTAINS: a landscape of cut paper that the melody folds up out of the ground.
// A stem is a mountain range, the highest one furthest away. Left to right is time, and the sun shows where we are.
// A note pushes up a peak under the sun: higher notes, higher peaks, and a chord is a cluster of them. While it sounds
// the peak is lit and flies a flag with the note's name, then it sinks back into its range. By the end the skylines are
// the song. Drums make the trees in front jump. Vocals are the sun: its rays are the
// frequencies of the voice and it swells on every word. Long songs scroll past, a few bars at a time.

(() => {
  const LOOKS = {
    light: {                                                       // a misty morning
      PAPER: '#e8efee', INK: '#22313a', QUIET: '#586970', CARD: '#fffdf6', WORDS: '#22313a', MIST: '#f6dccb', SUN: '#f4936f', TREE: '#2c4749', SHADE: '#1d3038', DRUMS: '#2f7d72',
      COLORS: ['#d5574a', '#4483b8', '#2d7a78', '#c9781f', '#7c5ca6', '#2a8c9a', '#c05583', '#80684f'],
    },
    dark: {                                                        // a paper lantern box
      PAPER: '#131329', INK: '#f7efe0', QUIET: '#a3a0bd', CARD: '#fff0d2', WORDS: '#2a2140', MIST: '#7d4058', SUN: '#ffc568', TREE: '#090a17', SHADE: '#05050f', DRUMS: '#ffab57',
      COLORS: ['#f2705f', '#6ea4ee', '#3fae9f', '#f0a04c', '#ab86ea', '#43bccb', '#ee80b0', '#c79d78'],
    },
  };
  let PAPER, INK, QUIET, CARD, WORDS, MIST, SUN, TREE, SHADE, DRUMS, COLORS;
  const wear = look => { ({ PAPER, INK, QUIET, CARD, WORDS, MIST, SUN, TREE, SHADE, DRUMS, COLORS } = LOOKS[look]); };
  const FONT = '"Gill Sans MT", "Gill Sans", "Trebuchet MS", sans-serif';

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length), count = stems.length;
    const head = headerSize(count + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };
    const span = duration <= 12 ? duration : clamp(barAt(midi.bars, 0).length * 4, 6, 12), speed = (w - 110) / span;
    const across = t => 55 + t * speed, scroll = t => clamp(across(t) - w / 2, 0, Math.max(0, 110 + duration * speed - w));

    // Every range has its own strip of the height, so no peak is ever hidden behind the range in front of it
    const centre = s => s.notes.reduce((sum, n) => sum + n.pitch, 0) / s.notes.length, back = [...stems].sort((a, b) => centre(b) - centre(a));
    const strip = Math.min(620, (view.h - (voice ? 590 : 345)) / (count || 1)), next = chance(3);
    const lines = stems.map(stem => {
      const i = back.indexOf(stem), top = view.h - 345 - strip * (count - i) + 130, bottom = top + strip * 0.78, valley = top + strip + Math.min(170, strip * 0.5);
      const pitches = stem.notes.map(n => n.pitch), low = pitches.reduce((a, b) => Math.min(a, b)), range = pitches.reduce((a, b) => Math.max(a, b)) - low;
      const heightOf = p => range ? bottom - (p - low) / range * (bottom - top) : (top + bottom) / 2;
      const peaks = onsets(stem.notes).flatMap(group => {          // a chord stands side by side, low to high
        const set = [...group].sort((a, b) => a.pitch - b.pitch), long = Math.max(...set.map(n => n.end - n.start)) * speed, wide = set.length > 1 ? clamp(long * 0.9, set.length * 40, set.length * 72) : clamp(long, 16, 90);
        return set.map((note, j) => { const y = heightOf(note.pitch), half = 20 + (valley - y) * 0.16; return { note, t: note.start, x: across(note.start) + wide * (j + 0.5) / set.length, y, left: half * lerp(0.75, 1.1, next()), right: half * lerp(0.75, 1.1, next()), name: noteName(note) }; });
      });
      const far = count > 1 ? 1 - i / (count - 1) : 0.3, color = COLORS[stem.tint];
      return { ...stem, i, top, valley, peaks, depth: 0.9 - 1.5 * far, color, paper: look === 'light' ? mix(color, MIST, 0.42 * far) : mix(mix(color, SHADE, 0.5 - 0.32 * far), MIST, 0.12), opens: stem.notes[0].start, board: boardOf(stem.notes) };
    });

    const kit = drumKit(drums), trees = [];
    for (let x = -560; x < w + 560; x += 46 + 40 * next()) { const kind = Math.floor(next() * 2.99); trees.push({ x, kind: ['Kick', 'Snare', 'Hat'][kind], tall: [180, 128, 84][kind] * lerp(0.85, 1.15, next()) }); }
    trees.sort((a, b) => b.tall - a.tall);

    const keys = [...lines, ...extraKeys(midi, voice, drums, COLORS, DRUMS)];
    const camera = planCamera({
      view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1],
      grow: [{ t: 0, box: [100, view.h - 500, w - 100, view.h - 60] }, ...lines.flatMap(l => l.peaks.map(p => { const x = p.x - scroll(p.t); return { t: p.t, box: [x - 120, p.y - 90, x + 120, p.y + 220] }; }))],
      targets: [...(voice ? [{ ...stayPut(voice)[0], at: t => t < voice.opens ? null : [across(t) - scroll(t), 320] }] : []), ...lines.map(line => {
        const groups = onsets(line.notes).map(g => ({ t: g[0].start, notes: new Set(g) })).map(({ t, notes }) => { const at = line.peaks.filter(p => notes.has(p.note)); return { t, x: at.reduce((s, p) => s + p.x, 0) / at.length, y: at.reduce((s, p) => s + p.y, 0) / at.length }; });
        return { part: line.part, notes: line.notes, at: t => { const p = groups[countUntil(groups, t, 't') - 1]; return p ? [p.x - scroll(t), p.y + 60] : null; } };
      })],
    });
    const grain = painted(w, h, c => { for (const [color, seed] of [['#000000', 2], ['#ffffff', 9]]) { c.fillStyle = c.createPattern(speckle(240, 900, color, 1, seed), 'repeat'); c.fillRect(0, 0, w, h); } });
    const glow = painted(310, 310, c => { const light = c.createRadialGradient(155, 155, 15, 155, 155, 155); light.addColorStop(0, SUN); light.addColorStop(1, SUN + '00'); c.fillStyle = light; c.fillRect(0, 0, 310, 310); });
    return { view, head, keys, lines: [...lines].sort((a, b) => a.i - b.i), trees, kit, sun: voice && { ...voice, color: COLORS[voice.tint] }, across, scroll, grain, glow, camera, beats: beatsOf(midi) };
  }

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view } = m, cam = cameraAt(m.camera, f.camera, t, m.beats), shift = m.scroll(t);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    const sky = g.createLinearGradient(0, view.y + 60, 0, view.y + view.h * 0.8);
    sky.addColorStop(0, PAPER); sky.addColorStop(1, MIST);
    g.fillStyle = sky; g.fillRect(0, view.y, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = g.lineJoin = 'round';

    // Near sheets slide further than far ones, when the camera moves and by themselves
    const drift = 15 * Math.sin(Math.PI * 2 * t * Math.max(1, Math.round(f.duration / 7)) / f.duration) - (cam.x - w / 2) * 0.1;
    const x = m.across(t) - shift, day = Math.sin(Math.PI * t / f.duration), y = m.sun ? 285 - 60 * day : 540 - 410 * day, voice = m.sun ? sung(m.sun, t) : { hit: 0, level: 0 }, size = 1 + 0.08 * voice.level + 0.1 * voice.hit;
    g.globalAlpha = 0.6; g.drawImage(m.glow, x - 620, y - 620, 1240, 1240); g.globalAlpha = 1;
    if (m.sun && t >= m.sun.opens) {
      const R = 112 * size, bars = voiceBars(f, m.sun, 15), spin = 0.12 * t;
      g.strokeStyle = m.sun.color;
      if (voice.ring < 1) { g.globalAlpha = (1 - voice.ring) ** 1.5; g.lineWidth = 10 * (1 - voice.ring) + 1; g.beginPath(); g.arc(x, y, R + 95 * easeOut(voice.ring), 0, 7); g.stroke(); g.globalAlpha = 1; }
      g.lineWidth = 11; g.beginPath();
      for (let i = 0; i < 30; i++) { const v = bars[i < 15 ? i : 29 - i], a = spin + i * Math.PI / 15, r = R + 16, out = r + 5 + 80 * v; g.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); g.lineTo(x + out * Math.cos(a), y + out * Math.sin(a)); }
      g.stroke();
    }
    g.fillStyle = mix(SUN, CARD, 0.35); g.beginPath(); g.arc(x, y, 105 * size, 0, 7); g.fill();

    const reach = (w / 2 + Math.abs(cam.turn) * h / 2) / cam.zoom + 70;      // only what is in the picture
    for (const line of m.lines) {
      g.save(); g.translate(drift * line.depth - shift, 0);
      range(g, line, t, shift + cam.x - reach, shift + cam.x + reach, shift + w - 130);
      g.restore();
    }
    g.save(); g.translate(drift * 1.5 - shift, 0);
    forest(g, m, t, shift, w);
    g.restore();
    g.restore();

    g.globalAlpha = 0.07;                                          // the grain of the paper
    g.drawImage(m.grain, 0, 0);
    g.globalAlpha = 1;
    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  function range(g, line, t, from, to, edge) {
    const { valley, i } = line, loud = line.energy ? line.energy(t) : 0;
    const up = line.peaks.slice(0, countUntil(line.peaks, t, 't')).filter(p => p.x > from - 200 && p.x < to + 200).map(p => {
      const { swell } = notePulse(p.note, t);                      // folds up with a snap, settles a little lower
      return { ...p, swell, high: (valley - p.y) * popIn((t - p.t) / 0.24 + 0.12) * (0.9 + 0.2 * Math.min(0.5, swell) + 0.06 * loud) };
    });
    const xs = [...up.map(p => p.x)];
    for (let x = Math.floor(from / 24) * 24; x <= to + 24; x += 24) xs.push(x);
    xs.sort((a, b) => a - b);
    const skyline = xs.map(x => {
      let y = valley - 20 * Math.sin(x * 0.011 + i * 2.1) - 13 * Math.sin(x * 0.029 + i);
      for (const p of up) { const k = 1 - (x < p.x ? (p.x - x) / p.left : (x - p.x) / p.right); if (k > 0) y = Math.min(y, valley - p.high * k); }
      return [x, y];
    });
    const fill = g.createLinearGradient(0, line.top - 40, 0, valley + 120);
    fill.addColorStop(0, line.paper); fill.addColorStop(1, mix(line.paper, MIST, 0.55));
    const sheet = () => { tracePath(g, skyline); g.lineTo(to, valley + 1800); g.lineTo(from, valley + 1800); g.closePath(); };

    g.save(); g.translate(26 - 14 * i, -26);                       // a paler second sheet behind it
    shadow(g, skyline, [[26, 0.11]]);
    sheet(); g.fillStyle = mix(line.paper, MIST, 0.5); g.fill();
    g.restore();
    shadow(g, skyline, [[40, 0.08], [17, 0.12]]);
    sheet(); g.fillStyle = fill; g.fill();
    g.strokeStyle = mix(line.paper, '#ffffff', 0.4); g.lineWidth = 3; tracePath(g, skyline); g.stroke();      // the cut edge catches the light

    const lit = up.filter(p => p.swell > 0.01).sort((a, b) => b.high - a.high);
    for (const p of lit) {
      const y = valley - p.high, shine = g.createLinearGradient(0, y, 0, valley);
      shine.addColorStop(0, mix(line.color, '#ffffff', 0.3)); shine.addColorStop(1, line.color + '00');
      g.globalAlpha = Math.min(1, p.swell * 2.2);
      g.fillStyle = shine; g.beginPath(); g.moveTo(p.x - p.left, valley); g.lineTo(p.x, y); g.lineTo(p.x + p.right, valley); g.closePath(); g.fill();
      g.strokeStyle = mix(line.color, '#ffffff', 0.65); g.lineWidth = 4; g.beginPath(); g.moveTo(p.x - p.left * 0.6, valley - p.high * 0.4); g.lineTo(p.x, y); g.lineTo(p.x + p.right * 0.6, valley - p.high * 0.4); g.stroke();
    }
    for (const p of lit) flag(g, p.x, valley - p.high, p.name, Math.min(1, p.swell * 2.4), line.color, t, p.x > edge);
    g.globalAlpha = 1;
  }

  function flag(g, x, y, name, k, color, t, left) {
    const wide = name.length > 2 ? 92 : 70, wave = 3 * Math.sin(t * 9 + x);
    g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = k;      // near the right edge it blows the other way
    g.strokeStyle = WORDS; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -74); g.stroke();
    g.fillStyle = CARD; g.strokeStyle = color; g.lineWidth = 4; if (left) g.translate(-wide - 2, 0);
    g.beginPath(); g.moveTo(2, -76); g.quadraticCurveTo(wide / 2, -80 - wave, wide, -74 + wave); g.lineTo(wide, -30 + wave); g.quadraticCurveTo(wide / 2, -36 - wave, 2, -32); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = WORDS; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, wide / 2 + 1, -53);
    g.restore();
  }

  function shadow(g, points, layers) {                                     // soft, cast on the sheet behind
    g.strokeStyle = SHADE;
    for (const [wide, dark] of layers) { g.globalAlpha = dark; g.lineWidth = wide; tracePath(g, points); g.stroke(); }
    g.globalAlpha = 1;
  }

  function forest(g, { trees, kit, view }, t, shift, w) {
    const ground = view.h - 110, jump = Object.fromEntries(kit.map(d => [d.name, struck(d.hits, t, 8)]));
    for (const tree of trees) {
      const hit = jump[tree.kind] || 0, far = { Kick: 0.3, Snare: 0.15, Hat: 0 }[tree.kind], high = tree.tall * (1 + 0.3 * hit), y = ground + 26 - 14 * Math.sin(tree.x * 0.007);
      g.fillStyle = mix(mix(TREE, MIST, far), DRUMS, hit * 1.3);
      g.beginPath(); g.moveTo(shift + tree.x, y - high);           // three tiers, cut with one snip each
      for (const side of [1, -1]) for (const k of side > 0 ? [0.36, 0.68, 1] : [1, 0.68, 0.36]) {
        const out = tree.tall * 0.25 * k + 5, at = y - high * (1 - k);
        if (side > 0) { g.lineTo(shift + tree.x + out, at); if (k < 1) g.lineTo(shift + tree.x + out * 0.5, at); }
        else { if (k < 1) g.lineTo(shift + tree.x - out * 0.5, at); g.lineTo(shift + tree.x - out, at); }
      }
      g.closePath(); g.fill();
    }
    g.fillStyle = TREE; g.beginPath();
    for (let x = -600; x <= w + 600; x += 30) g.lineTo(shift + x, ground + 14 - 14 * Math.sin(x * 0.007));
    g.lineTo(shift + w + 600, ground + 1500); g.lineTo(shift - 600, ground + 1500); g.closePath(); g.fill();
  }

  SCENES.push({ id: 'mountains', name: 'Paper mountains', starts: 'dark', prepare, draw });
})();
