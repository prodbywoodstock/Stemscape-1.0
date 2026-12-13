# How to make a scene (a theme)

A scene is one file in `scenes/`, listed in `index.html` (after any change, raise the `?v=` number there, or browsers may show the old version). That is all it takes to appear in the theme menu, which previews every
theme live with the user's own song, at about 250 px wide. The menu comes after loading, and the Theme button returns to it.
**`scenes/train-map.js` (Metro map) is the benchmark**, and `scenes/basic-notes.js` is the plain one. `botanical.js`, `birds.js` and `vending.js` show three different ways to dress the same behaviour.
`mountains.js`, `printshop.js` and `cats.js` go further: material, texture, characters and one growing picture instead of objects that light up. A new scene is done when it stands next to it without looking weaker.

## The benchmark

A new theme is **the Metro map's behaviour with different art**. Start by copying `scenes/template.js`, which already behaves this way.

| Stays the same in every theme | Where it lives |
| --- | --- |
| 1080 x 1920, one exact cycle, MP4 export, loop on, stems auto-named | `app.js`, nothing to do |
| Each stem has Visual, Sound and Remove (both) buttons in the controls; one stem always stays visible | `app.js`; use `toLines` and `midi.notes`, never `midi.parts`, to see what is visible |
| A muted stem is taken out of the recording using its notes (approximate, and more so for audio alone), and out of MIDI-only sound exactly | `unmix.js`, nothing to do |
| Light and Dark buttons in the controls; the choice is remembered per theme and used in previews and export | `app.js` has the switch; the theme has `LOOKS.light`, `LOOKS.dark` and `starts` |
| A stem keeps its colour when others are removed | `COLORS[line.tint]`, eight colours per theme |
| Opens on Whole picture, punch 0 and sway 0. Other shots: closeness 0.5, punch 0.4, sway 0.3 | `app.js`, nothing to do |
| All five camera shots, landing on the bars and the beat | `planCamera`, `cameraAt`, `beatsOf` |
| Title, credit, BPM, key, and the board: notes with up and down arrows, vocals as live frequencies, drums as K S H pads | `headerSize`, `boardOf`, `extraKeys`, `drawHeader` |
| **Vocals and drums are hits and frequencies, never notes.** Each has its own thing in the picture that visibly reacts the moment it hits (a singer, a sign, mushrooms) | `toLines` gives `voice` and `drums` apart from `lines`; then `sung`, `voiceBars`, `soundWaves`, `stayPut`, and `drumKit`, `struck` |
| Up is always higher, bigger jumps are further apart, bass low and lead high | `spreadPitches` |
| A note swells on the hit, stays filled while it sounds, sends out one ring, then settles | `notePulse` |
| The note's name is on its mark, at least 18 px in radius when named | the theme, see `template.js` |
| Things appear the first time they are played and stay, so the last frame is the whole song | the theme, from `opens` |
| Audio alone: the stems are Vocals, Melody, Harmony, Bass and Drums, never frequency bands and never "Other" | `listen.js`, nothing to do |
| Audio alone never stands still while something sounds: held or repeated notes are struck again on the next rise or beat | `keepMoving` in `listen.js`, nothing to do |
| Calm: one effect per event, no counters, few labels | the theme |

**Free to change:** the idea, setting, colours, type, shapes, materials, how marks are laid out from side to side, how things travel between
notes, what drums and song progress look like, and small details.

Two rules about changing shared code: the Metro map must not change by accident, and a setting that works well in one theme belongs in the shared tools, not in that theme.

## The contract

```js
(() => {
  function prepare(song, w, h, look) { wear(look); ... return plan; }   // once per song and look: all layout and timing
  function draw(g, w, h, f, plan) { wear(f.look); ... }                 // one frame, from f alone
  SCENES.push({ id: 'my-scene', name: 'My scene', starts: 'light', prepare, draw });
})();
```

