# MIDI visualizer

Drop in a MIDI file, a song, or both, and get a looping vertical (9:16) video for your music.

![Eight themes drawing the same song](preview.png)

- **8 themes**, each with a light and a dark look: Metro map, Basic notes, Botanical, Birds on wires, Vending machine, Paper mountains, Print shop, Cats and yarn
- **MIDI + audio** shows the exact notes with your real recording
- **Audio alone** works too: vocals, melody, harmony, bass and drums are picked out by ear (an estimate, not perfect)
- **BPM and key** are read from the MIDI or predicted, and can be edited
- **Stems** can be renamed, hidden, muted or removed one by one
- **Camera** shots that follow the music
- **MP4 export**, 1080 x 1920, with sound

Everything runs in your browser. Your files are never uploaded.

## Use it

Open the page, drop your files, pick a theme, press **Export MP4**. Use a recent Chrome or Edge for the export.
In those browsers you can also install it as an app, from the button in the address bar.

To run it on your own computer, download this folder and start any local web server in it, for example:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Make your own theme

A theme is one file in `scenes/`. Copy `scenes/template.js`, add it to `index.html`, and read [SCENES.md](SCENES.md).
It is plain JavaScript: no libraries, nothing to build.

## License

[MIT](LICENSE)
