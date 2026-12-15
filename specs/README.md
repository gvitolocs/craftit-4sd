# TLA+ specs

Five state-machine models of the CraftIT front end, each with a configuration that
reproduces a real bug and one that shows the fix holds. Everything is plain TLA+ 2 -
`EXTENDS Integers, FiniteSets` (plus `Sequences` where a sequence is modelled), no `TLC`
module, no `Json`, no `Bags` - so the same files run through `tlaplusplus` and through Java
TLC, and both see the same integers the JavaScript compares.

| spec | models | the bug `_Buggy.cfg` catches |
| --- | --- | --- |
| `FilmStageLifecycle` | `app/js/journey/stage.js`, `app/js/media.js`, `app/js/motion.js` | a preempted `show()` callback still rewriting the stage (stale `serial`), and a film appended for a visitor in reduced motion |
| `EditionStorageIsolation` | `app/js/app.js`, `app/js/journey/visit.js`, `share.js` | a second edition on the same origin writing the original's literal localStorage keys, so the tool offers to resume a journey the visitor never took |
| `MobileMapSheetVisibility` | `app/js/map-b/main.js`, `app/css/map-b.css` | a 75svh sheet over a 60svh ball, a scroll in the sheet panning the globe, and no resize/orientationchange listener to re-run `syncSheet()` |
| `AdaptiveJourneyRouting` | `app/js/pathfinder.js`, `app/data/journey.json` | `scores()` clamping nothing, and the router returning to a slot it already asked so a stop is never answered |
| `ResourceRankingDeterminism` | `app/js/recommend.js` | impact used as a sort key instead of a filter, and the "not already picked" guard missing so a card repeats |

Every module has the same shape: a header naming the source lines it models, the constants
that switch the fixed and the buggy behaviour, `Init`/`Next`, `TypeOK`, the safety
invariants, and one progress property. Fairness is a conjunct of `Spec` rather than a
hypothesis of the assertion - `Spec == Init /\ [][Next]_vars /\ Fair` with
`PROPERTY` a bare `[]<>(...)` - because that is the shape both checkers' liveness
algorithms are built for.

## Running it

```sh
bash scripts/verify.sh                     # all five, both configurations
bash scripts/verify.sh FilmStageLifecycle  # one spec
```

(Or `chmod +x scripts/verify.sh` and run it directly.) The script needs a checker and takes
the first one it can find:

```sh
TLAPLUSPLUS=/path/to/tlaplusplus bash scripts/verify.sh             # the Rust checker
JAVA=/path/to/java TLC_JAR=/path/to/tla2tools.jar bash scripts/verify.sh -java
```

On this machine that is:

```sh
TLAPLUSPLUS=~/.local/bin/tlaplusplus bash scripts/verify.sh
JAVA=~/tools/jdk-25.0.5.1+2/bin/java TLC_JAR=~/tools/tla/tla2tools.jar bash scripts/verify.sh -java
```

A FIXED run must report no violation and a BUGGY run must report one; anything else -
including a buggy model that passes - is a failure, and the script exits non-zero. It also
deletes the `states/` directories and `*_TTrace_*` files the checkers leave behind.

`.github/workflows/verify-tla.yml` builds `tlaplusplus` once (cargo cache included, no ant
build of Java TLC) and runs one job per spec. Every branch triggers it on push; a
`proof/<property>` branch runs only the spec its name names, any other branch runs all five,
and a hand start can name one spec.

## What is modelled, and what is not

The task named files the repository does not have: there is no `journey/film-stage.js`,
`edition.js`, `engine.js`, `model.js` or `scoring.js`, and neither the class
`.showing-film` nor a `pagehide` listener appears anywhere in `app/`. Each spec models the
code that actually carries the behaviour instead, and names it in its header:

- the stage film is `app/js/journey/stage.js` (`Stage.show`, its `serial` token and its
  `!motionOff()` append guard) together with `app/js/media.js` and `app/js/motion.js`;
- storage isolation is the literals in `app/js/app.js` (`STORAGE_KEY`, `save`, `storage`,
  `renderIntro`) and the per-tab half in `app/js/journey/visit.js`;
- adaptive routing is `app/js/pathfinder.js` (`nextScenarioId`, `followupFor`, `answer`,
  `undo`, `scores`);
- the resource ranking is `app/js/recommend.js` (`eligible`, `impactMatches`,
  `adjacentStages`, the comparator in `recommend`, `DUPLICATE`).

The state spaces are deliberately small, because the point is a check that finishes in
seconds rather than one that covers every document:

- `FilmStageLifecycle`: four stops, two clips, a budget of `MaxShows = 4` show calls.
- `EditionStorageIsolation`: two editions, two storage keys, the stored value reduced to
  "which edition wrote it"; `craftit.size.v1` is the same shape and left out.
- `MobileMapSheetVisibility`: three viewports and three places; the scroll offset stands in
  for a gesture, the viewport is measured in 100 lines rather than pixels.
- `AdaptiveJourneyRouting`: three of the six stops (they are isomorphic to the router), four
  strengths including the two out-of-range ones a bank edit can produce, `MaxBacks = 2`.
- `ResourceRankingDeterminism`: four resources, `MaxPicks = 3`, `MaxReranks = 2`, one
  resource per (theme, size) so the theme and size keys order nothing and are dropped.

Ties are left nondeterministic where the code breaks them by a name comparison: `compareTail`
is a total order in JavaScript and an arbitrary choice among equal ranks in the model, which
is the weaker claim. Ordering properties are therefore stated as "nothing unpicked outscores
a picked card", not as an exact sequence.

Both checkers are run without a deadlock requirement (`--allow-deadlock`, and Java TLC's
`-deadlock` switch, which turns that check off). One model has a state with nothing left to
do, and that is the point of it: in `ResourceRankingDeterminism` a stop whose cards are all
chosen and whose rerank budget is spent is a finished report. The other four keep an action -
a tap, a reload, a new visit - enabled in every state.

## `MaxScoreReachability` (`proof/max-score-reachability`)

Proves across all 6 desks (`make`, `business`, `learn`, `support`, `policy`, `research`) and all 4 scopes that the 16-step `embedded` (`strength = 3`) reply path triggers the 2 follow-ups (`learning.proof`, `business.proof`), honors `maxFollowups = 2`, assesses every strand, and scores **100 in all 6 categories** (`FIXED=pass`), while the negated reachability invariant `NoPerfectAllSixWitness` is refuted by a concrete 16-step witness trace (`BUGGY=violation`).
