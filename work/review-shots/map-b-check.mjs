/** Run from the repo root: node work/review-shots/map-b-check.mjs
 *
 * "/map-b" is version B of the map: a ball of wound wool over a sea of one flat blue, the nine places sewn on as
 * patches, its threads drawn as globe.gl arcs that travel as dashes without end, six strand chips beside it and a
 * grouped list. Every run is played three ways at a desktop and at a phone size — WebGL on (swiftshader, so
 * globe.gl really draws), WebGL off (getContext answers null for webgl, webgl2 and experimental-webgl, so the still
 * version stands) and reduced motion — which makes six runs, each with its own page:
 *
 * a. no console error and no page error, read once the last click of the run has been played;
 * b. no request leaves 127.0.0.1, over the whole run;
 * c. nine button.eco-row, six .chip and nine button.patch. A globe keeps the patches of its far side in the DOM and
 *    only hides them, so the count is of the DOM, waited for up to 15 s;
 * d. a chip toggles its aria-pressed, and toggles back;
 * e. clicking the row for flanders fills #eco-card with "Can share" and "Wants to learn" and at least one
 *    button.eco-link, and presses the flanders patch;
 * f. Escape clears the selection;
 * g. clicking a patch that is on the screen opens its card (without WebGL every patch is on the screen);
 * h. at 360 px wide nothing scrolls sideways;
 * i. without WebGL #globe-note is shown and the first list row does not sit further down the document than two
 *    viewport heights — the list is the record and is not pushed away;
 * j. with WebGL #globe holds a canvas and #globe-note stays hidden.
 *
 * k to p are the Europe-only ball (change CF-R276). They run straight after g, since a drag needs the ball on the
 * screen, and read the view off the host element globe.js writes it to (#globe's data-lat, data-lng and data-alt).
 * Where the ball rests is read off #globe itself once the page has settled at the size it stands at (CF-R356), not named
 * here: the owner has it centred on the nine places with their names, so the view is worked out per box size — 53.2,
 * 10.86 at 1440 px and 51.17, 14.93 at 360 px, say — and every lean, spring-back and held view below is measured from
 * that reading of that page.
 * Before each of k, l and m the page is scrolled so the part of #globe it shows stands in the middle of the window,
 * with page left to scroll into and room to pull in every direction: a ball parked at the top or the foot of the
 * screen hands a drag one edge to run into and leaves the wheel with nothing under it.
 *
 * k. with WebGL, four long drags — left, right, up, down, each one and a half times the ball across — lean it that
 *    way by at least two degrees and never carry the centre past 8 degrees up or down and 12 degrees aside of the
 *    view it rests on;
 * l. it is back on that view within 2 s of letting go;
 * m. a wheel over the ball scrolls the page and leaves the zoom (data-alt) alone;
 * n. all nine patches are on show and lie inside the #globe box, each still 44 px to tap and none standing on
 *    another; the closest pair is printed, since a crowded phone is the one that would show it;
 * o. with motion off, one long drag to the lower left leaves the view exactly where it was;
 *
 * p is the caption the owner asked for, and r to v the threads change CF-R314 asks for, calmed by CF-R323 — globe.gl
 * arcs that travel as dashes without end on the ball that draws, the same dashes standing still with motion off, and one
 * flat blue for a sea. A link wears that pattern from the first pixel it paints and grows by its own draw range
 * (CF-R370 took out the whole line it used to be drawn as and the hand into the dashes it was handed over by), so a
 * thread is read off the material its dash runs on and not only off a picture, which cannot tell a dash from a line. The
 * ball publishes all three of the sewing on itself: #globe's data-threads, data-dash and data-dash-ms. They run in every
 * mode at both sizes, on a page brought back to rest with nothing chosen:
 *
 * p. nothing is written under the ball about leaning it: no #globe-hint and no .globe-hint on the page, globe.gl's own
 *    control note takes no room inside #globe, and no room is left for a caption — with #globe-note hidden the
 *    .mb-globe box is exactly as tall as the ball. #globe carries an aria-label saying what it is, and that label offers
 *    a drag only on the ball that takes a hand.
 * r. data-threads names the number of arcs drawn, and it is the number the page owes — the same derivation over
 *    app/data/ecosystems.json, run here on the same file — which is one arc per pair of places that offers and wants,
 *    the whole 30 of them at rest at a phone's column as at a desk's width: the ball thins nothing at any width.
 * s. on the ball that draws, ten seconds past the load, data-dash reads "on", data-dash-ms puts the trip of one dash
 *    along its arc between DASH_MIN and DASH_MAX, and two pictures of the ball SHOT_GAP apart are different pictures:
 *    the dashes travel. A dash that is asked to crawl is why SHOT_GAP is seconds and not the 400 ms it was: within 400 ms
 *    a thread running 6 1/2 s along its arc has moved a few hundredths of it, the two pictures can come back the same
 *    size and shape of dash in the same place, and the check reports a ball that stands still. The interval is measured,
 *    not the distance travelled, so a longer space between the two pictures asks the same thing of the page and cannot
 *    miss a dash that is only slow.
 * t. they travel with a chip on too.
 * u. the sea is one colour: a grid of points read off the picture of the ball, kept clear of every patch and of every
 *    coast by only counting a point whose square of pixels is one colour. All of them wear that one colour — none is
 *    allowed to disagree with it, SEA_FLAT wide — and every channel of it sits within SEA_TOL, three, of #8faac8. The
 *    water is no longer painted: it is the CSS background of #globe seen through the canvas, which is what the picture
 *    has to read back. No yarn is wound into it.
 * v. what a pick does: with each chip switched on in turn, data-threads counts that strand's threads and nothing else —
 *    all of them, at either width — and the patches none of them reach carry .patch--faded while the reached ones do
 *    not, every patch still taking a click and standing back without vanishing. With a place chosen data-threads counts
 *    only the threads that touch it, all of them at either width. Clearing either brings the rest back. Every reading
 *    here is taken on a page the check has itself brought back to the rest the reading names — nothing chosen and this
 *    one pick on — and that pick is cleared again whatever the assertions made of it, so a toggle or a place an earlier
 *    block left standing is never read as part of this one: a place chosen under a chip keeps only the threads that
 *    touch it, and a strand that runs past that place leaves the ball with nothing sewn and a data-threads of "0".
 *
 * Nothing in r, s, t or v reads the ball at a time off the click. The ball holds its first sewing until its opening is
 * over (app/js/map-b/globe.js sews the arcs out of the picture and brings them on once its patches have stopped
 * moving), which runs from the data landing and not from the page beginning,
 * and a software GL on a loaded machine runs those seconds long: a check that waits 900 ms and then reads data-threads
 * reads the "0" the ball was built with and reports no faded patch, both of which the page goes on to do a moment later.
 * Each reading is therefore waited out within STATE_MS, and STATE_MS is only ever a bound on how long the check looks —
 * the count owed, the fading owed and the dash owed are the page's own and are never moved to meet what is read.
 *
 * s2. with motion off data-dash reads "off", two pictures of the ball SHOT_GAP apart are one and the same picture, and
 *     every link's knobs stand on the resting pattern with a phase that never moves: the threads are dashed and nothing
 *     travels. (CF-R370: this used to ask for whole lines, which is what the picture alone could not tell apart.)
 *
 * Two more of CF-R314 run where they are read best. On the ball that draws, at both sizes, a watcher started before
 * the page's own scripts records every patch's box against #globe each frame, from the first frame that shows one until
 * PATCH_HOLD frames in a row past PATCH_FIRST agree on all of them: no patch's centre may stand more than PATCH_DRIFT px
 * off the centre it ends in, which is the reading CF-R327 asks for in its place (A2) — the box may grow under the scale
 * animation the places are sewn on with, and the place they stand in may not. And at 375 px wide, with a place chosen
 * and the sheet up, the card's close control stands at least CLOSE_GAP px off the text box of the place name.
 *
 * q is the zoom change CF-R287 asks for, on the ball that draws and on the still that stands in for it:
 *
 * q. the patches' own bounding box covers at least 60% of the #globe box across or down, at both sizes — Europe filling
 *    the picture instead of standing small in the middle of it.
 *
 * q2 is the opening change CF-R307 asks for, on the ball that draws, at both sizes — the letter runs on from q, every
 * single one below it being taken by the land:
 *
 * q2. the first view #globe ever reports is the view it rests on. The reading is caught by an observer that runs before
 *    the page's own scripts and stops at the first write of data-lat, data-lng and data-alt, so the ball cannot turn,
 *    swing or zoom its way into place after the frame it is first drawn on.
 *
 * w to z are the land (CF-R305), read in every mode at both sizes off the box the ball is built in, in the eight tints
 * CF-R336 hands it:
 *
 * w. the land colours itself: every country that neighbours another in the picture has a fill, every fill on the land is
 *    one flat #rrggbb, none of them near the sea blue, and the whole land is painted from at most sixteen colours —
 *    eight families cut two ways, and no gradient anywhere. Every country that holds no place wears one of the eight
 *    ordinary entries of PASTELS, within LAND_TOL in each of its three channels.
 * x. no two neighbouring countries the picture frames wear one and the same tint: the pairs are found here, from
 *    app/js/map-b/land.js, either by a coordinate of that file the two hold in common — a border, and so a neighbour
 *    always — or by their coasts facing one another over water within COAST_NEAR km, a coast being a ring point no other
 *    country holds and the straight segment between the two points of a pair running over no country. Bulgaria and
 *    Albania are the pair allowed to wear one tint (CF-R346); France and the United Kingdom are named on their own
 *    account as different, being the neighbours the Channel between them makes. Every such pair owes DELTA_E of
 *    CIEDE2000 besides, which is a distance the eight tints keep from one another.
 * y. the eight countries the data puts a place in are the stronger set: the weakest of their fills stands further from
 *    paper than the strongest of every other country's, by at least eight, and each of the eight wears one of the eight
 *    held entries of PASTELS_HELD — the same families drawn nearer their own colour, within LAND_TOL per channel.
 * z. one land in every picture of it — the ball that turns, the still that stands in for it and the ball with motion
 *    off colour the same countries the same way — and in the still the paths really are drawn in those fills, seamed
 *    in one thin unbroken paper line with no dash in it.
 *
 * The opening sequence is CF-C074's, read as CF-R327 asks for (A1 to A7 below). The page publishes it on itself:
 * #globe's data-intro — "pending" while places are still to come, "running" while they are coming on, "done" once they
 * have — every patch's data-shown="true" as it appears, and data-threads as the links drawn so far. A watcher run
 * before the page's own scripts records all of it from the page's first moment, so the order the places come in, the
 * steps the count climbs and the span of "running" are read off the page's own record and never off a guess at how
 * long an opening takes. The rest of the run waits on data-intro="done" for the same reason: the page says when it is
 * over, and a check that sleeps a fixed four seconds is guessing at it.
 *
 * A1. WebGL, at both sizes: the nine places come on one by one, in the order A B C D 1..5 — the markers the data gives
 *     them, the four pilots first — and every one of them comes on.
 * A2. WebGL, at both sizes: no patch's CENTRE moves more than PATCH_DRIFT px from the centre it ends in. The reading
 *     is of centres and not of boxes, since a patch may grow or shrink under the scale animation it is sewn on with;
 *     this is the box assertion CF-R314 had, adapted rather than added beside it.
 * A3. WebGL, at both sizes: data-threads climbs — it never falls back, and passes through more readings than the two
 *     an opening and a closing would give — and ends on the total the data owes.
 * A4. WebGL, at both sizes: data-intro reaches "done" within INTRO_DONE_MS of "running".
 * A5. WebGL, at both sizes, on a page of its own since a click ends the opening the run's page is watching: a click on
 *     a place while data-intro is "running" sets it to "done" and shows that place's selection within PICK_MS.
 * A6. at 375 px wide under a 4x CPU slowdown, on a page of its own: no long task over LONG_TASK_MS begins after
 *     "running" starts, read off PerformanceObserver's longtask entries.
 * A7. reduced motion, at both sizes: all nine are shown at once and data-intro reaches "done".
 *
 * A8 is CF-R353's, on the ball that draws and on a page of its own at 1280x800 and at 375x740:
 *
 * A8. each of the nine places chosen one at a time, and the choice cleared after every one of them: once the ball has
 *     been carried back onto the screen and left at rest, the chosen button's own centre stands within SEAT_GAP px of
 *     the place its threads end at — the coordinate the layer wrote onto that button, plus the room nudged between the
 *     patches — and no .patch button carries a computed `scale` of anything but "none". A button grown under a scale of
 *     its own is the fault this reads for: the scale is worked about the button's middle and so carries the place the
 *     layer wrote with it, which stands a chosen patch off the place its threads end at.
 *
 * A9 is CF-R359's (change CF-C074), on the ball that draws and on a page of its own at each of four widths — 375, 768,
 * 1280 and 1600 px across:
 *
 * A9. at rest, all nine places stand inside the #globe box whole — the button and every word of the name it wears — and
 *     so do the six ground points of Europe's own edges (EUROPE_EDGE in app/js/map-b/globe.js), projected here off the
 *     view #globe reports (its data-lat, data-lng and data-alt once the page has settled at that width) with the fov
 *     globe.js reads off its camera. Nothing here names a centre: the view is read, and the projection is this file's own
 *     copy of the one globe.js plans its camera with, so a picture centred anywhere on Europe still owes the same box.
 *
 * A10 is CF-R362's (change CF-C074), on the ball that draws and on a page of its own at 375, 768 and 1280 px. The owner
 * has moved the city names from the side of their patch to under their dot, so this reads where they stand now and asks
 * nothing of a side — no name is owed left or right of anything, and nothing is written here about the four the old plan
 * named:
 *
 * A10. every name's centre stands within NAME_ALIGN px of the centre of its own dot across, and the whole of the name
 *      below that dot (NAME_HAIR of subpixel room); its lines are two, and they are the data's own city over the data's
 *      own country, the city's box above the country's (app/data/ecosystems.json, read here); its font is not smaller
 *      than the width's floor — NAME_BIG at 1280 px and NAME_SMALL at a phone's column; no two names lie over one
 *      another, the words being measured as the ink they paint and not as the padded box they sit in; no name lies over
 *      another place's dot either, by more than NAME_HAIR px across and down; and every name stands whole inside the
 *      #globe frame at rest, as A9 has it. Then the hand, on a page of its own (CF-R366): a real page.mouse.click on a
 *      desktop's page and a real
 *      page.touchscreen.tap on a page opened with touch at 375 px, at the middle of each of the nine names in turn, is
 *      owed to press that place's patch and that place's row and no others, under a card titled with that place's own
 *      name out of the data. Nothing is forced: the point asked of the page is the point its words are painted at, so a
 *      name the page has hung out of the pointer's reach — words with the hand's events off, or words off the screen —
 *      fails here. Each turn clears its choice and waits the ball home before the next name is read.
 *
 * A11 is CF-R370's (change CF-C074), on the ball that draws, at 1280 and at 375 px — the two windows A8 is read in — and
 * on pages of its own, since the picks, chips and clears it plays are left for no other reading and the click it plays
 * ends the opening it is watched through:
 *
 * A11. a watcher run before the page's own scripts stands on the Globe factory, and on every animation frame of the page
 *      reads the dash knobs off every link that has a pixel on the ball — off the uniforms of the material globe.gl's
 *      own ticker moves, which is the only place the dash a thread wears can be seen: a picture of the ball cannot tell a
 *      dash from a line. Two things are owed of it. The pattern never differs from the resting one: dashSize REST_DASH
 *      and gapSize REST_GAP, the values globe.js calls DASH_LEN and DASH_GAP, within DASH_TOL, on the first frame a link
 *      shows and on every one after, so there is no whole line to be drawn and no hand into the dashes. And the phase
 *      only ever grows evenly: from one frame of a link to the next, dashTranslate may not go back at all and may not
 *      advance by more than the swiftest thread the page is owed runs (one arc in DASH_MIN ms) over the time those two
 *      frames really stood apart, times STEP_SLACK of that and plus STEP_ROOM of standing room — the time being measured
 *      on the page and never assumed, a software GL running its frames as slowly as it likes, and a wrap of the pattern's
 *      own period, of a whole arc or of the ticker's modulus being read as the step that went round rather than the one
 *      that jumped. A link the ball is not painting is not read, since it has no pixel to have a dash on: hidden,
 *      uninked, or grown out of nothing by its draw range. It is read through the opening, a place pick, a chip, a clear
 *      and again on a page of its own through a click that lands while the opening is still running, and the record has
 *      to have seen TOTAL of the links the data owes — a reading that caught nothing would pass on an empty page.
 *
 * Four frames of each run go to $SHOTS, else os.tmpdir()/map-b-shots, never into the repo: the page after four
 * seconds, a chip on, the card open, and the whole page scrolled to the bottom. A5 leaves one frame of its own, and A6
 * leaves none — a picture taken under a 4x slowdown is a long task of its own, and A6 is read on the long tasks. A9, A10,
 * A11 and A8 leave none either: they are read on boxes, on views, on knobs and on what a hand gets, and a picture would
 * only cost the run their frames.
 *
 * CF-C099 is the owner's mobile finding, and it is read at three windows on pages of its own — 375x812 upright, 844x390
 * held sideways on a touch screen, and 1440x900 at the desk:
 *
 * CF-C099. choosing a place opens #eco-card as a fixed sheet on the foot of the screen that takes no more than
 *     SHEET_SHARE of the window, so the ball keeps its ground above it, with its Close on show; that Close clears the
 *     choice, takes the sheet down and hands the focus back to the row that opened it; and a wheel over the profile runs
 *     the sheet's own scroll alone, leaving the ball's box and the page behind it exactly where they were. At the desk the
 *     card is the tile in the column it has always been, with no sheet over the page and its own Close still clearing the
 *     choice.
 *
 * node work/review-shots/map-b-check.mjs --serve 4321 only serves app/ on that port until it is killed.
 * Served with the host's cleanUrls, as app/vercel.json turns them on for the pilot: /map-b is app/map-b.html.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

/* The parts of app/map-b.html this check reads. If the page names them differently, they change here and nowhere else. */
const CHIP = '.chip';
const ROW = 'button.eco-row';
const PATCH = 'button.patch';
const CARD = '#eco-card';
const GLOBE = '#globe';
const NOTE = '#globe-note';
const HINT = '.eco-card-hint';
const CAPTION = '#globe-hint, .globe-hint';
const NAV = '#globe .scene-nav-info';
const TITLE = '.eco-card-title';
const CLOSE = '.eco-card-close';
const BODY = '.eco-card-body'; // the profile's own room inside the sheet (CF-C099)
const NAME = '.mb-name'; // the words a place wears (CF-R362: under its dot, not beside it)
const DOT = '.patch-marker'; // the dot the name is owed to stand under
const PLACE = 'flanders'; // the row the card check clicks; the data calls it "Flanders, Belgium"
const DESKTOP = [1440, 900];
const PHONE = [360, 740];
const PATCH_MS = 15000; // how long the DOM count waits for the nine patches, a globe's far side hides some of them
const BELOW = 2; // viewport heights: how far down the document the first row may sit when the still version stands

/* The threads (CF-R314, calmed by CF-R323): globe.gl arcs that travel as dashes without end, with the number of them,
   whether they travel and how long one trip along the arc takes published on #globe as data-threads, data-dash and
   data-dash-ms. The ball sews one arc per pair of places that offers and wants, at every width, so nothing here thins
   the count for a narrow column. DASH_WAIT is how long past the load the two pictures that prove the dashes travel are
   taken, SHOT_GAP the space between them. A patch's centre may not move
   PATCH_DRIFT px off the centre it ends in between the first frame that shows one and the frame the watcher gave up on,
   which it does once PATCH_HOLD frames have agreed on every box, never before PATCH_FIRST of them and never past
   PATCH_FRAMES or PATCH_WAIT. The reading is of centres and not of boxes since CF-R327 (A2): a patch sewn on under a
   scale animation grows and shrinks where it stands, and the place it stands in is what is owed. CLOSE_GAP is the air
   the sheet leaves between its close control and the name.

   SHOT_GAP went from 400 ms to three seconds because the dash went from 1600 ms to four times that: a thread that
   spends 6 1/2 s crossing its arc moves a few hundredths of it in 400 ms, the two pictures of the ball can come back
   the same picture, and the check reports a ball standing still for one that is only slow. The interval is what is
   measured, never the distance, so the longer space asks exactly as much of the page and cannot miss a crawl.

   STATE_MS bounds how long a reading of the sewn ball is looked for. It is not an expectation of the page and moves
   none of them: globe.js holds its first sewing until the ball has settled onto Europe and its opening is over, which
   runs from the data landing rather than from the page beginning, and a software GL on a loaded machine spends those
   seconds generously — so a check that clicks and waits a fixed moment reads the "0" the ball was built with. What
   is owed is still the page's own count; a wait that runs out hands back whatever the ball ended on and fails with
   that number. */
const DASH_WAIT = 10000;
const SHOT_GAP = 3000;
const DASH_MIN = 6000;
const DASH_MAX = 7000;
const STATE_MS = 20000;
const PATCH_DRIFT = 1;
const PATCH_HOLD = 6;
const PATCH_FIRST = 24;
const PATCH_FRAMES = 900;
const PATCH_WAIT = 15000;
const CLOSE_GAP = 16; // px: the air the sheet leaves between its close control and the name (CF-C099 asked for 16)

/* The dash knobs (CF-R370, change CF-C074). A link used to be drawn as one whole dash of its own length and handed to
   the resting pattern at the end of the trip; the page now puts that pattern on it as its first pixel and grows it with
   the geometry's own draw range, so what a thread wears is read off the material globe.gl's ticker moves and not off a
   picture, which cannot tell a dash from a line. REST_DASH and REST_GAP are app/js/map-b/globe.js's DASH_LEN and
   DASH_GAP; DASH_TOL is the share of an arc length a reading of either may stand off the pattern it was written — the
   page writes the number itself, so this is float room and nothing an eye could see; PHASE_EPS the same room on the
   phase before a reading counts as having gone back; PHASE_UNIT the whole of an arc, the unit the pattern is cut in; and
   PHASE_WRAP the modulus globe.gl's own ticker keeps the phase under (1e9, seen in js/vendor/globe.gl). A phase is owed
   to grow at the pace of the swiftest thread the page may run — one arc in DASH_MIN ms, DASH_MIN being the floor s puts
   under data-dash-ms — so STEP_SLACK times that pace over the time between the two readings, plus STEP_ROOM of standing
   room, is the most one frame may show. The time is measured off the page and never assumed, a software GL running its
   frames as slowly as it likes. DASH_SEEN is the fewest frames of a page that counts as having looked at it,
   DASH_FRAMES bounds the watching itself (the record is a handful of numbers however long it runs, so this is only a
   refusal to spin forever) and BAD_CAP the disagreements kept for the failure. DASH_AFTER is the room of frames left
   after the last click of A11's run before its record is read, the ball having just been handed the whole of its
   sewing. */
const REST_DASH = 0.18;
const REST_GAP = 0.07;
const DASH_PERIOD = REST_DASH + REST_GAP;
const DASH_TOL = 1e-6;
const PHASE_EPS = 1e-9;
const PHASE_UNIT = 1;
const PHASE_WRAP = 1e9;
const STEP_SLACK = 3;
const STEP_ROOM = 0.01;
const DASH_SEEN = 24;
const DASH_FRAMES = 20000;
const BAD_CAP = 8;
const DASH_AFTER = 1200;

/* Where a chosen place stands (CF-R353, A8). The layer writes each patch's projected coordinate into the button's own
   `transform` and the room nudged between the patches into its `translate`, so the place a patch owes is the layer's top
   left plus the two of them, and the centre read off its box may not stand SEAT_GAP px off it. A centre is at rest once
   two readings SEAT_MS apart agree on it within SEAT_EPS, and SEAT_WAIT bounds how long that is looked for — a bound on
   the looking and never an expectation of the page. PICKED_SIZES are the two windows A8 is read in, on the ball that
   draws and each of them on a page of its own — the same two A11 is read in (CF-R370). */
const SEAT_GAP = 24;
const SEAT_EPS = 0.05; // px: two readings of a centre this close are one and the same place
const SEAT_MS = 150; // between the two readings, and the room the renderer is given to write the last of them
const SEAT_WAIT = 5000; // how long a seat at rest is looked for before the reading is taken on whatever it ended on
const PICKED_SIZES = [
  [1280, 800],
  [375, 740],
];

/* The resting frame at four widths (CF-R359, change CF-C074): the windows A9 is read in, each on a page of its own, and
   the six ground points of Europe's own edges — EUROPE_EDGE in app/js/map-b/globe.js, the coast the nine places do not
   reach but the picture must — which the resting view is fitted to as well as the places. FRAME_FOV is the field of view
   globe.js reads off its own camera and keeps as FOV's own where there is no camera to ask (a three PerspectiveCamera's
   default of 50), and EDGE_ROOM the ground a projected point is given over the edge of the box: the view it is projected
   with is read off #globe to two decimal places of a degree and three of a radius, and a point standing a hair over the
   line is not a picture that leaves Europe. */
const FRAMED_SIZES = [
  [375, 740],
  [768, 1024],
  [1280, 800],
  [1600, 900],
];
const GROUND = [
  [36, -9.5],
  [36, -5.5],
  [52, -10.5],
  [36.5, 15],
  [35, 25],
  [71, 25],
];
const FRAME_FOV = 50;
const FRAME_DEG = Math.PI / 180;
const EDGE_ROOM = 2; // px

/* The names under their dots (CF-R362, change CF-C074): the owner moved the city and the country from the side of the
   patch to beneath its dot, so A10 reads where they stand now. The three widths it is read in, each on a page of its own
   — the ball is planned for the box it stands in, so a name fitted at 1280 px says nothing about one at 375. NAME_ALIGN
   is the px a name's own centre may stand off the centre of the dot it is hung under, sideways: the name is centred on
   the dot and not on the button, and a name slid aside of its dot reads as some other place's. NAME_HAIR is the px a name
   may run up into its dot's box for — subpixel layout, and nothing more: "below the marker" means the whole of it below.
   NAME_ROW is the same room between a name's two lines, so a city standing over its country is measured and not guessed.
   NAME_SMALL and NAME_BIG are the smallest font a name is read at at a phone's column and at a desk's width: the size is
   lerped between the two widths, so a name at 10 px on a phone and 11 px at 1280 px is the whole of the range, and either
   read smaller is words no hand can pick out over the land. PICK_ANSWER_MS bounds how long a name's own click is waited
   an answer for — a bound on the looking, as every other wait here is. */
