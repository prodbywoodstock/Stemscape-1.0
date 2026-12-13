// Shared tools for scenes. Nothing in here knows about any particular look.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
const easeInOut = k => { k = clamp(k, 0, 1); return k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; };
const popIn = k => { k = clamp(k, 0, 1) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };    // overshoots, settles on 1

// Two '#rrggbb' colours mixed: k = 0 is all a, 1 is all b
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp(k, 0, 1))).toString(16).padStart(2, '0')).join('');

// Chance that comes out the same every time: chance(7) is a function giving 0..1
const chance = seed => () => { seed = seed + 0x6D2B79F5 | 0; let v = Math.imul(seed ^ seed >>> 15, 1 | seed); v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v; return ((v ^ v >>> 14) >>> 0) / 4294967296; };

// A square tile of specks, for the grain of paper, ink or cloth. Make it in prepare, fill with g.createPattern(tile, 'repeat').
function speckle(size, count, color, biggest = 1.6, seed = 1) {
  const tile = document.createElement('canvas'), c = tile.getContext('2d'), next = chance(seed);
  tile.width = tile.height = size;
  c.fillStyle = color;
  for (let i = 0; i < count; i++) { c.globalAlpha = 0.25 + 0.75 * next(); c.beginPath(); c.arc(next() * size, next() * size, 0.4 + next() * biggest, 0, 7); c.fill(); }
  return tile;
}

// A picture made once, for anything costly that looks the same in every frame: paint(c) draws on a w x h canvas
function painted(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'));
  return c;
}

// How many items of a sorted list have key <= t. The last one to have happened is at [result - 1].
function countUntil(list, t, key) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; list[mid][key] <= t ? lo = mid + 1 : hi = mid; }
  return lo;
}

// ---------- musical structure ----------

// Any song -> { lines: [{ name, notes }], drums: [notes], voice } with up to `max` lines, busiest first. `voice` is the vocals
// or null: { name, part, tint, opens, hits: [{ t, end, vel }], level(t) }. Voice and drums are shown as hits, never as notes.
// Stems the user removed have no notes here.
// `tint` (0 to max - 1) is which of the theme's colours a line has; it stays the same when other stems are removed.
// One-part songs (solo piano) are split into high / middle / low so there is always an ensemble.
const isVoice = name => /vocal|vox|sing(er|ing)\b|acap|^voice$/i.test(name);
function toLines(midi, max = 8) {
  const drums = midi.notes.filter(n => n.drum);
  let lines = midi.parts
    .map((p, i) => ({ name: p.name, part: i, tint: p.tint, energy: p.energy, notes: midi.notes.filter(n => n.part === i && !n.drum) }))
    .filter(l => l.notes.length);
  const singers = lines.filter(l => isVoice(l.name)), voice = singers.length ? asVoice(singers, max) : null;
  lines = lines.filter(l => !singers.includes(l));
  if (lines.length === 1 && lines[0].notes.length > 12 && midi.parts.filter(p => !p.drum).length === 1) lines = splitVoices(lines[0].notes);
  lines.sort((a, b) => b.notes.length - a.notes.length);
  const centre = l => l.notes.reduce((s, n) => s + n.pitch, 0) / l.notes.length;
  while (lines.length > max - !!voice) {                              // fold the quietest part into its closest neighbour
    const small = lines.pop(), c = centre(small);
    const host = lines.reduce((a, b) => Math.abs(centre(a) - c) <= Math.abs(centre(b) - c) ? a : b);
    host.notes = [...host.notes, ...small.notes].sort((a, b) => a.start - b.start);
  }
  const free = Array.from({ length: max }, (_, i) => i).filter(i => i !== voice?.tint), take = i => free.splice(free.indexOf(i), 1)[0];
  lines.forEach(l => { l.tint = free.includes(l.tint) ? take(l.tint) : null; });
  lines.forEach(l => { l.tint ??= free.shift(); });
  return { lines, drums, voice };
}

