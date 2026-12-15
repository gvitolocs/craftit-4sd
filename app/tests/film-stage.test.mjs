import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { filmFor, setFilms, fallbackFilms, FilmStage, FILMS_URL } from '../js/journey/film-stage.js';
import { Stage } from '../js/journey/stage.js';

const LIMIT = 2500000;
const stops = ['intro', 'learning', 'business', 'legislation', 'digital', 'heritage', 'ethics', 'results'];

const json = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url)));
const readFilms = async () => (await json('../media/videos/films.json')).films;

/** A file the journey or the review page opens: in the film folder, present, non-empty, and inside the bundle budget. */
async function checkMedia(file, label) {
  assert.equal(typeof file === 'string' && file.startsWith('videos/'), true, `${label}: "${file}" is not a film path`);
  const { size } = await stat(new URL(`../media/${file}`, import.meta.url));
  assert.ok(size > 0 && size <= LIMIT, `${label}: ${file} is ${size} bytes`);
}

test('video journey has one intro and a film for each forward change', async () => {
  const films = await readFilms();
  setFilms(films);
  const { stops: areas } = await json('../data/journey.json');
  const sequence = ['intro', ...areas, 'results'];
  assert.deepEqual(sequence, stops, 'the journey walks the eight held stops the keyframes were drawn for');

  for (const [i, key] of sequence.entries()) {
    const clip = filmFor(sequence[i - 1], key);
    assert.ok(clip, `no film into ${key}`);
    for (const file of [clip.mp4, clip.webm, clip.posterFirst].filter(Boolean)) await checkMedia(file, `into ${key}`);
    assert.equal(filmFor(key, key), null);
    if (i) assert.equal(filmFor(key, sequence[i - 1]), null);
  }
  assert.equal(filmFor(null, 'business'), null);

  // The transitions come from the file, so the list is the journey and nothing else: one film per forward change,
  // in the order the journey takes them, with no leftover of an older route.
  const forward = sequence.slice(0, -1).map((from, i) => `${from}-${sequence[i + 1]}`);
  assert.deepEqual(films.filter((film) => film.from).map((film) => `${film.from}-${film.to}`), forward);

  // Both codecs of every film, because the review page opens this list as it stands and a film with one codec only is
  // a film some browser cannot play. The name and the label belong to that page too.
  for (const film of films) {
    assert.ok(film.id && film.name, `${film.id || '?'} needs an id and a name for the review page`);
    assert.match(film.version, /^v\d+$/, `${film.id} has no clean version label`);
    assert.ok(film.mp4 && film.webm, `${film.id} needs both the mp4 and the webm`);
    for (const file of [film.mp4, film.webm]) await checkMedia(file, film.id);
  }

  // The opening film is the one stop the module keeps to itself, because the page plays it before a list could
  // have arrived. Two places say which file that is, so they are checked against each other.
  const opening = films.filter((film) => !film.from);
  assert.equal(opening.length, 1, 'one opening film');
  const intro = opening[0];
  assert.deepEqual(
    [intro.mp4, intro.webm, intro.posterFirst],
    ['videos/intro-v16.mp4', 'videos/intro-v16.webm', 'videos/frame-0.webp'],
  );
  const held = filmFor(null, 'intro');
  assert.deepEqual([held.mp4, held.webm, held.posterFirst], [intro.mp4, intro.webm, intro.posterFirst]);
  await checkMedia(intro.posterFirst, 'the opening film poster');
});

test('each forward film joins two of the cohesive keyframes, and both are the stills on screen', async () => {
  const films = (await readFilms()).filter((film) => film.from);
  assert.equal(films.length, 7, 'seven forward films');
  assert.deepEqual(films.map((film) => film.version), ['v2', 'v2', 'v2', 'v4', 'v7', 'v2', 'v3']);

  for (const film of films) {
    // The clip opens on the still the reader is leaving and ends on the one they arrive at: that is the whole seam.
    assert.equal(film.posterFirst, `videos/${film.from}.webp`, `${film.id} does not open on the stop it leaves`);
    assert.equal(film.posterLast, `videos/${film.to}.webp`, `${film.id} does not end on the stop it hands to`);
    for (const file of [film.posterFirst, film.posterLast]) await checkMedia(file, film.id);
  }

  // A poster that names a keyframe is only a promise until the keyframe is there to be shown behind the film.
  for (const key of stops) await checkMedia(`videos/${key}.webp`, `the ${key} keyframe`);
});