const NAME_SIZES = [
  [375, 740],
  [768, 1024],
  [1280, 800],
];
const NAME_ALIGN = 18; // px
const NAME_HAIR = 1; // px
const NAME_ROW = 1; // px
const NAME_SMALL = 10; // px, at a phone's width and anything narrower
const NAME_BIG = 11; // px, at a desk's width and anything wider
const NAME_DESK = 1280; // px of window the second of the two is read at
const PICK_ANSWER_MS = 4000;

/* The opening sequence (CF-C074, read as CF-R327 asks for). INTRO_WAIT bounds how long the check looks for the opening
   to be over and is never an expectation of the page; INTRO_GRACE is what a page that never learns the word at all is
   given before the run stops waiting for it — the still picture that stands in for a browser without WebGL has no
   opening of its own, and a check that waited INTRO_WAIT for a word no page writes would only be slow. FIRST_MS is
   the room left after "done" for the last frames of the settle and the first frame of the run, in place of the four
   seconds the check used to spend guessing when the page would be ready.

   PICK_MS is what a click during "running" is owed to end the opening and show its selection in, and INTRO_SETTLE how
   long the record of the opening is looked at for the watcher to have stopped on it, so the record read is the whole of
   the opening and not a frame of it. AT_ONCE_MS is the
   room the nine are given to come on together with motion off: a place a frame behind the one before it is still
   within it, and a sequence that staggers them by hundreds of a millisecond each is not. THREAD_STEPS is how many
   readings the count has to pass through on the way up — the two an opening and a closing give are one jump, and a
   jump is not a sequence. LONG_TASK_MS is the longest task A6 allows itself to begin after "running" starts, and
   SLOW_RATE the slowdown it is read at. OPENING is the order the places come on, markers and all: the four pilots A-D
   before the five replication ecosystems 1-5, which is the order the data's own markers run in. */
const INTRO_KEY = '__mbIntro';
const INTRO_WAIT = 30000;
const INTRO_GRACE = 5000;
const FIRST_MS = 1500;
const INTRO_DONE_MS = 5000; // "done" is owed within this of "running"
const PICK_MS = 100; // a click during "running" ends the opening and shows its selection within this
const OPEN_PICK_WAIT = 4000; // how long the watcher is looked at for the click's two answers, the answers themselves
const INTRO_SETTLE = 6000; // how long the opening's own record is looked at for the watcher to have stopped on it
const AT_ONCE_MS = 250; // with motion off, the whole of the nine come on within this of the first
const THREAD_STEPS = 3; // readings data-threads passes through on the way up
const LONG_KEY = '__mbLong';
const LONG_TASK_MS = 100;
const SLOW_RATE = 4;
const SLOW_SIZE = [375, 740];
const OPENING = ['A', 'B', 'C', 'D', '1', '2', '3', '4', '5'];

/* The sea (CF-R314, the colour and the calm CF-R323 asks for, the three of a channel CF-R336 holds it to): one blue
   over the whole of it, #8faac8, and one colour everywhere. The water is no longer painted but stood behind — the CSS
   background of #globe seen through the canvas — so it is the picture that is read, not the page's claim. A point
   counts as open water within SEA_NEAR of that blue — the leaving room there is for *finding* the water, since a
   coast pixel and an antialiased one are not the sea and must not be read as it — and the colour the
   water turns out to wear is then measured against it channel by channel, within SEA_TOL of each. SEA_FLAT is how far
   one of those points may stand from the colour the most of them wear, and SEA_HOLD leaves no share of them at all to
   wear a second colour: a sea with a band, a weave or a gradient in it fails. SAMPLES is the grid read off the picture
   of the ball, inset from its box and from every patch. */
const SEA_NEAR = 12;
const SEA_FLAT = 1;
const SEA_TOL = 3; // per channel: how far the sea's own colour may sit off the blue it was handed and still be it
const SAMPLES = 900;
const SEA_INSET = 10; // px of ground round a patch the read stays off
const SEA_BLOCK = 2; // a point is open sea only where the square round it agrees with it
const SEA_MIN = 40; // points the picture has to yield for the reading to mean anything
const SEA_HOLD = 1; // the share of them allowed to wear a colour other than the sea's own

/* The Europe-only ball (CF-R276): how far a hand may lean it, and what a long drag means. Where it rests is not named
   here (CF-R356): the owner has it centred on the nine places with their names, so the view is worked out per box size —
   53.2, 10.86 in a 1440 px window and 51.17, 14.93 in a 360 px one, say — and is read off #globe's own data-lat and
   data-lng once the page has settled at that size. Every reading below is measured from that reading. */
const LIMIT = { lat: 8, lng: 12 }; // degrees: the centre never gets this far from the resting view in either direction
const LEAN = 1.5; // times the ball's own width: a drag this long runs well into the growing resistance
const LEANT = 2; // degrees a pull has to show, or it never gripped the ball at all
const BACK_MS = 2000; // how long the ball has to be home again after a release
const AT_EPS = 0.01; // degrees: "never past the limit", and "the drag did nothing at all", at the width it is written
const ALT_EPS = 0.01; // of a radius: "the zoom was already right in the first frame", past the 3 dp it is written to
const HOME_EPS = 0.2; // degrees: "back at the start"
const REST_MS = 1400; // the opening settle, or a lean springing back, is over by here
const IN_MS = 8000; // how long the patch places are waited for before the box is read as wrong

/* Where the page is put before a pull or a wheel (CF-C074): the ball's own middle in the window's middle, with enough
   page below it for m's wheel to run into and enough window round the grip point for a pull to run in. */
const WHEEL_ROOM = 400; // px of scroll left under the ball: the 320 m wheels, and the 80 its own assertion asks for
const CENTRE_PASSES = 8; // looks the scroll takes to find that middle: a ball pinned to the screen top is stepped out of it
const SCROLL_MS = 200; // the frames the ball runs on being carried back onto the screen, before it is measured again
const GRIP_SHARE = 4; // the grip point is kept a quarter of the window from every edge, so no pull starts at an edge

/* One pull, and the axis and direction the centre is owed on it: the surface runs under the finger, so a drag to the
   left looks further east and one down looks further north. */
const PULLS = [
  { name: 'left', dx: -1, dy: 0, axis: 'lng', sign: 1 },
  { name: 'right', dx: 1, dy: 0, axis: 'lng', sign: -1 },
  { name: 'up', dx: 0, dy: -1, axis: 'lat', sign: -1 },
  { name: 'down', dx: 0, dy: 1, axis: 'lat', sign: 1 },
];

const MODES = [
  { key: 'webgl', label: 'WebGL on' },
  { key: 'no-webgl', label: 'WebGL off', blockWebGL: true },
  { key: 'reduce', label: 'reduced motion', reduced: true },
];

/* The half-height sheet (CF-C099, the owner's mobile finding on /map-b and /map): a phone held upright, a phone held
   sideways and a desk, each on a page of its own. SHEET_SHARE is the greatest share of the window the sheet may take,
   so the ground above it — the ball — stays clearly in view; SHEET_WHEEL is how far the wheel runs over the profile to
   prove the sheet has a scroll of its own and the page behind it has none; SHEET_MODE is the still picture, which
   stands in for a browser that cannot draw the ball and answers the sheet exactly as the ball that draws does — the
   sheet is the page's own layout, and the run's own phone window reads it on the ball that draws. */
const SHEET_SIZES = [
  { label: 'sheet phone upright', size: [375, 812], touch: true },
  { label: 'sheet phone sideways', size: [844, 390], touch: true },
  { label: 'sheet desk', size: [1440, 900], touch: false },
];
const SHEET_SHARE = 0.55;
const SHEET_WHEEL = 400; // px of wheel over the profile
const SHEET_MODE = MODES[1];

/* The args that make a real WebGL context out of a software rasteriser, so the globe run is not the still run. */
const GL_ARGS = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/* Runs before the page's own scripts: the three WebGL names answer null, 2d still works, so the wool canvas is fine. */
const NO_WEBGL = `(function(){
  var real=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(name){
    var n=String(name||'').toLowerCase();
    if(n==='webgl'||n==='webgl2'||n==='experimental-webgl')return null;
    return real.apply(this,arguments);
  };
})();`;

/* CF-R307: the first view the ball reports, taken off #globe's dataset as globe.js writes it. Runs before the page's own
   scripts and stops at the first write that carries all three words, so a ball that opens somewhere else and settles
   into place is caught out by its own first frame. window.__mbFirstView keeps the reading as strings. */
const FIRST_KEY = '__mbFirstView';
const FIRST_VIEW = `(function(){
  var NAMES=['data-lat','data-lng','data-alt'];
  window.${FIRST_KEY}=null;
  var mo=new MutationObserver(function(rs){
    for(var i=0;i<rs.length;i++){
      var t=rs[i].target;
      if(!t||t.id!=='globe')continue;
      var d=t.dataset;
      if(!d.lat||!d.lng||!d.alt)return;
      window.${FIRST_KEY}={lat:d.lat,lng:d.lng,alt:d.alt};
      mo.disconnect();
      return;
    }
  });
  mo.observe(document,{subtree:true,attributes:true,attributeFilter:NAMES});
})();`;

/* CF-R314: where every patch stands, frame by frame, from the first frame the ball has one on until their boxes have
   all held still. Runs before the page's own scripts, so the opening settle is there to be read. A box is px from
   #globe's own top left, so a page that reflows is not read as a patch that drifted, and a patch counts as shown only
   once the renderer has written a transform on it and not hidden it away — the same test globe.js's own spots() keeps
   — since an unplaced button sits at the top left of its layer rather than anywhere wrong. window.__mbPatch holds. */
const PATCH_KEY = '__mbPatch';
const PATCH_WATCH = `(function(){
  var st=window.${PATCH_KEY}={frames:[],stopped:false,same:0,until:Date.now()+${PATCH_WAIT}};
  var last='';
  function snap(){
    var g=document.getElementById('globe');
    if(!g)return null;
    var gr=g.getBoundingClientRect();
    var list=g.querySelectorAll('button.patch');
    var out=[];
    for(var i=0;i<list.length;i++){
      var n=list[i];
      var r=n.getBoundingClientRect();
      if(!(r.width>0&&r.height>0))continue;
      out.push({
        id:n.getAttribute('data-id')||'',
        x:Math.round((r.left-gr.left)*100)/100,
        y:Math.round((r.top-gr.top)*100)/100,
        w:Math.round(r.width*100)/100,
        h:Math.round(r.height*100)/100,
        shown:n.style.visibility!=='hidden'&&!!n.style.transform,
      });
    }
    return out;
  }
  function step(){
    if(st.stopped)return;
    var f=snap();
    var on=f?f.filter(function(p){return p.shown;}):[];
    if(on.length){
      st.frames.push({t:Math.round(performance.now()),f:f});
      var key=JSON.stringify(on.map(function(p){return[p.id,p.x,p.y,p.w,p.h];}));
      st.same=key===last?st.same+1:0;
      last=key;
      if(st.frames.length>${PATCH_FIRST}&&st.same>=${PATCH_HOLD}){st.stopped=true;return;}
    }
    if(st.frames.length>=${PATCH_FRAMES}||Date.now()>st.until){st.stopped=true;return;}
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();`;

/* CF-C074 / CF-R327: the opening as the page publishes it, recorded from the page's first moment by a watcher run
   before the page's own scripts — so the order the places come on, the steps the count climbs and the moment "running"
   ends are the page's own record and not a reading taken after the fact. #globe's data-intro, its data-threads (the
   links drawn so far), every patch's data-shown="true", the first click on a place and what the page shows for it, all
   on the page's own clock, so a span between two of them is measured in the page and never across a round trip. The
   watching stops once the opening is over and the whole of the count `total` is drawn, or at INTRO_WAIT; it is a
   function of the total because the total is worked out of the data further down this file. */
const introWatch = (total) => `(function(){
  var st=window.${INTRO_KEY}={intro:[],shown:[],threads:[],clicks:[],pick:null,stopped:false,
    until:Date.now()+${INTRO_WAIT},total:${total}};
  var mo=null;
  function now(){return Math.round(performance.now());}
  function host(){return document.getElementById('globe');}
  function word(){
    var c=document.getElementById('eco-card');
    var t=c?c.querySelector('.eco-card-title'):null;
    return t?t.textContent.trim():'';
  }
  function pressed(){
    var p=document.querySelector('button.patch[aria-pressed="true"]');
    return p?(p.getAttribute('data-id')||'').trim():'';
  }
  function last(){return st.intro.length?st.intro[st.intro.length-1].intro:null;}
  function count(){return st.threads.length?Number(st.threads[st.threads.length-1].threads):-1;}
  var seen={};
  function mark(p){
    if(!p||p.nodeType!==1||!p.getAttribute)return;
    var id=(p.getAttribute('data-id')||'').trim();
    if(!id||seen[id])return;
    seen[id]=1;
    var b=p.querySelector('.patch-marker');
    st.shown.push({t:now(),id:id,marker:b?b.textContent.trim():''});
  }
  function scan(rs){
    for(var i=0;i<rs.length;i++){
      var t=rs[i].target;
      if(!t||t.nodeType!==1||t.id==='globe')continue;
      if(t.matches&&t.matches('button.patch')&&rs[i].attributeName==='data-shown'&&t.getAttribute('data-shown')==='true')mark(t);
      var added=rs[i].addedNodes; // a patch the page writes data-shown on before it puts it in the document is seen here
      if(added)for(var j=0;j<added.length;j++){
        var n=added[j];
        if(n&&n.nodeType===1&&n.matches&&n.matches('button.patch')&&n.getAttribute('data-shown')==='true')mark(n);
      }
    }
  }
  function poll(){
    if(st.stopped)return;
    if(!st.pick&&st.clicks.length){
      var w=word(),hit=pressed();
      if(w||hit)st.pick={t:now(),id:st.clicks[st.clicks.length-1].id,title:w,pressed:hit};
    }
    var g=host();
    if(g){
      var intro=g.getAttribute('data-intro');
      if(intro!==null&&last()!==intro)st.intro.push({t:now(),intro:intro});
      var threads=g.getAttribute('data-threads');
      if(threads!==null&&(!st.threads.length||st.threads[st.threads.length-1].threads!==threads))
        st.threads.push({t:now(),threads:threads});
      if(last()==='done'&&count()>=st.total){st.stopped=true;if(mo)mo.disconnect();}
    }
    if(Date.now()>st.until){st.stopped=true;if(mo)mo.disconnect();}
  }
  mo=new MutationObserver(function(rs){scan(rs);poll();});
  mo.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-intro','data-threads','data-shown','aria-pressed']});
  document.addEventListener('click',function(e){
    var p=e.target&&e.target.closest?e.target.closest('button.patch'):null;
    if(!p)return;
    var g=host();
    st.clicks.push({t:now(),id:(p.getAttribute('data-id')||'').trim(),intro:g?g.getAttribute('data-intro'):null});
    poll();
  },true);
  poll();
})();`;

/* CF-R370, A11 and s2: the dash knobs of every link on the ball, read on the page's own animation frames from its first
   one. The ball hangs no handle on the scene it builds — js/map-b/globe.js reaches its arcs through the rows globe.gl
   binds them onto, and nothing of it is reachable from the DOM — so this stands on the Globe factory the vendor bundle is
   about to write onto globalThis, keeps whatever instance that factory hands back, and asks that instance for its scene
   each frame. Only the objects whose material carries a dashTranslate uniform are arc links: the page draws no paths and
   its other layers are lit meshes. A link is read only where it has a pixel to wear a dash on — the same three tests the
   page itself paints by, its own visibility and that of every group above it, the ink written into its vertices and the
   share of its geometry its draw range lets through — and the frames it was not painted on break its series, so a link
   taken off the ball and put back on is measured from where it came back rather than across the gap. Nothing is kept
   per frame: every link carries a tag of its own, the record is the worst of what those tags saw plus the disagreements
   themselves, and the whole of it stays a handful of numbers however long the page runs. window.__mbDash holds it. */
const DASH_KEY = '__mbDash';
const DASH_WATCH = `(function(){
  var dash=${REST_DASH},gap=${REST_GAP},tol=${DASH_TOL},back=${PHASE_EPS},period=${DASH_PERIOD},
    unit=${PHASE_UNIT},wrap=${PHASE_WRAP},fast=1/${DASH_MIN},slack=${STEP_SLACK},room=${STEP_ROOM},
    cap=${BAD_CAP},maxframes=${DASH_FRAMES};
  var st=window.${DASH_KEY}={balls:0,frames:0,t0:0,t1:0,links:0,read:0,painted:0,bad:0,some:[],
    worst:{dash:0,gap:0,step:0},why:null,stopped:false};
  var api=[];
  function num(v){return typeof v==='number'&&isFinite(v)?v:null;}
  function flat(v){return Math.round(v*1e6)/1e6;}
  function now(){return Math.round(performance.now());}
  function label(o){
    var d=o.__data||(o.parent&&o.parent.__data)||null;
    if(d&&d.key)return String(d.key);
    if(d&&d.from)return String(d.from)+'>'+(d.to||'?');
    return o.name?'link "'+o.name+'"':'link '+st.links;
  }
  function painted(o){
    for(var n=o;n;n=n.parent){if(n.visible===false)return false;}
    var g=o.geometry;
    if(!g)return false;
    var d=g.drawRange;
    if(d&&typeof d.count==='number'&&d.count<=0)return false; // grown out of nothing: no pixel of it yet
    var a=g.attributes&&g.attributes.color;
    if(a&&a.itemSize===4&&a.array&&a.array.length>3&&!(a.array[3]>0))return false; // no ink at all
    return true;
  }
  function hit(kind,r,info){
    st.bad++;
    if(st.some.length>=cap)return;
    var o={kind:kind,id:r.id,n:r.n,t:r.t};
    for(var k in info)o[k]=info[k];
    st.some.push(o);
  }
  function sample(o,u){
    var r=o.__mbDash;
    if(!r){st.links++;r=o.__mbDash={id:label(o),n:0,frame:-1,t:0,tr:0};}
    if(!painted(o))return;
    var ds=num(u.dashSize.value),gs=num(u.gapSize.value),tr=num(u.dashTranslate.value);
    if(ds===null||gs===null||tr===null){st.why='a link answered a dash knob that is not a number';return;}
    var at=now(),was=r.t,seen=r.frame;
    st.painted++;
    if(!r.n)st.read++;
    r.n++;
    r.t=at;
    var wd=Math.abs(ds-dash),wg=Math.abs(gs-gap);
    if(wd>st.worst.dash)st.worst.dash=wd;
    if(wg>st.worst.gap)st.worst.gap=wg;
    if(wd>tol)hit('dashSize',r,{want:dash,got:flat(ds),off:flat(wd)});
    if(wg>tol)hit('gapSize',r,{want:gap,got:flat(gs),off:flat(wg)});
    if(seen===st.frames-1){ // the frame before this one read it too, so the two are one and the same run
      var dt=Math.max(1,at-was),step=tr-r.tr,allow=dt*fast*slack+room;
      if(step>st.worst.step)st.worst.step=step;
      if(step<-back){
        var a=step+period,b=step+unit,c=tr+wrap-r.tr;
        if(!((a>=-back&&a<=allow)||(b>=-back&&b<=allow)||(c>=0&&c<=allow)))
          hit('phase back',r,{from:flat(r.tr),to:flat(tr),step:flat(step),dt:dt,allow:flat(allow)});
      }else if(step>allow){
        hit('phase jump',r,{from:flat(r.tr),to:flat(tr),step:flat(step),dt:dt,allow:flat(allow)});
      }
    }
    r.frame=st.frames;
    r.tr=tr;
  }
  function walk(o){
    var u=o.material&&o.material.uniforms;
    if(u&&u.dashTranslate&&u.dashSize&&u.gapSize)sample(o,u);
  }
  function look(){
    for(var i=0;i<api.length;i++){
      var sc=null;
      try{sc=api[i].scene();}catch(e){continue;}
      if(sc&&typeof sc.traverse==='function')sc.traverse(walk);
    }
  }
  function beat(){
    if(st.stopped)return;
    var at=now();
    if(!st.t0)st.t0=at;
    st.t1=at;
    st.frames++;
    look();
    if(st.frames>=maxframes){st.stopped=true;return;}
    requestAnimationFrame(beat);
  }
  function hold(g){if(g&&api.indexOf(g)<0){api.push(g);st.balls=api.length;}}
  var held=null;
  try{
    Object.defineProperty(window,'Globe',{configurable:true,
      get:function(){return held;},
      set:function(f){
        if(typeof f!=='function'){held=f;return;}
        held=function(){var g=f.apply(this,arguments);hold(g);return g;};
      }});
  }catch(e){st.why='the watcher could not stand on the Globe factory: '+((e&&e.message)||e);}
  requestAnimationFrame(beat);
})();`;

/* CF-R327, A6: every long task the page runs, from its first moment and on the clock the opening is measured on. The
   observer goes in before the page's own scripts, so nothing of the opening is missed, and `buffered` picks up what
   ran before it could where the browser keeps it. */
const LONG_TASK = `(function(){
  var st=window.${LONG_KEY}={tasks:[],why:null};
  try{
    new PerformanceObserver(function(list){
      var es=list.getEntries();
      for(var i=0;i<es.length;i++)st.tasks.push({t:Math.round(es[i].startTime),d:Math.round(es[i].duration)});
    }).observe({type:'longtask',buffered:true});
  }catch(e){st.why=String((e&&e.message)||e);}
})();`;

/* ------------------------------------------------------------------ */
/* The static server, app/ with cleanUrls                             */
/* ------------------------------------------------------------------ */

const root = resolve('app');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
};

/* ------------------------------------------------------------------ */
/* What the ball is owed: the page's own derivation, on the same JSON  */
/* ------------------------------------------------------------------ */

/* app/js/map/threads.js in the few lines this check needs, over the file the page fetches. The rules are the page's: a
   thread runs from a place that offers a strand to a place that wants it, each direction once, and a pilot that records
   no wants only joins where it offers. */
const clean = (value) => String(value ?? '').trim();
const eco = JSON.parse(await readFile(join(root, 'data/ecosystems.json'), 'utf8'));
const strandIds = JSON.parse(await readFile(join(root, 'data/strands.json'), 'utf8'))
  .map((strand) => clean(strand?.id))
  .filter(Boolean);

const field = (entry, name) => (Array.isArray(entry?.[name]) ? entry[name].map(clean).filter(Boolean) : []);

/** The threads of one strand, in the order the page walks them: each offer in turn, then the wants it meets. */
function oweStrand(key) {
  const offers = eco.filter((e) => clean(e?.id) && field(e, 'offers').includes(key));
  const wants = eco.filter((e) => clean(e?.id) && field(e, 'wants').includes(key));
  const list = [];
  for (const p of offers) {
    for (const q of wants) {
      if (clean(p.id) === clean(q.id)) continue;
      list.push({ from: clean(p.id), to: clean(q.id), strand: key });
    }
  }
  return list;
}

/** Every thread that touches one place, in both directions, in the strand order the page keeps. */
function owePlace(id) {
  const list = [];
  for (const key of strandIds) {
    for (const t of oweStrand(key)) if (t.from === id || t.to === id) list.push(t);
  }
  return list;
}

const oweAll = () => strandIds.flatMap(oweStrand);

/** A pair of places, read the same whichever way a strand runs between them. */
const pairOf = (thread) => [clean(thread.from), clean(thread.to)].sort().join('|');
const sorted = (list) => [...list].sort();

/**
 * The threads owed for one state of the page: the whole of them, at every width — the ball sews one arc per pair of
 * places that offers and wants and thins nothing for a narrow column (the count CF-R314 publishes as #globe's
 * data-threads).
 */
function owed({ strand = null, place = null } = {}) {
  return place ? owePlace(place) : strand ? oweStrand(strand) : oweAll();
}

/** The whole of the threads the ball owes at rest: the count A3 ends on, and the one the opening watcher stops at once
    it is drawn. The same reading the r block counts with, worked once here so the watcher can be handed it. */
const TOTAL = owed().length;

/* ------------------------------------------------------------------ */
/* The land (CF-R305): who neighbours whom, and what colour they wear  */
/* ------------------------------------------------------------------ */

/* app/js/map-b/land.js read here for the borders and the coasts, over the same file the page paints from. The rule is
   the page's — two countries holding one coordinate of that file in common hold a border in common — worked the plain
   way here, the point lists of one country against the next, so this is no echo of the code under test, and widened by
   CF-R325 to the sea between them: two countries whose nearest coasts come within COAST_NEAR km of one another are
   neighbours too. Only the land the ball is framed on is paired, since that is the land the owner is shown: a pair
   counts when both countries stand with their middle inside WINDOW. */
const LAND = (await import(pathToFileURL(join(root, 'js/map-b/land.js')).href))?.LAND || [];
const WINDOW = { latMin: 34, latMax: 72, lngMin: -25, lngMax: 45 }; // degrees, generous about the box globe.js frames
const SEA = '#8faac8'; // the calm blue the water reads in (CF-R336): no longer a colour the ball paints, but the CSS
                      // background of #globe seen through the canvas — and still the colour no country is tinted like
const PAPER_SEEN = '#ededed'; // the paper their seams are cut in
const FLAT = 16; // colours: eight families in two strengths, so the land is painted from one flat palette
/* The palette the land is painted in (CF-R336): the fills are these eight tints, no others, each one within LAND_TOL in
   every one of its three channels. The countries that hold no place are drawn in PASTELS and the eight a place stands
   in are drawn in PASTELS_HELD, the same families drawn nearer their own colour. */
const LAND_TOL = 3; // per channel: how far a rendered fill may sit off the entry of the palette it wears
const PASTELS = ['#c6dfce', '#e9e1bf', '#ebcfbe', '#ecd0d8', '#d8cdea', '#cdcdc8', '#b9dcdc', '#cfd6a6'];
const PASTELS_HELD = ['#9cc6a8', '#d6c594', '#dbae99', '#dba8b3', '#baaad4', '#aeaea6', '#88bfc0', '#b4be84'];
const DELTA_E = 7; // CIEDE2000: how far apart the fills of two neighbouring countries must read to the eye
const COAST_NEAR = 350; // km: two countries whose coasts face one another over water this close are neighbours, whether
                        // or not one coordinate of the land file is held in common by them
const SEA_SAMPLES = 7; // points the straight segment between two coasts is cut into to ask whether water lies the whole
                       // way along it, as app/js/map-b/globe.js cuts its own
/* The one pair the relaxed rule lets wear one and the same tint (CF-R346). The two hold no coordinate of the land file
   in common and face one another across countries rather than water, so the rule below leaves them apart; the allowance
   is named here so that no route back together can fail the picture over them, and nothing beside it may share a tint. */