function asVoice(singers, max) {
  const [first] = singers, notes = singers.flatMap(l => l.notes).sort((a, b) => a.start - b.start);
  const hits = onsets(notes, 0.06).map(g => ({ t: g[0].start, end: Math.max(...g.map(n => n.end)), vel: Math.max(...g.map(n => n.vel)) }));
  const level = first.energy || (t => {                            // from a MIDI file: loud on the hit, then held
    const hit = hits[countUntil(hits, t, 't') - 1];
    return hit ? (0.5 + 0.5 * hit.vel) * (0.6 + 0.4 * Math.exp(-(t - hit.t) * 6)) * Math.exp(-Math.max(0, t - hit.end) * 9) : 0;
  });
  return { name: first.name, part: first.part, tint: first.tint % max, notes, hits, opens: hits[0].t, level };
}
// The voice right now: `hit` jumps up on every word and fades, `ring` goes 0..1 after it, `level` is how loud it is, `on` while it sounds
function sung(voice, t) {
  const last = voice.hits[countUntil(voice.hits, t, 't') - 1];
  return last ? { hit: (0.5 + 0.5 * last.vel) * Math.exp(-(t - last.t) * 8), ring: (t - last.t) / 0.5, level: voice.level(t), on: t < last.end } : { hit: 0, ring: 1, level: 0, on: false };
}
// The frequencies of the voice, low to high, as `count` bars of 0..1: what the recording has between 200 Hz and 5 kHz, while it sings
function voiceBars(f, voice, count) {
  const { level, hit } = sung(voice, f.t), loud = Math.min(1, level * 1.1 + hit * 0.35);
  return Array.from({ length: count }, (_, i) => {
    if (loud < 0.02) return 0;
    const at = 17 + i * 33 / Math.max(1, count - 1), k = Math.floor(at), band = j => f.bands[j] + (j - 17) * 0.005;      // high ones are weaker by nature
    return clamp((lerp(band(k), band(k + 1), at - k) - 0.36) / 0.5, 0.08, 1) * loud;
  });
}
// Sound leaving a mouth or a loudspeaker: two arcs per word, towards `angle`
function soundWaves(g, voice, t, { x, y, angle = 0, size, color, wide = 0.6 }) {
  g.strokeStyle = color;
  for (let i = countUntil(voice.hits, t, 't') - 1, n = 0; i >= 0 && n < 3 && t - voice.hits[i].t < 0.7; i--, n++) {
    const k = (t - voice.hits[i].t) / 0.7;
    g.globalAlpha = 0.9 * (1 - k) ** 1.3; g.lineWidth = size * 0.1 * (1 - 0.6 * k) * (0.6 + 0.4 * voice.hits[i].vel);
    for (const back of [0, 0.3]) { const r = size * (0.25 + 1.1 * easeOut(k) - back); if (r > size * 0.12) { g.beginPath(); g.arc(x, y, r, angle - wide, angle + wide); g.stroke(); } }
  }
  g.globalAlpha = 1;
}

function splitVoices(notes) {
  const voices = [{ name: 'High', notes: [], at: 74 }, { name: 'Middle', notes: [], at: 60 }, { name: 'Low', notes: [], at: 45 }];
  const give = (v, n) => { v.notes.push(n); v.at = lerp(v.at, n.pitch, 0.3); };
  for (const group of onsets(notes)) {
    const g = [...group].sort((a, b) => b.pitch - a.pitch);
    if (g.length > 2) { give(voices[0], g.shift()); give(voices[2], g.pop()); g.forEach(n => give(voices[1], n)); }
    else {
      const free = [...voices];
      for (const n of g) {
        const v = free.reduce((a, b) => Math.abs(a.at - n.pitch) <= Math.abs(b.at - n.pitch) ? a : b);
        give(v, n);
        if (g.length > 1) free.splice(0, free.indexOf(v) + 1);      // the second note is lower: lower voices only
        if (!free.length) free.push(voices[2]);
      }
    }
  }
  return voices.filter(v => v.notes.length);
}

// Notes struck together, as groups.
function onsets(notes, within = 0.03) {
  const groups = [];
  for (const n of notes) {
    const g = groups[groups.length - 1];
    g && n.start - g[0].start <= within ? g.push(n) : groups.push([n]);
  }
  return groups;
}

