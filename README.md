# CRAFT-IT4SD · Pilot Tools & Formal TLA++ Specifications

Static, dependency-free pilot web tools for the Horizon Europe **CRAFT-IT4SD** replication ecosystem (live pilot: <https://democrafit.vercel.app>), paired with formal **TLA++** (`zoratu/tlaplusplus`) bug and property specifications verified on GitHub Actions.

## Web Tools (`app/`)

- **`/`** — Six-door pilot gateway
- **`/self-assessment-tool`** — Adaptive ecosystem self-assessment (6 strands, 14–16 questions, maturity scoring, rule + similarity-boosted resource recommendations)
- **`/self-assessment-video`** — Animated second self-assessment backed by 8 cohesive single-atelier keyframes (`1280×720` WebP) and 7 zero-seam kinetic transitions (`mp4` + `webm`), isolated from original visit storage and guarded for `prefers-reduced-motion` and `Save-Data`
- **`/videos`** — Frame-by-frame transition review studio with per-frame notes
- **`/map-b` & `/map`** — 3D globe and flat SVG maps of pilot clusters & replication ecosystems with responsive `50dvh` scrollable mobile bottom sheets
- **`/playbook`** — Interactive replication playbook workbench
- **`/resources`** — Searchable, filterable CRAFT-IT4SD resource library

### Local Checks

```bash
node --test app/tests/*.test.mjs
```

## Formal Verification (`specs/`, TLA++)

Each specification models real CraftIT state-machine logic and runs in two configurations via [`scripts/verify.sh`](scripts/verify.sh) and [`.github/workflows/verify-tla.yml`](.github/workflows/verify-tla.yml) using Rust **TLA++** (`zoratu/tlaplusplus`):

- **`<Spec>.cfg` (FIXED):** all safety invariants and temporal properties must hold (`violation=false`).
- **`<Spec>_Buggy.cfg` (BUGGY):** reproduces a real bug and must fail (`violation=true`), proving the invariants catch it.

### Branch-per-Property Verification

| Branch | Specification | Modeled Code & Bug Caught |
| --- | --- | --- |
| `proof/film-stage-lifecycle` | `specs/FilmStageLifecycle.tla` | `app/js/journey/film-stage.js` — stale `show()` token teardown & unguarded reduced-motion playback |
| `proof/edition-storage-isolation` | `specs/EditionStorageIsolation.tla` | `app/js/journey/edition.js`, `visit.js`, `report.js`, `share.js` — cross-edition localStorage/sessionStorage contamination |
| `proof/mobile-map-sheet-visibility` | `specs/MobileMapSheetVisibility.tla` | `app/css/map-b.css`, `map.css`, `map-b/main.js`, `map/app.js` — `75svh` map-hiding sheet & scroll leaking to map |
| `proof/adaptive-journey-routing` | `specs/AdaptiveJourneyRouting.tla` | `app/js/journey/` — score clamping (`0..100`) & strand routing reachability |
| `proof/resource-ranking-determinism` | `specs/ResourceRankingDeterminism.tla` | `app/js/journey/` recommend ranker — impact-level filtering, stage boost & duplicate pick prevention |

Run all 5 locally with TLA++ (or Java TLC fallback):

```bash
bash scripts/verify.sh
# or with Java TLC:
JAVA=/path/to/java TLC_JAR=/path/to/tla2tools.jar bash scripts/verify.sh -java
```