const SAME_TINT = [['Bulgaria', 'Albania']]; // the pairs allowed to wear one tint, either way round
const mayShare = (a, b) => SAME_TINT.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
const HELD = ['Belgium', 'Denmark', 'Estonia', 'Finland', 'Italy', 'Romania', 'Spain', 'Sweden']; // sorted

const channels = (hex) => {
  const rgb = parseInt(String(hex).slice(1), 16);
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
};
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const fromPaper = (hex) => apart(channels(hex), channels(PAPER_SEEN));

/** The furthest two #rrggbb stand from each other in any single channel, which is how "within 3" is meant. */
const channelOff = (a, b) => {
  const [x, y] = [channels(a), channels(b)];
  return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]));
};

/** Whether a rendered fill is one of the palette's own, within LAND_TOL in each of its three channels — the eight a
   place stands in are held to the eight held tints nearer their colour and the rest to the eight ordinary ones. */
const paletteOf = (name, hex) =>
  (PLACED.includes(name) ? PASTELS_HELD : PASTELS).some((entry) => channelOff(hex, entry) <= LAND_TOL);

/** How far a country's tint must stand from the sea to read as land and not as water. The palette answers for it now
   (CF-R336): it is the entry of the table nearest the water, less the LAND_TOL a rendered fill may sit off that entry
   in all three channels at once, which is the widest bar this palette cannot trip — and it was 30 under the older six
   pastels, none of which came nearer the water than 42, while the calm cyan of this one stands 23 off it. */
const SEAFAR = Math.max(
  0,
  Math.floor(Math.min(...[...PASTELS, ...PASTELS_HELD].map((hex) => apart(channels(hex), channels(SEA)))) - LAND_TOL * Math.sqrt(3)),
);

/** A #rrggbb as CIE L*a*b* over the D65 white, the space the CIEDE2000 below is worked in. */
function lab(hex) {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const f = (t) => (t > (6 / 29) ** 3 ? Math.cbrt(t) : (t / 3) * (29 / 6) ** 2 + 4 / 29);
  const fx = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const fy = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const fz = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

const DEG = Math.PI / 180;

/** CIEDE2000 between two #rrggbb: how far apart the two colours read to the eye, in the units DELTA_E is written in. */
function deltaE(hexA, hexB) {
  const { l: l1, a: a1, b: b1 } = lab(hexA);
  const { l: l2, a: a2, b: b2 } = lab(hexB);
  const cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(cb ** 7 / (cb ** 7 + 25 ** 7)));
  const cp1 = Math.hypot(a1 * (1 + g), b1);
  const cp2 = Math.hypot(a2 * (1 + g), b2);
  let h1 = Math.atan2(b1, a1 * (1 + g)) / DEG;
  if (h1 < 0) h1 += 360;
  let h2 = Math.atan2(b2, a2 * (1 + g)) / DEG;
  if (h2 < 0) h2 += 360;
  const dl = l2 - l1;
  const dc = cp2 - cp1;
  let dh = 0;
  if (cp1 * cp2 !== 0) {
    const diff = h2 - h1;
    dh = Math.abs(diff) <= 180 ? diff : diff > 180 ? diff - 360 : diff + 360;
  }
  const dhh = 2 * Math.sqrt(cp1 * cp2) * Math.sin((dh * DEG) / 2);
  const lb = (l1 + l2) / 2;
  const cpb = (cp1 + cp2) / 2;
  const sum = h1 + h2;
  const hb = cp1 * cp2 === 0 ? sum : Math.abs(h1 - h2) <= 180 ? sum / 2 : sum < 360 ? (sum + 360) / 2 : (sum - 360) / 2;
  const t =
    1 - 0.17 * Math.cos((hb - 30) * DEG) +
    0.24 * Math.cos(2 * hb * DEG) +
    0.32 * Math.cos((3 * hb + 6) * DEG) -
    0.2 * Math.cos((4 * hb - 63) * DEG);
  const rc = 2 * Math.sqrt(cpb ** 7 / (cpb ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (lb - 50) ** 2) / Math.sqrt(20 + (lb - 50) ** 2);
  const sc = 1 + 0.045 * cpb;
  const sh = 1 + 0.015 * cpb * t;
  const rt = -Math.sin(2 * 30 * Math.exp(-(((hb - 275) / 25) ** 2)) * DEG) * rc;
  const v1 = dl / sl;
  const v2 = dc / sc;
  const v3 = dhh / sh;
  return Math.sqrt(v1 * v1 + v2 * v2 + v3 * v3 + rt * v2 * v3);
}

/** A country's points as "lon,lat", the way the land file writes them: two decimals, both sides of a border alike. */
function points(country) {
  const set = new Set();
  for (const ring of Array.isArray(country?.rings) ? country.rings : []) {
    for (const point of Array.isArray(ring) ? ring : []) set.add(`${point?.[0]},${point?.[1]}`);
  }
  return set;
}

/** The box a country's points fall in, in degrees. */
function box(list) {
  const at = { latMin: Infinity, latMax: -Infinity, lngMin: Infinity, lngMax: -Infinity };
  for (const [lng, lat] of list) {
    if (lat < at.latMin) at.latMin = lat;
    if (lat > at.latMax) at.latMax = lat;
    if (lng < at.lngMin) at.lngMin = lng;
    if (lng > at.lngMax) at.lngMax = lng;
  }
  return at;
}

/** Where a country stands, roughly: the middle of all its points, which is what says whether it is in the picture. */
function middle(country) {
  let lng = 0;
  let lat = 0;
  let n = 0;
  for (const ring of Array.isArray(country?.rings) ? country.rings : []) {
    for (const point of Array.isArray(ring) ? ring : []) {
      lng += Number(point?.[0]) || 0;
      lat += Number(point?.[1]) || 0;
      n += 1;
    }
  }
  if (!n) return null;
  const at = { lng: lng / n, lat: lat / n };
  return (
    at.lat >= WINDOW.latMin && at.lat <= WINDOW.latMax &&
    at.lng >= WINDOW.lngMin && at.lng <= WINDOW.lngMax
  ) ? at : null;
}

const R_EARTH = 6371; // km, the sphere the coasts are measured on

/** The distance in km between two [lon, lat] points. */
function coastKm(a, b) {
  const dLat = (b[1] - a[1]) * DEG;
  const dLng = (b[0] - a[0]) * DEG;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * DEG) * Math.cos(b[1] * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** The least two countries could stand apart on their boxes alone: 110 km to a degree of latitude and no more than
   110 cos(northernmost latitude) to a degree of longitude, both under the truth, so a pair this far apart is never
   within COAST_NEAR km of one another however its coasts run and the coasts need not be walked. */
function boxApartKm(x, y) {
  const latGap = Math.max(0, Math.max(x.latMin, y.latMin) - Math.min(x.latMax, y.latMax));
  const lngGap = Math.max(0, Math.max(x.lngMin, y.lngMin) - Math.min(x.lngMax, y.lngMax));
  return Math.hypot(latGap * 110, lngGap * 110 * Math.cos(Math.max(x.latMax, y.latMax) * DEG));
}

const keysOf = LAND.map(points);
const shown = LAND.map(middle);

/* Who holds each coordinate of the land file. A coordinate two countries run through is a border both sides are cut
   from; one only a single country holds is a coast, and the coast is the water's edge — measuring the reach between two
   countries through a coordinate a third also holds made a land neighbour out of a pair with a country between them.
   Worked here over the same file the page paints from, and not read off the page. */
const owners = new Map(); // "lon,lat" -> the countries whose rings run through that coordinate
keysOf.forEach((keys, i) => {
  for (const key of keys) {
    const here = owners.get(key);
    if (!here) owners.set(key, [i]);
    else if (!here.includes(i)) here.push(i);
  }
});

/** One country's coast: its ring points no other country holds, as [lon, lat]. */
const coastOf = (keys) =>
  [...keys]
    .filter((key) => owners.get(key).length === 1)
    .map((key) => {
      const comma = key.indexOf(',');
      return [Number(key.slice(0, comma)), Number(key.slice(comma + 1))];
    })
    .filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat));
const coasts = keysOf.map(coastOf);
const coastBoxes = coasts.map(box);

/* Every ring of every country as [lon, lat] pairs with the box it falls in, so that a point of the water can be asked
   whether it lies inside a country at all. */
const RINGS = [];
for (const country of LAND) {
  for (const ring of Array.isArray(country?.rings) ? country.rings : []) {
    const poly = [];
    for (const point of Array.isArray(ring) ? ring : []) {
      const lng = Number(point?.[0]);
      const lat = Number(point?.[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) poly.push([lng, lat]);
    }
    if (poly.length < 3) continue;
    RINGS.push({ poly, at: box(poly) });
  }
}

/** Whether a point lies in no country's ring: open water, and not the ground of the ring whose box it fell in. */
function openWater(lon, lat) {
  for (const ring of RINGS) {
    if (lon < ring.at.lngMin || lon > ring.at.lngMax || lat < ring.at.latMin || lat > ring.at.latMax) continue;
    let inside = false;
    for (let a = 0, b = ring.poly.length - 1; a < ring.poly.length; b = a++) {
      const [xa, ya] = ring.poly[a];
      const [xb, yb] = ring.poly[b];
      if (ya > lat !== yb > lat && lon < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) inside = !inside;
    }
    if (inside) return false;
  }
  return true;
}

/** Whether water lies the whole way between two coast points: SEA_SAMPLES of the straight segment, none of them in a
    country. A narrow sea is what makes two countries that hold no border in common neighbours; a reach measured straight
    across the land of a third country is not. */
function waterBetween(a, b) {
  for (let s = 1; s <= SEA_SAMPLES; s += 1) {
    const t = s / (SEA_SAMPLES + 1);
    if (!openWater(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
  }
  return true;
}

/* The neighbouring countries (CF-R346): a pair of countries the picture holds, either one coordinate of the land file in
   common — a border both sides are cut from, and a neighbour always — or coasts that face one another over water within
   COAST_NEAR km, which is how Denmark, Italy and the rest of the sea-gates read as neighbours the shared-coordinate rule
   leaves apart. The second reading is asked of the coasts alone: a point no other country holds, with the straight
   segment between the two points of the pair running over no country. */
const NEIGHBOURS = []; // [name, name] for every pair that is one
for (let i = 0; i < LAND.length; i += 1) {
  if (!shown[i]) continue;
  for (let j = i + 1; j < LAND.length; j += 1) {
    if (!shown[j]) continue;
    const names = [clean(LAND[i]?.name), clean(LAND[j]?.name)];
    if (!names[0] || !names[1] || names[0] === names[1]) continue;
    let touch = false;
    for (const point of keysOf[i]) {
      if (keysOf[j].has(point)) {
        touch = true;
        break;
      }
    }
    if (touch) {
      NEIGHBOURS.push(names);
      continue;
    }
    if (boxApartKm(coastBoxes[i], coastBoxes[j]) > COAST_NEAR) continue;
    let facing = false;
    for (const p of coasts[i]) {
      for (const q of coasts[j]) {
        if (coastKm(p, q) > COAST_NEAR) continue;
        if (!waterBetween(p, q)) continue;
        facing = true;
        break;
      }
      if (facing) break;
    }
    if (!facing) continue;
    NEIGHBOURS.push(names);
  }
}

/* The eight countries a place stands in, out of the data the page itself is built from. */
const PLACED = [...new Set(eco.map((entry) => clean(entry?.country)).filter(Boolean))];

/* The name the data gives each place, which is the word #eco-card is titled with — so it is what A5's selection is read
   against, rather than a word invented here for the occasion. */
const NAMES = new Map(eco.map((entry) => [clean(entry?.id), clean(entry?.name)]));

/* The two lines each name owes (CF-R362, A10): the city and the country out of the same file the page is built from, in
   the capitals it wears them in — so "city above country" is read against the data and never against a word written
   here. A place the data gives no country for is not owed a second line, and is reported rather than passed. */
const WORDS = new Map(
  eco.map((entry) => [
    clean(entry?.id),
    { city: clean(entry?.city).toUpperCase(), country: clean(entry?.country).toUpperCase() },
  ]),
);

/** What the box the ball is built in says the land is painted with, in either version of the picture. */
const landFills = (page) => page.evaluate((sel) => (document.querySelector(sel) || {}).mbLandFills ?? null, GLOBE);

let landSeen = null; // the fills of the first picture read, so every later one owes the same land
const landWay = []; // and which picture that was, named in the failure

/** cleanUrls, as app/vercel.json turns them on for the pilot: an extensionless path is that .html file. */
const serve = async (p) => {
  for (const c of extname(p) ? [p] : [p, p + '.html']) {
    try {
      const f = resolve(root, '.' + decodeURIComponent(c));
      if (!f.startsWith(root + '/')) throw Error();
      return { bytes: await readFile(f), type: types[extname(f)] || 'application/octet-stream' };
    } catch {
      /* next candidate */
    }
  }
  return null;
};

const server = createServer(async (q, s) => {
  let p = new URL(q.url, 'http://x').pathname;
  if (p === '/') p = '/index.html';
  const hit = await serve(p);
  if (!hit) {
    s.writeHead(404);
    s.end();
    return;
  }
  s.writeHead(200, { 'Content-Type': hit.type });
  s.end(hit.bytes);
});

/** --serve <port>: only the server, on the port asked for, until the process is killed. */
const servePort = (() => {
  const i = process.argv.indexOf('--serve');
  if (i < 0) return null;
  const port = Number(process.argv[i + 1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('--serve takes a port number, as in: --serve 4321');
  return port;
})();

await new Promise((r) => server.listen(servePort ?? 0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

if (servePort) {
  console.log(`serving ${root} on ${base}/map-b — Ctrl-C to stop`);
  await new Promise((done) => {
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(done));
  });
  process.exit(0);
}

/* ------------------------------------------------------------------ */
/* Playwright                                                          */
/* ------------------------------------------------------------------ */

let pw;
for (const p of [process.env.PLAYWRIGHT_MODULE, 'playwright', '/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'].filter(Boolean)) {
  try {
    pw = await import(p.startsWith('/') ? pathToFileURL(p) : p);
    break;
  } catch {
    /* try the next location */
  }
}
if (!pw) throw Error('Set PLAYWRIGHT_MODULE to an installed Playwright module.');

/* ------------------------------------------------------------------ */
/* Where the frames go                                                 */
/* ------------------------------------------------------------------ */

const repo = resolve('.');
const tmp = join(tmpdir(), 'map-b-shots');
const asked = process.env.SHOTS ? resolve(process.env.SHOTS) : tmp;
const shotDir = asked === repo || asked.startsWith(repo + '/') ? tmp : asked;
if (shotDir !== asked) console.log(`$SHOTS sits inside the repo, so the frames go to ${shotDir} instead`);
await mkdir(shotDir, { recursive: true });

const failed = [];
const check = async (name, fn) => {
  try {
    await fn();
    console.log('PASS', name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL', name, '-', String(e.message).split('\n')[0]);
  }
};

/* ------------------------------------------------------------------ */
/* Reading the page                                                    */
/* ------------------------------------------------------------------ */

/** Opens /map-b in one mode at one size. Console errors, page errors and every request host are recorded. `extra` is
    what a run of its own asks for beyond that: `throttle` puts a CPU slowdown on the page from its first moment (CDP,
    before the navigation), `longTasks` puts the long-task observer in with it, `patches: false` leaves the box watcher
    out of a page that is not read for boxes, `gotoMs` gives a throttled page longer to answer, and `touch` makes the
    page a hand's page — a context that carries touch, so a tap there is the finger's own event and not a mouse
    dressed up as one (CF-R362, A10), `mobile` is the whole of a phone — a touch context and the mobile emulation that
    goes with it — which is what makes the page read a coarse pointer, and a phone held sideways is seen by that and by
    nothing else (CF-C099), and `links` puts the dash-knob watcher in, which is the only way to say what a link
    is wearing: a picture cannot tell a dash from a line (CF-R370, A11 and s2). */
const open = async (browser, mode, size, extra = {}) => {
  const page = await browser.newPage({
    viewport: { width: size[0], height: size[1] },
    ...(mode.reduced ? { reducedMotion: 'reduce' } : {}),
    ...(extra.touch ? { hasTouch: true } : {}),
    ...(extra.mobile ? { hasTouch: true, isMobile: true } : {}),
  });
  const errors = [];
  const hosts = new Set();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().split('\n')[0].slice(0, 160)}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message || e).split('\n')[0]}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'http:' || u.protocol === 'https:') hosts.add(u.host);
  });
  await page.addInitScript(FIRST_VIEW); // the very first view #globe reports, for q2 (CF-R307)
  await page.addInitScript(introWatch(TOTAL)); // the opening as the page publishes it, for A1 to A7 (CF-R327)
  if (extra.patches !== false) await page.addInitScript(PATCH_WATCH); // every patch's box, frame by frame, for A2 (CF-R314)
  if (extra.links) await page.addInitScript(DASH_WATCH); // every link's dash knobs, frame by frame, for A11 and s2 (CF-R370)
  if (extra.longTasks) await page.addInitScript(LONG_TASK); // every long task, for A6 (CF-R327)
  if (mode.blockWebGL) await page.addInitScript(NO_WEBGL);
  if (extra.throttle) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: extra.throttle });
  }
  try {
    const res = await page.goto(base + '/map-b', extra.gotoMs ? { timeout: extra.gotoMs } : undefined);
    assert.ok(res && res.status() < 400, `GET /map-b answered ${res ? res.status() : 'nothing'}: app/map-b.html is not served`);
  } catch (e) {
    await page.close();
    throw e;
  }
  return { page, errors, hosts };
};

/** The counts of c, in one pass over the DOM. */
const counts = (page) =>
  page.evaluate((sel) => {
    const chip = document.querySelector(sel.chip);
    const note = document.querySelector(sel.note);
    return {
      chips: document.querySelectorAll(sel.chip).length,
      rows: document.querySelectorAll(sel.row).length,
      patches: document.querySelectorAll(sel.patch).length,
      canvases: document.querySelectorAll(`${sel.globe} canvas`).length,
      chipPressed: chip ? chip.getAttribute('aria-pressed') : null,
      note: note ? { hidden: note.hasAttribute('hidden'), display: getComputedStyle(note).display } : null,
    };
  }, { chip: CHIP, row: ROW, patch: PATCH, globe: GLOBE, note: NOTE });

/** What CF-R314 publishes on the ball: how many threads it draws, whether they travel, and how long one takes to. */
const threadsState = (page) =>
  page.$eval(GLOBE, (e) => ({
    threads: e.getAttribute('data-threads'),
    dash: e.getAttribute('data-dash'),
    dashMs: e.getAttribute('data-dash-ms'),
  }));

/**
 * The ball read once it has sewn `want` threads, which is the state a click asked for and the page may not have reached
 * yet — globe.js holds the first sewing until its opening is over. Answers the three words CF-R314 publishes, waited for
 * within `ms` (STATE_MS by default), and the last reading when the wait runs out, so a page that never sews is reported
 * with the number it stopped on rather than with a null.
 */
const threadsTo = async (page, want, ms = STATE_MS) => {
  const hit = await settle(
    page,
    (arg) => {
      const e = document.querySelector(arg.globe);
      if (!e || e.getAttribute('data-threads') !== arg.want) return null;
      return {
        threads: e.getAttribute('data-threads'),
        dash: e.getAttribute('data-dash'),
        dashMs: e.getAttribute('data-dash-ms'),
      };
    },
    { globe: GLOBE, want: String(want) },
    ms,
  );
  return hit || threadsState(page);
};

/** Milliseconds since the page began, as the page itself counts them. */
const sinceLoad = (page) => page.evaluate(() => Math.round(performance.now()));

/** The point DASH_WAIT past the load, which the pictures that prove the dashes travel are taken at. */
const waitPastLoad = async (page) => {
  const at = await sinceLoad(page);
  if (at < DASH_WAIT) await page.waitForTimeout(DASH_WAIT - at + 120);
  return sinceLoad(page);
};

/** A picture of the ball alone. */
const shotGlobe = (page) => page.locator(GLOBE).screenshot();

/** The frames the watcher started before the page's own scripts recorded, or null when it never got one. */
const patchWatch = (page) => page.evaluate((key) => window[key] || null, PATCH_KEY);

/**
 * The same frames, waited for until the watcher has stopped: its last frame is what every centre is measured against
 * (A2), and a frame read while it is still running is a frame no box has been agreed on yet. The last answer comes back
 * either way, so a page that never stops is reported with the frames it has.
 */
const patchWatched = async (page, ms = PATCH_WAIT) => {
  const hit = await settle(
    page,
    (key) => {
      const st = window[key];
      return st && st.stopped ? st : null;
    },
    PATCH_KEY,
    ms,
  );
  return hit || patchWatch(page);
};

/** What #globe says its opening is doing right now, and whether it says anything at all. */
const introNow = (page) =>
  page
    .$eval(GLOBE, (e) => {
      const intro = e.getAttribute('data-intro');
      return { intro, published: intro !== null };
    })
    .catch(() => ({ intro: null, published: false }));

/**
 * Waits for the opening to be over — data-intro "done" — which is the word the rest of the run waits on rather than a
 * guess at how long an opening takes (CF-C074). Answers { intro, done, published, ms }: `done` says the page reached it
 * and `published` says it ever carried the word at all, since the still picture that stands in for a browser without
 * WebGL has no opening of its own. INTRO_GRACE is what a page that never learns the word is given before the waiting
 * stops; INTRO_WAIT bounds how long the looking goes on and is never an expectation of the page.
 */
const introTo = async (page, ms = INTRO_WAIT) => {
  const t0 = Date.now();
  let last = { intro: null, published: false };
  for (;;) {
    last = await introNow(page);
    const spent = Date.now() - t0;
    if (last.intro === 'done') return { ...last, done: true, ms: spent };
    if (spent >= ms || (!last.published && spent >= INTRO_GRACE)) return { ...last, done: false, ms: spent };
    await page.waitForTimeout(120);
  }
};

/** The opening as the watcher recorded it, read before a click of the run can move the count on. */
const introRecords = (page) => page.evaluate((key) => window[key] || null, INTRO_KEY);

/**
 * The same record, waited for until the watcher has stopped on it — which it does once the opening is over and the whole
 * of the count is drawn — so the record read is the whole of the opening and not a frame of it: a page that writes "done"
 * and then finishes the sewing would otherwise be read before its last count landed. The last answer comes back either
 * way, so a page that never stops is reported with the record it has.
 */
const introSettled = async (page, ms = INTRO_SETTLE) => {
  const hit = await settle(
    page,
    (key) => {
      const st = window[key];
      return st && st.stopped ? st : null;
    },
    INTRO_KEY,
    ms,
  );
  return hit || introRecords(page);
};

/** The record to read for the opening: the settled one where the page had an opening at all, and a page that published
 * no word is not waited out for — the still picture that stands in for a browser without WebGL has none of its own. */
const openingOf = async (page) => {
  const intro = await introTo(page);
  const first = await introRecords(page);
  const seen = intro.published || (first && first.intro.length) ? await introSettled(page) : first;
  return { intro, rec: seen || { intro: [], shown: [], threads: [], clicks: [], pick: null, stopped: false } };
};

/** The long tasks the observer recorded from the page's first moment, for A6 — or null where it could not be put in. */
const longTasks = (page) => page.evaluate((key) => window[key] || null, LONG_KEY);

/**
 * What the knob watcher kept of the ball's links, for A11 and s2 (CF-R370) — or null where it could not be put in. Read
 * while the page still runs it: the record is the worst of what every frame saw and not a series of them, so there is
 * nothing to wait out for it to be the whole of what was watched.
 */
const dashRecord = (page) => page.evaluate((key) => window[key] || null, DASH_KEY);

/** A knob or a phase, said to six places: finer than the float the shader keeps it in, and short enough to read. */
const round6 = (v) => Math.round(v * 1e6) / 1e6;

/** One disagreement between what a link wore and the resting pattern it is owed, in the words a failure is made of. */
const dashFault = (b) =>
  b.kind === 'dashSize' || b.kind === 'gapSize'
    ? `${b.id} wore ${b.kind} ${round6(b.got)} at its ${b.n}th reading, ${round6(b.off)} off the resting ${b.want} a link is owed from the first pixel it paints`
    : `${b.id} carried its phase from ${b.from} to ${b.to} between its ${b.n - 1}th and its ${b.n}th reading — ${round6(b.step)}${b.kind === 'phase back' ? ' backwards' : ' on'}, in ${b.dt} ms, over the ${round6(b.allow)} the run's own pace over that frame allows`;

/** The disagreements kept, with the ones the cap left out counted rather than dropped. */
const dashFaults = (st) => {
  const words = (st.some || []).map(dashFault);
  return st.bad > words.length ? words.concat(`${st.bad - words.length} more`) : words;
};

/** The whole of a record, in the one line a run that passed prints. */
const dashWords = (st) =>
  `${st.frames} frames over ${Math.max(0, st.t1 - st.t0)} ms, ${st.links} link${st.links === 1 ? '' : 's'} on the ball and ${st.read} of them read with a pixel on, over ${st.painted} readings, the furthest a knob sat off the resting pattern at ${round6(st.worst.dash)}/${round6(st.worst.gap)} and the quickest a phase stepped by ${round6(st.worst.step)}, ${st.bad} disagreement${st.bad === 1 ? '' : 's'}`;

/**
 * What CF-R370 asks of a page, said once for every page A11 and s2 read it on: the watcher got onto the ball, the frames
 * it ran on mean something, every thread the ball owes was seen painted, and nothing it saw took a link off the resting
 * pattern or moved its phase other than by the run's own pace over the time that passed.
 */
const dashedFromTheFirst = (st, where) => {
  assert.ok(st, `the dash-knob watcher run before the page's own scripts kept no window.${DASH_KEY} to read, on ${where}`);
  assert.ok(!st.why, `the dash-knob watcher could not read the links on ${where}: ${st.why}`);
  assert.ok(
    st.balls >= 1,
    `nothing came out of the Globe factory on ${where}, so no link had a dash knob to be read: the watcher stood on window.Globe and the ball was built some other way`,
  );
  assert.ok(
    st.frames >= DASH_SEEN,
    `the watcher saw ${st.frames} animation frame${st.frames === 1 ? '' : 's'} of ${where} before its record was read, under the ${DASH_SEEN} that makes "every animation frame" a reading of it`,
  );
  assert.ok(
    st.read >= TOTAL,
    `${st.read} of the ${TOTAL} threads were read on a frame they had a pixel on, on ${where}: a link never seen painted is a link never seen wearing a pattern, and ${where} is asked to have them all on from their first pixel`,
  );
  assert.deepEqual(
    dashFaults(st).slice(0, 4),
    [],
    `${st.bad} of the ${st.painted} readings taken on ${where} wore a pattern other than the resting ${REST_DASH}/${REST_GAP}, or moved their phase other than evenly: ${dashFaults(st).slice(0, 4).join('; ')}`,
  );
};

