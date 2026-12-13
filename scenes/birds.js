// BIRDS ON WIRES: the song as a flock settling on power lines, like notes on a stave.
// A pitch is a wire: higher notes sit on higher wires. A stem is a kind of bird, big for low stems and small for high ones.
// The first time a stem plays a pitch, a bird flies in and lands exactly on the note. After that it hops and lands on
// every repeat. Landing makes the wire bounce, and the bird sings while the note sounds. The higher the stem, the more
// restless: bass birds stay put, middle ones shuffle along, and the highest land somewhere new every time, circle around
// when they have a while to wait, and fly off one by one after their last note. Drums are smoke from the
// chimneys, which jump on every hit. Vocals are an owl on the roof: it calls on every word, and its chest shows the frequencies. The sun crosses the sky once per song. By the end the whole flock has gathered.

(() => {
  const LOOKS = {
    light: {                                                       // a pale morning
      PAPER: '#e9f0f3', INK: '#25313b', QUIET: '#5c6b77', CARD: '#ffffff', HORIZON: '#fbe3cf', SUN: '#fbd9b4', WIRE: '#64727d', ROOF: '#8b98a3', DRUMS: '#8a7f96', BEAK: '#e08a1e',
      COLORS: ['#d4463c', '#2b6cc0', '#1f8a5c', '#cc6a10', '#7d4bb5', '#118a96', '#c9488a', '#84603a'],
    },
    dark: {                                                        // dusk
      PAPER: '#191a2c', INK: '#f0edf2', QUIET: '#a09db5', CARD: '#20223a', HORIZON: '#4b3048', SUN: '#5b3c50', WIRE: '#7c7a95', ROOF: '#0e0f1b', DRUMS: '#aaa3bd', BEAK: '#ffc266',
      COLORS: ['#ff7d70', '#74acff', '#5dd69b', '#ffab5c', '#c79cf8', '#4fd0d8', '#ff98ca', '#d3ab80'],
    },
  };
  let PAPER, INK, QUIET, CARD, HORIZON, SUN, WIRE, ROOF, DRUMS, BEAK, COLORS;
  const wear = look => { ({ PAPER, INK, QUIET, CARD, HORIZON, SUN, WIRE, ROOF, DRUMS, BEAK, COLORS } = LOOKS[look]); };
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  const LEFT = 46, RIGHT = 1034, SPAN = RIGHT - LEFT, FLIGHT = 0.9;

  function prepare(song, w, h, look) {
    wear(look);
    const { midi, duration } = song, { lines: stems, drums, voice } = toLines(midi, COLORS.length);
    const head = headerSize(stems.length + !!voice + !!drums.length), view = { x: 0, y: head.height, w, h: h - head.height - 120 };
    const roof = view.h - 55, all = stems.flatMap(s => s.notes);
    const stave = all.length ? spreadPitches({ notes: all }, stems, { high: 150, low: roof - (voice ? 270 : 125) }) : { ys: [200, 420, 640, 860, 1080], at: new Map() };
    const wires = stave.ys.map(y => ({ y, hits: [] }));

    const centre = s => s.notes.reduce((sum, n) => sum + n.pitch, 0) / s.notes.length;
    const low = Math.min(...stems.map(centre)), high = Math.max(...stems.map(centre)), tight = clamp((roof - 275) / wires.length / 62, 0.45, wires.length < 9 ? 1.5 : 1);
    const birds = [], next = chance(5), ranks = [...stems].sort((a, b) => centre(a) - centre(b));
    const settle = stem => {                                       // low stems first, so the restless ones know who is in the way
      const i = stems.indexOf(stem), rank = ranks.indexOf(stem), restless = rank === ranks.length - 1, lively = !restless && rank > 0;
      const line = { ...stem, at: new Map(), color: COLORS[stem.tint], opens: stem.notes[0].start, board: boardOf(stem.notes) };
      line.size = tight * (high > low ? lerp(52, 33, (centre(stem) - low) / (high - low)) : 42);
      line.pitches = [...new Set(stem.notes.map(n => n.pitch))].sort((a, b) => a - b);
      line.ys = line.pitches.map(p => stave.ys[stave.at.get(p)]);
      line.spots = spotsOf(line).map(s => {
        line.at.set(s.pitch, s.k);
        const wire = wires[stave.at.get(s.pitch)], y = s.y - line.size, wish = 150 + 780 * ((s.k * 0.618 + i * 0.37 + 0.2) % 1);
        let best = null;                                           // scattered like a real flock, with room around each bird
        for (let x = 140; x <= 940; x += 20) {
          const clear = Math.min(60, ...birds.map(b => Math.hypot(b.x - x, (b.y - b.size - y) * 1.15) - b.size - line.size));
          const score = clear - Math.abs(x - wish) * 0.04;
          if (!best || score > best.score) best = { x, score };
        }
        const bird = { ...s, x: best.x, size: line.size, line, wire, way: best.x < w / 2 ? 1 : -1, restless, leaves: restless && stems.length > 1 };
        s.visits.forEach((v, j) => {                               // where it lands each time
          const before = s.visits[j - 1];
          v.x = !j || !restless && !lively ? bird.x : lively ? clamp(bird.x + [0, 38, -38][j % 3], 130, 950) : before.x;
          if (!j || !restless) return;
          const reach = Math.min(480, (v.t - before.t) * 560);
          let top = -Infinity;
          for (let x = 130; x <= 950; x += 20) {
            if (Math.abs(x - before.x) > reach) continue;
            const clear = Math.min(45, ...birds.map(b => Math.hypot(b.x - x, (b.y - b.size - y) * 1.15) - b.size - line.size)), score = clear + 0.12 * Math.abs(x - before.x) + 40 * next();
            if (score > top) { top = score; v.x = x; }
          }
        });
        birds.push(bird);
        for (const v of s.visits) wire.hits.push({ t: v.t, x: v.x, push: (8 + line.size * 0.3) * (0.5 + 0.5 * v.note.vel) });
        return bird;
      });
      return line;
    };
    const settled = new Map(ranks.map(stem => [stem, settle(stem)])), lines = stems.map(stem => settled.get(stem));
    for (const wire of wires) wire.hits.sort((a, b) => a.t - b.t);
    const chimneys = [[250, 92, 74], [560, 66, 58], [800, 46, 44]].map(([x, up, wide], i) => ({ x, up, wide, ...drumKit(drums)[i] }));

    const keys = [...lines, ...extraKeys(midi, voice, drums, COLORS, DRUMS)];
    const owl = voice && { ...voice, color: COLORS[voice.tint], x: 682, y: roof - 2 };
    const camera = planCamera({
      view, bars: midi.bars, duration, home: [w / 2, view.h / 2, 1],
      grow: [...birds.map(b => ({ t: b.opens, box: [b.x - 130, b.y - 150, b.x + 130, b.y + 60] })),
        ...chimneys.filter(c => c.hits).map(c => ({ t: c.opens, box: [c.x - 130, roof - 340, c.x + 130, roof + 40] })), ...(owl ? [{ t: owl.opens, box: [owl.x - 130, owl.y - 220, owl.x + 130, owl.y + 40] }] : [])],
      targets: [...rideAlong(lines, (spot, note) => [spot.visits.find(v => v.note === note).x, spot.y]), ...stayPut(voice, owl?.x, owl?.y - 100)],
    });
    return { view, head, keys, wires, top: Math.min(...stave.ys), birds, owl, chimneys, roof, camera, beats: beatsOf(midi) };
  }

  // Height of a wire: it sags between the poles, and bounces around the last bird to land
  function wireAt({ y, hits }, x, t) {
    const u = ((x - LEFT) / SPAN % 1 + 1) % 1, hit = hits[countUntil(hits, t, 't') - 1], since = hit ? t - hit.t : 9;
    let bounce = 0;
    if (since < 1.4 && x > LEFT && x < RIGHT) bounce = hit.push * Math.sin(since * 24) * Math.exp(-since * 4.5) * (x < hit.x ? (x - LEFT) / (hit.x - LEFT) : (RIGHT - x) / (RIGHT - hit.x));
    return y + 88 * u * (1 - u) + bounce;
  }

  function draw(g, w, h, f, m) {
    wear(f.look);
    const { t } = f, { view, roof } = m, cam = cameraAt(m.camera, f.camera, t, m.beats);
    const sky = g.createLinearGradient(0, view.y + 120, 0, h - 80);
    sky.addColorStop(0, PAPER); sky.addColorStop(1, HORIZON);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(view.x + view.w / 2, view.y + view.h / 2);
    g.rotate(cam.turn);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x, -cam.y);
    g.lineCap = g.lineJoin = 'round';

    const day = t / f.duration;                                    // up on the left, down on the right
    g.fillStyle = SUN; g.beginPath(); g.arc(lerp(120, w - 120, day), roof + 130 - 900 * Math.sin(Math.PI * day), 105, 0, 7); g.fill();

    for (const c of m.chimneys) if (c.hits) smoke(g, c, t, roof);
    town(g, w, m, t);
    if (m.owl) drawOwl(g, m.owl, f);
    g.strokeStyle = WIRE; g.lineWidth = 3;
    for (const wire of m.wires) {
      g.beginPath();
      for (let x = -700; x <= w + 700; x += x >= LEFT - 20 && x < RIGHT ? 14 : 40) g.lineTo(x, wireAt(wire, x, t));
      g.stroke();
    }
    g.fillStyle = WIRE;
    for (const x of [LEFT, RIGHT]) {
      g.beginPath(); g.roundRect(x - 9, m.top - 45, 18, 3000, 8); g.fill();
      for (const { y } of m.wires) { g.beginPath(); g.roundRect(x - 17, y - 6, 34, 12, 5); g.fill(); }
    }
    const playing = b => b.visits.some(v => t >= v.t && t < v.note.end);
    for (const b of [...m.birds.filter(b => !playing(b)), ...m.birds.filter(playing)]) drawBird(g, b, t);
    g.restore();

    drawHeader(g, w, f, { ...m.head, keys: m.keys, ink: INK, quiet: QUIET, paper: PAPER, font: FONT });
  }

  // Where a bird is: on its wire, hopping, or in the air. Every flight ends on the wire exactly when the note starts.
  function flightOf(b, last, next, t) {
    const perch = x => ({ x, y: wireAt(b.wire, x, t), way: b.way, flying: 0, tilt: 0 });
    if (!last) {                                                   // on its way to its first note
      const k = 1 - (b.opens - t) / FLIGHT, away = (1 - k) ** 1.6, p = perch(b.x);
      if (k <= 0) return null;
      return { ...p, x: p.x - b.way * away * (b.way > 0 ? b.x + 160 : 1240 - b.x), y: p.y - 330 * away - 60 * Math.sin(Math.PI * k), flying: Math.min(1, (1 - k) * 6), tilt: 0.25 * (1 - k) };
    }
    if (!next) {
      const k = (t - Math.max(last.note.end, last.t + 0.2) - 0.25) / 1.3, p = perch(last.x), side = last.x < 540 ? -1 : 1;
      if (!b.leaves || k <= 0) return p;                           // stays for good
      if (k >= 1) return null;
      return { ...p, x: lerp(last.x, side < 0 ? -170 : 1250, 0.4 * k + 0.6 * k * k), y: p.y - 190 * easeInOut(k) - 50 * Math.sin(Math.PI * k), way: side, flying: Math.min(1, k * 8), tilt: -0.22 * Math.min(1, k * 5) };
    }
    const gap = next.t - last.t, free = Math.max(last.note.end, last.t + 0.2) + 0.12;
    if (b.restless && next.t - free > 0.75) {                      // time for a round through the sky
      const from = Math.max(free, next.t - 2.1), trip = next.t - from, side = last.x < 540 ? 1 : -1;
      if (t < from) return perch(last.x);
      const spot = k => [clamp(lerp(last.x, next.x, easeInOut(k)) + side * Math.min(270, trip * 170) * Math.sin(Math.PI * 2 * k) * Math.sin(Math.PI * k), 70, 1010), -Math.min(b.y - 55, 60 + trip * 85) * Math.sin(Math.PI * k) ** 0.8];
      const k = (t - from) / trip, [x, up] = spot(k), ahead = spot(Math.min(1, k + 0.03))[0] - spot(Math.max(0, k - 0.03))[0];
      return { x, y: wireAt(b.wire, x, t) + up, way: Math.sign(ahead) || b.way, flying: Math.min(1, k * 9, (1 - k) * 9), tilt: 0 };
    }
    const hop = Math.min(0.34, gap * 0.6), k = 1 - (next.t - t) / hop, far = next.x - last.x;
    if (k <= 0) return perch(last.x);
    const x = lerp(last.x, next.x, k), p = perch(x);
    return { ...p, y: p.y - 4 * k * (1 - k) * (b.size * 0.95 + Math.abs(far) * 0.22), way: Math.abs(far) > 20 ? Math.sign(far) : b.way, flying: Math.sin(Math.PI * k) };
  }

  function drawBird(g, b, t) {
    const i = countUntil(b.visits, t, 't'), last = b.visits[i - 1], next = b.visits[i];
    const at = flightOf(b, last, next, t);
    if (!at) return;
    const { x, y, way, flying, tilt } = at;
    const { on, swell } = last ? notePulse(last.note, t) : { on: false, swell: 0 }, energy = b.line.energy ? b.line.energy(t) * 0.25 : 0;
    const r = b.size * (1 + 0.62 * swell + energy), color = mix(mix(b.line.color, PAPER, 0.42), b.line.color, last ? swell * 3 : 1);

    g.save();
    g.translate(x, y); g.scale(way * r, r); g.rotate(tilt);
    g.strokeStyle = INK; g.lineWidth = 0.075;
    if (flying < 0.2) { g.beginPath(); for (const leg of [-0.24, 0.2]) { g.moveTo(leg, 0); g.lineTo(leg, -0.3); } g.stroke(); }
    g.fillStyle = mix(color, INK, 0.22);                           // tail
    g.beginPath(); g.moveTo(-0.55, -1.35); g.lineTo(-1.75, -0.92); g.lineTo(-1.66, -0.6); g.lineTo(-0.5, -0.55); g.closePath(); g.fill();
    if (flying > 0.05) {                                           // far wing
      g.save(); g.translate(-0.05, -1.5); g.rotate(-0.5 - 0.75 * Math.sin(t * 38) * flying); wing(g, flying); g.restore();
    }
    g.fillStyle = color; g.beginPath(); g.ellipse(0, -1.15, 1.02, 0.95, 0, 0, 7); g.fill();
    if (b.line.tint % 2) { g.strokeStyle = color; g.lineWidth = 0.13; g.beginPath(); for (const [cx, cy] of [[-0.12, -2.5], [0.16, -2.52]]) { g.moveTo(0.22, -1.95); g.lineTo(cx, cy); } g.stroke(); }      // a crest
    const gape = on ? 0.2 : 0;                                     // singing
    g.fillStyle = BEAK;
    g.beginPath(); g.moveTo(0.86, -1.68); g.lineTo(1.44, -1.5 - gape); g.lineTo(0.98, -1.42); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0.98, -1.44); g.lineTo(1.34, -1.38 + gape); g.lineTo(0.99, -1.24); g.closePath(); g.fill();
    g.fillStyle = CARD; g.beginPath(); g.arc(-0.06, -1.02, 0.62, 0, 7); g.fill();
    g.fillStyle = CARD; g.beginPath(); g.arc(0.58, -1.67, 0.15, 0, 7); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(0.61, -1.67, 0.085, 0, 7); g.fill();
    if (flying > 0.05) { g.fillStyle = mix(color, INK, 0.12); g.save(); g.translate(-0.25, -1.35); g.rotate(-0.35 - 0.85 * Math.sin(t * 38) * flying); wing(g, flying); g.restore(); }
    g.restore();
    if (r * 0.62 < 17 || flying > 0.5 && !last) return;
    g.fillStyle = INK; g.font = `700 ${r * (b.name.length > 3 ? 0.46 : b.name.length > 2 ? 0.56 : 0.7)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.name, x - way * 0.06 * r, y - r * 1.0);
  }

  function drawOwl(g, o, f) {
    const { t } = f, { hit, level, on } = sung(o, t), r = 66 * (1 + 0.1 * level + 0.12 * hit), awake = t >= o.opens - 0.3, color = mix(mix(o.color, PAPER, 0.4), o.color, 0.35 + level + hit);
    for (const side of [-1, 1]) soundWaves(g, o, t, { x: o.x + side * 40, y: o.y - 118, angle: side > 0 ? -0.45 : Math.PI + 0.45, size: 125, color: o.color });
    g.save(); g.translate(o.x, o.y); g.scale(r, r * (1 + 0.07 * hit)); g.rotate(0.05 * Math.sin(t * 1.7));
    g.fillStyle = mix(color, INK, 0.25);                           // wings, lifted when it calls
    for (const side of [-1, 1]) { g.save(); g.translate(side * 0.62, -1.25); g.rotate(-side * (0.12 + 0.75 * hit)); g.beginPath(); g.ellipse(side * 0.1, 0.5, 0.26, 0.66, 0, 0, 7); g.fill(); g.restore(); }
    g.strokeStyle = BEAK; g.lineWidth = 0.1; g.beginPath(); for (const x of [-0.28, -0.14, 0.14, 0.28]) { g.moveTo(x, -0.1); g.lineTo(x * 1.1, 0.03); } g.stroke();
    g.fillStyle = color; g.beginPath(); g.moveTo(-0.72, -1.95); g.quadraticCurveTo(-0.62, -2.3, -0.66, -2.62); g.quadraticCurveTo(-0.3, -2.45, 0, -2.4); g.quadraticCurveTo(0.3, -2.45, 0.66, -2.62); g.quadraticCurveTo(0.62, -2.3, 0.72, -1.95); g.bezierCurveTo(1.02, -0.9, 0.75, -0.06, 0, -0.06); g.bezierCurveTo(-0.75, -0.06, -1.02, -0.9, -0.72, -1.95); g.fill();
    g.fillStyle = CARD; g.beginPath(); g.ellipse(0, -0.78, 0.56, 0.6, 0, 0, 7); g.fill();
    g.fillStyle = o.color; voiceBars(f, o, 5).forEach((v, i) => { const tall = 0.1 + 0.8 * v * [0.7, 0.95, 1, 0.95, 0.7][i]; g.beginPath(); g.roundRect(-0.43 + i * 0.185, -0.78 - tall / 2, 0.12, tall, 0.06); g.fill(); });
    for (const x of [-0.32, 0.32]) {
      g.fillStyle = CARD; g.beginPath(); g.arc(x, -1.86, 0.32, 0, 7); g.fill();
      g.fillStyle = g.strokeStyle = INK; g.lineWidth = 0.08; g.beginPath();
      if (!awake || on && hit < 0.35 && level > 0.45) { g.arc(x, -1.92, 0.17, 0.35, Math.PI - 0.35); g.stroke(); } else { g.arc(x, -1.86, 0.17 + 0.05 * hit, 0, 7); g.fill(); }
    }
    const gape = on ? 0.1 + 0.22 * Math.max(level, hit) : 0;
    g.fillStyle = BEAK; g.beginPath(); g.moveTo(-0.14, -1.68); g.lineTo(0.14, -1.68); g.lineTo(0, -1.45 - gape * 0.2); g.closePath(); g.fill();
    if (gape) { g.beginPath(); g.moveTo(-0.1, -1.5 + gape * 0.4); g.lineTo(0.1, -1.5 + gape * 0.4); g.lineTo(0, -1.36 + gape); g.closePath(); g.fill(); }
    g.restore();
  }

  function wing(g, size) {
    g.beginPath(); g.moveTo(0.3, 0.1); g.quadraticCurveTo(0.2, -1 * size, -0.75, -1.5 * size); g.quadraticCurveTo(-0.85, -0.5 * size, -0.35, 0.2); g.closePath(); g.fill();
  }

  function smoke(g, c, t, roof) {
    g.fillStyle = DRUMS;
    for (let i = countUntil(c.hits, t, 't') - 1; i >= 0 && t - c.hits[i].t < 1.2; i--) {
      const k = (t - c.hits[i].t) / 1.2, size = c.wide * (0.35 + 0.75 * easeOut(k)) * (0.6 + 0.4 * c.hits[i].vel);
      g.globalAlpha = 0.75 * (1 - k) ** 1.4;
      g.beginPath(); g.arc(c.x + 46 * k * k, roof - c.up - 12 - 210 * easeOut(k), size, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  function town(g, w, { chimneys, roof }, t) {
    for (const c of chimneys) {
      const { x, wide } = c, hit = c.hits ? struck(c.hits, t, 8) : 0, up = c.up + 20 * hit;
      g.fillStyle = mix(ROOF, DRUMS, hit * 1.2); g.fillRect(x - wide / 2, roof - up, wide, up + 80); g.beginPath(); g.roundRect(x - wide / 2 - 8, roof - up - 12, wide + 16, 20, 4); g.fill();
    }
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(-900, roof + 2200);
    for (const [x, y] of [[-900, 60], [-420, -20], [-120, 70], [110, 70], [320, -18], [470, 45], [500, 45], [690, -8], [830, 18], [1000, 70], [1180, 10], [1500, 80], [2000, 40]]) g.lineTo(x, roof + y);
    g.lineTo(2000, roof + 2200); g.closePath(); g.fill();
  }

  SCENES.push({ id: 'birds', name: 'Birds on wires', starts: 'light', prepare, draw });
})();