// Position in the music: { bar, phase, length } with phase 0..1 through the bar and length in seconds.
// Carries on at the same speed before the first and after the last known bar.
function barAt(bars, t) {
  if (bars.length < 2) bars = [0, 2];
  let lo = 0, hi = bars.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; bars[mid] <= t ? lo = mid : hi = mid - 1; }
  const length = bars[lo + 1] - bars[lo], k = (t - bars[lo]) / length;
  return { bar: lo + Math.floor(k), phase: k - Math.floor(k), length };
}

// ---------- how a note looks and where it sits: the benchmark every theme shares ----------

// Height for pitch, y growing downwards: { pitches, ys, at: pitch -> index, ...stem }. Up is always higher, and
// bigger jumps are further apart. Each stem uses at least 62% of the height, placed by register: bass low, lead
// high.
function spreadPitches(stem, stems, { high, low }) {
  const all = stems.flatMap(s => s.notes.map(n => n.pitch)), lowest = all.reduce((a, b) => Math.min(a, b)), span = all.reduce((a, b) => Math.max(a, b)) - lowest || 1;
  const pitches = [...new Set(stem.notes.map(n => n.pitch))].sort((a, b) => a - b), n = pitches.length - 1, own = pitches[n] - pitches[0];
  const a = (pitches[0] - lowest) / span, b = (pitches[n] - lowest) / span, size = !n ? 0 : Math.max(b - a, 0.62);
  const from = clamp((a + b) / 2 - size / 2, 0, 1 - size);
  const length = size * (low - high), least = n ? Math.min(58, length / n * 0.8) : 0;
  let y = low - from * (low - high);
  const ys = pitches.map((p, i) => i ? y -= least + (length - least * n) * (p - pitches[i - 1]) / own : y);
  return { ...stem, pitches, ys, at: new Map(pitches.map((p, i) => [p, i])) };
}

// One mark per pitch of a stem that went through spreadPitches, low to high: where it is and every time it is played.
const spotsOf = line => line.pitches.map((pitch, k) => {
  const visits = line.notes.filter(n => n.pitch === pitch).map(note => ({ note, t: note.start }));
  return { k, pitch, y: line.ys[k], name: noteName(visits[0].note), visits, opens: visits[0].t };
});

// Camera targets, one per stem: the middle of the marks it plays. Needs line.spots, each with x and y (or say where a note is).
const rideAlong = (lines, where = spot => [spot.x, spot.y]) => lines.map(line => {
  const groups = onsets(line.notes).map(group => {
    const at = group.map(n => where(line.spots[line.at.get(n.pitch)], n)), middle = key => at.reduce((s, p) => s + p[key], 0) / at.length;
    return { t: group[0].start, x: middle(0), y: middle(1) };
  });
  return { part: line.part, notes: line.notes, at: t => { const i = countUntil(groups, t, 't'); return i ? [groups[i - 1].x, groups[i - 1].y] : null; } };
});

// A camera target for something that stays where it is, such as the singer: it gets close-ups, but the camera does not wait there.
const stayPut = (voice, x, y) => voice ? [{ part: voice.part, notes: voice.notes, still: true, at: t => t < voice.opens ? null : [x, y] }] : [];

// Drums as up to three things to hit: [{ name: 'Kick' | 'Snare' | 'Hat', hits: [{ t, vel }], opens }]
const drumKit = drums => ['Kick', 'Snare', 'Hat'].map(name => {
  const hits = drums.filter(n => drumName(n) === name).map(n => ({ t: n.start, vel: n.vel }));
  return { name, hits, opens: hits[0]?.t };
}).filter(d => d.hits.length);
// How much of its last hit is left: the hit's strength at first, fading away
const struck = (hits, t, speed = 9) => { const hit = hits[countUntil(hits, t, 't') - 1]; return hit ? (0.4 + 0.6 * hit.vel) * Math.exp(-(t - hit.t) * speed) : 0; };

// What a note does to its mark at time t, once it has started:
//   on     sounding (at least 0.12 s, so short notes are seen)
//   swell  how much bigger: jumps to 0.75 on the hit, holds 0.5 while it sounds, settles in 0.2 s
//   ring   0..1, one ring spreading for half a second; 1 or more is gone
function notePulse(note, t, on = t < Math.max(note.end, note.start + 0.12)) {
  const since = t - note.start, off = clamp(1 - (t - Math.max(note.end, note.start + 0.12)) / 0.2, 0, 1);
  return { on, ring: since / 0.5, swell: on ? 0.5 * Math.min(1, since / 0.05) + 0.25 * Math.exp(-since * 9) : 0.5 * off * off };
}