test('the eight stop keyframes are eight different images', async () => {
  // A duplicated file passes every size and name check above while showing the reader the same still twice, so only
  // the content can say whether a stop really has an image of its own.
  const drawn = new Map();
  for (const key of stops) {
    const data = await readFile(new URL(`../media/videos/${key}.webp`, import.meta.url));
    assert.ok(data.length > 0, `videos/${key}.webp is empty`);
    const hash = createHash('sha256').update(data).digest('hex');
    assert.equal(drawn.has(hash), false, `videos/${key}.webp is the same image as videos/${drawn.get(hash)}.webp`);
    drawn.set(hash, key);
  }
  assert.equal(drawn.size, stops.length, 'one image per held stop');
});

test('the films kept in the module are the films in the file, so a first click cannot drop its clip', async () => {
  const films = (await readFilms()).filter((film) => film.from);
  assert.deepEqual(
    fallbackFilms.map(({ id }) => id),
    films.map(({ id }) => id),
    'the same films, in the order the journey takes them',
  );
  for (const [kept, filed] of films.map((film, i) => [fallbackFilms[i], film])) {
    for (const part of ['from', 'to', 'mp4', 'webm', 'posterFirst', 'posterLast']) {
      assert.equal(kept[part], filed[part], `${filed.id}: the kept ${part} disagrees with films.json`);
    }
  }

  // A module that has not heard back yet still answers the first forward click, and an emptied list still means a
  // journey without films, so setFilms() stays the way to set the list from a test.
  setFilms(null);
  assert.equal(filmFor('intro', 'learning'), null, 'nothing usable means no films');
  setFilms(films);

  const fresh = await import('../js/journey/film-stage.js?not-loaded-yet=1');
  const clip = fresh.filmFor('intro', 'learning');
  assert.ok(clip, 'the first forward clip is there before films.json can have arrived');
  assert.deepEqual(
    [clip.mp4, clip.webm, clip.posterFirst, clip.posterLast],
    ['videos/intro-learning-v2.mp4', 'videos/intro-learning-v2.webm', 'videos/intro.webp', 'videos/learning.webp'],
  );
  for (const file of [clip.mp4, clip.webm, clip.posterFirst, clip.posterLast]) await checkMedia(file, 'fallback');
  assert.ok(fresh.filmFor(null, 'intro'), 'the opening film is kept too');
  assert.equal(fresh.filmFor('learning', 'intro'), null);
});

test('the list is read from the folder the films themselves live in', async () => {
  // This module sits in app/js/journey/, one deeper than the flat pages that reach media/ with a single ../. The wrong
  // count of ../ is a fetch the browser answers with 404: no exception anywhere, just a journey quietly without films.
  // This test reads the file the module names, so a path that misses the folder fails here instead of on a real device.
  assert.equal(FILMS_URL.href, new URL('../media/videos/films.json', import.meta.url).href, FILMS_URL.href);
  assert.deepEqual(JSON.parse(await readFile(FILMS_URL, 'utf8')).films, await readFilms());

  const source = await readFile(new URL('../js/journey/film-stage.js', import.meta.url), 'utf8');
  assert.match(source, /fetch\(FILMS_URL\)/, 'loadFilms() must fetch the URL this test pinned, not one it makes up');
});

test('the film stage holds every stop on its keyframe and leaves the plain stage on its photographs', async () => {
  const manifest = await json('../media/manifest.json');
  const stage = { manifest, order: Object.keys(manifest.strands) };

  const source = await readFile(new URL('../js/journey/film-stage.js', import.meta.url), 'utf8');
  assert.match(source, /RUN_LIMIT\s*=\s*10000/, 'a transition is never cut off before its last frame');
  assert.equal(source.includes('8000'), false, 'the old eight second limit is gone');

  assert.ok(Object.hasOwn(FilmStage.prototype, 'entryFor'), 'the keyframes are the film stage answer, not the stage one');
  assert.ok(Object.hasOwn(FilmStage.prototype, 'preloadNext'), 'the next keyframe is warmed, not the photograph');
  assert.equal(Object.getPrototypeOf(FilmStage.prototype), Stage.prototype);

  for (const key of stops) {
    const shown = FilmStage.prototype.entryFor.call(stage, key);
    assert.equal(shown.wide, `videos/${key}.webp`, `the ${key} stop does not show its keyframe`);
    assert.equal(shown.portrait, null, `the ${key} stop shows one image at every width`);
    const drawn = Stage.prototype.entryFor.call(stage, key);
    assert.ok(drawn?.alt, `the ${key} photograph has an alt to carry over`);
    assert.equal(shown.alt, drawn.alt, `the ${key} stop lost the alt of the photograph it replaces`);
    assert.equal(shown.sourceUrl, drawn.sourceUrl, `the ${key} stop lost the credit of the photograph it replaces`);
  }

  // The tool page is the same code as before: the same keys on the same manifest answer with the manifest photographs,
  // and nothing that page runs has ever heard of the film folder.
  assert.equal(Stage.prototype.entryFor.call(stage, 'learning'), manifest.strands.learning);
  assert.equal(Stage.prototype.entryFor.call(stage, 'results'), manifest.results);
  assert.equal(
    FilmStage.prototype.entryFor.call(stage, 'nowhere'),
    undefined,
    'a key that is not a held stop stays the plain stage answer',
  );

  const [stageSource, appSource] = await Promise.all([
    readFile(new URL('../js/journey/stage.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/app.js', import.meta.url), 'utf8'),
  ]);
  assert.equal(stageSource.includes('videos/'), false, 'only the film stage knows the keyframes');
  assert.match(appSource, /videoEdition[\s\S]{0,140}FilmStage\s*:\s*Stage/, 'the plain stage still serves the tool');
});