- **The picture is always 1080 x 1920 (9:16).** The preview is the same drawing scaled down, and the MP4 export is the same drawing, frame by frame.
- Keep text inside 72 px side margins, the title near y = 150, and nothing important in the bottom 130 px, where apps put captions.
- `song`: `{ info, midi, audio, duration }`, already trimmed to one cycle, with empty stems removed. `song.midi`: `{ notes, parts, bars, duration }`.
  A note is `{ pitch, vel 0..1, start, end, part, drum }`, in seconds. 
  Audio-only songs arrive in the same shape from `listen.js`, with the parts it recognised: Vocals, Melody, Harmony, Bass, Drums (only those that are there).
  An unclear sound joins the closest part and a minor one is left out. `midi.heard` is true and each part also has `energy(t)` (0..1). Vocals arrive as `voice` from `toLines`, the others like any stems.
- `f`: `t`, `duration`, `info` (`title`, `credit`, `bpm`, `key`: show all four, read them every frame, any may be empty), `active` (notes sounding now), `visible(from, to)`, `bands` (64, 0..1), `wave`, `level` (0..1), `camera` (settings).
- **`draw` keeps no state between frames and uses no randomness or clock.** No counters, particles or easing carried over. Seeking, looping,
  the theme previews and the export all depend on it. Work out "how long since" from the note list instead (`countUntil`).
- **Support the camera.** In `prepare`, call `planCamera({ grow, targets, view, bars, duration })`; in `draw`, `cameraAt(plan.camera, f.camera, t, plan.beats)`
  gives `{ x, y, zoom, turn }`. That provides every shot type. `targets` are the moving things worth riding along with, one per stem, in `song.midi.parts` order.

- **Every theme has a light and a dark look.** `LOOKS` holds both, with the same names in each, and `wear(look)` is the first line of `prepare` and `draw`.
  `starts` is the one the idea was designed in. Choose the other by hand (the same place at night, or by day), never by inverting. No colour may be
  written outside `LOOKS`, and the look changes colours only, never layout.
- **Use the shared title block.** `drawHeader` shows the title, credit, BPM, key and the board of current notes; `headerSize`, `boardOf` and `extraKeys` prepare it.
  Pass the theme's own colours and font.

`kit.js` has the parts to reuse: `toLines` (any song into up to 8 named lines, plus drums and the voice), `splitVoices`, `onsets`, `barAt`, `beatsOf`,
`spotsOf` (one mark per pitch, with its visits), `rideAlong` (camera targets from those marks), `drumKit` / `struck` (kick, snare, hat and how hard they were just hit), `mix` (two colours),
`chance` (the same luck every time), `speckle` (grain), `painted` (a costly picture made once, in `prepare`),
`countUntil`, `makePath` / `tracePath` / `crossings`, `placeLabels`, `planCamera` / `cameraAt`, easing (`easeOut`, `easeInOut`, `popIn`), `fitText`, `wrapText`.
Add to it when a second scene needs something; leave one-off things in the scene.

## Turning an idea into a scene

1. **Find the rule.** A familiar thing, unrelated to music, that the song operates. Write the mapping as plain sentences at the top of
   the file: what is a part, a note, pitch, loudness, length, a chord, a drum hit, a bar? It should be explainable in one breath.
2. **Every note does something visible, and lands on its start time.** Things that travel leave early and *arrive* on the beat.
3. **Pitch must be readable at a glance.** Up is always higher, bigger jumps look bigger, and the note playing now is named and stands out.
   The first map was hard to follow because its lines ran in any direction.
4. **It accumulates.** The song should leave something behind, so the last frame is a picture worth saving.
5. **Keep it bounded.** The layout depends on the kind of music (parts, pitches), not its length. Five minutes must still fit.
6. **Commit to the real object's own design language** (its colours, type, conventions). Not a generic dark glow with neon.
7. **One or two small true details** (the train map has the boat showing progress, and arrows on the trains).
8. **Then take things away.** The first version was too busy. One effect per event, only the labels that matter, no counters or
   decoration that repeats what is already shown.
