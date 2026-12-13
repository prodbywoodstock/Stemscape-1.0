// CATS AND YARN: every stem is a cat with its own rug, and it plays with yarn.
// A note is a ball of yarn. The cat bats it onto the rug exactly on the note, and it rolls out as much yarn as the note is
// long: long notes are big balls, and a ball shrinks as it unrolls, until only the yarn is left. Further up the rug is
// higher, and a chord is several balls side by side. Cats run back and forth, two bars or so each way, and jump over the
// yarn to turn around, so everything stays in the picture and the loop has no seam. Low stems are big cats in front. A cat
// with nothing to play curls up and sleeps. Drums are a kitten in a box (kick), a food bowl (snare) and a bell (hats).
// Vocals are a cat at a microphone that opens its mouth for every word.
// The light from the window crosses the floor once per song.

(() => {
  const LOOKS = {
    light: {                                                       // a sunny afternoon
      PAPER: '#f1e2cb', INK: '#3a2c28', QUIET: '#6f584a', CARD: '#fffaf0', SEAM: '#dcc6a6', RUG: '#fff6e6', SUN: '#fff8dc', SHADE: '#5a3c28', DRUMS: '#a0622a', BOX: '#cf9a5e', STEEL: '#9db0b8', BELL: '#e2a92c',
      EYE: '#f7d774', PUPIL: '#2a2024', NOSE: '#e58a86',
      COLORS: ['#d23f4a', '#2c72c4', '#1f8a64', '#d06a12', '#8350b8', '#128894', '#c84688', '#8a6238'],
      COATS: [['#8d99a8', '#66727f', '#eef1f2'], ['#eb9c50', '#c8702c', '#fff0d8'], ['#42404c', '#2c2b35', '#fbf6ee'], ['#ecdcc0', '#6f5344', '#f8efe0'], ['#a88262', '#735239', '#f3e3cd'], ['#faf4ea', '#dd9d5c', '#ffffff'], ['#b9a9b4', '#8f7f8d', '#f3ecf0'], ['#7a5646', '#553a30', '#ecd9c6']],
    },
    dark: {                                                        // the same room by moonlight
      PAPER: '#1b1c31', INK: '#f4eee6', QUIET: '#a7a3bf', CARD: '#fff6e4', SEAM: '#262843', RUG: '#2b2d4b', SUN: '#8ea6e8', SHADE: '#080814', DRUMS: '#e0b07a', BOX: '#8d6a50', STEEL: '#7d8cab', BELL: '#e8bb55',
      EYE: '#ffe07a', PUPIL: '#1a1524', NOSE: '#e48f94',
      COLORS: ['#ff7480', '#6faaff', '#54d6a0', '#ffa657', '#c49bfa', '#4ed0da', '#ff94c8', '#d6ae80'],
      COATS: [['#8f9bb4', '#65708c', '#dfe5f2'], ['#e2985a', '#b56c38', '#fbe4c8'], ['#5a5a78', '#41415c', '#ece8f0'], ['#dacbb8', '#705a58', '#efe6dc'], ['#a08272', '#6e5450', '#e8d8ca'], ['#e9e4ea', '#cf975f', '#fbf8fb'], ['#ab9fb8', '#80748f', '#eae4f0'], ['#8a685e', '#5f4542', '#e6d2c6']],
    },
  };
  let PAPER, INK, QUIET, CARD, SEAM, RUG, SUN, SHADE, DRUMS, BOX, STEEL, BELL, EYE, PUPIL, NOSE, COLORS, COATS;
  const wear = look => { ({ PAPER, INK, QUIET, CARD, SEAM, RUG, SUN, SHADE, DRUMS, BOX, STEEL, BELL, EYE, PUPIL, NOSE, COLORS, COATS } = LOOKS[look]); };
  const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", sans-serif';
  const KINDS = ['stripes', 'stripes', 'tuxedo', 'points', 'stripes', 'patches', 'plain', 'plain'];
  const NAP = 2.4;                                                // a rest worth a nap, in seconds

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length), count = stems.length;
    const head = headerSize(count + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };
    const passes = Math.max(2, Math.round(duration / clamp(barAt(midi.bars, 0).length * 2, 2.6, 4.4) / 2) * 2), pass = duration / passes;

    const centre = s => s.notes.reduce((sum, n) => sum + n.pitch, 0) / s.notes.length, order = [...stems].sort((a, b) => centre(b) - centre(a));
    const shelf = voice ? 245 : drums.length ? 190 : 20, gap = count > 4 ? 16 : 26, room = view.h - 105 - shelf, tall = Math.min(520, (room - gap * (count - 1)) / (count || 1));
    const first = 105 + (room - tall * count - gap * (count - 1)) / 2;
    const lines = stems.map(stem => {
      const i = order.indexOf(stem), top = first + i * (tall + gap), size = clamp(tall * 0.2, 26, 84) * (count > 1 ? lerp(0.86, 1.1, i / (count - 1)) : 1), big = clamp(tall / 420, 0.5, 1.1);
      const pitches = [...new Set(stem.notes.map(n => n.pitch))].sort((a, b) => a - b), span = pitches[pitches.length - 1] - pitches[0];
      const high = top + 52 * big + 16, low = top + tall - 62 * big, row = p => span ? low - (p - pitches[0]) / span * (low - high) : (high + low) / 2 + size * 0.4;
      // Where the yarn is at any moment: across and back, with soft turns and a little apart on the way back
      const turned = i % 2, edge = Math.max(205, size * 2.9), lap = t => t / pass + turned;
      const across = t => lerp(edge, w - edge, 0.5 + 0.5 * Math.asin(0.985 * Math.sin(Math.PI * (lap(t) - 0.5))) / Math.asin(0.985)), apart = t => 8 * big * Math.cos(Math.PI * (lap(t) - 0.5));
      const balls = stem.notes.map((note, n) => {
        const long = Math.max(note.end, note.start + 0.12) - note.start, begin = across(note.start), y = row(note.pitch), points = [], steps = Math.max(2, Math.ceil(long / 0.03));
        for (let k = 0; k <= steps; k++) { const t = note.start + long * k / steps, x = across(t); points.push([x, y + apart(t) + 6.5 * big * Math.sin((x - begin) * 0.085) * (n % 2 ? 1 : -1)]); }
        return { note, t: note.start, long, y, points, name: noteName(note), size: big * clamp(33 + 18 * Math.sqrt(long), 37, 58), spin: n * 1.7, curl: n % 2 ? 1 : -1 };
      });
      const groups = onsets(stem.notes).map(g => ({ t: g[0].start, end: Math.max(...g.map(n => n.end)), y: g.reduce((s, n) => s + row(n.pitch), 0) / g.length }));
      const naps = [];                                            // rests long enough to lie down
      let busy = -Infinity;
      for (const g of groups) { if (g.t - Math.max(0, busy) > NAP) naps.push({ from: busy + 0.35, to: g.t - 0.12 }); busy = Math.max(busy, g.end); }
      if (duration - busy > NAP) naps.push({ from: busy + 0.35, to: Infinity });
      return { ...stem, i, top, tall, big, size, rows: pitches.map(row), pass, lap, across, apart, balls, groups, naps, color: COLORS[stem.tint], coat: COATS[stem.tint], kind: KINDS[stem.tint], opens: stem.notes[0].start, board: boardOf(stem.notes) };
    });

    const kit = drumKit(drums), slot = i => w / 2 + (i - (kit.length - !voice) / 2) * (voice ? 245 : 290);      // the singer, then the toys
    const toys = kit.map((d, i) => ({ ...d, x: slot(i + !!voice) + (voice ? 22 : 0) }));
    const singer = voice && { ...voice, color: COLORS[voice.tint], coat: COATS[voice.tint], kind: KINDS[voice.tint], x: slot(0) - (kit.length ? 12 : 0) };
    const keys = [...lines, ...extraKeys(midi, voice, drums, COLORS, DRUMS)];
    const camera = planCamera({
      view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1],
      grow: [...lines.map(l => ({ t: l.opens, box: [70, l.top, w - 70, l.top + l.tall] })), ...toys.map(d => ({ t: d.opens, box: [d.x - 170, view.h - 300, d.x + 170, view.h] })), ...(singer ? [{ t: singer.opens, box: [singer.x - 170, view.h - 300, singer.x + 170, view.h] }] : []), { t: 0, box: [300, view.h / 2 - 200, w - 300, view.h / 2 + 200] }],
      targets: [...lines.map(line => ({ part: line.part, notes: line.notes, at: t => t < line.opens ? null : [line.across(t), standing(line, t) - line.size * 0.7] })), ...stayPut(voice, singer?.x, view.h - 170)],
    });
    const keep = clamp(Math.round(36 / (stems.reduce((sum, s) => sum + s.notes.length, 0) / passes + 0.1)), 1, 4);      // passes of yarn left lying: fewer in a busy song
    return { view, head, keys, lines: [...lines].sort((a, b) => a.i - b.i), toys, singer, pass, keep: passes > 4 ? keep : Infinity, camera, beats: beatsOf(midi) };
  }

  // ---------- where a cat is ----------

  // The height of the chord or note it plays, moving on just before the next one
  function standing({ groups }, t) {
    const i = countUntil(groups, t, 't'), last = groups[i - 1], next = groups[i];
    if (!last || !next) return (last || next).y;
    return lerp(last.y, next.y, easeInOut(1 - (next.t - t) / Math.min(0.26, (next.t - last.t) * 0.8)));
  }

  // Running behind the yarn. At each end it jumps over to the other side and lands as the yarn turns around.
  function running(line, t) {
    const at = line.lap(t), near = Math.round(at), since = (at - near) * line.pass + 0.3, k = clamp(since / 0.36, 0, 1), before = near % 2 ? 1 : -1;
    const way = (Math.floor(at) % 2 + 2) % 2 ? -1 : 1, side = k > 0 && k < 1 ? before * (1 - 2 * easeInOut(k)) : way;
    return { x: line.across(t) - side * line.size * 1.75, way: k > 0 && k < 1 ? (k < 0.5 ? before : -before) : way, jump: k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0 };
  }

  function catAt(line, t) {
    const y = standing(line, t) + line.size * 0.35, nap = line.naps.find(n => t >= n.from && t < n.to);
    if (!nap) return { ...running(line, t), y, rest: 0 };
    const down = nap.from > 0 ? running(line, nap.from) : running(line, nap.to), up = nap.to < Infinity ? running(line, nap.to) : down, home = line.top + line.tall - line.size * 0.55;
    const k = nap.to < Infinity ? easeInOut((t - nap.to + 0.75) / 0.75) : 0, far = up.x - down.x, settle = clamp((t - nap.from) / 0.5, 0, 1) * (1 - clamp(k * 3, 0, 1));
    const x = clamp(down.x, 170, 910);
    return { x: lerp(lerp(down.x, x, settle || +(k > 0)), up.x, k), y: lerp(lerp(y, home, settle || +(k > 0)), y, k), way: k > 0 && Math.abs(far) > 20 ? (k > 0.9 ? up.way : Math.sign(far)) : down.way, jump: 0, rest: settle };
  }

  // ---------- one frame ----------

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view } = m, cam = cameraAt(m.camera, f.camera, t, m.beats);
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = g.lineJoin = 'round';

    floor(g, w);
    for (const line of m.lines) rug(g, line, w);
    if (!m.lines.length && !m.singer) rug(g, { top: view.h / 2 - 330, tall: 520, color: DRUMS, rows: [] }, w);
    daylight(g, w, view, t / f.duration);
    for (const d of m.toys) toy(g, d, view.h - 34, t);
    if (m.singer) sing(g, m.singer, view.h - 34, f);
    if (!m.lines.length && !m.singer) drawCat(g, { coat: COATS[0], kind: KINDS[0], color: DRUMS, s: 125, x: w / 2, y: view.h / 2 + 60, way: 1, rest: 1, t });

    for (const line of m.lines) {
      const cat = catAt(line, t), live = [];
      for (const b of line.balls.slice(0, countUntil(line.balls, t + 0.17, 't'))) {
        const left = clamp(1 + (m.keep - (t - b.t) / m.pass) * 2.5, 0, 1);      // long songs: old yarn is tidied away
        if (left > 0 && t >= b.t) yarn(g, line, b, t, left);
        if (t < b.t + b.long + 0.2) live.push(b);
      }
      const act = () => {
        const i = countUntil(line.groups, t, 't'), last = line.groups[i - 1], next = line.groups[i];
        const wind = next ? clamp((t - next.t + 0.13) / 0.13, 0, 1) : 0, hit = last ? Math.exp(-(t - last.t) * 8) : 0, push = last && t < last.end ? 0.45 : 0;
        drawCat(g, { coat: line.coat, kind: line.kind, color: line.color, s: line.size, ...cat, bat: Math.max(hit, push, wind * 0.7), lift: wind, t: t + line.i * 1.3 });
      };
      if (cat.jump < 0.05) act();
      for (const b of live) ball(g, line, b, t, cat);
      if (cat.jump >= 0.05) act();
    }
    g.restore();
    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  function floor(g, w) {                                           // floorboards
    g.strokeStyle = SEAM; g.lineWidth = 4; g.beginPath();
    for (let y = -900, i = 0; y < 2500; y += 118, i++) {
      g.moveTo(-900, y); g.lineTo(w + 900, y);
      for (let x = -900 + (i * 437) % 760; x < w + 900; x += 760) { g.moveTo(x, y); g.lineTo(x, y + 118); }
    }
    g.stroke();
  }

  function rug(g, { top, tall, color, rows }, w) {
    const base = mix(RUG, color, 0.13), x = 46, wide = w - 92;
    g.strokeStyle = mix(RUG, color, 0.4); g.lineWidth = 5; g.beginPath();      // the fringe
    for (let y = top + 12; y <= top + tall - 10; y += 15) { g.moveTo(x, y); g.lineTo(x - 22, y + 3); g.moveTo(x + wide, y); g.lineTo(x + wide + 22, y + 3); }
    g.stroke();
    g.fillStyle = SHADE; g.globalAlpha = 0.13; g.beginPath(); g.roundRect(x - 3, top + 7, wide + 6, tall + 4, 16); g.fill(); g.globalAlpha = 1;
    g.fillStyle = base; g.beginPath(); g.roundRect(x, top, wide, tall, 12); g.fill();
    g.strokeStyle = mix(RUG, color, 0.34); g.lineWidth = 7; g.beginPath(); g.roundRect(x + 17, top + 15, wide - 34, tall - 30, 6); g.stroke();
    g.strokeStyle = mix(RUG, color, 0.25); g.lineWidth = 3; g.setLineDash([3, 13]); g.beginPath();      // a stitched line for every pitch
    for (const y of rows) { g.moveTo(x + 40, y); g.lineTo(x + wide - 40, y); }
    g.stroke(); g.setLineDash([]);
  }

  function daylight(g, w, view, day) {                             // four panes of light
    const x = lerp(-120, w - 420, day), y = view.h * 0.2;
    g.fillStyle = SUN; g.globalAlpha = 0.16; g.beginPath();
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const left = x + a * 275 - b * 130, top = y + b * 375;
      g.moveTo(left, top); g.lineTo(left + 255, top); g.lineTo(left + 133, top + 352); g.lineTo(left - 122, top + 352); g.closePath();
    }
    g.fill(); g.globalAlpha = 1;
  }

  // ---------- yarn ----------

  function yarn(g, line, b, t, left) {
    const k = clamp((t - b.t) / b.long, 0, 1), done = t - b.t - b.long, n = k * (b.points.length - 1), whole = Math.floor(n), points = b.points.slice(0, whole + 1);
    const [p, q] = [b.points[whole], b.points[Math.min(whole + 1, b.points.length - 1)]], tip = [lerp(p[0], q[0], n - whole), lerp(p[1], q[1], n - whole)];
    points.push(tip);
    if (done > 0) {                                                // the loose end curls up
      const way = Math.sign(tip[0] - b.points[Math.max(0, b.points.length - 3)][0]) || 1, turn = 6.6 * easeOut(done / 0.3), r = 15 * line.big;
      for (let a = 0.4; a <= turn; a += 0.4) points.push([tip[0] + way * r * Math.sin(a), tip[1] + b.curl * r * (1 - Math.cos(a)) * (1 - a * 0.07)]);
    }
    const thick = line.big * (5 + 4 * b.note.vel), fresh = clamp(1 - done / 0.5, 0, 1), color = mix(mix(line.color, mix(RUG, line.color, 0.13), 0.24), line.color, fresh);
    g.globalAlpha = 0.16 * left; g.strokeStyle = SHADE; g.lineWidth = thick + 2; g.save(); g.translate(3, 6); tracePath(g, points); g.stroke(); g.restore();
    g.globalAlpha = left; g.strokeStyle = color; g.lineWidth = thick * (1 + 0.25 * fresh); tracePath(g, points); g.stroke();
    g.strokeStyle = mix(color, CARD, 0.42); g.lineWidth = thick * 0.3; g.setLineDash([thick * 0.5, thick * 1.3]); tracePath(g, points); g.stroke(); g.setLineDash([]);      // its twist
    g.globalAlpha = 1;
  }

  function ball(g, line, b, t, cat) {
    const since = t - b.t, { swell, ring, on } = notePulse(b.note, t);
    let x, y, r = b.size, air = 0;
    if (since < 0) {                                               // from the paw to its row, landing on the note
      const k = 1 + since / 0.17, [tx, ty] = b.points[0];
      x = lerp(cat.x + cat.way * line.size * 1.3, tx, k); y = lerp(cat.y - line.size * 0.6, ty, k); air = 4 * k * (1 - k) * line.size * 0.5; r *= 0.45 + 0.55 * k;
    } else {
      const k = clamp(since / b.long, 0, 1), n = k * (b.points.length - 1), i = Math.floor(n), p = b.points[i], q = b.points[Math.min(i + 1, b.points.length - 1)];
      x = lerp(p[0], q[0], n - i); y = lerp(p[1], q[1], n - i);
      r = Math.max(34 * line.big, b.size * Math.sqrt(1 - 0.75 * k)) * (1 + 0.3 * Math.exp(-since * 9) + (line.energy ? 0.14 * line.energy(t) : 0));
      r *= 1 - easeInOut(clamp((since - b.long) / 0.2, 0, 1));
    }
    if (r < 1) return;
    if (ring < 1 && since >= 0) { g.globalAlpha = 0.5 * (1 - ring); g.strokeStyle = line.color; g.lineWidth = 5 * line.big; g.beginPath(); g.arc(x, y, r + 34 * line.big * easeOut(ring), 0, 7); g.stroke(); }
    g.globalAlpha = 0.2; g.fillStyle = SHADE; g.beginPath(); g.ellipse(x + 3, y + r * 0.82, r * (1 - air * 0.003), r * 0.3, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    y -= air;
    const squash = since >= 0 ? 0.2 * Math.exp(-since * 16) : 0;
    g.save(); g.translate(x, y + r * squash); g.scale(1 + squash, 1 - squash);
    g.fillStyle = line.color; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.rotate(x / (b.size * 0.8) + b.spin);                         // the windings turn as it rolls
    for (const [a, color] of [[0, mix(line.color, SHADE, 0.28)], [2.1, mix(line.color, CARD, 0.35)], [4.2, mix(line.color, SHADE, 0.28)]]) {
      g.strokeStyle = color; g.lineWidth = r * 0.07; g.beginPath();
      for (const bow of [0.35, 0.62, 0.89]) { const c = Math.acos(bow * 0.95) * 0.9; g.moveTo(r * 0.93 * Math.cos(a - c), r * 0.93 * Math.sin(a - c)); g.quadraticCurveTo(r * (bow * 1.3 - 0.25) * Math.cos(a), r * (bow * 1.3 - 0.25) * Math.sin(a), r * 0.93 * Math.cos(a + c), r * 0.93 * Math.sin(a + c)); }
      g.stroke();
    }
    g.restore();
    const tag = Math.max(r * 0.6, Math.min(r, 20 * line.big));
    if (tag < 10) return;
    g.fillStyle = CARD; g.beginPath(); g.arc(x, y, tag, 0, 7); g.fill();
    g.fillStyle = PUPIL; g.font = `700 ${tag * (b.name.length > 2 ? 0.72 : 1.08)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.name, x, y + tag * 0.07);
  }

  // ---------- the cats: drawn facing right, feet at y = 0, about 2 units tall ----------

  function drawCat(g, { coat, kind, color, s, x, y, way, jump = 0, rest = 0, bat = 0, lift = 0, t }) {
    const [fur, dark, pale] = coat, points = kind === 'points', socks = kind === 'plain' ? fur : points ? dark : pale, asleep = rest > 0.55;
    g.globalAlpha = 0.2; g.fillStyle = SHADE; g.beginPath(); g.ellipse(x, y, s * (1.25 - 0.4 * jump), s * 0.2, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const squash = 1 - 0.3 * Math.sin(Math.PI * clamp((rest - 0.1) / 0.9, 0, 1));
    g.save(); g.translate(x, y - jump * s * 1.05); g.scale(way * s, s * squash); g.rotate(-0.16 * jump * 1);
    if (asleep) curled(g, coat, kind, t);
    else {
      const step = x / s * 2.5, blink = (t + 0.4) % 3.7 < 0.13;
      const leg = (hip, phase, shade, front) => {
        const swing = Math.sin(step * way + phase), up = Math.max(0, Math.cos(step * way + phase)) * 0.2;
        const fx = lerp(hip + 0.3 * swing, hip + (front ? 0.62 : -0.62), jump), fy = lerp(-0.1 - up, -0.28, jump);
        limb(g, hip, -0.72, hip + (fx - hip) * 0.3 + (front ? 0.04 : -0.1), -0.42, fx, fy, shade, socks, 0.25);
      };
      leg(0.42, Math.PI, mix(fur, dark, 0.65), true); leg(-0.56, 0, mix(fur, dark, 0.65), false);
      const wag = Math.sin(t * 3.4) * 0.16;                        // the tail
      g.strokeStyle = points ? dark : fur; g.lineWidth = 0.2; g.beginPath(); g.moveTo(-0.82, -0.92); g.bezierCurveTo(-1.3, -0.95, -1.5 - wag, -1.35, -1.28 + wag, -1.85 + jump * 0.5); g.stroke();
      if (kind !== 'plain') { g.strokeStyle = kind === 'tuxedo' ? pale : dark; g.beginPath(); g.moveTo(-1.36 + wag * 0.6, -1.6 + jump * 0.3); g.quadraticCurveTo(-1.36 + wag, -1.72 + jump * 0.4, -1.28 + wag, -1.85 + jump * 0.5); g.stroke(); }

      g.fillStyle = fur; g.beginPath(); g.moveTo(-0.95, -0.82);      // the body
      g.bezierCurveTo(-1, -1.3, -0.45, -1.28, -0.05, -1.2); g.bezierCurveTo(0.3, -1.14, 0.85, -1.4, 0.84, -0.85); g.bezierCurveTo(0.8, -0.42, 0.35, -0.46, 0, -0.48); g.bezierCurveTo(-0.45, -0.44, -0.92, -0.4, -0.95, -0.82); g.fill();
      if (kind === 'tuxedo' || kind === 'stripes') { g.fillStyle = pale; g.beginPath(); g.ellipse(0.62, -0.78, 0.2, 0.28, -0.3, 0, 7); g.fill(); }
      if (kind === 'patches') { g.fillStyle = dark; g.beginPath(); g.ellipse(-0.45, -1, 0.3, 0.2, 0.2, 0, 7); g.fill(); }
      if (kind === 'stripes') { g.strokeStyle = dark; g.lineWidth = 0.095; g.beginPath(); for (const sx of [-0.68, -0.4, -0.12]) { g.moveTo(sx, -1.17); g.quadraticCurveTo(sx + 0.07, -1, sx - 0.02, -0.83); } g.stroke(); }

      leg(-0.66, Math.PI, fur, false);
      const reach = Math.max(bat, lift * 0.5);                     // the near front paw bats the yarn
      if (reach > 0.12 && jump < 0.2) { const fx = 0.5 + 0.85 * reach, fy = -0.12 - 0.75 * Math.sin(Math.PI * clamp(reach, 0, 1) * 0.75) - 0.25 * lift * (1 - bat); limb(g, 0.5, -0.74, 0.62 + 0.25 * reach, -0.5 - 0.25 * reach, fx, fy, fur, socks, 0.26); }
      else leg(0.52, 0, fur, true);

      g.strokeStyle = color; g.lineWidth = 0.14; g.beginPath(); g.moveTo(0.5, -1.02); g.quadraticCurveTo(0.74, -0.84, 1.02, -0.98); g.stroke();      // its collar has the yarn's colour
      g.fillStyle = BELL; g.beginPath(); g.arc(0.8, -0.84, 0.085, 0, 7); g.fill();
      g.save(); g.translate(0.8 + 0.06 * bat, -1.4 + 0.035 * Math.sin(step * way * 2) + 0.05 * bat); g.rotate(0.1 * bat - 0.06 * lift + 0.12 * jump);
      face(g, coat, kind, blink ? 'shut' : 'open', way);
      g.restore();
    }
    g.restore();
    if (asleep) {                                                  // z z z
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const o of [0, 0.5]) { const k = (t * 0.45 + o) % 1; g.globalAlpha = 0.75 * Math.sin(Math.PI * k) * clamp((rest - 0.55) / 0.4, 0, 1); g.font = `700 ${s * (0.3 + 0.25 * k)}px ${FONT}`; g.fillText('z', x + way * s * (1 + 0.5 * k), y - s * (1.15 + 1 * k)); }
      g.globalAlpha = 1;
    }
  }

  function limb(g, x0, y0, x1, y1, x2, y2, fur, sock, wide) {
    g.strokeStyle = fur; g.lineWidth = wide; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke();
    g.strokeStyle = sock; g.beginPath(); g.moveTo(lerp(x1, x2, 0.9), lerp(y1, y2, 0.9)); g.lineTo(x2 + 0.05, y2); g.stroke();
  }

  function face(g, [fur, dark, pale], kind, eyes, way) {
    const points = kind === 'points', mask = points ? dark : pale;
    for (const [ear, inner] of [[[-0.5, -0.12, -0.5, -0.74, -0.06, -0.4], [-0.4, -0.3, -0.42, -0.6, -0.2, -0.42]], [[0.5, -0.12, 0.5, -0.74, 0.06, -0.4], [0.4, -0.3, 0.42, -0.6, 0.2, -0.42]]]) {
      for (const [p, color] of [[ear, points || kind === 'patches' && ear[0] < 0 ? dark : fur], [inner, NOSE]]) { g.fillStyle = g.strokeStyle = color; g.lineWidth = color === NOSE ? 0.02 : 0.09; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.closePath(); g.fill(); g.stroke(); }
    }
    g.fillStyle = fur; g.beginPath(); g.ellipse(0, 0, 0.59, 0.49, 0, 0, 7); g.fill();
    if (kind === 'patches') { g.save(); g.clip(); g.fillStyle = dark; g.beginPath(); g.ellipse(-0.36, -0.22, 0.34, 0.32, 0.3, 0, 7); g.fill(); g.restore(); }
    if (kind === 'stripes') { g.strokeStyle = dark; g.lineWidth = 0.065; g.beginPath(); for (const sx of [-0.14, 0, 0.14]) { g.moveTo(sx, -0.43); g.lineTo(sx * 0.8, -0.27); } for (const side of [-1, 1]) { g.moveTo(side * 0.54, 0.02); g.lineTo(side * 0.42, 0.05); } g.stroke(); }
    g.fillStyle = mask; g.beginPath(); g.ellipse(0.08, 0.19, points ? 0.3 : 0.25, points ? 0.24 : 0.17, 0, 0, 7); g.fill();
    for (const ex of [-0.17, 0.31]) {
      if (eyes === 'shut') { g.strokeStyle = kind === 'tuxedo' ? pale : PUPIL; g.lineWidth = 0.05; g.beginPath(); g.arc(ex, -0.07, 0.1, 0.35, Math.PI - 0.35); g.stroke(); continue; }
      g.fillStyle = EYE; g.beginPath(); g.ellipse(ex, -0.05, 0.125, 0.145, 0, 0, 7); g.fill();
      g.fillStyle = PUPIL; g.beginPath(); g.ellipse(ex + 0.03, -0.03, 0.085, 0.115, 0, 0, 7); g.fill();
      g.fillStyle = CARD; g.beginPath(); g.arc(ex + 0.03 - 0.03 * way, -0.08, 0.034, 0, 7); g.fill();
    }
    g.fillStyle = NOSE; g.beginPath(); g.moveTo(0.02, 0.1); g.lineTo(0.15, 0.1); g.lineTo(0.085, 0.17); g.closePath(); g.fill();
    g.strokeStyle = points ? pale : PUPIL; g.lineWidth = 0.028; g.beginPath(); g.moveTo(-0.01, 0.23); g.quadraticCurveTo(0.05, 0.28, 0.085, 0.19); g.quadraticCurveTo(0.12, 0.28, 0.18, 0.23); g.stroke();
    g.strokeStyle = kind === 'plain' || kind === 'tuxedo' ? pale : dark; g.lineWidth = 0.018; g.beginPath();
    for (const side of [-1, 1]) for (const d of [-0.06, 0.03]) { g.moveTo(0.08 + side * 0.28, 0.17 + d * 0.4); g.lineTo(0.08 + side * 0.68, 0.14 + d * 1.6); }
    g.stroke();
  }

  function curled(g, coat, kind, t) {
    const [fur, dark, pale] = coat, breath = 1 + 0.03 * Math.sin(t * 2.2);
    g.fillStyle = fur; g.beginPath(); g.ellipse(-0.1, -0.46 * breath, 1.02, 0.5 * breath, 0, 0, 7); g.fill();
    if (kind === 'stripes') { g.strokeStyle = dark; g.lineWidth = 0.095; g.beginPath(); for (const sx of [-0.62, -0.34, -0.06]) { g.moveTo(sx, -0.9 * breath + Math.abs(sx + 0.1) * 0.18); g.quadraticCurveTo(sx + 0.07, -0.7, sx, -0.55); } g.stroke(); }
    if (kind === 'patches') { g.fillStyle = dark; g.beginPath(); g.ellipse(-0.45, -0.68, 0.3, 0.2, -0.3, 0, 7); g.fill(); }
    g.save(); g.translate(0.6, -0.44); g.rotate(0.12); g.scale(0.92, 0.92); face(g, coat, kind, 'shut', 1); g.restore();
    g.strokeStyle = kind === 'points' ? dark : mix(fur, dark, 0.3); g.lineWidth = 0.2; g.beginPath(); g.moveTo(-1.02, -0.4); g.bezierCurveTo(-1.05, -0.02, -0.5, -0.08, 0.2, -0.08); g.stroke();      // the tail around it
  }

  // ---------- vocals: a sitting cat with a microphone ----------

  function sing(g, c, ground, f) {
    const { t } = f, { hit, level, on } = sung(c, t), [fur, dark, pale] = c.coat, s = 92, loud = Math.max(level * 0.85, hit);
    g.globalAlpha = 0.2; g.fillStyle = SHADE; g.beginPath(); g.ellipse(c.x + 14, ground, s * 1.15, s * 0.16, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    soundWaves(g, c, t, { x: c.x + 24, y: ground - s * 1.45, angle: -0.35, size: 165, color: c.color, wide: 0.5 });
    soundWaves(g, c, t, { x: c.x - 16, y: ground - s * 1.45, angle: Math.PI + 0.35, size: 130, color: c.color, wide: 0.5 });
    g.save(); g.translate(c.x, ground); g.scale(s, s * (1 + 0.05 * hit));
    g.strokeStyle = c.kind === 'points' ? dark : fur; g.lineWidth = 0.2; g.beginPath(); g.moveTo(-0.4, -0.12); g.bezierCurveTo(-1, 0, -1.15, -0.5, -0.9 - 0.12 * Math.sin(t * 3), -0.85); g.stroke();
    g.fillStyle = fur; g.beginPath(); g.moveTo(-0.62, -0.02); g.bezierCurveTo(-0.8, -0.65, -0.42, -0.95, -0.34, -1.3); g.lineTo(0.34, -1.3); g.bezierCurveTo(0.42, -0.95, 0.8, -0.65, 0.62, -0.02); g.closePath(); g.fill();
    g.fillStyle = c.kind === 'points' ? mix(fur, '#ffffff', 0.35) : pale; g.beginPath(); g.ellipse(0, -0.62, 0.27, 0.42, 0, 0, 7); g.fill();
    for (const x of [-0.22, 0.22]) { g.fillStyle = c.kind === 'points' ? dark : pale; g.beginPath(); g.ellipse(x, -0.06, 0.19, 0.1, 0, 0, 7); g.fill(); }
    g.strokeStyle = c.color; g.lineWidth = 0.15; g.beginPath(); g.moveTo(-0.36, -1.08); g.quadraticCurveTo(0, -0.9, 0.36, -1.08); g.stroke();
    g.save(); g.translate(0, -1.47 - 0.07 * loud); g.rotate(0.04 * Math.sin(t * 2.6) - 0.07 * hit);
    face(g, c.coat, c.kind, on && loud > 0.3 ? 'shut' : 'open', 1);
    if (on) for (const [color, y, rx, ry] of [[PUPIL, 0.27 + 0.05 * loud, 0.09 + 0.08 * loud, 0.05 + 0.17 * loud], [NOSE, 0.31 + 0.15 * loud, 0.06 + 0.05 * loud, 0.02 + 0.07 * loud]]) { g.fillStyle = color; g.beginPath(); g.ellipse(0.085, y, rx, ry, 0, 0, 7); g.fill(); }
    g.restore();
    g.strokeStyle = STEEL; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0.98, 0); g.lineTo(0.98, -1.02); g.lineTo(0.64, -1.14); g.moveTo(0.78, 0); g.lineTo(1.18, 0); g.stroke();      // the microphone
    g.fillStyle = mix(STEEL, PUPIL, 0.5); g.beginPath(); g.arc(0.56, -1.16, 0.13, 0, 7); g.fill();
    g.restore();
  }

  // ---------- drums ----------

  function toy(g, d, ground, t) {
    const hit = struck(d.hits, t, d.name === 'Kick' ? 7 : 9), { x } = d;
    g.globalAlpha = 0.2; g.fillStyle = SHADE; g.beginPath(); g.ellipse(x, ground, 92, 13, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    if (d.name === 'Kick') {                                       // a kitten pops out of its box
      g.save(); g.translate(x, ground - 74 - 66 * hit); g.scale(74, 74); face(g, COATS[5], KINDS[5], 'open', 1); g.restore();
      g.fillStyle = mix(BOX, SHADE, 0.18); for (const side of [-1, 1]) { g.beginPath(); g.moveTo(x + side * 82, ground - 76); g.lineTo(x + side * (116 + 14 * hit), ground - 62 + 10 * hit); g.lineTo(x + side * 112, ground - 46); g.lineTo(x + side * 82, ground - 52); g.closePath(); g.fill(); }
      g.fillStyle = BOX; g.beginPath(); g.roundRect(x - 84, ground - 78, 168, 80, 6); g.fill();
      g.fillStyle = mix(BOX, CARD, 0.35); g.fillRect(x - 14, ground - 78, 28, 34);
    } else if (d.name === 'Snare') {                               // the food jumps out of the bowl
      g.fillStyle = DRUMS;
      for (const [dx, up] of [[-44, 0.7], [-20, 1.05], [4, 0.85], [26, 1.1], [46, 0.65]]) { g.beginPath(); g.arc(x + dx * (1 + 0.25 * hit), ground - 62 - 78 * up * hit, 12, 0, 7); g.fill(); }
      g.fillStyle = STEEL; g.beginPath(); g.moveTo(x - 72, ground - 60); g.lineTo(x + 72, ground - 60); g.lineTo(x + 92, ground); g.lineTo(x - 92, ground); g.closePath(); g.fill();
      g.fillStyle = mix(STEEL, CARD, 0.5); g.beginPath(); g.roundRect(x - 78, ground - 68, 156, 13, 6); g.fill();
    } else {                                                       // a bell that shakes
      g.save(); g.translate(x, ground - 52); g.rotate(0.45 * hit * Math.sin(t * 55)); g.scale(1 + 0.14 * hit, 1 + 0.14 * hit);
      g.strokeStyle = BELL; g.lineWidth = 9; g.beginPath(); g.arc(0, -54, 13, 0, 7); g.stroke();
      g.fillStyle = BELL; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill();
      g.strokeStyle = mix(BELL, SHADE, 0.35); g.lineWidth = 7; g.beginPath(); g.moveTo(-47, -2); g.lineTo(47, -2); g.moveTo(0, 12); g.lineTo(0, 32); g.stroke();
      g.restore();
    }
  }

  SCENES.push({ id: 'cats', name: 'Cats and yarn', starts: 'light', prepare, draw });
})();