test('a webm source names its container, never one codec', async () => {
  const [mediaSource, videosSource] = await Promise.all([
    readFile(new URL('../js/media.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/videos.js', import.meta.url), 'utf8'),
  ]);
  // The opening film is AV1 and the transition clips VP9: one declared codec would be a source some browser skips.
  for (const [name, source] of [['media.js', mediaSource], ['videos.js', videosSource]]) {
    assert.equal(source.includes('av01'), false, `${name} still declares an AV1 codec`);
    assert.match(source, /['"]video\/webm['"]/, `${name} does not name the webm container alone`);
  }
});

test('the stage takes an instant landing, and the split-wipe stays for a change nobody films', async () => {
  const stageSource = await readFile(new URL('../js/journey/stage.js', import.meta.url), 'utf8');
  assert.match(
    stageSource,
    /async show\(key, \{ instant = false \} = \{\}\)/,
    'show() takes an instant flag, and the page that never passes one keeps the default',
  );
  // An instant still is painted at once and its reveal runs no slide: a film landing on it must not move underneath.
  assert.match(stageSource, /if \(instant\) picture\.style\.opacity = '1';/, 'an instant still is painted, not faded in');
  assert.match(
    stageSource,
    /if \(instant\) \{\s*picture\.style\.opacity = '1';\s*\} else if \(motionOff\(\)\)/,
    'the instant reveal is its own branch, ahead of the slide',
  );
  // The default is untouched: the new photo still rises from the bottom while the old one drifts up.
  assert.match(stageSource, /translateY\(100%\)/, 'the split-wipe is still here for a change with no film');
  assert.match(stageSource, /instant \|\| motionOff\(\) \? 0 : FADE_MS \+ 20/, 'only an instant or reduced reveal skips the wait');
});

test('a film lands on a still that is already there, and nothing is held back at opacity 0', async () => {
  const filmSource = await readFile(new URL('../js/journey/film-stage.js', import.meta.url), 'utf8');
  // The clip opens on the keyframe the stop it leaves was showing, so its poster and the still under it are the same
  // pixels: the film can be visible from the moment it is appended, and the still never has to wait to be seen.
  assert.match(
    filmSource,
    /video\.classList\.add\('journey-film'\);\s*video\.style\.opacity = '1';/,
    'the film is visible from the moment it is appended',
  );
  const hidden = filmSource.split("video.style.opacity = '0'").length - 1;
  assert.equal(hidden, 1, 'the one opacity 0 left is the last 0.32 s, where the film hands the still back');
  assert.match(
    filmSource,
    /const playable = Boolean\(clip\) && !motionOff\(\) && !navigator\.connection\?\.saveData && introScreen;/,
    'a backwards change, reduced motion or saveData is not a film at all',
  );
  // Only a landing a film covers is instant, so every other change keeps the split-wipe of the plain stage.
  assert.match(filmSource, /const ready = super\.show\(key, \{ instant: playable \}\);/);
  assert.equal(filmSource.includes('super.show(key)'), false, 'the film stage never lands a still by the plain rule');
  // The lifecycle is unchanged: one owner, a timer cleared and reset on the first frame, and the last 0.32 s faded.
  for (const pattern of [/this\.finishFilm !== finish\) return;/, /clearTimeout\(timer\);/, /classList\.add\('showing-film'\)/, /video\.duration - video\.currentTime < 0\.32/]) {
    assert.match(filmSource, pattern);
  }
});

test('the report opens on the keyframe the animated edition ends on', async () => {
  const [reportSource, editionSource] = await Promise.all([
    readFile(new URL('../js/journey/report.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/journey/edition.js', import.meta.url), 'utf8'),
  ]);
  assert.match(reportSource, /import \{ visitKey, videoEdition \} from '\.\/edition\.js';/, 'the edition flag is read where it lives');
  assert.match(editionSource, /export const videoEdition/);
  // The atelier tapestry of the results keyframe is the report hero of the animated edition; the tool keeps its photo.
  assert.match(reportSource, /videoEdition\s*\?\s*'<img src="media\/videos\/results\.webp" alt="" decoding="async">'/, 'the report banner is the keyframe');
  assert.match(reportSource, /'<source type="image\/avif" srcset="media\/results\.avif">'/, 'the tool keeps its photograph');
  const { size } = await stat(new URL('../media/videos/results.webp', import.meta.url));
  assert.ok(size > 0, 'the keyframe the report names is there');
});

test('the animated edition never fetches the picture story the keyframes have no place for', async () => {
  const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
  // A camera move and a callout are written against the photographs of the manifest. Over the keyframes they would aim
  // at pixels that are not there, so the edition does not fetch the file at all.
  assert.match(
    appSource,
    /const storyRequest = videoEdition\s*\?\s*Promise\.resolve\(null\)\s*:\s*fetch\('data\/story\.json'\)/,
    'the story is gated on the edition, not left to answer with nothing',
  );
  assert.match(appSource, /data: storyData/, 'the story is still handed to the stage, null on the animated edition');
  // Neither edition claims the other's credits.
  assert.match(appSource, /videoEdition \? 'CRAFT-IT4SD · Animated edition' : 'Photos: CRAFT-IT4SD'/);
  assert.match(appSource, /insertAdjacentHTML\(\s*'beforeend',\s*'<a href="\/self-assessment-video">Animated edition<\/a>',\s*\)/, 'the tool bar offers the switch');
});

test('a restart clears its hash, and the answers land with the heading instead of an empty glass box', async () => {
  const [appSource, panelSource, cssSource, reportSource] = await Promise.all([
    readFile(new URL('../js/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/journey/panel.js', import.meta.url), 'utf8'),
    readFile(new URL('../css/style.css', import.meta.url), 'utf8'),
    readFile(new URL('../js/journey/report.js', import.meta.url), 'utf8'),
  ]);

  // Restarting leaves the report it came from, so its #report hash leaves with it: kept in the URL the browser would
  // still offer to jump back to a section that is no longer on the page.
  assert.match(
    appSource,
    /if \(location\.hash\) history\.replaceState\(null, '', location\.pathname \+ location\.search\);/,
    'a restart clears the report hash from the URL',
  );

  // The answers used to wait 380 ms behind the question heading, which left the glass sitting empty and dark for most
  // of a second on every question. They now start close behind it.
  assert.match(
    panelSource,
    /delay: Math\.min\(120 \+ index \* 45, 120 \+ OPTION_STAGGER_BUDGET\)/,
    'the answers start close behind the heading',
  );
  assert.equal(panelSource.includes('380 + index * 85'), false, 'the empty-box delay is gone');

  // The sheet rules the journey leans on: a scrollbar tinted to the strand rather than the browser default, and no
  // ring on a heading the journey focuses itself (the question prompt is focused on every reveal). Chromium treats a
  // programmatic focus on a fresh reload as :focus-visible, so the suppression is unconditional on the tabindex="-1"
  // landmarks only.
  assert.ok(cssSource.includes('scrollbar-color'), 'the scrollbar is tinted by the sheet');
  assert.ok(
    cssSource.includes('.jr-q-prompt[tabindex="-1"]:focus'),
    'a programmatically focused heading shows no focus ring',
  );
  assert.equal(
    cssSource.includes('.jr-q-prompt[tabindex="-1"]:focus:not(:focus-visible)'),
    false,
    'the suppressed focus ring is not gated on :focus-visible',
  );

  // Side radar labels align outward so a label at score 100 never crosses back over the vertex icons.
  assert.match(reportSource, /isRight \? 'start' : 'end'/, 'side radar labels anchor away from the polygon');
  assert.match(reportSource, /text-anchor="\$\{anchor\}"/, 'the radar label carries the computed anchor');
});