/**
 * The sea of a picture of the ball, read in the page itself, since nothing here decodes a PNG: a grid over the ball's
 * box, kept off the ground every patch stands on, of points that wear a colour within SEA_NEAR of the site blue and
 * agree with the square of pixels round them — an antialiased coast or a weave is never locally flat, so only true
 * open water is kept. The ball is drawn at the device's own pixel size, so the grid is carried across by the ratio of
 * the picture to the box. Returns how much was read, the colour the most points wear and how many wear it, how far
 * the furthest point stands off it, and the colours that disagree.
 */
const seaSight = async (page, buffer) => {
  const b64 = buffer.toString('base64');
  return page.evaluate(
    async ({ shot, target, globeSel, patchSel, near, level, inset, block, count }) => {
      const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const apart3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const hex3 = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
      const img = new Image();
      img.src = 'data:image/png;base64,' + shot;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth;
      cv.height = img.naturalHeight;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
      const g = document.querySelector(globeSel);
      if (!g) return { why: `no ${globeSel} to lay the picture on` };
      const gr = g.getBoundingClientRect();
      if (!(gr.width > 0 && gr.height > 0)) return { why: `${globeSel} has no box to lay the picture on` };
      const scale = cv.width / gr.width;
      const at = (x, y) => {
        const i = (y * cv.width + x) * 4;
        return [px[i], px[i + 1], px[i + 2]];
      };
      const want = rgb(target);
      const ground = [];
      for (const n of g.querySelectorAll(patchSel)) {
        const r = n.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0) || n.style.visibility === 'hidden') continue;
        ground.push([
          Math.floor((r.left - gr.left - inset) * scale),
          Math.floor((r.top - gr.top - inset) * scale),
          Math.ceil((r.right - gr.left + inset) * scale),
          Math.ceil((r.bottom - gr.top + inset) * scale),
        ]);
      }
      const on = (x, y) => ground.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
      const step = Math.max(2, Math.floor(Math.sqrt((cv.width * cv.height) / count)));
      let read = 0;
      const sea = [];
      for (let y = block + 1; y < cv.height - block - 1; y += step) {
        for (let x = block + 1; x < cv.width - block - 1; x += step) {
          if (on(x, y)) continue;
          read += 1;
          const c = at(x, y);
          if (apart3(c, want) > near) continue;
          let open = true;
          for (let dy = -block; dy <= block && open; dy += 1) {
            for (let dx = -block; dx <= block; dx += 1) {
              const n = at(x + dx, y + dy);
              if (apart3(n, want) > near || apart3(n, c) > level) {
                open = false;
                break;
              }
            }
          }
          if (open) sea.push(c);
        }
      }
      const tally = new Map();
      for (const c of sea) {
        const k = hex3(c);
        tally.set(k, (tally.get(k) || 0) + 1);
      }
      let modal = null;
      let held = 0;
      for (const [k, n] of tally) {
        if (n > held) {
          held = n;
          modal = rgb(k);
        }
      }
      const loose = modal ? sea.filter((c) => apart3(c, modal) > level) : sea;
      return {
        box: [cv.width, cv.height],
        scale: Math.round(scale * 100) / 100,
        read,
        sea: sea.length,
        tints: tally.size,
        modal: modal ? hex3(modal) : null,
        held,
        offTarget: modal ? Math.round(apart3(modal, want) * 10) / 10 : null,
        worst: modal ? Math.round(Math.max(0, ...sea.map((c) => apart3(c, modal))) * 10) / 10 : 0,
        loose: loose.length,
        some: [...new Set(loose.map(hex3))].slice(0, 4),
      };
    },
    {
      shot: b64,
      target: SEA,
      globeSel: GLOBE,
      patchSel: PATCH,
      near: SEA_NEAR,
      level: SEA_FLAT,
      inset: SEA_INSET,
      block: SEA_BLOCK,
      count: SAMPLES,
    },
  );
};

/** Every patch: its id, its label and whether the page has it pressed. */
const patchState = (page) =>
  page.$$eval(PATCH, (els) =>
    els.map((e) => ({
      id: e.getAttribute('data-id'),
      label: (e.getAttribute('aria-label') || '').trim(),
      pressed: e.getAttribute('aria-pressed'),
    })),
  );

/** Every patch and where it is: a patch on the far side of a globe has a box of nothing, or sits off the screen. */
const patchBoxes = (page) =>
  page.$$eval(PATCH, (els) =>
    els.map((e, i) => {
      const r = e.getBoundingClientRect();
      const seen = typeof e.checkVisibility === 'function' ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
      return {
        i,
        id: e.getAttribute('data-id'),
        label: (e.getAttribute('aria-label') || '').trim(),
        box: `${Math.round(r.width)}x${Math.round(r.height)}`,
        seen,
        on: seen && r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
      };
    }),
  );

/* The Europe-only ball, read the way its own module leaves it for reading. */

/** What #globe says it is looking at, off the dataset globe.js writes: { lat, lng, alt }, null for what is not there. */
const view = (page) =>
  page
    .$eval(GLOBE, (e) => {
      const num = (v) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
      return { lat: num(e.dataset.lat), lng: num(e.dataset.lng), alt: num(e.dataset.alt) };
    })
    .catch(() => ({ lat: null, lng: null, alt: null }));

/**
 * The first view #globe ever reported, as the recorder caught it at load, or null when it reported none (q2, CF-R307).
 * Numbers, so the resting reading can be put against it word for word.
 */
const firstView = (page) =>
  page
    .evaluate((key) => {
      const held = window[key];
      if (!held) return null;
      const num = (v) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
      const at = { lat: num(held.lat), lng: num(held.lng), alt: num(held.alt) };
      return at.lat === null || at.lng === null || at.alt === null ? null : at;
    }, FIRST_KEY)
    .catch(() => null);

/**
 * A point to grip the ball at — inside #globe, on the screen and not on a patch — with the box it sits in. A pull runs
 * further than the ball does, so a point with a quarter of the window on every side of it is taken in preference to
 * one that starts against an edge; the first point that is merely on the screen is kept when none has that room.
 */
