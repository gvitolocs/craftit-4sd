# Media for the self-assessment tool

Optional. If `manifest.json` is missing or broken, the tool runs with the SVG
shapes only (no film, no photos).

Every file named `*.placeholder.*` is generated test media (brand-colour
gradients) and is meant to be replaced. Replace a file under the same name, or
add the real file and change its path in `manifest.json`.

## manifest.json

Paths are relative to this folder.

```json
{
  "intro": {
    "webm": "intro.webm",
    "mp4": "intro.mp4",
    "posterFirst": "intro-first.webp",
    "posterLast": "intro-last.webp",
    "duration": 6
  },
  "strands": {
    "learning": {
      "wide": { "avif": "learning-wide.avif", "webp": "learning-wide.webp" },
      "portrait": { "avif": "learning-portrait.avif", "webp": "learning-portrait.webp" },
      "alt": "What the photo shows, for screen readers",
      "sourceUrl": "https://… (optional: the credit links here)"
    }
  },
  "results": { "wide": "…", "portrait": "…", "alt": "…", "sourceUrl": "" }
}
```

- `intro`: the hero film. `webm` should be AV1 (`av01`), `mp4` H.264 as the
  fallback. It plays once, muted. `posterFirst` must be the film's first frame
  and `posterLast` its last frame, so the swaps are invisible. `duration` is in
  seconds (a guard ends the film if playback stalls). With reduced motion, and
  in embed mode, only `posterLast` is shown.
- `strands.<id>`: one still per strand id in `data/strands.json`, shown in the
  step header in black and white under a duotone of the strand colour.
- `results`: the still for the results header, shown in colour.
- `wide` / `portrait`: a single path (`"x.jpg"`) or one path per format
  (`{ "avif": …, "webp": … }`). Portrait is used up to 640 px wide. Wide
  stills of about 1600–2400 × 600–900 px work well; the header crops to cover.

`tests/data.test.mjs` checks that every path in the manifest exists.