// ---------- paths you can travel along ----------

// Corner points -> a smooth path measured by distance: { length, at(s), slice(a, b), points }
function makePath(corners, radius = 46, step = 5) {
  const dense = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [p, c, n] = [corners[i - 1], corners[i], corners[i + 1]];
    const a = Math.hypot(p[0] - c[0], p[1] - c[1]), b = Math.hypot(n[0] - c[0], n[1] - c[1]);
    const d = Math.min(radius, a / 2, b / 2);
    const from = [lerp(c[0], p[0], d / a), lerp(c[1], p[1], d / a)], to = [lerp(c[0], n[0], d / b), lerp(c[1], n[1], d / b)];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, v = 1 - u;
      dense.push([0, 1].map(j => v * v * from[j] + 2 * u * v * c[j] + u * u * to[j]));
    }
  }
  dense.push(corners[corners.length - 1]);

  const points = [dense[0]];                                // resample evenly
  let carry = 0;
  for (let i = 1; i < dense.length; i++) {
    const [x0, y0] = dense[i - 1], [x1, y1] = dense[i], len = Math.hypot(x1 - x0, y1 - y0);
    let d = step - carry;
    for (; d <= len; d += step) points.push([lerp(x0, x1, d / len), lerp(y0, y1, d / len)]);
    carry = len - (d - step);
  }
  const length = (points.length - 1) * step;
  const at = s => {
    const k = clamp(s, 0, length) / step, i = Math.min(points.length - 2, Math.floor(k));
    return [lerp(points[i][0], points[i + 1][0], k - i), lerp(points[i][1], points[i + 1][1], k - i)];
  };
  const slice = (a, b) => [at(a), ...points.slice(Math.floor(clamp(a, 0, length) / step) + 1, Math.ceil(clamp(b, 0, length) / step)), at(b)];
  return { length, at, slice, points, step };
}

function tracePath(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
}

// Where two paths cross, as distances along each: [{ a, b }]
function crossings(p, q) {
  const found = [];
  for (let i = 0; i + 1 < p.points.length; i++) {
    const [x1, y1] = p.points[i], [x2, y2] = p.points[i + 1];
    for (let j = 0; j + 1 < q.points.length; j++) {
      const [x3, y3] = q.points[j];
      if (Math.abs(x3 - x1) > 12 || Math.abs(y3 - y1) > 12) continue;
      const [x4, y4] = q.points[j + 1];
      const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, v = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) found.push({ a: (i + u) * p.step, b: (j + v) * q.step });
    }
  }
  return found;
}

// ---------- labels that never collide ----------

// Places text boxes around points, most important first. Anything that cannot fit is left out.
//   items: [{ x, y, r, w, h }]   blocked(x0, y0, x1, y1) -> true if something is in the way
//   cost(...box) -> how bad a spot is, for items marked must that found no clear one (Infinity = never)
// Returns [{ item, x, y }] with x, y the left and middle of the text.
function placeLabels(items, blocked, { gap = 5, cost = () => Infinity } = {}) {
  const placed = [], out = [];
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  for (const it of items) {
    const { x, y, w, h } = it;
    let best = null;
    search:
    for (const extra of [0, 8, 18]) {
      const r = it.r + gap + extra, d = r * 0.72;
      for (const [lx, cy] of [[x + r, y], [x - r - w, y], [x + d, y - d - h / 3], [x + d, y + d + h / 3],
        [x - d - w, y - d - h / 3], [x - d - w, y + d + h / 3], [x - w / 2, y - r - h / 2], [x - w / 2, y + r + h / 2]]) {
        const box = [lx - 2, cy - h / 2, lx + w + 2, cy + h / 2];
        if (placed.some(p => hit(p, box))) continue;
        const bad = !blocked(...box) ? 0 : it.must ? cost(...box) + extra / 10 : Infinity;
        if (bad < (best?.bad ?? Infinity)) best = { bad, box, x: lx, y: cy };
        if (!bad) break search;
      }
    }
    if (!best) continue;
    placed.push(best.box);
    out.push({ item: it, x: best.x, y: best.y, box: best.box });
  }
  return out;
}
// ---------- camera ----------