const grip = (page) =>
  page
    .$eval(
      GLOBE,
      (e, sel) => {
        const r = e.getBoundingClientRect();
        const where = [
          [0, 0],
          [0.24, 0.14],
          [-0.24, 0.14],
          [0.24, -0.18],
          [-0.24, -0.18],
          [0, 0.32],
          [0, -0.32],
        ];
        const box = { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
        const room = Math.min(innerWidth, innerHeight) / sel.share;
        let first = null;
        for (const [fx, fy] of where) {
          const x = r.left + r.width / 2 + fx * r.width;
          const y = r.top + r.height / 2 + fy * r.height;
          if (x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) continue;
          const hit = document.elementFromPoint(x, y);
          if (!hit || !e.contains(hit) || hit.closest(sel.patch)) continue;
          const at = { ...box, x, y };
          if (Math.min(x, innerWidth - x, y, innerHeight - y) >= room) return at;
          first = first || at;
        }
        return first;
      },
      { patch: PATCH, share: GRIP_SHARE },
    )
    .catch(() => null);

/** The middle of the part of #globe the window shows, where the page stands, and how much further down it can go. */
const globeStand = (page) =>
  page
    .$eval(
      GLOBE,
      (e) => {
        const r = e.getBoundingClientRect();
        const top = Math.max(0, r.top);
        const bottom = Math.min(innerHeight, r.bottom);
        return {
          mid: (top + bottom) / 2,
          y: Math.round(window.scrollY),
          room: Math.round(document.documentElement.scrollHeight - innerHeight),
          vh: innerHeight,
        };
      },
    )
    .catch(() => null);

/** Reads #globe's view until two reads agree, so nothing is measured out of a spring still running or off a ball whose
    frames have not been written since it came back onto the screen. Answers the last view either way. */
const rest = async (page) => {
  const until = Date.now() + REST_MS;
  let was = await view(page);
  for (;;) {
    await page.waitForTimeout(150);
    const now = await view(page);
    if (Date.now() >= until) return now;
    if (Math.abs(now.lat - was.lat) <= AT_EPS && Math.abs(now.lng - was.lng) <= AT_EPS) return now;
    was = now;
  }
};

/**
 * Scrolls the page so the part of #globe the window shows stands in the middle of that window, and stops short of its
 * foot by WHEEL_ROOM so a wheel still has page to take. Where that middle is cannot be worked out from the document:
 * a wide window holds the ball against the top of the screen while the list runs past it, and there the page going
 * down does not lift the ball up at all — so the place is looked for, one measure and step at a time, and the nearest
 * to the middle the page allows is what is left. The view is waited out at the end, the ball being frozen while it is
 * off the screen and springing for a few frames again when it is back.
 */
const centreGlobe = async (page) => {
  for (let pass = 0; pass < CENTRE_PASSES; pass += 1) {
    const at = await globeStand(page);
    if (!at) break;
    const gap = at.mid - at.vh / 2; // the ball stands this much below (+) or above (-) the middle of the window
    const last = Math.max(0, at.room - WHEEL_ROOM);
    const next = Math.round(Math.min(Math.max(at.y + gap, 0), last));
    if (Math.abs(gap) <= 1 || next === at.y) break;
    await page.evaluate((to) => window.scrollTo(0, to), next);
    await page.waitForTimeout(SCROLL_MS);
  }
  await rest(page);
};

/**
 * Grips the ball at `hand`, pulls it by (dx, dy) in ten steps with the view read at every one, then lets go and reads
 * the view again until it is home or BACK_MS have run out. `home` is the resting view the page itself carries at this
 * size (CF-R356), read off #globe rather than written here, and it is what "home" means. Answers
 * { seen, after, homeAt } — the lean it held, the way back, and how long that took (null when it never got home).
 */
const pull = async (page, hand, dx, dy, home) => {
  const keep = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const seen = [];
  await page.mouse.move(hand.x, hand.y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(keep(hand.x + (dx * step) / 10, 1, hand.vw - 1), keep(hand.y + (dy * step) / 10, 1, hand.vh - 1));
    await page.waitForTimeout(30);
    seen.push(await view(page));
  }
  await page.mouse.up();
  const after = [];
  let homeAt = null;
  const t0 = Date.now();
  for (;;) {
    const v = await view(page);
    const ms = Date.now() - t0;
    after.push({ ms, ...v });
    const at = Math.abs(v.lat - home.lat) <= HOME_EPS && Math.abs(v.lng - home.lng) <= HOME_EPS;
    if (at && homeAt === null) homeAt = ms;
    if (at || ms >= BACK_MS) break;
    await page.waitForTimeout(120);
  }
  return { seen, after, homeAt };
};

/** The patches and the #globe box: how many are placed, which stand outside it, which are too small to tap and how
    near the two closest of them stand. */
const insideBox = (page) =>
  page.$$eval(
    PATCH,
    (els, sel) => {
      const host = document.querySelector(sel.globe);
      if (!host) return { ready: false, box: 'no ' + sel.globe, seen: 0, out: [], small: [], near: null };
      const g = host.getBoundingClientRect();
      let seen = 0;
      const out = [];
      const small = [];
      const mid = [];
      for (const e of els) {
        const on = typeof e.checkVisibility === 'function' ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
        const r = e.getBoundingClientRect();
        if (!on || r.width < 1 || r.height < 1) continue;
        seen += 1;
        const id = e.getAttribute('data-id') || 'no id';
        mid.push({ id, x: r.left + r.width / 2, y: r.top + r.height / 2 });
        if (r.width < 43 || r.height < 43) small.push(`${id} ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (r.left < g.left - 1 || r.top < g.top - 1 || r.right > g.right + 1 || r.bottom > g.bottom + 1) {
          out.push(`${id} at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
      let near = null;
      for (let i = 0; i < mid.length; i += 1) {
        for (let j = i + 1; j < mid.length; j += 1) {
          const d = Math.hypot(mid[j].x - mid[i].x, mid[j].y - mid[i].y);
          if (!near || d < near.d) near = { d: Math.round(d), pair: `${mid[i].id} / ${mid[j].id}` };
        }
      }
      return { ready: true, box: `${Math.round(g.width)}x${Math.round(g.height)}`, seen, out, small, near };
    },
    { globe: GLOBE },
  );

/**
 * The nine places whole (CF-R359, A9): every patch's own box and the box of every word it wears, against the #globe box
 * they are owed to stand in, read in one pass. A patch on the far side of the ball has a box of nothing and is left out of
 * the count, as n leaves it out; a patch with no words to show is reported rather than passed, since a place whose name has
 * gone out of the picture has not stood inside the box with its whole name. `w` and `h` are the box globe.js plans its
 * frame in — its own clientWidth and clientHeight — which is what the projection is worked over.
 */
const namedBoxes = (page) =>
  page.$$eval(
    PATCH,
    (els, sel) => {
      const host = document.querySelector(sel.globe);
      if (!host) return { ready: false, box: 'no ' + sel.globe, w: 0, h: 0, seen: 0, out: [], unnamed: [] };
      const g = host.getBoundingClientRect();
      const w = host.clientWidth;
      const h = host.clientHeight;
      let seen = 0;
      const out = [];
      const unnamed = [];
      const over = (id, box, what) => {
        if (box.left < g.left - 1 || box.top < g.top - 1 || box.right > g.right + 1 || box.bottom > g.bottom + 1) {
          out.push(`${id}'s ${what} at ${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)}`);
        }
      };
      for (const e of els) {
        const id = (e.getAttribute('data-id') || '').trim() || 'no id';
        const on = typeof e.checkVisibility === 'function' ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
        const r = e.getBoundingClientRect();
        if (!on || r.width < 1 || r.height < 1) continue;
        seen += 1;
        const name = e.querySelector('.mb-name');
        const words = name ? name.textContent.replace(/\s+/g, ' ').trim() : '';
        const nr = name && getComputedStyle(name).display !== 'none' ? name.getBoundingClientRect() : null;
        if (!nr || !words || nr.width < 1 || nr.height < 1) unnamed.push(`${id} wears no whole name ("${words || 'nothing'}")`);
        over(id, r, 'patch');
        if (nr) over(id, nr, 'name');
      }
      return { ready: true, box: `${Math.round(g.width)}x${Math.round(g.height)}`, w, h, seen, out, unnamed };
    },
    { globe: GLOBE },
  );

/**
 * Where every name stands against its own dot (CF-R362, A10), read in one pass over the patches: the button's box, the
 * centre of the dot it is built round, the name's own box, the boxes of the words it really paints, its two lines and the
 * font it is written at. The words are read through a Range over the name's contents for the same reason closeGap reads
 * the card's title that way: the element is padded for the paper outline round the letters, so its box is bigger than the
 * ink — and it is the ink two names could lie over, and the ink a hand aims at. `why` names a patch that wears no name at
 * all, which is reported rather than passed. A patch on the far side of the ball has no box and is left out, as n and A9
 * leave it out.
 */
const nameGround = (page) =>
  page.$$eval(
    PATCH,
    (els, sel) => {
      const host = document.querySelector(sel.globe);
      if (!host) return { ready: false, box: 'no ' + sel.globe, globe: null, seen: 0, places: [] };
      const g = host.getBoundingClientRect();
      const at = (v) => Math.round(v * 100) / 100;
      const box = (r) => ({ l: at(r.left), t: at(r.top), r: at(r.right), b: at(r.bottom) });
      const places = [];
      for (const e of els) {
        const id = (e.getAttribute('data-id') || '').trim() || 'no id';
        const on = typeof e.checkVisibility === 'function' ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
        const br = e.getBoundingClientRect();
        if (!on || br.width < 1 || br.height < 1) continue;
        const name = e.querySelector(sel.name);
        const cs = name ? getComputedStyle(name) : null;
        const nr = name && cs && cs.display !== 'none' ? name.getBoundingClientRect() : null;
        const words = name ? name.textContent.replace(/\s+/g, ' ').trim() : '';
        if (!nr || nr.width < 1 || nr.height < 1 || !words) {
          places.push({ id, why: `wears no whole name ("${words || 'nothing'}")` });
          continue;
        }
        const dot = e.querySelector(sel.dot);
        const dr = dot ? dot.getBoundingClientRect() : null;
        const range = document.createRange();
        range.selectNodeContents(name);
        places.push({
          id,
          font: Number.parseFloat(cs.fontSize) || 0,
          lines: Array.from(name.children).map((line) => ({
            word: line.textContent.replace(/\s+/g, ' ').trim(),
            box: box(line.getBoundingClientRect()),
          })),
          ink: Array.from(range.getClientRects())
            .filter((r) => r.width > 0 && r.height > 0)
            .map(box),
          name: box(nr),
          dot: dr && dr.width > 0 && dr.height > 0 ? { cx: at(dr.left + dr.width / 2), cy: at(dr.top + dr.height / 2), box: box(dr) } : null,
        });
      }
      return {
        ready: true,
        box: `${Math.round(g.width)}x${Math.round(g.height)}`,
        globe: box(g),
        seen: places.filter((p) => !p.why).length,
        places,
      };
    },
    { globe: GLOBE, name: NAME, dot: DOT },
  );

/** What a hand chose just now (CF-R362, A10): every patch and every row the page holds pressed, and what #eco-card is
    titled with — all three in one reading, so an answer that pressed two places is reported as the two it pressed. */
const chosenNow = (page) =>
  page.evaluate(
    (sel) => {
      const pressed = (list, attr) =>
        Array.from(document.querySelectorAll(list))
          .filter((e) => e.getAttribute('aria-pressed') === 'true')
          .map((e) => (e.getAttribute(attr) || '').trim() || 'no id');
      const title = document.querySelector(sel.title);
      return {
        patches: pressed(sel.patch, 'data-id'),
        rows: pressed(sel.row, 'data-target'),
        title: title ? title.textContent.replace(/\s+/g, ' ').trim() : '',
      };
    },
    { patch: PATCH, row: ROW, title: TITLE },
  );

/** Reads the patch places until nine of them are inside the box with room between them, or IN_MS run out; the last
    answer comes back either way. */
const pollInside = async (page) => {
  const end = Date.now() + IN_MS;
  let last = null;
  for (;;) {
    last = await insideBox(page);
    const set = last.ready && last.seen >= 9 && !last.out.length && last.near && last.near.d >= 43;
    if (set || Date.now() > end) return last;
    await page.waitForTimeout(250);
  }
};

/** How much of the #globe box the patches' own bounding box covers, across and down: places floating small in a ball
    read under half of it, a ball fitted to Europe over six tenths of one of the two. */
const spread = (page) =>
  page.$$eval(
    PATCH,
    (els, sel) => {
      const host = document.querySelector(sel.globe);
      if (!host) return { ready: false, seen: 0, box: 'no ' + sel.globe, w: 0, h: 0 };
      const g = host.getBoundingClientRect();
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      let seen = 0;
      for (const e of els) {
        const on = typeof e.checkVisibility === 'function' ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
        const r = e.getBoundingClientRect();
        if (!on || r.width < 1 || r.height < 1) continue;
        seen += 1;
        if (r.left < x0) x0 = r.left;
        if (r.top < y0) y0 = r.top;
        if (r.right > x1) x1 = r.right;
        if (r.bottom > y1) y1 = r.bottom;
      }
      const box = `${Math.round(g.width)}x${Math.round(g.height)}`;
      if (!seen || !g.width || !g.height) return { ready: false, seen, box, w: 0, h: 0 };
      return { ready: true, seen, box, w: (x1 - x0) / g.width, h: (y1 - y0) / g.height };
    },
    { globe: GLOBE },
  );

/** Every patch's drawn middle in screen px, and how the page treats it while threads are picked out. */
const patchMids = (page) =>
  page.$$eval(PATCH, (els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return {
        id: (e.getAttribute('data-id') || '').trim(),
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        on: r.width > 1 && r.height > 1 && cs.visibility !== 'hidden',
        faded: e.classList.contains('patch--faded'),
        opacity: Number.parseFloat(cs.opacity),
        taps: cs.pointerEvents !== 'none' && !e.disabled,
      };
    }),
  );

/** Reads a page-side predicate until it is truthy, or the wait runs out; the last answer comes back either way. */
const settle = async (page, fn, arg, ms = 5000) => {
  const end = Date.now() + ms;
  let last = null;
  for (;;) {
    last = await page.evaluate(fn, arg);
    if (last || Date.now() > end) return last;
    await page.waitForTimeout(250);
  }
};

/**
 * The nine patches while a chip or a place has picked threads out, read until the page has finished picking them out: a
 * patch carries .patch--faded exactly when none of the threads drawn reaches it, and a faded one has also come into the
 * state it is asserted at (opacity between 0 and 1, which the fade is still part-way through the moment the class
 * lands). STATE_MS bounds how long the looking goes on for and nothing else; the last reading comes back either way, so
 * what a failure reports is the patch as the page left it and never an expectation moved to meet it.
 */
const pickedOut = async (page, linked, ms = STATE_MS) => {
  const hit = await settle(
    page,
    (arg) => {
      const els = Array.from(document.querySelectorAll(arg.patch));
      if (els.length !== arg.count) return null;
      const read = els.map((e) => {
        const cs = getComputedStyle(e);
        return {
          id: (e.getAttribute('data-id') || '').trim(),
          faded: e.classList.contains('patch--faded'),
          opacity: Number.parseFloat(cs.opacity),
          taps: cs.pointerEvents !== 'none' && !e.disabled,
        };
      });
      const done = read.every((p) => {
        if (p.faded === arg.linked.includes(p.id)) return false; // faded is owed to the places none of them reaches
        return !p.faded || (p.opacity > 0 && p.opacity < 1);
      });
      return done ? read : null;
    },
    { patch: PATCH, linked: sorted(linked), count: 9 },
    ms,
  );
  return hit || patchMids(page);
};

/**
 * What the page carries of a pick, read off its own aria-pressed: the chips switched on and the place chosen. A reading
 * of the threads taken on a page that still carries one is a reading of a state the assertion does not describe — and a
 * place chosen under a chip keeps only the threads that touch it, so a strand that runs past that place leaves the ball
 * sewing nothing at all and answering a "0" that is neither the page's nor the data's.
 */
const pickState = (page) =>
  page.evaluate(
    (sel) => {
      const chips = Array.from(document.querySelectorAll(sel.chip));
      const row = document.querySelector(sel.row + '[aria-pressed="true"]');
      const patch = document.querySelector(sel.patch + '[aria-pressed="true"]');
      return {
        chips: chips.flatMap((e, i) =>
          e.getAttribute('aria-pressed') === 'true' ? [{ i, key: (e.getAttribute('data-strand') || '').trim() }] : [],
        ),
        chosen: (row?.getAttribute('data-target') || patch?.getAttribute('data-id') || '').trim(),
      };
    },
    { chip: CHIP, row: ROW, patch: PATCH },
  );

/**
 * Brings the page back to the rest every reading of r to v is taken on: nothing chosen and no chip on. The page answers
 * a press at once — toggleStrand and clearCard each call showThreads before they return, and setThreads writes
 * data-threads before it draws anything — so what is cleared here is what the next reading finds, and nothing is waited
 * for twice. Never throws: a reset that cannot be carried out leaves the reading to report the state it found. Answers
 * what it found and what is left standing, so a reading that fails can say whether it was taken on the rest it asked
 * for or on one the clearing could not reach.
 */
const unpick = async (page) => {
  const was = await pickState(page).catch(() => ({ chips: [], chosen: '' }));
  if (was.chosen) await page.keyboard.press('Escape').catch(() => {});
  for (const { i } of was.chips) await page.locator(CHIP).nth(i).click({ timeout: 4000 }).catch(() => {});
  return { was, left: await pickState(page).catch(() => ({ chips: [], chosen: '' })) };
};

/** What a page carries into a reading, in words. */
const carriedWords = (was) =>
  `${was.chosen || 'no place'} chosen and ${was.chips.map((c) => c.key || `chip ${c.i}`).join(', ') || 'no chip'} on`;

/** The line a block prints when it had to clear a pick of its own before reading, and the page has anything to say. */
const restLine = (label, what, carried) => {
  if (!carried.was.chosen && !carried.was.chips.length) return;
  const still = carried.left.chosen || carried.left.chips.length ? `, and ${carriedWords(carried.left)} stands after the clearing` : '';
  console.log(`     ${label}: the page came into the ${what} reading with ${carriedWords(carried.was)}; it is cleared before the reading is taken${still}`);
};

/** Clicks one patch by its index. A globe's patch layer can sit over the canvas, so a refused click is forced once. */
const clickPatch = async (page, index) => {
  const patch = page.locator(PATCH).nth(index);
  try {
    await patch.click({ timeout: 4000 });
    return 'a plain click';
  } catch {
    await patch.click({ force: true, timeout: 4000 });
    return 'a forced click';
  }
};

/** Where a sheet's close control stands, and where the place name's own text box does, in screen px (CF-R314). */
const closeGap = (page) =>
  page.evaluate((sel) => {
    const card = document.querySelector(sel.card);
    if (!card) return { why: `no ${sel.card} to read` };
    const close = card.querySelector(sel.close);
    if (!close) return { why: `${sel.card} holds no ${sel.close}` };
    const name = card.querySelector(sel.title);
    if (!name) return { why: `${sel.card} holds no ${sel.title}` };
    const range = document.createRange();
    range.selectNodeContents(name);
    const whole = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
    const box = whole.length ? whole : Array.from(name.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
    if (!box.length) return { why: `${sel.title} draws no text box at all` };
    const cr = close.getBoundingClientRect();
    const top = Math.min(...box.map((r) => r.top));
    const bottom = Math.round(Math.max(...box.map((r) => r.bottom)) * 100) / 100;
    const left = Math.min(...box.map((r) => r.left));
    const right = Math.max(...box.map((r) => r.right));
    const off = (r) => Math.hypot(Math.max(r.left - cr.right, cr.left - r.right, 0), Math.max(r.top - cr.bottom, cr.top - r.bottom, 0));
    return {
      sheet: card.classList.contains('eco-card--sheet'),
      gap: Math.round(off({ top, bottom, left, right }) * 10) / 10,
      word: name.textContent.replace(/\s+/g, ' ').trim(),
      lines: box.length,
      name: [Math.round(left), Math.round(top), Math.round(right - left), Math.round(bottom - top)],
      close: [Math.round(cr.left), Math.round(cr.top), Math.round(cr.width), Math.round(cr.height)],
    };
  }, { card: CARD, close: CLOSE, title: TITLE });

/** What #eco-card says right now, for a failure message. Never throws when the card is missing. */
const cardWords = (page) => page.$eval(CARD, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '(no #eco-card)');

/**
 * What the sheet owes and what it gives (CF-C099), read in one pass over the page: whether #eco-card is the sheet a
 * phone is given and where it stands, how much of the window it takes, where its Close is, how much of its profile is
 * out of sight, where the ball's box is and how far the page is scrolled — the last three so that a scroll of the sheet
 * can be read against them and not on its own.
 */
const sheetRead = (page) =>
  page.evaluate(
    (sel) => {
      const card = document.querySelector(sel.card);
      if (!card) return { why: `no ${sel.card} to read` };
      const round = (r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
      const box = card.getBoundingClientRect();
      const cs = getComputedStyle(card);
      const close = card.querySelector(sel.close);
      const cr = close && close.getBoundingClientRect();
      const body = card.querySelector(sel.body);
      const globe = document.querySelector(sel.globe);
      return {
        why: null,
        sheet: card.classList.contains('eco-card--sheet'),
        position: cs.position,
        box: round(box),
        close: cr && cr.width > 0 && cr.height > 0 ? round(cr) : null,
        body: body
          ? { scroll: Math.round(body.scrollTop), span: Math.round(body.scrollHeight - body.clientHeight), box: round(body.getBoundingClientRect()) }
          : null,
        globe: globe ? round(globe.getBoundingClientRect()) : null,
        scrollY: Math.round(window.scrollY),
        win: [window.innerWidth, window.innerHeight],
        coarse: window.matchMedia('(pointer: coarse)').matches,
      };
    },
    { card: CARD, close: CLOSE, body: BODY, globe: GLOBE },
  );

/**
 * Chooses the place the sheet is read on and waits for the sheet to be up, on the page's own word — #eco-card wearing
 * .eco-card--sheet — and not on a fixed wait. Whatever the check before left standing is cleared first, since a sheet
 * still up would sit over the row about to be clicked and a click the sheet is over is a click that never lands.
 */
const sheetUp = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const rows = await page.$$eval(ROW, (els) => els.map((e) => (e.getAttribute('data-target') || '').trim()));
  const i = rows.indexOf(PLACE);
  assert.ok(i >= 0, `one of the ${rows.length} ${ROW} is ${PLACE} (${rows.join(', ')})`);
  await page.locator(ROW).nth(i).click();
  const shown = await settle(
    page,
    (sel) => {
      const c = document.querySelector(sel.card);
      return c && c.classList.contains('eco-card--sheet') ? true : null;
    },
    { card: CARD },
    6000,
  );
  assert.ok(shown, `${CARD} never became the sheet a phone is given, so it holds "${(await cardWords(page)).slice(0, 60)}"`);
  await page.waitForTimeout(400); // the sheet settled into its rows
  return PLACE;
};

/**
 * Where the chosen button stands and where its place is owed to stand (CF-R353, A8), read in one pass over the layer:
 * the projected coordinate the renderer wrote into the pressed patch's `transform`, the room nudged between the patches
 * written into its `translate`, the centre its own box ends in, and the computed `scale` of every patch on the ball.
 * All of it in screen px, so a centre and the place it owes are put against one another and not against the box they
 * were read in. `why` says what could not be read, and comes back with the scales either way, since a button grown
 * under a scale of its own is carried off the place it marks by exactly that growth.
 */
const seatOf = (page) =>
  page.evaluate(
    (sel) => {
      const list = Array.from(document.querySelectorAll(sel.patch));
      const scales = list.map((e) => ({ id: (e.getAttribute('data-id') || '').trim(), scale: getComputedStyle(e).scale }));
      const pressed = list.find((e) => e.getAttribute('aria-pressed') === 'true');
      if (!pressed) return { why: 'no patch is pressed', scales };
      const at = /translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/.exec(pressed.style.transform || '');
      const layer = pressed.parentNode;
      if (!at || !layer || typeof layer.getBoundingClientRect !== 'function') {
        const id = pressed.getAttribute('data-id') || 'unnamed';
        return { why: `the layer wrote no place to read off the ${id} patch (transform "${pressed.style.transform || ''}")`, scales };
      }
      const lr = layer.getBoundingClientRect();
      const room = /(-?[\d.]+)px[ ,]+(-?[\d.]+)px/.exec(pressed.style.translate || '');
      const r = pressed.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) {
        return { why: `the pressed patch draws no box to read (${Math.round(r.width)}x${Math.round(r.height)}, hidden or never placed)`, scales };
      }
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const ex = lr.left + Number(at[1]) + (room ? Number(room[1]) : 0);
      const ey = lr.top + Number(at[2]) + (room ? Number(room[2]) : 0);
      return {
        why: null,
        id: (pressed.getAttribute('data-id') || '').trim(),
        scale: getComputedStyle(pressed).scale,
        transform: pressed.style.transform || '',
        nudged: pressed.style.translate || '',
        box: `${Math.round(r.width)}x${Math.round(r.height)}`,
        cx: Math.round(cx * 100) / 100,
        cy: Math.round(cy * 100) / 100,
        ex: Math.round(ex * 100) / 100,
        ey: Math.round(ey * 100) / 100,
        off: Math.round(Math.hypot(cx - ex, cy - ey) * 10) / 10,
        scales,
      };
    },
    { patch: PATCH },
  );

/**
 * The seat of a chosen place, read once the ball has stopped carrying it: two readings SEAT_MS apart that agree on it
 * within SEAT_EPS are one and the same place, which is what "the view has settled" means of the button rather than of
 * the view. The last reading comes back either way, so a ball that never stops is reported with the seat it ended on.
 */
const seatSettled = async (page, ms = SEAT_WAIT) => {
  const end = Date.now() + ms;
  let was = null;
  for (;;) {
    const now = await seatOf(page);
    if (was && !was.why && !now.why && Math.abs(now.cx - was.cx) <= SEAT_EPS && Math.abs(now.cy - was.cy) <= SEAT_EPS) return now;
    was = now;
    if (Date.now() > end) return now;
    await page.waitForTimeout(SEAT_MS);
  }
};

/**
 * Chooses one place and waits for the ball to have answered it (CF-R353). The answer to a pick — the threads that fade
 * out and the ones that draw in, and the lean the ball takes towards the place — is played on the ball's own frames, and
 * its frame loop is asleep while #globe stands off the screen: a row pressed down the list at a phone's width leaves the
 * ball behind it, so the count the page owes is never sewn and data-threads stands on the whole of the rest, while a tap
 * on the ball itself — the ball being on the screen to be tapped — answers at once. The row is therefore pressed, the
 * ball carried back onto the screen and left at rest, and only then is anything read of it. Every expected value here is
 * still the data's own: nothing is moved to meet what the page answers.
 */
const choosePlace = async (page, id) => {
  const rows = await page.$$eval(ROW, (els) => els.map((e) => (e.getAttribute('data-target') || '').trim()));
  const i = rows.indexOf(id);
  assert.ok(i >= 0, `one of the ${rows.length} ${ROW} is ${id} (${rows.join(', ')})`);
  await page.locator(ROW).nth(i).click();
  await centreGlobe(page); // the ball onto the screen: an answer plays on its frames, and it has none while it is off them
};

/* ------------------------------------------------------------------ */
/* One run: one mode, one size                                         */
/* ------------------------------------------------------------------ */

const run = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]}`;
  const shot = (name) => join(shotDir, `${mode.key}-${size[0]}x${size[1]}-${name}.png`);
  let ctx;
  try {
    // The motion-off page is the one s2 reads the standing pattern off, and a pattern is only readable off the knobs
    // (CF-R370), so that page alone carries the watcher: every other run of it is a picture, not a thread.
    ctx = await open(browser, mode, size, mode.reduced ? { links: true } : {});
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page, errors, hosts } = ctx;

  try {
    /* The opening (CF-C074, read as CF-R327 asks for): waited for on the page's own word rather than guessed at with a
       fixed four seconds, and read off the watcher that ran before the page's own scripts. The record is taken here,
       before a click of the run can move the count on or press a patch, and the rest of the run waits on the same word. */
    const { intro, rec } = await openingOf(page);
    await page.waitForTimeout(FIRST_MS); // the last frames of the settle, and the first frame of every run
    await page.screenshot({ path: shot('01-initial') });
    /* The view the ball rests on at this size (CF-R356), read off #globe's own data-lat and data-lng once the page has
       settled: the owner has it centred on the nine places with their names, so it is worked out per box size and no
       number of it is written here. Read once, before a click of the run can move it, so k, l and o all measure their
       leans, their spring-back and their held view from the same reading of the same page. */
    const restView = await rest(page);

    /* A1, A3 and A4 — the sequence itself, off the watcher's record of it. */
    if (mode.key === 'webgl') {
      await check(`${label}: the nine places come on one by one, ${OPENING.join(' ')}`, async () => {
        assert.equal(
          rec.shown.length,
          9,
          `nine ${PATCH} carry data-shown="true" as they come on (${rec.shown.length} of them: ${rec.shown.map((s) => s.id || 'no id').join(', ') || 'none at all'})`,
        );
        const order = rec.shown.map((s) => String(s.marker || '').toUpperCase());
        assert.deepEqual(
          order,
          OPENING,
          `the places come on ${order.join(' ')}, where the data's own markers run ${OPENING.join(' ')} — the four pilots A-D before the five replication ecosystems 1-5`,
        );
        const gaps = rec.shown.slice(1).map((s, i) => s.t - rec.shown[i].t);
        console.log(
          `     ${label} opening: ${rec.shown.length} places on between ${rec.shown[0].t} and ${rec.shown[rec.shown.length - 1].t} ms, ${gaps.join('/')} ms between them`,
        );
      });

      await check(`${label}: data-threads climbs in steps to the ${TOTAL} the data owes`, async () => {
        assert.ok(rec.threads.length, `${GLOBE} publishes no data-threads at all during its opening, so nothing says how many links are drawn so far`);
        const worded = rec.threads.map((s) => s.threads);
        assert.deepEqual(
          worded.filter((v) => !Number.isFinite(Number(v))),
          [],
          `data-threads reads something that is not a count (${worded.join(', ')})`,
        );
        const read = worded.map(Number);
        const fell = read.map((n, i) => (i && n < read[i - 1] ? `${read[i - 1]} down to ${n} at ${rec.threads[i].t} ms` : null)).filter(Boolean);
        assert.deepEqual(fell, [], `data-threads falls back during the opening (${read.join(' -> ')})`);
        const steps = new Set(read);
        assert.ok(
          steps.size >= THREAD_STEPS,
          `data-threads passes through ${steps.size} reading${steps.size === 1 ? '' : 's'} on the way up (${read.join(' -> ')}), where a count that climbs in steps owes ${THREAD_STEPS} of them: the start, the end, and something between, since the links are drawn as the places are sewn on`,
        );
        assert.strictEqual(
          read[read.length - 1],
          TOTAL,
          `data-threads ends the opening on ${read[read.length - 1]} and the data owes ${TOTAL} links at ${size[0]} px, one arc per pair of places that offers and wants`,
        );
        console.log(`     ${label} opening: data-threads ${read.join(' -> ')}`);
      });

      await check(`${label}: data-intro reaches "done" within ${INTRO_DONE_MS / 1000} s of "running"`, async () => {
        const running = rec.intro.find((r) => r.intro === 'running');
        const done = rec.intro.find((r) => r.intro === 'done');
        const words = rec.intro.map((r) => `${r.intro} at ${r.t} ms`).join(' -> ') || 'nothing at all';
        assert.ok(running, `${GLOBE} never published data-intro="running", so its opening read ${words}`);
        assert.ok(done, `${GLOBE} never reached data-intro="done" (it read ${words})`);
        const span = done.t - running.t;
        console.log(`     ${label} opening: ${words}, "running" to "done" ${span} ms`);
        assert.ok(
          span <= INTRO_DONE_MS,
          `data-intro took ${span} ms to reach "done" from "running", over the ${INTRO_DONE_MS} ms an opening is owed at ${size[0]} px`,
        );
      });
    }

    /* A7 — with motion off there is no sequence to watch: the nine come on together and the opening is over. */
    if (mode.reduced) {
      await check(`${label}: with motion off all nine are shown at once and the opening is done`, async () => {
        assert.equal(
          rec.shown.length,
          9,
          `all nine places carry data-shown="true" with motion off (${rec.shown.length} of them: ${rec.shown.map((s) => s.id || 'no id').join(', ') || 'none at all'})`,
        );
        const span = rec.shown[rec.shown.length - 1].t - rec.shown[0].t;
        assert.ok(
          span <= AT_ONCE_MS,
          `the nine are shown ${span} ms apart, where motion off shows them all at once: a place a frame behind the one before it is within the ${AT_ONCE_MS} ms "together" means and a sequence staggering them by hundreds is not`,
        );
        const done = rec.intro.find((r) => r.intro === 'done');
        assert.ok(
          done,
          `${GLOBE} never reached data-intro="done" with motion off (it read ${rec.intro.map((r) => r.intro).join(' -> ') || 'nothing at all'})`,
        );
        console.log(
          `     ${label} opening: all nine on within ${span} ms of the first, "done" at ${done.t} ms, in the order ${rec.shown.map((s) => s.marker || 'no marker').join(' ')}`,
        );
      });
    }

    /* The still picture that stands in for a browser without WebGL has no opening of its own, so what it published is
       reported here and asked of nothing. */
    if (mode.blockWebGL) {
      console.log(
        `     ${label} opening: data-intro ${intro.published ? `reads "${intro.intro}"` : 'is not published at all'}, ${rec.shown.length} places shown`,
      );
    }

    // A globe sews its patches on once the data has landed; nine of them are waited for, hidden ones included.
    await page.waitForFunction((sel) => document.querySelectorAll(sel).length >= 9, PATCH, { timeout: PATCH_MS }).catch(() => {});

    /* q2 — the ball is drawn on Europe from its first frame, with nothing to swing in (CF-R307). */
    if (mode.key === 'webgl') {
      await check(`${label}: the first view the ball reports is the view it rests on`, async () => {
        const first = await firstView(page);
        assert.ok(
          first,
          `${GLOBE} writes its view to data-lat, data-lng and data-alt the moment it is built, so the recorder run before the page's own scripts had one to catch (${JSON.stringify(first)})`,
        );
        const home = await rest(page);
        assert.ok(
          home.lat !== null && home.lng !== null && home.alt !== null,
          `${GLOBE} still carries the view at rest (${JSON.stringify(home)})`,
        );
        assert.ok(
          Math.abs(home.lat - first.lat) <= AT_EPS && Math.abs(home.lng - first.lng) <= AT_EPS,
          `the ball turns into place after the first frame it reports: it opens on ${first.lat}, ${first.lng} and rests on ${home.lat}, ${home.lng}`,
        );
        assert.ok(
          Math.abs(home.alt - first.alt) <= ALT_EPS,
          `the ball zooms after the first frame it reports: it opens at ${first.alt} and rests at ${home.alt}`,
        );
      });
    }

    /* A2, off the frames CF-R314's watcher recorded: a patch stands where it ends up from the frame it first shows in,
       measured every frame the watcher got — and measured on its CENTRE, since CF-R327 sews the places on under a scale
       animation that may grow one where it stands. This is the box assertion CF-R314 had, adapted and not added beside
       it. Read here, before a click of the run has been made, and against the last frame the watcher agreed on. */
    if (mode.key === 'webgl') {
      await check(`${label}: no patch's centre moves off the place it ends in`, async () => {
        const st = await patchWatched(page);
        assert.ok(st, `the watcher run before the page's own scripts kept no window.${PATCH_KEY} to read`);
        assert.ok(st.frames.length >= 2, `the watcher recorded ${st.frames.length} frames of patches, where one is nothing to compare`);
        const end = st.frames[st.frames.length - 1];
        const home = new Map(end.f.filter((p) => p.shown).map((p) => [p.id, p]));
        assert.ok(home.size >= 4, `the ball ends the watching with ${home.size} patches shown to place (${[...home.keys()].join(', ')})`);
        const mid = (p) => [p.x + p.w / 2, p.y + p.h / 2];
        let worst = 0;
        let who = '';
        let when = 0;
        let box = 0;
        for (const fr of st.frames) {
          for (const p of fr.f) {
            if (!p.shown) continue;
            const held = home.get(p.id);
            if (!held) continue; // a patch turned away by the last frame has no place to be measured against
            const [x, y] = mid(p);
            const [hx, hy] = mid(held);
            const d = Math.max(Math.abs(x - hx), Math.abs(y - hy));
            if (d > worst) {
              worst = d;
              who = p.id;
              when = fr.t;
            }
            const grew = Math.max(Math.abs(p.w - held.w), Math.abs(p.h - held.h));
            if (grew > box) box = grew;
          }
        }
        console.log(
          `     ${label} patches: ${st.frames.length} frames to ${end.t} ms, ${home.size} of them shown, the furthest a centre stood off its place ${worst.toFixed(2)} px (${who || 'none'}), a box ${box.toFixed(2)} px off the one it ends in`,
        );
        assert.ok(
          worst <= PATCH_DRIFT,
          `the ${who} patch's centre stood ${worst.toFixed(2)} px off the centre it ends in ${when} ms in, over the ${PATCH_DRIFT} px a centre may move once a place is on — its box stood ${box.toFixed(2)} px off, which the scale animation is allowed to (${st.frames.length} frames, ${st.frames[0].t}–${end.t} ms)`,
        );
      });
    }

    /* c — the nine rows, the six chips and the nine patches. */
    await check(`${label}: nine rows, six chips and nine patches`, async () => {
      const n = await counts(page);
      assert.equal(n.chips, 6, `six ${CHIP} in #chips (${n.chips})`);
      assert.equal(n.rows, 9, `nine ${ROW}, one per place (${n.rows})`);
      assert.equal(
        n.patches,
        9,
        `nine ${PATCH} in the DOM, the far side of a globe hides some but keeps them all (${n.patches} after ${PATCH_MS / 1000} s)`,
      );
      assert.ok(n.chipPressed === 'true' || n.chipPressed === 'false', `the chips carry aria-pressed ("${n.chipPressed}")`);
    });

    /* d — a chip toggles. */
    await check(`${label}: a chip toggles aria-pressed`, async () => {
      const chip = page.locator(CHIP).first();
      const before = await chip.getAttribute('aria-pressed');
      assert.ok(before === 'true' || before === 'false', `the chip carries aria-pressed ("${before}")`);
      const after = before === 'true' ? 'false' : 'true';
      await chip.click();
      assert.equal(await chip.getAttribute('aria-pressed'), after, `one press turns aria-pressed to "${after}"`);
      await page.waitForTimeout(900); // the threads drawn, for the frame
      await page.screenshot({ path: shot('02-chip-on') });
      await chip.click();
      assert.equal(await chip.getAttribute('aria-pressed'), before, 'a second press puts it back');
    });

    /* e — the row for flanders fills the card and presses its patch. */
    await check(`${label}: the row for ${PLACE} fills the card and presses its patch`, async () => {
      const rows = await page.$$eval(ROW, (els) => els.map((e) => ({ target: e.getAttribute('data-target'), text: e.textContent.replace(/\s+/g, ' ').trim() })));
      const i = rows.findIndex((r) => (r.target || '').toLowerCase() === PLACE || r.text.toLowerCase().includes(PLACE));
      assert.ok(i >= 0, `one of the ${rows.length} ${ROW} is ${PLACE} (${rows.map((r) => r.target || r.text.slice(0, 20)).join(', ')})`);
      await page.locator(ROW).nth(i).click();
      const card = await settle(
        page,
        () => {
          const c = document.querySelector('#eco-card');
          if (!c) return null;
          const t = c.querySelector('.eco-card-title');
          return t && t.textContent.trim() ? { title: t.textContent.trim(), text: c.textContent.replace(/\s+/g, ' ').trim(), links: c.querySelectorAll('button.eco-link').length, facts: Array.from(c.querySelectorAll('.eco-card-fact--share h4, .eco-card-fact--wants h4')).map((h) => h.textContent.trim()) } : null;
        },
        undefined,
        6000,
      );
      assert.ok(card, `#eco-card fills within 6 s of the click (it holds "${(await cardWords(page)).slice(0, 60)}")`);
      assert.match(card.text, /can share/i, `the card says "Can share" (${card.facts.join(' / ') || 'no .eco-card-fact heading'})`);
      assert.match(card.text, /wants to learn/i, `the card says "Wants to learn" (${card.facts.join(' / ') || 'no .eco-card-fact heading'})`);
      assert.ok(card.links >= 1, `at least one button.eco-link in #eco-card (${card.links})`);
      const patch = await settle(
        page,
        (place) => {
          const p = document.querySelector(`button.patch[data-id="${place}"]`);
          return p && p.getAttribute('aria-pressed') === 'true' ? true : null;
        },
        PLACE,
        6000,
      );
      assert.ok(patch, `the ${PLACE} patch is pressed once its row is clicked (${(await patchState(page)).map((p) => `${p.id}:${p.pressed}`).join(', ')})`);
      await page.waitForTimeout(800); // the camera has flown, for the frame
      await page.screenshot({ path: shot('03-card-open') });
    });

    /* f — Escape clears. */
    await check(`${label}: Escape clears`, async () => {
      await page.keyboard.press('Escape');
      const state = await page.evaluate(
        (sel) => ({
          patches: document.querySelectorAll(`${sel.patch}[aria-pressed="true"]`).length,
          rows: document.querySelectorAll(`${sel.row}[aria-pressed="true"]`).length,
          title: !!document.querySelector(sel.card + ' ' + sel.title),
          hint: !!document.querySelector(sel.card + ' ' + sel.hint),
        }),
        { patch: PATCH, row: ROW, card: CARD, title: TITLE, hint: HINT },
      );
      assert.equal(state.patches, 0, `no patch is pressed after Escape (${state.patches} are)`);
      assert.equal(state.rows, 0, `no row is pressed after Escape (${state.rows} are)`);
      assert.ok(!state.title, `the card is back to its hint after Escape, not still open on a place (${state.hint ? 'it holds the hint' : 'it holds neither a hint nor a title'})`);
    });

    /* g — clicking a patch on the screen opens its card. */
    await check(`${label}: clicking a patch opens its card`, async () => {
      await page.locator(GLOBE).scrollIntoViewIfNeeded().catch(() => {});
      const boxes = await patchBoxes(page);
      assert.ok(boxes.length > 0, `the page has ${PATCH} to click (${boxes.length})`);
      const on = boxes.filter((b) => b.on);
      assert.ok(on.length > 0, `one of the ${boxes.length} ${PATCH} is on the screen (${boxes.map((b) => `${b.id || 'no id'} ${b.box}${b.seen ? '' : ' hidden'}`).join(', ')})`);
      const pick = on[0];
      const how = await clickPatch(page, pick.i);
      const title = await settle(
        page,
        () => {
          const t = document.querySelector('#eco-card .eco-card-title');
          return t && t.textContent.trim() ? t.textContent.trim() : null;
        },
        undefined,
        6000,
      );
      assert.ok(title, `the card opens on the place ${how} (${pick.id || 'no id'}) — it holds "${(await cardWords(page)).slice(0, 60)}"`);
      const pressed = await settle(
        page,
        (id) => {
          const p = id && document.querySelector(`button.patch[data-id="${id}"]`);
          return p && p.getAttribute('aria-pressed') === 'true' ? true : null;
        },
        pick.id,
        4000,
      );
      assert.ok(pressed, `the clicked patch (${pick.id || 'no id'}, "${pick.label || 'no label'}") is pressed`);
    });

    /* k to p — the ball that never spins round. They need it on the screen and at rest, so they follow g at once. */
    await page.keyboard.press('Escape');
    await page.waitForTimeout(REST_MS); // g's pick leans the ball toward it; the spring has taken it back by here

    if (mode.key === 'webgl') {
      /* Each of the three starts by standing the page under the ball and gripping it again there: a grip is a point on
         the screen, so the scroll that centres the ball moves the point it was read at. */
      const atHand = async () => {
        await centreGlobe(page);
        const hand = await grip(page);
        return { hand, leap: hand ? Math.round(Math.min(hand.w, hand.h) * LEAN) : 0 };
      };

      /* k — a long drag in each direction leans that way and never breaks the limit. Both are measured from the view the
         ball rests on at this size, read off #globe once the page had settled (CF-R356). */
      await check(`${label}: four long drags lean the ball without leaving Europe`, async () => {
        assert.ok(restView.lat !== null && restView.lng !== null, `${GLOBE} carries data-lat and data-lng to read the resting view off at ${size[0]} px (${JSON.stringify(restView)})`);
        const { hand, leap } = await atHand();
        assert.ok(hand, `${GLOBE} has a point on the screen that is not a patch to grip`);
        const words = [];
        for (const p of PULLS) {
          const { seen, after } = await pull(page, hand, p.dx * leap, p.dy * leap, restView);
          for (const v of [...seen, ...after]) {
            assert.ok(v.lat !== null && v.lng !== null, `${GLOBE} carries data-lat and data-lng to read the centre off (${JSON.stringify(v)})`);
            assert.ok(
              Math.abs(v.lat - restView.lat) <= LIMIT.lat + AT_EPS && Math.abs(v.lng - restView.lng) <= LIMIT.lng + AT_EPS,
              `a ${p.name} drag put the centre on ${v.lat}, ${v.lng}: further than ${LIMIT.lat} up or down and ${LIMIT.lng} aside of ${restView.lat}, ${restView.lng}`,
            );
          }
          const reach = Math.max(...seen.map((v) => ((v[p.axis] ?? restView[p.axis]) - restView[p.axis]) * p.sign), 0);
          const ran = Math.max(...seen.map((v) => Math.abs(v.lat - restView.lat) + Math.abs(v.lng - restView.lng)), 0);
          assert.ok(
            reach >= LEANT,
            `a ${p.name} drag ran the centre ${p.sign > 0 ? 'up' : 'down'} the ${p.axis} by at least ${LEANT} degrees — the ball did not answer the grip (it leaned ${reach.toFixed(2)}°, ${ran.toFixed(2)}° in all; ${Math.round(hand.w)}x${Math.round(hand.h)} box, ${leap} px of drag)`,
          );
          words.push(`${p.name} ${reach.toFixed(1)}°`);
          await page.waitForTimeout(400); // pull has already walked the ball home, this is the last frame of the room
        }
        console.log(`     ${label} leans: ${words.join(', ')}`);
      });

      /* l — the way back: home within two seconds of letting go, home being the resting view read off #globe (CF-R356). */
      await check(`${label}: it springs back onto Europe within ${BACK_MS / 1000} s of a release`, async () => {
        const { hand, leap } = await atHand();
        assert.ok(hand, `${GLOBE} has a point to grip`);
        assert.ok(restView.lat !== null && restView.lng !== null, `${GLOBE} carries data-lat and data-lng to read the resting view off at ${size[0]} px (${JSON.stringify(restView)})`);
        const { seen, after, homeAt } = await pull(page, hand, -leap, 0, restView);
        const leaned = Math.max(...seen.map((v) => Math.abs(v.lng - restView.lng)), 0);
        assert.ok(leaned >= LEANT, `the pull leaned the ball far enough to have something to come back from (${leaned.toFixed(2)}°)`);
        const last = after[after.length - 1];
        assert.ok(last, `${GLOBE} answers with a view after the release`);
        assert.ok(
          homeAt !== null && homeAt <= BACK_MS,
          `${last.ms} ms after letting go the centre still stands on ${last.lat}, ${last.lng} instead of the ${restView.lat}, ${restView.lng} it rests on at ${size[0]} px`,
        );
      });

      /* m — the wheel is the page's, and the zoom never moves. */
      await check(`${label}: a wheel over the ball scrolls the page and leaves the zoom`, async () => {
        const { hand } = await atHand();
        assert.ok(hand, `${GLOBE} has a point to hold the wheel over`);
        const before = await view(page);
        assert.ok(before.alt !== null, `${GLOBE} carries data-alt to read the zoom off (${JSON.stringify(before)})`);
        const where = await page.evaluate(() => ({ y: Math.round(window.scrollY), room: Math.round(document.documentElement.scrollHeight - innerHeight) }));
        assert.ok(where.room - where.y >= 80, `the page stands at ${where.y} of ${where.room}: under 80 px left to scroll, so a wheel could not be seen to reach the page`);
        await page.mouse.move(hand.x, hand.y);
        await page.mouse.wheel(0, 320);
        await page.waitForTimeout(900);
        const after = await view(page);
        const scrolled = await page.evaluate(() => Math.round(window.scrollY));
        assert.ok(scrolled > where.y, `a wheel over ${GLOBE} left the page at ${where.y}: it took the wheel from the page`);
        assert.equal(after.alt, before.alt, `the wheel changed the zoom from ${before.alt} to ${after.alt}`);
      });
    }

    /* n — one Europe-sized frame for the nine places, in every version of the ball. */
    await check(`${label}: all nine patches lie inside the ${GLOBE} box`, async () => {
      const s = await pollInside(page);
      assert.ok(s.ready, `the page has ${GLOBE} to measure the patches against`);
      assert.equal(s.seen, 9, `nine patches are placed on the ball (${s.seen} of them, in a ${s.box} box)`);
      assert.deepEqual(s.out, [], `these patches stand outside the ${s.box} ${GLOBE} box: ${s.out.join(', ') || 'none'}`);
      assert.deepEqual(s.small, [], `every patch keeps its 44 px of thumb room: ${s.small.join(', ') || 'all of them do'}`);
      assert.ok(s.near, `the ${s.seen} patches on show have places to be nearer than`);
      console.log(`     ${label} patches: closest pair ${s.near.pair} at ${s.near.d} px, in a ${s.box} box`);
      assert.ok(
        s.near.d >= 43,
        `two patches stand on each other: ${s.near.pair} are ${s.near.d} px between their middles, one hit area is 44 px`,
      );
    });

    /* q — the same fitted zoom in the ball that draws and in the still that stands in for it. */
    if (!mode.reduced) {
      await check(`${label}: the patches cover the ${GLOBE} box, not float in it`, async () => {
        await pollInside(page); // waited for again, in case the ball was still settling when n read it
        const s = await spread(page);
        assert.ok(s.ready, `the page has ${GLOBE} and patches to measure a spread against (${s.seen} of them)`);
        console.log(
          `     ${label} spread: ${Math.round(s.w * 100)}% across and ${Math.round(s.h * 100)}% down in a ${s.box} box`,
        );
        assert.ok(
          Math.max(s.w, s.h) >= 0.6,
          `the patches' box covers ${Math.round(s.w * 100)}% of the ${s.box} ${GLOBE} box across and ${Math.round(s.h * 100)}% down, where a ball fitted to Europe covers at least 60% of one of the two`,
        );
      });
    }

    /* o — with motion off the ball is held, not leaned: held on the view #globe carries at this size, read off it once
       the page had settled (CF-R356). */
    if (mode.reduced) {
      await check(`${label}: with motion off a drag leaves the view where it is`, async () => {
        const hand = await grip(page);
        assert.ok(hand, `${GLOBE} has a point on the screen that is not a patch to grip`);
        const leap = Math.round(Math.min(hand.w, hand.h) * LEAN);
        const before = await view(page);
        assert.ok(restView.lat !== null && restView.lng !== null, `${GLOBE} carries data-lat and data-lng to read the resting view off at ${size[0]} px (${JSON.stringify(restView)})`);
        assert.ok(
          Math.abs(before.lat - restView.lat) <= AT_EPS && Math.abs(before.lng - restView.lng) <= AT_EPS,
          `the ball stands on the ${restView.lat}, ${restView.lng} it rests on at ${size[0]} px before the drag (${before.lat}, ${before.lng})`,
        );
        const { seen } = await pull(page, hand, -leap, leap, restView);
        const ran = Math.max(...seen.map((v) => Math.abs(v.lat - before.lat) + Math.abs(v.lng - before.lng)), 0);
        assert.ok(ran <= AT_EPS, `a ${leap} px drag moved the centre ${ran.toFixed(2)}° with motion off (to ${JSON.stringify(seen[seen.length - 1])})`);
      });
    }

    /* p — the caption under the ball is gone, its space with it, and the box says what it is instead. */
    await check(`${label}: no caption under the ball, and ${GLOBE} names itself`, async () => {
      const s = await page.evaluate(
        (sel) => {
          const host = document.querySelector(sel.globe);
          const wrap = host ? host.parentElement : null;
          const nav = document.querySelector(sel.nav);
          const note = document.querySelector(sel.note);
          return {
            label: host ? (host.getAttribute('aria-label') || '').trim() : null,
            caption: !!document.querySelector(sel.caption),
            nav: nav ? { display: getComputedStyle(nav).display, h: Math.round(nav.getBoundingClientRect().height) } : null,
            noteOut: note ? !note.hasAttribute('hidden') && getComputedStyle(note).display !== 'none' : false,
            wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : null,
            globeH: host ? Math.round(host.getBoundingClientRect().height) : null,
          };
        },
        { globe: GLOBE, caption: CAPTION, nav: NAV, note: NOTE },
      );
      assert.ok(s.label !== null, `the page has ${GLOBE} to name`);
      assert.ok(!s.caption, `nothing is written under the ball about leaning it: no ${CAPTION} stands on the page`);
      assert.ok(
        !s.nav || s.nav.display === 'none' || s.nav.h === 0,
        `globe.gl's own control note takes no room in ${GLOBE} (${s.nav ? `${s.nav.display}, ${s.nav.h} px tall` : 'there is none'})`,
      );
      assert.ok(/wool|ball/i.test(s.label), `${GLOBE} carries an aria-label saying what the ball is ("${s.label}")`);
      const takes = mode.key === 'webgl'; // the still picture never moves, and with motion off the grip is switched off
      const drags = /drag/i.test(s.label);
      assert.ok(
        drags === takes,
        `the label ${drags ? 'offers a drag' : 'promises none'} on the ${mode.label} ball, which ${takes ? 'takes a hand' : 'does not'} ("${s.label}")`,
      );
      assert.ok(s.globeH > 0 && s.wrapH > 0, `the ball and its column can be measured (${s.globeH} px in ${s.wrapH})`);
      if (!s.noteOut) {
        assert.ok(
          Math.abs(s.wrapH - s.globeH) <= 1,
          `the ${s.wrapH} px column under the ball still holds the room of a caption: the ball is ${s.globeH} px of it`,
        );
      }
    });

    /* r — the threads the page owes, counted the way the page counts them, on #globe (CF-R314). */
    const wantRest = owed();
    const allPairs = sorted([...new Set(wantRest.map(pairOf))]);
    await check(`${label}: ${wantRest.length} threads at rest, one per pair of places`, async () => {
      await rest(page); // the ball home and its patches placed before anything is counted
      const s = await threadsTo(page, wantRest.length); // the page's own opening held the first sewing back
      assert.notStrictEqual(
        s.threads,
        null,
        `${GLOBE} carries no data-threads, so nothing says how many arcs the ball draws, not within ${STATE_MS / 1000} s of the ball being asked to rest`,
      );
      assert.strictEqual(
        s.threads,
        String(wantRest.length),
        `${GLOBE} draws ${s.threads} threads at rest and ${wantRest.length} are owed at ${size[0]} px: the data runs ${wantRest.length} threads over ${allPairs.length} pairs of places and the ball sews every one of them, at a phone's column as at a desk's width`,
      );
    });

    /* s — the dashes travel, slowly and never stopping, ten seconds past the load (CF-R314, the calm CF-R323 asks for). */
    await check(`${label}: ${GLOBE}.data-dash is "on" between ${DASH_MIN} and ${DASH_MAX} ms and the ball is not the same picture ${SHOT_GAP} ms later`, async () => {
      if (mode.key !== 'webgl') {
        console.log(`     ${label} has no ball of its own, so data-dash is not read`);
        return;
      }
      const at = await waitPastLoad(page);
      const s = await threadsState(page);
      assert.strictEqual(
        s.dash,
        'on',
        `${GLOBE}.data-dash reads "${s.dash}" on a ball of its own, where the threads are asked to travel as dashes`,
      );
      const ran = Number(s.dashMs);
      assert.ok(
        s.dashMs !== null && Number.isFinite(ran) && ran >= DASH_MIN && ran <= DASH_MAX,
        `${GLOBE}.data-dash-ms reads "${s.dashMs}", where a thread is owed between ${DASH_MIN} and ${DASH_MAX} ms to travel the length of its arc — four times the 1600 ms it ran at, so that the strands read as sewn rather than as running`,
      );
      const a = await shotGlobe(page);
      await page.waitForTimeout(SHOT_GAP);
      const b = await shotGlobe(page);
      assert.notStrictEqual(
        b.compare(a),
        0,
        `the ball at ${at} ms past the load and again ${SHOT_GAP} ms later is one and the same picture, so no dash is travelling`,
      );
    });

    /* t — and they travel, at the same pace, with a strand picked out just the same. */
    await check(`${label}: the dashes travel with a chip on`, async () => {
      if (mode.key !== 'webgl') {
        console.log(`     ${label} has no ball of its own, so data-dash is not read`);
        return;
      }
      const chip = page.locator(CHIP).first();
      const key = clean(await chip.getAttribute('data-strand'));
      assert.ok(key, `the first ${CHIP} carries no data-strand ("${key}")`);
      await chip.click();
      const on = await chip.getAttribute('aria-pressed');
      assert.equal(on, 'true', `the one press of the ${key} chip leaves it switched on (aria-pressed "${on}")`);
      const sewn = await threadsTo(page, owed({ strand: key }).length); // the sewing is waited for, not given a moment
      assert.strictEqual(sewn.dash, 'on', `${GLOBE}.data-dash reads "${sewn.dash}" with the ${key} chip on`);
      const ran = Number(sewn.dashMs);
      assert.ok(
        sewn.dashMs !== null && Number.isFinite(ran) && ran >= DASH_MIN && ran <= DASH_MAX,
        `${GLOBE}.data-dash-ms reads "${sewn.dashMs}" with the ${key} chip on, where a thread is owed between ${DASH_MIN} and ${DASH_MAX} ms along its arc (${sewn.threads} of them sewn)`,
      );
      const at = await waitPastLoad(page);
      const a = await shotGlobe(page);
      await page.waitForTimeout(SHOT_GAP);
      const b = await shotGlobe(page);
      assert.notStrictEqual(
        b.compare(a),
        0,
        `the ${key} threads stand in one and the same picture ${SHOT_GAP} ms apart at ${at} ms past the load`,
      );
      await chip.click();
      const off = await chip.getAttribute('aria-pressed');
      assert.equal(off, 'false', `the second press leaves the ${key} chip off again, which is what u's sea is read on (${off})`);
      await threadsTo(page, wantRest.length); // the ball is owed back to the rest r counted
    });

    /* u — the sea: one blue, one colour, with no yarn wound into it. Read off either ball, since the still stands in for
       the one that draws, at the picture's own pixels rather than at what the page claims to have painted. The water is
       the CSS background of #globe seen through the canvas since CF-R336, so it is the picture that owes the blue —
       within three of a channel of #8faac8, and not a colour the ball lays down of its own. */
    await check(`${label}: the sea is one colour, ${SEA} within ${SEA_TOL} of a channel`, async () => {
      await rest(page); // no chip, no place, the ball home — the whole of the sea in the picture
      const s = await seaSight(page, await shotGlobe(page));
      assert.ok(!s.why, `the sea could not be read: ${s.why}`);
      assert.ok(
        s.sea >= SEA_MIN,
        `only ${s.sea} of the ${s.read} points read off the ${s.box.join('x')} picture stand in open sea — a ${SEA_BLOCK * 2 + 1} px square of one colour within ${SEA_NEAR} of ${SEA}, kept clear of every patch (${s.tints} tints found)`,
      );
      assert.ok(
        channelOff(s.modal, SEA) <= SEA_TOL,
        `the colour the sea turns out to wear, ${s.modal}, stands ${channelOff(s.modal, SEA)} off ${SEA} in one of its channels, over the ${SEA_TOL} each of them may be — the water is the ${GLOBE} background read through the canvas`,
      );
      assert.ok(
        s.loose <= Math.floor(s.sea * (1 - SEA_HOLD)),
        `${s.loose} of ${s.sea} open-sea points wear a colour other than ${s.modal}, ${s.tints} in all and the furthest ${s.worst} away (${s.some.join(', ')}), where the sea is asked for one colour everywhere`,
      );
      console.log(`     ${label} sea: ${s.modal} over ${s.held}/${s.sea} points, ${s.offTarget} off ${SEA} in RGB, a ${s.box.join('x')} picture at ${s.scale}x`);
    });

    /* v — picked out: each chip in turn draws its own strand and nothing else, and the patches it leaves fade but still
       tap. Then a chosen place, which draws the threads that touch it and no others. The width, the colour and the
       shape of an arc are the page's own (CF-R314), so the count and the picking out are what is read here — and both
       are read once the page has done them, since the first sewing of a run waits out the ball's opening (the one
       globe.js plays) however long the check has already spent on the page before it. Both are read on a page brought back to
       the rest they name — nothing chosen and this one chip on — which unpick() puts about before every reading and
       after every turn of the loop, whatever the assertions made of it. */
    await check(`${label}: every chip draws its own strand only, and the patches it leaves fade but still tap`, async () => {
      const keys = await page.$$eval(CHIP, (els) => els.map((e) => String(e.getAttribute('data-strand') ?? '').trim()));
      assert.equal(keys.length, 6, `six ${CHIP} carry data-strand (${keys.join(', ')})`);
      /* Every turn below reads the ball with one chip on and nothing chosen, so the page is brought back to that rest
         before the first turn and after every turn of it. What an earlier block left on is otherwise read as part of
         this one: a chip left switched on makes the first press of its turn switch it off, and a place left chosen keeps
         only the threads that touch it — none of them for a strand that runs past that place — so the ball sews nothing
         at all and answers a "0" the page would never give. check() carries on past a failure of any turn, so the
         restoring is in a finally and not after the assertions. */
      restLine(label, 'chips', await unpick(page));
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        assert.ok(key, `the ${i + 1}th ${CHIP} carries no data-strand`);
        const want = owed({ strand: key });
        const linked = new Set();
        for (const t of want) {
          linked.add(clean(t.from));
          linked.add(clean(t.to));
        }
        const chip = page.locator(CHIP).nth(i);
        await chip.click();
        try {
          /* One press, and one press only. A chip that answers with two toggles would leave the strand off and the ball
             with the whole of the rest on it, which is a check fault and not a page one, and it has to be told apart from
             a page that simply has not sewn yet before either of them is written up. */
          const on = await chip.getAttribute('aria-pressed');
          assert.equal(on, 'true', `the one press of the ${key} chip leaves it switched on (aria-pressed "${on}")`);
          const s = await threadsTo(page, want.length); // the arcs sewn, whenever the page gets round to it
          assert.strictEqual(
            s.threads,
            String(want.length),
            `with ${key} the only chip on, ${GLOBE}.data-threads still reads "${s.threads}" after ${STATE_MS / 1000} s and the data runs ${want.length} ${key} thread${want.length === 1 ? '' : 's'}, every one of them drawn at ${size[0]} px as at a desk's width`,
          );
          const patches = await pickedOut(page, linked); // the fading set, and the patch room a picked-out strand asks for
          assert.ok(patches.length, `the ball has patches to read the ${key} fading against`);
          if (linked.size < 9) {
            assert.ok(
              patches.some((p) => p.faded),
              `the ${key} threads reach ${linked.size} of the nine places, so some patch is asked to step back (${patches.map((p) => `${p.id}:${p.faded ? 'faded' : 'plain'}`).join(', ')})`,
            );
          }
          for (const p of patches) {
            assert.equal(
              p.faded,
              !linked.has(p.id),
              `the ${p.id} patch ${linked.has(p.id) ? 'is reached by' : 'is left out of'} the ${key} threads and ${p.faded ? 'is' : 'is not'} faded`,
            );
            assert.ok(p.taps, `the ${p.id} patch still takes a click ${p.faded ? 'faded' : 'as it is'} (pointer-events off)`);
            assert.ok(!p.faded || (p.opacity > 0 && p.opacity < 1), `a faded patch stands back without vanishing (${p.id} at ${p.opacity})`);
          }
          await chip.click(); // back off, for the chip and the reading that follow
          const off = await chip.getAttribute('aria-pressed');
          assert.equal(off, 'false', `the ${key} chip is switched back off by the second press that ends its turn (${off})`);
        } finally {
          await unpick(page); // this turn's chip is off and nothing is chosen, whatever the assertions made of the turn
        }
        await page.waitForTimeout(600);
      }
      const back = await threadsTo(page, wantRest.length);
      assert.strictEqual(
        back.threads,
        String(wantRest.length),
        `every chip off brings the ${wantRest.length} threads of the rest back (${back.threads})`,
      );
    });

    await check(`${label}: a chosen place draws the threads that touch it, all of them`, async () => {
      const want = owed({ place: PLACE });
      assert.ok(want.length, `the data runs threads through ${PLACE} at all (${want.length})`);
      const linked = new Set();
      for (const t of want) {
        linked.add(clean(t.from));
        linked.add(clean(t.to));
      }
      /* The reading below is of one place and nothing else chosen. A chip the block above left switched on filters the
         threads that touch the place, and a strand that runs past it leaves the ball with nothing sewn at all — so the
         page is brought back to rest first, and the Escape that ends the reading is in a finally, since a failure of it
         would otherwise leave the place chosen for whatever is read next. The place is chosen by choosePlace, which
         carries the ball back onto the screen after the press: the answer to it plays on the ball's own frames, and a
         row pressed with the ball off the screen leaves data-threads standing on the whole of the rest. */
      restLine(label, PLACE, await unpick(page));
      await choosePlace(page, PLACE);
      try {
        const state = await pickState(page);
        assert.equal(state.chosen, PLACE, `the one press of the ${PLACE} row chooses it (the page carries "${state.chosen || 'no place'}")`);
        const s = await threadsTo(page, want.length); // the card, the lean and the sewing, the sewing waited for
        assert.strictEqual(
          s.threads,
          String(want.length),
          `with ${PLACE} chosen, ${GLOBE}.data-threads still reads "${s.threads}" after ${STATE_MS / 1000} s and the data runs ${want.length} threads through it, every one of them sewn at ${size[0]} px as at a desk's width`,
        );
        const patches = await pickedOut(page, linked);
        assert.ok(patches.length, `the ball has patches to read the ${PLACE} fading against`);
        for (const p of patches) {
          assert.equal(
            p.faded,
            !linked.has(p.id),
            `with ${PLACE} chosen the ${p.id} patch ${linked.has(p.id) ? 'is reached by' : 'is left out of'} its threads and ${p.faded ? 'is' : 'is not'} faded`,
          );
        }
      } finally {
        await page.keyboard.press('Escape').catch(() => {});
        await unpick(page); // nothing chosen and no chip on, for the reading that follows and for the block after it
      }
      const back = await threadsTo(page, wantRest.length);
      assert.strictEqual(
        back.threads,
        String(wantRest.length),
        `Escape brings every thread back (${back.threads}, where ${wantRest.length} are owed at rest)`,
      );
    });

    /* s2 — motion off: the same dashes, standing where they are. */
    await check(`${label}: ${GLOBE}.data-dash is "off", the threads wear the resting dashes and none of them travels`, async () => {
      if (mode.key !== 'reduce') {
        console.log(`     ${label} is not the motion-off run, so data-dash is left alone`);
        return;
      }
      await rest(page); // the picks of the blocks above are cleared and the ball is home before either picture is taken
      const at = await waitPastLoad(page);
      // Sewn before either picture is taken: a ball drawing its arcs in between the two would be read as one that
      // changes, which is the very thing motion off is asked not to do.
      const s = await threadsTo(page, wantRest.length);
      assert.strictEqual(
        s.dash,
        'off',
        `${GLOBE}.data-dash reads "${s.dash}" with motion off, where the threads are asked to stand on their dashes instead of running along them`,
      );
      const a = await shotGlobe(page);
      await page.waitForTimeout(SHOT_GAP);
      const b = await shotGlobe(page);
      assert.strictEqual(
        b.compare(a),
        0,
        `the ball at ${at} ms past the load and again ${SHOT_GAP} ms later is a different picture, with motion off`,
      );
      /* CF-R370: two pictures the same can be a ball of whole threads or a ball of standing dashes, and what motion off is
         now asked for is the second of them — so the pattern is read off the knobs the shader runs on, and the phase that
         would carry it along the arc is read with it. */
      const st = await dashRecord(page);
      dashedFromTheFirst(st, `${label} with motion off`);
      assert.ok(
        st.worst.step <= PHASE_EPS,
        `the phase of a thread advanced by ${round6(st.worst.step)} between two of its frames with motion off, where the dashes are asked to stand still rather than run`,
      );
      console.log(`     ${label} motion off: ${dashWords(st)}`);
    });

    /* CF-R314, the sheet: the close control and the place name it sits over, at 375 px wide. The card is read here and
       not with the rest, since it wants the width the design is drawn at and a selection of its own. */
    if (size[0] <= 400) {
      await check(`${label}: the close control stands ${CLOSE_GAP} px clear of the place name`, async () => {
        await page.setViewportSize({ width: 375, height: size[1] });
        // A refit to the new column can open the ball again, so the sheet is waited for on the page's own word too —
        // and only on the word a page has written at all, since the still picture publishes no opening of its own.
        if ((await introNow(page)).published) await introTo(page);
        await page.waitForTimeout(900); // the ball refitted to the new column
        let g = null;
        try {
          const rows = await page.$$eval(ROW, (els) => els.map((e) => (e.getAttribute('data-target') || '').trim()));
          const i = rows.indexOf(PLACE);
          assert.ok(i >= 0, `one of the ${rows.length} ${ROW} is ${PLACE} (${rows.join(', ')})`);
          await page.locator(ROW).nth(i).click();
          const shown = await settle(
            page,
            (sel) => {
              const c = document.querySelector(sel.card);
              const n = c && c.querySelector(sel.title);
              return c && n && n.textContent.trim() && c.classList.contains('eco-card--sheet') ? true : null;
            },
            { card: CARD, title: TITLE },
            6000,
          );
          assert.ok(shown, `${CARD} never became the sheet a phone is given, so there is no close control over a name to measure`);
          await page.waitForTimeout(600); // the sheet slid up and the card settled into its rows
          g = await closeGap(page);
        } finally {
          await page.keyboard.press('Escape').catch(() => {});
          await page.setViewportSize({ width: size[0], height: size[1] });
          await page.waitForTimeout(500);
        }
        assert.ok(!g.why, `the close control could not be measured: ${g.why}`);
        assert.ok(g.sheet, `with ${PLACE} chosen at 375 the card is not the sheet a phone is given (${g.word})`);
        assert.ok(/flanders/i.test(g.word), `the card the sheet opens on is "${g.word}", not the ${PLACE} place`);
        console.log(
          `     ${label} sheet: close ${g.close[2]}x${g.close[3]} at ${g.close[0]},${g.close[1]} and the name ${g.name[2]}x${g.name[3]} at ${g.name[0]},${g.name[1]} stand ${g.gap} px apart`,
        );
        assert.ok(
          g.gap >= CLOSE_GAP,
          `the ${g.word} sheet's close control stands ${g.gap} px off the text box of the name it closes, under the ${CLOSE_GAP} px asked for (${g.lines} line${g.lines === 1 ? '' : 's'} of it)`,
        );
      });
    }

    /* h — nothing scrolls sideways at 360. */
    if (size[0] <= 400) {
      await check(`${label}: no horizontal scroll at ${size[0]}`, async () => {
        const s = await page.evaluate(() => ({
          doc: document.documentElement.scrollWidth,
          body: document.body ? document.body.scrollWidth : 0,
          win: window.innerWidth,
        }));
        assert.ok(
          Math.max(s.doc, s.body) <= s.win + 1,
          `the page is ${Math.max(s.doc, s.body)} px wide in a ${s.win} px window`,
        );
      });
    }

    /* i and j — what the two versions of the globe owe the page. */
    if (mode.blockWebGL) {
      await check(`${label}: without WebGL the note is shown and the list is not pushed down`, async () => {
        const n = (await counts(page)).note;
        assert.ok(n, `the page has ${NOTE}`);
        assert.ok(!n.hidden && n.display !== 'none', `#globe-note is shown without WebGL (hidden="${n.hidden}", display "${n.display}")`);
        const top = await page
          .$eval(ROW, (e) => Math.round(e.getBoundingClientRect().top + window.scrollY))
          .catch(() => null);
        assert.ok(top !== null, `the page has a ${ROW} whose place in the document can be read`);
        assert.ok(
          top < BELOW * size[1],
          `the first ${ROW} sits ${top} px down the document, ${BELOW} viewport heights are ${BELOW * size[1]} px: the list is pushed too far down`,
        );
      });
    } else {
      await check(`${label}: with WebGL the globe has a canvas and the note stays hidden`, async () => {
        const n = await counts(page);
        assert.ok(n.canvases >= 1, `#globe holds a canvas (${n.canvases} there)`);
        assert.ok(
          n.note && (n.note.hidden || n.note.display === 'none'),
          `#globe-note stays hidden while the globe is drawn (${n.note ? `hidden="${n.note.hidden}", display "${n.note.display}"` : 'no #globe-note at all'})`,
        );
      });
    }

    /* w to z — the land (CF-R305, the eight tints CF-R336 hands it), read in every mode at every size. */
    let fills = null;
    await check(`${label}: every country its own flat colour, one of the eight tints' own`, async () => {
      fills = await landFills(page);
      assert.ok(fills && typeof fills === 'object', `${GLOBE} carries no mbLandFills, so nothing says what the land is painted with`);
      const names = Object.keys(fills);
      assert.ok(names.length >= 100, `${GLOBE}.mbLandFills colours ${names.length} countries, where the land file holds ${LAND.length}`);
      const unpainted = [...new Set(NEIGHBOURS.flat())].filter((name) => !fills[name]);
      assert.deepEqual(unpainted, [], `the land has no colour for ${unpainted.slice(0, 6).join(', ')}`);
      const mixed = names.filter((name) => !/^#[0-9a-f]{6}$/.test(String(fills[name])));
      assert.deepEqual(mixed.slice(0, 6), [], `${mixed.slice(0, 3).map((n) => `${n} "${fills[n]}"`).join(', ')}: a fill that is not one flat colour`);
      const likeSea = names.filter((name) => apart(channels(fills[name]), channels(SEA)) < SEAFAR);
      assert.deepEqual(likeSea.slice(0, 6), [], `${likeSea.slice(0, 3).map((n) => `${n} ${fills[n]}`).join(', ')}: a country tinted too near the sea`);
      const tints = new Set(names.map((name) => fills[name]));
      assert.ok(
        tints.size >= 6 && tints.size <= FLAT,
        `the land is painted with ${tints.size} colours, where eight site families cut two ways is ${FLAT} at the most`,
      );
      /* The colour of it, read off the table and not off a band of saturation and lightness (CF-R336): a country that
         holds no place wears one of the eight ordinary tints, within LAND_TOL in each of its three channels. */
      const off = names
        .filter((name) => !PLACED.includes(name))
        .filter((name) => /^#[0-9a-f]{6}$/.test(String(fills[name])) && !paletteOf(name, fills[name]));
      assert.deepEqual(
        off.slice(0, 6).map((n) => `${n} ${fills[n]}`),
        [],
        `${off.length} of the countries that hold no place are painted outside the palette — one of ${PASTELS.join(' ')}, within ${LAND_TOL} in every channel — where the eight a place stands in are read off the held eight in y`,
      );
    });

    await check(`${label}: ${NEIGHBOURS.length} pairs of neighbouring countries, none in one tint, ${DELTA_E} of CIEDE2000 apart`, async () => {
      assert.ok(
        NEIGHBOURS.length >= 20,
        `the land file gives ${NEIGHBOURS.length} pairs of countries neighbouring in the picture — too few to prove anything`,
      );
      /* Two countries the frame shows as neighbours — a coordinate of the land file held in common, or coasts facing one
         another over water within COAST_NEAR km — must not be painted in the same tint at all (CF-R336), which is a
         harder rule than the CIEDE2000 below it: a shared colour is zero apart, but it is named here so a page wearing
         one tint twice is reported as that rather than as a distance. Bulgaria and Albania are the one pair the relaxed
         rule lets wear a tint (CF-R346), and they are let past both readings, a shared colour being no distance at all;
         every other pair owes both. */
      const shared = [];
      const crowded = [];
      for (const [a, b] of NEIGHBOURS) {
        const ha = fills?.[a];
        const hb = fills?.[b];
        if (!ha || !hb) continue;
        if (mayShare(a, b)) continue;
        if (String(ha).toLowerCase() === String(hb).toLowerCase()) {
          shared.push(`${a} and ${b}, both ${ha}`);
          continue;
        }
        const gap = deltaE(ha, hb);
        if (gap < DELTA_E) {
          crowded.push(`${a} ${ha} beside ${b} ${hb}, ${gap.toFixed(2)} of CIEDE2000 apart where ${DELTA_E} is owed`);
        }
      }
      assert.deepEqual(
        shared.slice(0, 4),
        [],
        `neighbours wear one and the same tint — every pair the frame holds, sharing a coordinate of the land file or facing one another over water within ${COAST_NEAR} km of coast to coast, ${SAME_TINT.map(([x, y]) => `${x} and ${y}`).join(', ')} set aside: ${shared.slice(0, 4).join('; ')}`,
      );
      assert.deepEqual(
        crowded.slice(0, 4),
        [],
        `neighbours stand too close in colour to read apart — ${DELTA_E} of CIEDE2000 between the fills two countries are rendered in, every pair that shares a coordinate of the land file or faces one another over water within ${COAST_NEAR} km: ${crowded.slice(0, 4).join('; ')}`,
      );
      /* France and the United Kingdom by name (CF-R336): the Channel between them is 34 km at Dover, so they are the
         neighbours this rule was written for, and a frame that paints them alike is the failure to name. */
      const france = fills?.France;
      const united = fills?.['United Kingdom'];
      assert.ok(france, `${GLOBE}.mbLandFills colours no France, so nothing says what it is painted with`);
      assert.ok(united, `${GLOBE}.mbLandFills colours no United Kingdom, so nothing says what it is painted with`);
      assert.notEqual(
        String(france).toLowerCase(),
        String(united).toLowerCase(),
        `France and the United Kingdom are painted in one and the same tint, ${france}, where the two across the Channel owe different ones`,
      );
    });

    await check(`${label}: the ${PLACED.length} countries with a place are the stronger set`, async () => {
      assert.deepEqual(PLACED.slice().sort(), HELD, `the data places its ecosystems in ${PLACED.join(', ')}, not the eight this check colours stronger`);
      const seen = fills || {};
      const gone = PLACED.filter((name) => !seen[name]);
      assert.deepEqual(gone, [], `the land gives no colour to ${gone.join(', ')}`);
      const held = PLACED.map((name) => fromPaper(seen[name]));
      const rest = Object.keys(seen).filter((name) => !PLACED.includes(name)).map((name) => fromPaper(seen[name]));
      const weakest = Math.min(...held);
      const fullest = Math.max(...rest);
      assert.ok(
        weakest >= fullest + 8,
        `the weakest place colour stands ${weakest.toFixed(1)} from paper and the strongest other country ${fullest.toFixed(1)}: the eight are not the stronger set`,
      );
      /* And the strength is the colour it is asked for, not merely the distance off paper (CF-R336): the eight wear one
         of the eight held tints, the same families drawn nearer their own colour, within LAND_TOL in every channel. */
      const loose = PLACED.filter(
        (name) => /^#[0-9a-f]{6}$/.test(String(seen[name])) && !paletteOf(name, seen[name]),
      );
      assert.deepEqual(
        loose.slice(0, 6).map((n) => `${n} ${seen[n]}`),
        [],
        `${loose.length} of the ${PLACED.length} countries a place stands in are painted outside the held palette — one of ${PASTELS_HELD.join(' ')}, within ${LAND_TOL} in every channel`,
      );
    });

    await check(`${label}: one land, in every picture of it`, async () => {
      const now = fills || (await landFills(page));
      assert.ok(now && typeof now === 'object', `${GLOBE} carries no mbLandFills to compare`);
      if (!landSeen) {
        landSeen = now;
        landWay.push(label);
        return;
      }
      const names = [...new Set([...Object.keys(now), ...Object.keys(landSeen)])];
      const differ = names.filter((name) => now[name] !== landSeen[name]);
      assert.deepEqual(
        differ.slice(0, 6),
        [],
        `${label} colours ${differ.length} countries differently from ${landWay[0]}: ${differ.slice(0, 6).map((n) => `${n} ${landSeen[n]}|${now[n]}`).join(', ')}`,
      );
    });

    if (mode.blockWebGL) {
      await check(`${label}: the still land wears those fills, seamed in unbroken paper`, async () => {
        const seen = fills || (await landFills(page)) || {};
        const drawn = await page.$$eval('.still-country', (els) =>
          els.map((e) => ({
            name: e.getAttribute('data-country') || '',
            fill: (e.getAttribute('fill') || '').toLowerCase(),
            stroke: (e.getAttribute('stroke') || '').toLowerCase(),
            dash: e.getAttribute('stroke-dasharray') || '',
            width: Number(e.getAttribute('stroke-width') || 0),
          })),
        );
        assert.ok(drawn.length >= 20, `the still ball draws ${drawn.length} path.still-country`);
        const wrong = drawn.filter((p) => p.name && p.fill !== seen[p.name]);
        assert.deepEqual(
          wrong.slice(0, 4).map((p) => `${p.name} "${p.fill}", the land being ${seen[p.name]}`),
          [],
          'a country is drawn in a colour the land does not give it',
        );
        const frayed = drawn.filter((p) => p.dash || p.stroke !== PAPER_SEEN || !(p.width > 0 && p.width <= 6));
        assert.deepEqual(
          frayed.slice(0, 4).map((p) => `${p.name} stroke "${p.stroke}" dash "${p.dash}" ${p.width}`),
          [],
          `a country is not seamed in one thin ${PAPER_SEEN} line`,
        );
      });
    }

    /* the last frame: the whole page, scrolled to the bottom. */
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(600);
    await page.screenshot({ path: shot('04-full-page'), fullPage: true });

    /* a and b, once every click of the run has been played. */
    await check(`${label}: no console error and no page error`, async () => {
      assert.deepEqual(errors, [], errors.join(' | ') || 'the page was quiet');
    });
    await check(`${label}: every request stays on 127.0.0.1`, async () => {
      const away = [...hosts].filter((h) => h !== new URL(base).host);
      assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')} (of ${[...hosts].join(', ')})`);
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */
/* The opening on a page of its own (CF-R327, A5 and A6)               */
/* ------------------------------------------------------------------ */

/** Puts the part of #globe the window shows in the middle of that window, in one step and without waiting for the ball:
    a click during the opening cannot wait for a spring to finish, and the opening may be over before one has. */
const showGlobe = async (page) => {
  await page.evaluate(() => {
    const g = document.querySelector('#globe');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    const room = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const to = Math.round(Math.max(0, Math.min(r.top + window.scrollY + r.height / 2 - window.innerHeight / 2, room)));
    window.scrollTo(0, to);
    return to;
  });
  await page.waitForTimeout(SCROLL_MS);
};

/** Puts #globe back at the top of the window (CF-R364): choosing a place scrolls the page to its card, and a name read
    off that scroll stands outside the window (e.g. y = -365 at 768x1024). The view is waited out the way centreGlobe
    waits it — the ball runs its frames again on being carried back onto the screen — so a name is read where it has come
    to rest, not mid-spring. */
const bringGlobe = async (page) => {
  await page.evaluate(() => {
    const g = document.querySelector('#globe');
    if (g) g.scrollIntoView({ block: 'start' });
  });
  await rest(page);
};

/**
 * The first place the page has on while its opening is still running, with the point to click it at: a patch carrying
 * data-shown="true" whose middle stands on the screen with nothing over it, so a click at that point lands on the patch
 * and not on the canvas under it. Null when the opening ran and ended without one, or never ran at all.
 */
const placeOn = async (page, ms = INTRO_WAIT) => {
  const end = Date.now() + ms;
  for (;;) {
    const at = await page.evaluate((sel) => {
      const g = document.querySelector(sel);
      if (!g || g.getAttribute('data-intro') !== 'running') return null;
      const list = document.querySelectorAll('button.patch');
      for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
        if (p.getAttribute('data-shown') !== 'true') continue;
        const r = p.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) continue;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (!(x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight)) continue;
        const top = document.elementFromPoint(x, y);
        if (!top || !(top === p || p.contains(top))) continue; // a click here would go to something over the patch
        const badge = p.querySelector('.patch-marker');
        return { id: (p.getAttribute('data-id') || '').trim(), marker: badge ? badge.textContent.trim() : '', x, y };
      }
      return null;
    }, GLOBE);
    if (at) return at;
    if (Date.now() > end) return null;
    await page.waitForTimeout(40); // fast enough to catch an opening that ends in a second or two
  }
};

/**
 * A5: a click on a place while the opening is running. It wants a page of its own, since the click ends the opening the
 * run's page is watching all nine places come on. Both answers are read off the watcher's own clock — the moment the
 * click landed, the moment "done" was written, the moment the selection was shown — so PICK_MS is measured in the page
 * and never across a round trip with the browser's.
 */
const runOpening = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]}: a place clicked while the opening runs`;
  const shot = (name) => join(shotDir, `${mode.key}-${size[0]}x${size[1]}-${name}.png`);
  let ctx;
  try {
    ctx = await open(browser, mode, size);
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  try {
    await check(label, async () => {
      await showGlobe(page);
      const hand = await placeOn(page);
      assert.ok(
        hand,
        `while ${GLOBE}.data-intro read "running" there was a ${PATCH} carrying data-shown="true" with its middle on the screen and nothing over it, to click at in a ${size[0]}x${size[1]} window`,
      );
      await page.mouse.click(hand.x, hand.y);
      const hit = await settle(
        page,
        (key) => {
          const held = window[key];
          if (!held || !held.clicks.length || !held.pick) return null;
          return held.intro.some((r) => r.intro === 'done') ? held : null;
        },
        INTRO_KEY,
        OPEN_PICK_WAIT,
      );
      const st = hit || (await introRecords(page)) || { intro: [], shown: [], threads: [], clicks: [], pick: null };
      const click = st.clicks[0];
      assert.ok(
        click,
        `the click at ${Math.round(hand.x)},${Math.round(hand.y)} on the ${hand.id} place (marker ${hand.marker || 'none'}) was recorded as no click on a ${PATCH}`,
      );
      assert.equal(
        click.intro,
        'running',
        `the click on ${click.id} landed when ${GLOBE}.data-intro read "${click.intro}" and not "running", so the opening was over before the click reached it`,
      );
      const done = st.intro.find((r) => r.intro === 'done');
      assert.ok(
        done,
        `${GLOBE}.data-intro never reached "done" after the click on ${click.id} (it read ${st.intro.map((r) => r.intro).join(' -> ') || 'nothing at all'})`,
      );
      const late = done.t - click.t;
      assert.ok(
        late <= PICK_MS,
        `${GLOBE}.data-intro reached "done" ${late} ms after the click on ${click.id}, over the ${PICK_MS} ms a click during "running" is owed to end the opening`,
      );
      assert.ok(
        st.pick,
        `the click on ${click.id} showed nothing of its selection: #eco-card holds no title and no ${PATCH} is pressed, and the card reads "${(await cardWords(page)).slice(0, 60)}"`,
      );
      const shown = st.pick.t - click.t;
      assert.ok(
        shown <= PICK_MS,
        `the selection of ${click.id} was shown ${shown} ms after the click, over the ${PICK_MS} ms a click during "running" is owed to show it`,
      );
      const name = NAMES.get(click.id) || '';
      assert.ok(
        (name && st.pick.title.toLowerCase().includes(name.toLowerCase())) || st.pick.pressed === click.id,
        `the click on ${click.id} (${name || 'no name in the data'}) shows ${st.pick.pressed ? `the ${st.pick.pressed} place pressed` : `a card titled "${st.pick.title}"`}, which is not that place's selection`,
      );
      console.log(
        `     ${label} opening: ${click.id} (marker ${hand.marker || 'none'}) clicked at ${click.t} ms with data-intro "${click.intro}", "done" at ${done.t} ms (${late} ms later), the selection shown at ${st.pick.t} ms (${shown} ms later)`,
      );
      await page.screenshot({ path: shot('05-opening-pick') });
    });
  } finally {
    await page.close();
  }
};

