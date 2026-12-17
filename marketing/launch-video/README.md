# SignalFlow product film

A fifteen-second, 60 fps product tour for LinkedIn and X, rendered from code so every word, number and logo stays editable. It is separate from `../intro-video` (the ten-second funnel-leak story).

**Premise:** one line of code becomes a whole growth studio. The orange signal dot leaves the typed script tag, rides through each module and seats into the logo.

| Time | Picture | Sound |
| --- | --- | --- |
| 0.00–1.60 | Close on the editor; the tracker tag types itself; Enter releases the dot | Key ticks, click |
| 1.60–3.90 | 01 Track: "Every visit, *decoded.*" Live events slide into the feed | Small taps per event |
| 3.90–6.90 | 02 Funnels: camera pans; bars rise; the scan flags Product → Cart | Ticks, latch, drips |
| 6.90–9.50 | 03 Tests: Variant B lift counts to +6.9%, 96% sure | Latch, roller ticks, tap |
| 9.50–12.20 | 04 Churn: the dot rides the gauge to 0.74; AT RISK stamps | Accelerating ticks, duck, stamp |
| 12.20–13.00 | Staggered diagonal planes carry the accent across | One landing |
| 13.00–15.00 | Logo assembles, dot seats, wordmark and tagline, hold | Latch, then quiet |

The video does not say "launch"; the post copy in `POSTS.md` can. All figures (event values, funnel counts, +6.9% lift, 0.74 churn risk, "Lumen Supply Co.") are illustrative sample values. The tracker tag shown matches the real `sf.js` snippet, with a relative path because no public domain exists yet.

## Render

```bash
python3 audio.py
node render.mjs --layout wide --audio out/mix.wav --out out/signalflow-product-16x9.mp4
node render.mjs --layout tall --audio out/mix.wav --out out/signalflow-product-4x5.mp4
python3 audit.py out/signalflow-product-16x9.mp4 --size 1920x1080 --fps 60 --seconds 15 --audio yes
python3 audit.py out/signalflow-product-4x5.mp4 --size 1080x1350 --fps 60 --seconds 15 --audio yes
```

Stills: `node render.mjs --layout tall --still 0,5.9,11.2`. ffmpeg runs with `-n`, so export to a fresh filename. `render.mjs`, `audio.py` and `audit.py` are shared in design with the intro film; fonts are Geist, Geist Mono and Instrument Serif (SIL Open Font License).