const CAMERA_MODES = { director: 'Director (changes shots)', grow: 'Pull back', follow: 'Follow the action', close: 'Close-up ride', whole: 'Whole picture' };

// What the camera can look at, in the scene's own coordinates:
//   grow      [{ t, box: [x0, y0, x1, y1] }]  everything that appears, and when
//   targets   [{ at(t) -> [x, y] or null, notes }]  things that move, such as one per stem
//   view      { x, y, w, h }  the part of the picture to compose in
//   home      [x, y, zoom] of the whole picture; left out, it is fitted around everything in grow
//   bars, duration, maxScale, pad
function planCamera({ grow, targets = [], view, bars, duration, home, maxScale = 2, pad = 40 }) {
  const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const fit = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2,
    Math.log(Math.min(maxScale, view.w / (b[2] - b[0] + pad * 2), view.h / (b[3] - b[1] + pad * 2)))];
  grow = [...grow].sort((a, b) => a.t - b.t);
  const end = home ? [home[0], home[1], Math.log(home[2])] : fit(grow.map(e => e.box).reduce(union));
  return { grow, targets, view, bars, duration, union, fit, end, zoom: Math.exp(end[2]), tracks: new Map() };
}

// Where the camera is at time t -> { x, y, zoom, turn }. Worked out for the whole song in advance and smoothed
// in both directions, so it starts to move just before it needs to and never overshoots.
function cameraAt(cam, settings, t, beats) {
  const { mode, target, closeness } = settings, key = mode + target + closeness;
  if (!cam.tracks.has(key)) {
    if (cam.tracks.size > 6) cam.tracks.clear();
    cam.tracks.set(key, shoot(cam, settings));
  }
  const track = cam.tracks.get(key), k = clamp(t * 30, 0, track.length - 1), n = Math.floor(k), a = track[n], b = track[n + 1] || a;
  const [x, y, zoom] = [0, 1, 2].map(i => lerp(a[i], b[i], k - n));

  const last = beats[countUntil(beats, t, 't') - 1], since = last ? t - last.t : Infinity;
  const kick = settings.punch * (last?.size ?? 1) * Math.min(1, since / 0.03) * Math.exp(-since * 7);
  const swing = Math.PI * 2 * t / (cam.duration / Math.max(1, Math.round(cam.duration / 7)));     // whole swings per cycle: loops cleanly
  return { x, y, zoom: Math.exp(zoom) * (1 + 0.12 * kick), turn: settings.sway * 0.07 * Math.sin(swing) };
}

function shoot(cam, { mode, target, closeness }) {
  const { grow, targets, duration, union, fit, end } = cam, count = Math.ceil(duration * 30) + 2, near = (closeness - 0.5) * 1.3;
  let box = null, next = 0;
  const busiest = [...targets].sort((a, b) => !!a.still - !!b.still || b.notes.length - a.notes.length), moving = targets.filter(w => !w.still);
  const held = new Map();                                       // a target keeps its last place while it is silent
  const place = (who, t) => { const p = who.at(t) || held.get(who) || null; if (p) held.set(who, p); return p; };
  const shots = {
    whole: () => end,
    grow: () => { const f = fit(box); return [f[0], f[1], Math.min(f[2], end[2] + 0.55 + near)]; },
    follow: t => {
      const seen = (moving.length ? moving : targets).map(w => place(w, t)).filter(Boolean);
      if (!seen.length) return shots.grow(t);
      const f = fit(seen.map(p => [p[0] - 130, p[1] - 130, p[0] + 130, p[1] + 130]).reduce(union));
      return [f[0], f[1], clamp(f[2], end[2] + 0.15 + near, end[2] + 0.6 + near)];
    },
    close: (t, who) => {
      const p = who && place(who, t);
      return p ? [p[0], p[1], end[2] + 0.85 + near] : shots.grow(t);
    },
  };
  const plan = mode === 'director' ? direct(cam, busiest) : [{ t: 0, kind: mode, who: targets.find(w => String(w.part) === target) || busiest[0] }];
  const want = [];
  for (let i = 0; i < count; i++) {
    const t = Math.min(duration, i / 30);
    while (next < grow.length && (grow[next].t <= t + 0.3 || !box)) box = box ? union(box, grow[next].box) : grow[next].box, next++;
    const shot = plan[countUntil(plan, t, 't') - 1];
    want.push(shots[shot.kind](t, shot.who));
  }
  return soften(soften(soften(want, mode === 'close' ? 5 : 7), 5), 5);
}