/**
 * A6: the opening under a 4x CPU slowdown at 375 px wide, read on the long tasks the page itself reports. The tasks and
 * the opening are on one clock — the page's own — so "after running starts" is measured and not guessed at, and a task
 * that began before it is the page loading rather than the opening. No picture is taken on this page: a screenshot under
 * a slowdown is a long task of its own, and the long tasks are what is read.
 */
const runThrottled = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]} at ${SLOW_RATE}x CPU slowdown`;
  let ctx;
  try {
    ctx = await open(browser, mode, size, { throttle: SLOW_RATE, longTasks: true, patches: false, gotoMs: 60000 });
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  try {
    await check(`${label}: no long task over ${LONG_TASK_MS} ms begins after "running" starts`, async () => {
      // The opening is looked at until it says "running", so a page slow to start its own is not read as one that never
      // started it — and the tasks before that word are the page loading rather than the opening.
      const start = await settle(
        page,
        (key) => {
          const held = window[key];
          return held && held.intro.some((r) => r.intro === 'running') ? held : null;
        },
        INTRO_KEY,
        INTRO_WAIT,
      );
      const st = start || (await introRecords(page));
      const words = st ? st.intro.map((r) => r.intro).join(' -> ') : '';
      const running = st ? st.intro.find((r) => r.intro === 'running') : null;
      assert.ok(
        running,
        `${GLOBE} never published data-intro="running" under a ${SLOW_RATE}x slowdown${st ? ` (it read ${words || 'nothing at all'})` : `, and the watcher run before the page's own scripts kept no window.${INTRO_KEY} to read`}, so there is no moment for the long tasks to be measured from`,
      );
      // The whole of the opening is waited for before the tasks are read, so what is asked of it is asked of all of it.
      const done = await settle(
        page,
        (key) => {
          const held = window[key];
          return held && held.intro.some((r) => r.intro === 'done') ? held : null;
        },
        INTRO_KEY,
        INTRO_WAIT,
      );
      const long = await longTasks(page);
      assert.ok(long && !long.why, `the page kept no long-task record to read (${long ? long.why : `no window.${LONG_KEY}`})`);
      const from = long.tasks.filter((t) => t.t >= running.t);
      const over = from.filter((t) => t.d > LONG_TASK_MS);
      console.log(
        `     ${label} opening: ${st.intro.map((r) => `${r.intro} at ${r.t} ms`).join(' -> ')}, ${done ? '"done" reached' : 'never "done"'}, ${long.tasks.length} long tasks in all and ${from.length} of them from "running" on, the longest ${Math.max(0, ...from.map((t) => t.d))} ms`,
      );
      assert.deepEqual(
        over.slice(0, 4).map((t) => `${t.d} ms, begun at ${t.t} ms`),
        [],
        `${over.length} long task${over.length === 1 ? '' : 's'} over ${LONG_TASK_MS} ms begin after "running" starts at ${running.t} ms, under a ${SLOW_RATE}x CPU slowdown: ${over.slice(0, 4).map((t) => `${t.d} ms begun at ${t.t} ms`).join('; ')}`,
      );
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/**
 * A8 (CF-R353): each of the nine places chosen one at a time on the ball that draws, at one window and on a page of its
 * own. Every turn is read on the rest the turn before it left — the choice is cleared whatever the assertions made of it,
 * the ball is carried back onto the screen to answer the pick, and the seat is waited for at rest before it is read — and
 * all nine are read before anything is asserted on them, so one place standing off its threads does not hide the next.
 */
const runChosen = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]}: each of the nine chosen in turn`;
  let ctx;
  try {
    ctx = await open(browser, mode, size);
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  try {
    await check(`${label}: its own button stands where its threads end, and no patch is scaled`, async () => {
      await introTo(page); // the places are sewn on and the ball at rest before one of them is chosen
      await page.waitForFunction((sel) => document.querySelectorAll(sel).length >= 9, PATCH, { timeout: PATCH_MS }).catch(() => {});
      const ids = await page.$$eval(PATCH, (els) => els.map((e) => (e.getAttribute('data-id') || '').trim()));
      assert.equal(
        ids.length,
        9,
        `the ball sews ${ids.length} patch${ids.length === 1 ? '' : 'es'} on, where the data gives nine places (${ids.join(', ') || 'none at all'})`,
      );
      const read = [];
      for (const id of ids) {
        try {
          await choosePlace(page, id);
          read.push({ id, seat: await seatSettled(page) });
        } finally {
          await page.keyboard.press('Escape').catch(() => {});
          await unpick(page); // the choice is cleared after every one of the nine, whatever the turn made of it
        }
      }
      const unread = read.filter((r) => r.seat.why).map((r) => `${r.id}: ${r.seat.why}`);
      assert.deepEqual(unread, [], `the seat of a chosen place could not be read: ${unread.join('; ')}`);
      const offWords = read
        .filter((r) => r.seat.off > SEAT_GAP)
        .map((r) => `${r.id} at ${r.seat.cx},${r.seat.cy} against the ${r.seat.ex},${r.seat.ey} its threads end at, ${r.seat.off} px off`);
      assert.deepEqual(
        offWords.slice(0, 4),
        [],
        `${offWords.length} of the ${read.length} chosen places stand their button off the place its threads end at, over the ${SEAT_GAP} px each of them owes at ${size[0]}x${size[1]}: ${offWords.slice(0, 4).join('; ')}`,
      );
      const grown = read.flatMap((r) => r.seat.scales.filter((s) => s.scale !== 'none').map((s) => `${s.id || 'no id'} at "${s.scale}"`));
      assert.deepEqual(
        grown.slice(0, 4),
        [],
        `${grown.length} reading${grown.length === 1 ? '' : 's'} across the ${read.length} turns carry a .patch button whose computed scale is anything but "none" (${grown.slice(0, 4).join(', ')}): a button grown under a scale of its own is worked about its own middle, and so carries the place the layer wrote with it off the place its threads end at`,
      );
      const worst = read.reduce((a, r) => (r.seat.off > a.seat.off ? r : a), read[0]);
      console.log(
        `     ${label} seat: ${read.length} places chosen in turn, the furthest ${worst.id} at ${worst.seat.off} px off (${worst.seat.cx},${worst.seat.cy} against ${worst.seat.ex},${worst.seat.ey}, ${worst.seat.nudged ? `nudged ${worst.seat.nudged}` : 'nudged not at all'}, scale "${worst.seat.scale}", a ${worst.seat.box} button)`,
      );
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/**
 * Where a [lat, lng] point stands in px from the middle of a box of `width` x `height`, seen from the view `from` at
 * `alt` (CF-R359, A9) — this file's own copy of the projection app/js/map-b/globe.js plans its camera with (`swing` and
 * `screenOf` there): the camera stands at 1 + alt radii from the ball's middle and looks at it with its north up the
 * screen, and the lens is the field of view globe.js reads off its camera and keeps as FOV's own. Answers null where the
 * point stands past the ball's horizon and so has no px at all, as restingFrame's own reading answers null there.
 */
const projectFrom = (from, alt, width, height, [lat, lng]) => {
  const f1 = from.lat * FRAME_DEG;
  const f2 = lat * FRAME_DEG;
  const dl = (lng - from.lng) * FRAME_DEG;
  const e = Math.cos(f2) * Math.sin(dl);
  const n = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  const forward = Math.min(1, Math.max(-1, Math.sin(f1) * Math.sin(f2) + Math.cos(f1) * Math.cos(f2) * Math.cos(dl)));
  const d = 1 + alt;
  if (forward <= 1 / d) return null;
  const depth = d - forward;
  const tanV = Math.tan((FRAME_FOV / 2) * FRAME_DEG);
  return {
    x: ((e / (depth * tanV * (width / height))) * width) / 2,
    y: ((-n / (depth * tanV)) * height) / 2,
  };
};

/**
 * A9 (CF-R359, change CF-C074): the resting frame at one width, on the ball that draws and on a page of its own. The nine
 * places are read where the page stands them and the six ground points where the view #globe reports puts them, both
 * against the #globe box — and neither against a centre named here, the view being read off #globe once the page has
 * settled at that width, as every other reading of the resting ball is (CF-R356).
 */
const runFramed = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]}: the nine places whole and Europe's edges`;
  let ctx;
  try {
    ctx = await open(browser, mode, size);
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  try {
    await check(label, async () => {
      await introTo(page); // the nine places are sewn on and the ball at rest before its box is read
      await page.waitForFunction((sel) => document.querySelectorAll(sel).length >= 9, PATCH, { timeout: PATCH_MS }).catch(() => {});
      await centreGlobe(page); // the ball onto the screen: its frames are asleep while it stands off them
      const at = await view(page);
      assert.ok(
        at.lat !== null && at.lng !== null && at.alt !== null,
        `${GLOBE} carries data-lat, data-lng and data-alt to read the view the six ground points are projected off at ${size[0]} px (${JSON.stringify(at)})`,
      );
      const s = await namedBoxes(page);
      assert.ok(s.ready, `the page has ${GLOBE} to measure the places and their names against`);
      assert.ok(s.w > 0 && s.h > 0, `${GLOBE} has a box of its own to project the six ground points over (${s.w}x${s.h}, ${s.box} on the screen)`);
      assert.equal(s.seen, 9, `nine places are placed on the ball (${s.seen} of them, in a ${s.box} box)`);
      assert.deepEqual(s.unnamed, [], `every place stands inside the box with its whole name: ${s.unnamed.join('; ') || 'all nine do'}`);
      assert.deepEqual(s.out, [], `these stand outside the ${s.box} ${GLOBE} box: ${s.out.join('; ') || 'none'}`);
      const off = [];
      for (const [lat, lng] of GROUND) {
        const px = projectFrom(at, at.alt, s.w, s.h, [lat, lng]);
        if (!px) {
          off.push(`[${lat}, ${lng}] stands past the horizon of the ball seen from ${at.lat}, ${at.lng} at alt ${at.alt}, so it has no px at all`);
          continue;
        }
        if (Math.abs(px.x) > s.w / 2 - EDGE_ROOM || Math.abs(px.y) > s.h / 2 - EDGE_ROOM) {
          off.push(
            `[${lat}, ${lng}] projects ${px.x.toFixed(1)}, ${px.y.toFixed(1)} px off the middle of a ${s.w}x${s.h} box, where ${Math.round(s.w / 2)} and ${Math.round(s.h / 2)} px is the room it has and ${EDGE_ROOM} px is given over the edge`,
          );
        }
      }
      assert.deepEqual(
        off,
        [],
        `Europe's own edges do not stand inside the ${s.box} ${GLOBE} box at rest, on the view #globe reports (${at.lat}, ${at.lng} at alt ${at.alt}): ${off.join('; ')}`,
      );
      console.log(
        `     ${label}: ${s.seen} places whole in a ${s.box} box, and the ${GROUND.length} ground points of Europe's edges inside it on the view #globe reports (${at.lat}, ${at.lng}, alt ${at.alt})`,
      );
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/**
 * A10 (CF-R362, change CF-C074) read on the names themselves: where the nine names under their dots stand at one of the
 * widths NAME_SIZES names, on the ball that draws and on a page of its own. The owner moved the city and the country from
 * the side of the patch to beneath its dot, so nothing here asks for a side: every name's centre stands within
 * NAME_ALIGN px of the centre of the dot it hangs under, sideways, and the whole of the name below that dot; its two lines
 * are the data's city over the data's country; its font is not smaller than the width's own floor; no two of them lie over
 * one another; no name lies over another place's dot by more than NAME_HAIR px across and down; and each stands whole
 * inside the frame the ball rests in. The hand that asks of these same nine names is runNameHand's, on a page of its own
 * (CF-R366).
 */
const runNames = async (browser, mode, size) => {
  const touch = size[0] <= 375; // a phone's column is read by a hand, so its page is opened in a touch context
  const label = `${mode.label} ${size[0]}x${size[1]}: the nine names under their dots`;
  let ctx;
  try {
    ctx = await open(browser, mode, size, touch ? { touch: true } : {});
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  try {
    await check(`${label}: each name stands whole under its own dot, in the data's two lines, and none of them over another`, async () => {
      await introTo(page); // the places are sewn on and the ball at rest before where its names stand is read
      await page.waitForFunction((sel) => document.querySelectorAll(sel).length >= 9, PATCH, { timeout: PATCH_MS }).catch(() => {});
      await centreGlobe(page);
      const s = await nameGround(page);
      assert.ok(s.ready, `the page has ${GLOBE} to measure the names and their dots against`);
      assert.equal(
        s.seen,
        9,
        `nine names are read under their dots (${s.seen} of them, in a ${s.box} box${s.places.filter((p) => p.why).length ? `: ${s.places.filter((p) => p.why).map((p) => `${p.id} ${p.why}`).join('; ')}` : ''})`,
      );
      const want = size[0] >= NAME_DESK ? NAME_BIG : NAME_SMALL;
      const g = s.globe;
      const inside = (b) => b.l >= g.l - 1 && b.t >= g.t - 1 && b.r <= g.r + 1 && b.b <= g.b + 1;
      const aside = [];
      const over = [];
      const lines = [];
      const small = [];
      const cut = [];
      let lean = { off: 0, id: 'none' };
      let tight = { air: Infinity, id: 'none' };
      for (const p of s.places) {
        if (p.why) continue; // reported by the count above: a place wearing no whole name is not measured for the rest
        const mid = Math.round(((p.name.l + p.name.r) / 2) * 100) / 100;
        if (!p.dot) {
          aside.push(`${p.id}: its ${DOT} draws no box, so there is no dot for the name to stand under`);
          continue;
        }
        const off = Math.round(Math.abs(mid - p.dot.cx) * 100) / 100;
        if (off > lean.off) lean = { off, id: p.id };
        if (off > NAME_ALIGN) aside.push(`${p.id} centres its name at ${mid} against its dot at ${p.dot.cx} — ${off} px aside, over the ${NAME_ALIGN} px it owes`);
        const air = Math.round((p.name.t - p.dot.box.b) * 100) / 100;
        if (air < tight.air) tight = { air, id: p.id };
        if (air < -NAME_HAIR) over.push(`${p.id} begins its name at ${p.name.t} and its dot ends at ${p.dot.box.b}: ${-air} px of it stands over the marker, so it is not the whole of the name below`);
        const owe = WORDS.get(p.id) || { city: '', country: '' };
        const said = p.lines.map((l) => l.word);
        const stacked = said.length === 2 && p.lines[0].box.b <= p.lines[1].box.t + NAME_ROW;
        if (said.length !== 2 || said[0] !== owe.city || said[1] !== owe.country || !stacked) {
          lines.push(
            `${p.id} reads "${said.join(' / ') || 'no line at all'}" in ${said.length} line${said.length === 1 ? '' : 's'}${said.length === 2 ? ` standing ${p.lines[0].box.b} and ${p.lines[1].box.t}` : ''}, where the data gives "${[owe.city, owe.country].join(' / ')}" the city over the country`,
          );
        }
        if (p.font < want) small.push(`${p.id} at ${p.font}px`);
        if (!inside(p.name) || !p.ink.length || !p.ink.every(inside)) {
          cut.push(`${p.id} at ${p.name.l},${p.name.t} ${Math.round(p.name.r - p.name.l)}x${Math.round(p.name.b - p.name.t)} with ${p.ink.length} line${p.ink.length === 1 ? '' : 's'} of ink, over a ${s.box} ${GLOBE} box`);
        }
      }
      const met = [];
      const cross = [];
      const overMarker = (name, marker) => {
        if (!marker) return 0;
        const wide = Math.min(name.r, marker.box.r) - Math.max(name.l, marker.box.l);
        const tall = Math.min(name.b, marker.box.b) - Math.max(name.t, marker.box.t);
        if (wide <= NAME_HAIR || tall <= NAME_HAIR) return 0;
        return Math.round(Math.min(wide, tall) * 10) / 10;
      };
      for (let i = 0; i < s.places.length; i += 1) {
        for (let j = i + 1; j < s.places.length; j += 1) {
          const a = s.places[i];
          const b = s.places[j];
          if (a.why || b.why) continue;
          let worst = 0;
          for (const r of a.ink) {
            for (const q of b.ink) {
              const wide = Math.min(r.r, q.r) - Math.max(r.l, q.l);
              const tall = Math.min(r.b, q.b) - Math.max(r.t, q.t);
              if (wide > 0 && tall > 0) worst = Math.max(worst, Math.round(Math.min(wide, tall) * 10) / 10);
            }
          }
          if (worst > 0) met.push(`${a.id} and ${b.id} lie ${worst} px over one another`);
          const one = overMarker(a.name, b.dot);
          const two = overMarker(b.name, a.dot);
          if (one) cross.push(`${a.id}'s name stands ${one} px over ${b.id}'s marker`);
          if (two) cross.push(`${b.id}'s name stands ${two} px over ${a.id}'s marker`);
        }
      }
      assert.deepEqual(aside.slice(0, 4), [], `names that do not stand under their dots, within ${NAME_ALIGN} px of the dot's centre across: ${aside.slice(0, 4).join('; ')}`);
      assert.deepEqual(over.slice(0, 4), [], `names that are not the whole of themselves below their dot (${NAME_HAIR} px of subpixel room): ${over.slice(0, 4).join('; ')}`);
      assert.deepEqual(lines.slice(0, 4), [], `names that are not the data's two lines, the city over the country: ${lines.slice(0, 4).join('; ')}`);
      assert.deepEqual(
        small.slice(0, 4),
        [],
        `${small.length} of the nine names are written under ${want}px at ${size[0]} px wide (${small.join(', ')}): ${NAME_SMALL}px is the floor at a phone's column and ${NAME_BIG}px the one at ${NAME_DESK}px`,
      );
      assert.deepEqual(met.slice(0, 4), [], `${met.length} pairs of names lie over one another at ${size[0]} px: ${met.slice(0, 4).join('; ')}`);
      assert.deepEqual(
        cross.slice(0, 4),
        [],
        `${cross.length} names stand over another place's marker at ${size[0]} px, by more than ${NAME_HAIR} px across and down alike: ${cross.slice(0, 4).join('; ')}`,
      );
      assert.deepEqual(cut.slice(0, 4), [], `${cut.length} names do not stand whole inside the frame at rest: ${cut.slice(0, 4).join('; ')}`);
      console.log(
        `     ${label}: ${s.seen} names under their dots in a ${s.box} box — the furthest ${lean.off} px aside of its dot (${lean.id}), the closest standing ${tight.air} px clear under it (${tight.id}), ${want}px or more, no two of them meeting and no name over another place's dot`,
      );
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/**
 * A10's hand (CF-R362, change CF-C074): a real click on a desktop's page, and a real tap on a page opened in a touch
 * context at a phone's width, in the middle of every one of the nine names, is owed to choose that place and no other.
 * Nothing is forced and no locator is used — the point asked for is the middle of the whole of the words' ink, the union
 * of the boxes of the lines they paint and not the empty place two lines cross at, so a name the page has left out of the
 * pointer's reach fails here, and that is the whole of what this change is for. Every turn clears its choice, waits the
 * ball home and reads the name again where it came back to; all nine are read before any of them is asserted, so one name
 * that answers to nothing does not hide the next.
 *
 * The page is this assertion's own, opened in the settings runNames opens at the same width in and closed once the nine
 * turns are read (CF-R366): nine picks, scrolls and cards leave the ball leaned toward a place and the page stood at its
 * card, and neither that state nor the reading of it is owed to any assertion before or after. The page is loaded, the
 * nine names sewn on and #globe carried back onto the screen at rest before the first name is aimed at.
 */
const runNameHand = async (browser, mode, size) => {
  const touch = size[0] <= 375; // a phone's column is read by a hand, so its answer comes off a real tap
  const by = touch ? 'tap' : 'click';
  const label = `${mode.label} ${size[0]}x${size[1]}: the nine names under their dots`;
  let ctx;
  try {
    ctx = await open(browser, mode, size, touch ? { touch: true } : {});
  } catch (e) {
    await check(`${label}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page } = ctx;
  const clearBack = async () => {
    await page.keyboard.press('Escape').catch(() => {});
    await unpick(page).catch(() => {});
    await centreGlobe(page); // a chosen place leans the ball; the names are read again where it springs back to
  };
  try {
    await check(`${label}: a real ${by} in the middle of each of the nine names chooses that place and no other`, async () => {
      await introTo(page); // the places are sewn on and the ball at rest before a name is aimed at
      await page.waitForFunction((sel) => document.querySelectorAll(sel).length >= 9, PATCH, { timeout: PATCH_MS }).catch(() => {});
      await centreGlobe(page);
      const first = await nameGround(page);
      assert.ok(first.ready && first.seen === 9, `nine names are on the ball to be ${by}ed (${first.ready ? first.seen : 0} of them in ${first.box || 'no box'})`);
      const box = await page.evaluate(() => ({ vw: innerWidth, vh: innerHeight }));
      const read = [];
      for (const target of first.places) {
        await bringGlobe(page); // a pick leaves the page scrolled to the card: bring #globe back and read the name where it stands in the window
        const s = await nameGround(page);
        const p = s.places.find((q) => q.id === target.id && !q.why);
        if (!p) {
          read.push({ id: target.id, x: 0, y: 0, why: `wears no name to ${by} — ${s.places.find((q) => q.id === target.id)?.why || 'it is not on the ball'}`, carried: [], got: { patches: [], rows: [], title: '' } });
          continue;
        }
        const ink = p.ink.length ? p.ink : [p.name];
        const l = Math.min(...ink.map((q) => q.l));
        const r = Math.max(...ink.map((q) => q.r));
        const t = Math.min(...ink.map((q) => q.t));
        const b = Math.max(...ink.map((q) => q.b));
        const x = Math.round(((l + r) / 2) * 10) / 10;
        const y = Math.round(((t + b) / 2) * 10) / 10;
        const before = await chosenNow(page).catch(() => ({ patches: [], rows: [], title: '' }));
        let why = null;
        if (!(r > l && b > t)) why = 'it paints no box to aim at';
        else if (x < 1 || y < 1 || x > box.vw - 1 || y > box.vh - 1) why = `its middle stands at ${x},${y} of a ${box.vw}x${box.vh} window`;
        else {
          if (touch) await page.touchscreen.tap(x, y);
          else await page.mouse.click(x, y);
          const hit = await settle(
            page,
            (sel) => {
              const patch = document.querySelector(`${sel.patch}[aria-pressed="true"]`);
              const row = document.querySelector(`${sel.row}[aria-pressed="true"]`);
              const title = document.querySelector(sel.title);
              return patch || row || (title && title.textContent.trim()) ? true : null;
            },
            { patch: PATCH, row: ROW, title: TITLE },
            PICK_ANSWER_MS,
          );
          if (!hit) why = 'it chose nothing';
        }
        read.push({ id: p.id, x, y, why, carried: before.patches.concat(before.rows), got: await chosenNow(page) });
        await clearBack();
      }
      const wrong = read.flatMap((turn) => {
        if (turn.why) return [`${turn.id} (${turn.why} at ${turn.x},${turn.y})`];
        const name = NAMES.get(turn.id) || '';
        const alone = turn.got.patches.length === 1 && turn.got.rows.length === 1 && turn.got.patches[0] === turn.id && turn.got.rows[0] === turn.id;
        const titled = name !== '' && turn.got.title.toLowerCase().includes(name.toLowerCase());
        if (alone && titled) return [];
        return [
          `${turn.id} at ${turn.x},${turn.y} chose ${turn.got.patches.join(' + ') || 'no patch'} and pressed ${turn.got.rows.join(' + ') || 'no row'} under a card titled "${turn.got.title}", which is not that place and nothing else (the data names it "${name || 'nothing'}")`,
        ];
      });
      assert.deepEqual(
        wrong.slice(0, 4),
        [],
        `${wrong.length} of the ${read.length} names do not answer a real ${by} at their own middle with that place and no other: ${wrong.slice(0, 4).join('; ')}`,
      );
      const carried = read.filter((turn) => turn.carried.length);
      console.log(
        `     ${label} ${by}: ${read.length} names ${by}ed at their own middle, every one of them pressing its own patch and its own row under its own card${carried.length ? ` (${carried.map((t) => t.id).join(', ')} began on a choice the turn before left standing)` : ''}`,
      );
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/**
 * A11 (CF-R370): the dash knobs of every thread, read off the material the ball runs them on, on every animation frame of
 * a page of its own — through the opening, a place picked, a chip on and the clear of it, and again through a click that
 * lands while the opening is still running, which ends that opening and so wants a page of its own as A5 does. Nothing
 * here is a picture: a picture cannot tell a dash from a line, and the pattern a thread wears is only ever on the
 * uniforms globe.gl's ticker moves. Both of the windows A8 is read in, on the ball that draws, and no frame of either
 * page is left in $SHOTS — the frames are what the reading is made of.
 */
const runDashes = async (browser, mode, size) => {
  const label = `${mode.label} ${size[0]}x${size[1]}: every thread dashed from its first pixel`;
  /** One page of its own, played by `play`, and its knob record read once the turns it played have run their frames. */
  const played = async (name, play) => {
    let ctx;
    try {
      ctx = await open(browser, mode, size, { links: true });
    } catch (e) {
      await check(`${label}: the page loads (${name})`, async () => {
        throw e;
      });
      return;
    }
    const { page } = ctx;
    try {
      await check(`${label}: ${name}`, async () => {
        await play(page);
        await page.waitForTimeout(DASH_AFTER); // frames of the state the last turn left the ball in
        const st = await dashRecord(page);
        dashedFromTheFirst(st, `${label} ${name}`);
        console.log(`     ${label} ${name}: ${dashWords(st)}`);
      });
    } finally {
      await page.close();
    }
  };

  await played('the opening, a place picked, a chip on and the clear of it', async (page) => {
    await introTo(page); // the opening from the page's own first frame to its last
    await centreGlobe(page); // the ball onto the screen: it runs no frames of its own while it stands off them
    await threadsTo(page, TOTAL); // the whole of the rest, sewn
    const want = owed({ place: PLACE });
    assert.ok(want.length, `the data runs ${want.length} threads through ${PLACE}, so a pick of it is a turn worth reading`);
    await choosePlace(page, PLACE); // the row pressed, and the ball carried back for the answer to it
    await threadsTo(page, want.length);
    await page.keyboard.press('Escape').catch(() => {}); // the clear of it
    await unpick(page);
    await threadsTo(page, TOTAL);
    const chip = page.locator(CHIP).first();
    const strand = clean(await chip.getAttribute('data-strand'));
    assert.ok(strand, `the first ${CHIP} carries no data-strand ("${strand}")`);
    await chip.click(); // a chip on, and the ball resewn to that strand alone
    await threadsTo(page, owed({ strand }).length);
    await chip.click();
    await centreGlobe(page); // and cleared back to the whole of the rest, on the screen and at home
    await threadsTo(page, TOTAL);
  });

  await played('a place clicked while the opening runs', async (page) => {
    await showGlobe(page); // the ball on the screen in one step, the opening being what is watched here
    const hand = await placeOn(page);
    assert.ok(
      hand,
      `while ${GLOBE}.data-intro read "running" there was a ${PATCH} carrying data-shown="true" with its middle on the screen and nothing over it, to click at in a ${size[0]}x${size[1]} window`,
    );
    await page.mouse.click(hand.x, hand.y);
    const hit = await settle(
      page,
      (key) => {
        const held = window[key];
        return held && held.clicks.length && held.intro.some((r) => r.intro === 'done') ? held : null;
      },
      INTRO_KEY,
      OPEN_PICK_WAIT,
    );
    assert.ok(
      hit,
      `the click at ${Math.round(hand.x)},${Math.round(hand.y)} on the ${hand.id} place left no ${PATCH} click recorded with ${GLOBE}.data-intro past "done" within ${OPEN_PICK_WAIT} ms, so the threads were never asked to stand on the rest the opening ends at`,
    );
    await threadsTo(page, TOTAL); // the whole of the rest, which is what ending an opening is owed to show
  });
};

/* ------------------------------------------------------------------ */
/* CF-C099: the half-height sheet, at a phone upright, a phone sideways and a desk */

const runSheet = async (browser, { label, size, touch }) => {
  let ctx;
  try {
    ctx = await open(browser, SHEET_MODE, size, { mobile: touch, patches: false });
  } catch (e) {
    await check(`${label} ${size[0]}x${size[1]}: the page loads`, async () => {
      throw e;
    });
    return;
  }
  const { page, errors } = ctx;
  const phone = size[0] <= 760 || (touch && size[1] <= 520);
  const shot = (name) => join(shotDir, `sheet-${size[0]}x${size[1]}-${name}.png`);

  try {
    if (!phone) {
      /* The desk is owed the card it has always had: a tile in the column, and no sheet taken out of the page. */
      await check(`${label}: the desk keeps the card in the column, with no sheet over the page`, async () => {
        const rows = await page.$$eval(ROW, (els) => els.map((e) => (e.getAttribute('data-target') || '').trim()));
        const i = rows.indexOf(PLACE);
        assert.ok(i >= 0, `one of the ${rows.length} ${ROW} is ${PLACE} (${rows.join(', ')})`);
        await page.locator(ROW).nth(i).click();
        const title = await settle(
          page,
          () => {
            const t = document.querySelector('#eco-card .eco-card-title');
            return t && t.textContent.trim() ? t.textContent.trim() : null;
          },
          undefined,
          6000,
        );
        assert.ok(title, `the card fills with ${PLACE} on the desk — it holds "${(await cardWords(page)).slice(0, 60)}"`);
        const r = await sheetRead(page);
        assert.ok(!r.why, r.why);
        assert.ok(!r.sheet, `the desk's ${CARD} wears the sheet a phone is given`);
        assert.notEqual(r.position, 'fixed', `the desk's ${CARD} is taken out of the column (position "${r.position}")`);
        await page.locator(CLOSE).click();
        const cleared = await page.evaluate(
          (sel) => ({
            pressed: document.querySelectorAll(sel.patch + '[aria-pressed="true"]').length,
            hint: !!document.querySelector(sel.card + ' ' + sel.hint),
          }),
          { patch: PATCH, card: CARD, hint: HINT },
        );
        assert.equal(cleared.pressed, 0, `no patch is pressed after the card's own Close (${cleared.pressed} are)`);
        assert.ok(cleared.hint, `the card is back to its hint after the Close`);
      });
    } else {
      await check(
        `${label}: choosing a place opens the sheet, and it takes no more than ${Math.round(SHEET_SHARE * 100)}% of the window`,
        async () => {
          if (size[1] <= 520) {
            const seen = await page.evaluate(() => ({ coarse: window.matchMedia('(pointer: coarse)').matches, short: window.innerHeight <= 520 }));
            assert.ok(seen.coarse, `the window is ${size[1]} px tall, but the page reads a fine pointer here, so a phone held sideways is never seen`);
            assert.ok(seen.short, `the window is ${size[1]} px tall, which is not the short window a phone held sideways is`);
          }
          await sheetUp(page);
          const r = await sheetRead(page);
          assert.ok(!r.why, r.why);
          assert.ok(
            r.sheet && r.position === 'fixed',
            `${CARD} is not the fixed sheet a phone is given (position "${r.position}", the sheet class ${r.sheet ? 'worn' : 'not worn'})`,
          );
          const owedPx = SHEET_SHARE * r.win[1];
          assert.ok(
            r.box[3] <= owedPx,
            `the sheet is ${r.box[3]} px of a ${r.win[1]} px window, over the ${Math.round(SHEET_SHARE * 100)}% (${owedPx} px) that leaves the ball its ground`,
          );
          assert.ok(
            r.box[1] + r.box[3] >= r.win[1] - 1,
            `the sheet does not sit on the foot of the screen (its box is ${r.box.join(', ')} in a ${r.win.join('x')} window)`,
          );
          assert.ok(r.close, `the sheet's Close draws no box to read (it reads ${JSON.stringify(r.close)})`);
          await page.screenshot({ path: shot('open') });
          console.log(
            `     ${label}: the sheet is ${r.box[2]}x${r.box[3]} at ${r.box[0]},${r.box[1]} of a ${r.win.join('x')} window, its Close at ${r.close.join(', ')}, the ball's box ${r.globe ? r.globe.join(', ') : 'nowhere to be read'} and the page at ${r.scrollY}`,
          );
        },
      );

      await check(`${label}: its Close clears the choice, takes the sheet down and gives the focus back`, async () => {
        const chosen = await page.evaluate(
          (sel) => (document.querySelector(sel.row + '[aria-pressed="true"]') || { dataset: {} }).dataset.target || '',
          { row: ROW },
        );
        assert.ok(chosen, `a ${ROW} is pressed, so the sheet is up on a place`);
        await page.locator(CLOSE).click();
        const after = await page.evaluate(
          (sel) => ({
            sheet: !!document.querySelector(sel.card + '.eco-card--sheet'),
            title: !!document.querySelector(sel.card + ' ' + sel.title),
            hint: !!document.querySelector(sel.card + ' ' + sel.hint),
            pressed: document.querySelectorAll(sel.patch + '[aria-pressed="true"]').length,
            focus: (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.target) || '',
          }),
          { card: CARD, title: TITLE, hint: HINT, patch: PATCH, row: ROW },
        );
        assert.ok(!after.sheet, `the sheet is still up after its Close was pressed`);
        assert.ok(!after.title && after.hint, `the card is back to its hint and not still open on a place`);
        assert.equal(after.pressed, 0, `no patch is pressed after the Close (${after.pressed} are)`);
        assert.equal(after.focus, chosen, `the focus went back to "${after.focus}" and not to the ${ROW} that opened the sheet (${chosen})`);
      });

      await check(`${label}: the profile scrolls on its own and leaves the ball and the page where they were`, async () => {
        await sheetUp(page);
        const before = await sheetRead(page);
        assert.ok(before.body, `the sheet holds no ${BODY} for the profile to run in`);
        assert.ok(
          before.body.span > 0,
          `the profile has nothing to scroll (${before.body.scroll} px gone through ${before.body.span} px, its box ${before.body.box.join(', ')})`,
        );
        const at = [before.body.box[0] + before.body.box[2] / 2, before.body.box[1] + before.body.box[3] / 2];
        await page.mouse.move(at[0], at[1]);
        await page.mouse.wheel(0, SHEET_WHEEL);
        await page.waitForTimeout(500);
        const after = await sheetRead(page);
        assert.ok(after.body.scroll > 0, `the wheel over the profile left it where it was (scrollTop ${after.body.scroll})`);
        assert.deepEqual(after.globe, before.globe, `the ball's box moved under a wheel over the sheet: ${before.globe} and ${after.globe}`);
        assert.equal(after.scrollY, before.scrollY, `the page behind the sheet moved under a wheel over it: ${before.scrollY} and ${after.scrollY}`);
        await page.screenshot({ path: shot('scrolled') });
        await page.locator(CLOSE).click();
      });
    }

    await check(`${label}: no console error and no page error`, async () => {
      assert.deepEqual(errors, [], errors.join(' | '));
    });
  } finally {
    await page.close();
  }
};

/* ------------------------------------------------------------------ */

/* The ball that draws: the only one of the three modes that draws a ball of its own, and so the one A5, A6 and A11 are
   read on. */
const DRAWING = MODES[0];

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: GL_ARGS });
try {
  for (const mode of MODES) {
    for (const size of [DESKTOP, PHONE]) {
      await run(browser, mode, size);
    }
  }
  /* A5 and A6 each want a page of their own: a click ends the opening the run's page is watching all nine places come
     on, and a slowdown has to be on the page from its first moment. */
  await runOpening(browser, DRAWING, DESKTOP);
  await runOpening(browser, DRAWING, PHONE);
  await runThrottled(browser, DRAWING, SLOW_SIZE);
  /* A8 and A11 each want a page of their own at each of their own two windows: nine picks on one page would read the
     ball with a place standing that the next turn does not ask for, and the knobs A11 reads a page out of are only worth
     the turns that page has made — so each of A11's two pages is opened fresh and read as it is left. */
  for (const size of PICKED_SIZES) {
    await runChosen(browser, DRAWING, size);
    await runDashes(browser, DRAWING, size);
  }
  /* A9 wants a page of its own at each of the four widths it is read in: the resting frame is solved for the box it stands
     in, so one page cannot answer for the three it has never been put at. */
  for (const size of FRAMED_SIZES) {
    await runFramed(browser, DRAWING, size);
  }
  /* A10 wants a page of its own at each of the three widths the names are read under their dots, the narrowest of them
     stood in a touch context so its answer is a finger's and not a mouse's: the picture is planned for the box it is
     drawn in, and a click asked of a name is asked of where that name stands at that width. The hand wants a page of its
     own as well (CF-R366), so the nine picks, scrolls and cards it makes are left for no assertion but its own. */
  for (const size of NAME_SIZES) {
    await runNames(browser, DRAWING, size);
    await runNameHand(browser, DRAWING, size);
  }
  /* CF-C099: the half-height sheet, at a phone upright, a phone held sideways and a desk, each on a page of its own. */
  for (const each of SHEET_SIZES) {
    await runSheet(browser, each);
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed.length ? `MAP B CHECK FAIL (${failed.length}): ${failed.join(' | ')}` : 'MAP B CHECK PASS');
console.log(`frames in ${shotDir}`);
process.exitCode = failed.length ? 1 : 0;