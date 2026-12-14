# SignalFlow intro film

A ten-second, 60 fps intro for LinkedIn and X, rendered from code so every word, number and logo stays editable.

**Premise:** scattered visitors become the one fix that grows the store. The orange signal dot is the object tracked from the first frame to the last, where it seats into the logo.

| Time | Picture | Sound |
| --- | --- | --- |
| 0.00–1.20 | Pull back from the signal dot as visitors stream in | Dry ticks |
| 1.20–2.60 | "Your growth is *leaking.*"; funnel bars rise | Two offset taps |
| 2.60–4.15 | Scan finds Product → Cart; LEAK stamps; drips fall | Ticks, latch, drips |
| 4.15–5.40 | Pointer presses "Run a test"; dark circle wipe from the tip | Click at contact, rounded impact |
| 5.40–7.35 | A/B lift counts to +6.9%; "+214 orders / month" stamps | Roller ticks, duck, stamp |
| 7.35–8.20 | Staggered diagonal planes carry the accent across | One landing |
| 8.20–10.00 | Logo assembles, dot seats, wordmark, tagline, hold | Latch, then quiet |

All figures in the film (funnel counts, +6.9% lift, +214 orders, "Northwind" style examples) are illustrative sample values, not customer data.

## Files

- `scene.html`: the film. `renderAt(t)` draws any time `t` in seconds; layouts `wide` (1920×1080) and `tall` (1080×1350, 4:5 feed).
- `timeline.json`: beats and sound events in seconds, shared by picture and sound.
- `render.mjs`: headless Chromium frame capture piped to ffmpeg (H.264, yuv420p, Rec.709, CFR, fast start, 48 kHz AAC).
- `audio.py`: synthesises the contact sounds and the quiet bed from `timeline.json` (numpy only; no third-party samples).
- `audit.py`: checks size, frame rate, frame count, duration and audio, and flags isolated frame-difference spikes and black frames.
- `fonts/`: Geist, Geist Mono and Instrument Serif (SIL Open Font License), the same faces as the site.

## Render

```bash
python3 audio.py
node render.mjs --layout wide --audio out/mix.wav --out out/signalflow-intro-16x9.mp4
node render.mjs --layout tall --audio out/mix.wav --out out/signalflow-intro-4x5.mp4
python3 audit.py out/signalflow-intro-16x9.mp4 --size 1920x1080 --fps 60 --seconds 10 --audio yes
```

Stills: `node render.mjs --layout tall --still 3.7,6.75,9.9`. ffmpeg runs with `-n`, so export to a fresh filename.