// The director's shot list: rides, pulls back and follows on the bar lines, always ending on the finished picture.
function direct({ bars, duration }, busiest) {
  const cuts = bars.filter(b => b > 0.5 && b < duration - 0.5);
  const bar = barAt(bars, 0).length, each = cuts.length < 9 ? 1 : bar < 2.2 ? 4 : 2;
  const starts = [0, ...cuts.filter((_, i) => (i + 1) % each === 0)].filter((t, i, all) => !i || t - all[i - 1] > 1.2);
  const order = ['close', 'follow', 'close', 'grow'], used = new Map();
  return starts.map((t, i) => {
    if (i && i === starts.length - 1) return { t, kind: 'whole' };
    const until = starts[i + 1] ?? duration, kind = order[i % order.length];
    const busy = busiest.filter(w => w.notes.some(n => n.start >= t && n.start < until));
    const who = busy.sort((a, b) => (used.get(a) || 0) - (used.get(b) || 0))[0];            // take turns
    if (kind === 'close') used.set(who, (used.get(who) || 0) + 1);
    return { t, kind, who };
  });
}

function soften(track, reach) {
  const sum = [0, 0, 0], n = track.length, at = i => track[clamp(i, 0, n - 1)];
  for (let i = -reach; i <= reach; i++) for (let k = 0; k < 3; k++) sum[k] += at(i)[k];
  return track.map((_, i) => {
    const out = sum.map(v => v / (reach * 2 + 1));
    for (let k = 0; k < 3; k++) sum[k] += at(i + reach + 1)[k] - at(i - reach)[k];
    return out;
  });
}

// What the beat punch lands on: the kicks if there are any, otherwise the four beats of each bar.
function beatsOf(midi) {
  const kicks = midi.notes.filter(n => n.drum && (n.pitch === 35 || n.pitch === 36));
  if (kicks.length > 3) return kicks.map(n => ({ t: n.start, size: n.vel }));
  const out = [], { phase, length } = barAt(midi.bars, 0);
  for (let t = -phase * length, guard = 0; t < midi.duration - 0.01 && guard < 20000; guard++) {
    const { length: bar } = barAt(midi.bars, t + 0.001);
    for (let b = 0; b < 4; b++) if (t + bar * b / 4 > -0.001) out.push({ t: t + bar * b / 4, size: b ? 0.6 : 1 });
    t += bar;
  }
  return out;
}
// ---------- text ----------

function fitText(g, text, width) {
  if (g.measureText(text).width <= width) return text;
  while (text.length > 1 && g.measureText(text + '…').width > width) text = text.slice(0, -1);
  return text.trimEnd() + '…';
}

function wrapText(g, text, width, maxRows) {
  const rows = [''];
  for (const word of text.split(/\s+/)) {
    const tried = (rows[rows.length - 1] + ' ' + word).trim();
    if (g.measureText(tried).width <= width || !rows[rows.length - 1]) rows[rows.length - 1] = tried;
    else rows.push(word);
  }
  if (rows.length > maxRows) rows.splice(maxRows - 1, Infinity, rows.slice(maxRows - 1).join(' '));
  return rows.map(r => fitText(g, r, width));
}

// ---------- title block and note board, the same for every scene ----------

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = n => NOTE_NAMES[n.pitch % 12];
const drumName = n => n.pitch < 37 ? 'Kick' : n.pitch < 41 ? 'Snare' : 'Hat';

// What one stem plays at each moment, and whether that is up or down from the moment before: [{ t, end, text, way }]
function boardOf(notes) {
  let before = null;
  return onsets(notes).map(group => {
    const set = [...new Map(group.map(n => [n.pitch, n])).values()].sort((a, b) => a.pitch - b.pitch);
    const centre = set.reduce((s, n) => s + n.pitch, 0) / set.length, way = before === null ? 0 : Math.sign(centre - before);
    before = centre;
    return { t: group[0].start, end: Math.max(...group.map(n => n.end)), text: [...new Set(set.map(noteName))].slice(0, 4).join(' '), way };
  });
}
// The board entries of the voice and the drums, which show frequencies and hits instead of notes
const extraKeys = (midi, voice, drums, colors, color) => [...(voice ? [{ name: voice.name, color: colors[voice.tint], opens: voice.opens, voice }] : []),
  ...(drums.length ? [{ name: 'Drums', color, opens: drums[0].start, kit: drumKit(drums) }] : [])];

// How much room the block needs for this many stems
const headerSize = count => ({ columns: count > 4 ? Math.ceil(count / 2) : count, height: count > 4 ? 440 : 345 });

// keys: [{ name, color, opens, and board, voice or kit }]. Draw it last: it fades out whatever passes underneath.
function drawHeader(g, w, f, { keys, columns, height: end, ink, quiet, paper, font }) {
  const M = 72, { title, credit, bpm, key } = f.info, right = [bpm && bpm + ' BPM', key].filter(Boolean);
  const fade = g.createLinearGradient(0, end - 25, 0, end + 35);
  fade.addColorStop(0, paper); fade.addColorStop(1, paper + '00');
  g.fillStyle = fade; g.fillRect(0, 0, w, end + 35);

  g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'right';
  g.font = `700 38px ${font}`;
  const side = Math.max(0, ...right.map(text => g.measureText(text).width));
  right.forEach((text, i) => g.fillText(text, w - M, 128 + i * 50));
  g.textAlign = 'left';
  g.font = `700 68px ${font}`;
  g.fillText(fitText(g, title, w - M * 2 - side - 40), M, 134);
  g.font = `500 36px ${font}`; g.fillStyle = quiet;
  g.fillText(fitText(g, credit, w - M * 2 - side - 40), M, 184);

  const wide = (w - M * 2) / Math.max(3, columns);
  keys.forEach((key, i) => {
    const x = M + (i % columns) * wide, y = 250 + Math.floor(i / columns) * 98, open = f.t >= key.opens;
    g.globalAlpha = open ? 1 : 0.3;
    g.fillStyle = key.color;
    g.beginPath(); g.roundRect(x, y - 23, 12, 74, 6); g.fill();
    g.fillStyle = quiet; g.font = `500 28px ${font}`;
    g.fillText(fitText(g, key.name, wide - 46), x + 26, y);
    if (key.voice) {
      g.fillStyle = key.color;
      voiceBars(f, key.voice, 12).forEach((v, k) => { const tall = 7 + 43 * v; g.beginPath(); g.roundRect(x + 27 + k * 13, y + 33 - tall / 2, 8, tall, 4); g.fill(); });
    }
    if (key.kit) key.kit.forEach((d, k) => {                        // a pad each for kick, snare and hat
      const hit = struck(d.hits, f.t, 10), cx = x + 44 + k * 50, cy = y + 33, r = 17 * (1 + 0.3 * hit);
      g.fillStyle = mix(paper, key.color, 0.16 + hit * 1.6); g.beginPath(); g.roundRect(cx - r, cy - r, r * 2, r * 2, 9); g.fill();
      g.fillStyle = hit > 0.3 ? paper : ink; g.font = `700 22px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(d.name[0], cx, cy + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    });
    const now = key.board && key.board[countUntil(key.board, f.t, 't') - 1];
    if (now) {
      const on = f.t < now.end;
      g.globalAlpha = on ? 1 : 0.35;
      g.fillStyle = key.color;
      if (now.way) {                                            // up or down from the note before
        const u = -now.way, cx = x + 38, cy = y + 33;
        g.beginPath(); g.moveTo(cx - 12, cy - 9 * u); g.lineTo(cx + 12, cy - 9 * u); g.lineTo(cx, cy + 11 * u); g.closePath(); g.fill();
      }
      g.fillStyle = ink; g.font = `700 36px ${font}`;
      g.fillText(fitText(g, now.text, wide - 80), x + 62, y + 45);
    }
  });
  g.globalAlpha = 1;
}

// Scenes (themes) add themselves here; the first one is the default.
const SCENES = [];