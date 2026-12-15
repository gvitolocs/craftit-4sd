import { Stage } from './stage.js';
import { introVideo } from '../media.js';
import { motionOff } from '../motion.js';

const route = ['intro', 'learning', 'business', 'legislation', 'digital', 'heritage', 'ethics', 'results'];

/* A film waits at most this long to draw its first frame, and runs no longer than this once it has. The second figure
   clears the longest transition clip with room to spare, so a film is only ever ended by its own last frame. */
const WAIT_FIRST_FRAME = 2000;
const RUN_LIMIT = 10000;

/* The opening film plays on the first screen the page draws, before a fetch could have answered, so it stays here.
   app/tests/film-stage.test.mjs keeps it equal to the intro entry of media/videos/films.json. */
const introFilm = { mp4: 'videos/intro-v16.mp4', webm: 'videos/intro-v16.webm', posterFirst: 'videos/frame-0.webp' };

/* The films between the stops, written out as well as read from films.json, so the first forward click of a visit that
   opens faster than a fetch can answer still has its clip. The pair of a held stop and the next one gives the file
   names, and the two keyframes it joins give the posters.
   app/tests/film-stage.test.mjs keeps this equal to the forward entries of media/videos/films.json. */
export const fallbackFilms = route.slice(0, -1).map((from, i) => {
  const to = route[i + 1];
  const id = `${from}-${to}`;
  return {
    id,
    from,
    to,
    mp4: `videos/${id}-v2.mp4`,
    webm: `videos/${id}-v2.webm`,
    posterFirst: `videos/${from}.webp`,
    posterLast: `videos/${to}.webp`,
  };
});

const keyed = (list) =>
  new Map(
    (Array.isArray(list) ? list : [])
      .filter((film) => film?.from && film?.to && (film.mp4 || film.webm))
      .map((film) => [`${film.from}-${film.to}`, film]),
  );

let between = keyed(fallbackFilms);

/** The films between the areas, keyed "from-to". Nothing usable in the list means a journey with no films. */
export function setFilms(list) {
  between = keyed(list);
  return between;
}

/* Two levels up, because this module lives in app/js/journey/: ../media would be app/js/media, which is no folder at
   all, and the browser answers that with a silent 404 rather than an error. app/tests/film-stage.test.mjs pins the
   resolved path to the file on disk. */
export const FILMS_URL = new URL('../../media/videos/films.json', import.meta.url);

/** Read the list once, at start. A file that is missing or broken leaves the films written out above in place. */
export function loadFilms() {
  return fetch(FILMS_URL)
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (Array.isArray(data?.films)) setFilms(data.films);
      return between;
    })
    .catch(() => between);
}

if (typeof document !== 'undefined') loadFilms();

export function filmFor(from, to) {
  if (!from && to === 'intro') return introFilm;
  const i = route.indexOf(from);
  if (i < 0 || route[i + 1] !== to) return null;
  return between.get(`${from}-${to}`) ?? null;
}

/** A temporary layer over the stills. Questions and scoring never wait for the movie. */
export class FilmStage extends Stage {
  constructor(...args) {
    super(...args);
    this.motionObserver = new MutationObserver(() => {
      if (motionOff()) this.stopFilm();
    });
    this.motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    window.addEventListener('pagehide', () => this.stopFilm());
  }

  /* A held stop shows the keyframe its films were cut from, so the last frame of the clip arriving and the still under
     it are the same pixels and the film can vanish without a seam. The photograph of the area cannot do that, and a
     portrait of it would be what shows on a narrow screen, so portrait goes and one image answers every width.
     Only this stage draws these keyframes: the tool keeps the photographs of the manifest. */
  entryFor(key) {
    const entry = super.entryFor(key);
    if (!route.includes(key)) return entry;
    return { ...entry, wide: `videos/${key}.webp`, portrait: null };
  }

  /** The next stop's still is a keyframe, so the warming the base does on the manifest photograph warms the wrong file. */
  preloadNext(currentId) {
    const index = this.order.indexOf(currentId);
    const nextId = index >= 0 ? this.order[index + 1] : this.order[0];
    if (nextId) this.warm(nextId);
  }

  stopFilm() {
    this.finishFilm?.();
  }

  show(key) {
    if (this.key === key) {
      if (key === 'intro' && this.el.closest('#journey').dataset.mode !== 'intro') this.stopFilm();
      return;
    }
    const clip = filmFor(this.key, key);
    this.stopFilm();
    const introScreen = key !== 'intro' || this.el.closest('#journey').dataset.mode === 'intro';
    const playable = Boolean(clip) && !motionOff() && !navigator.connection?.saveData && introScreen;
    /* A film covers the stop it arrives at, so the still underneath lands without a slide: nothing moves behind the
       clip, and the clip's own first poster is the pixels the previous stop was already showing. */
    const ready = super.show(key, { instant: playable });
    if (!playable) return ready;
    /* The element takes its poster from clip.posterFirst, the keyframe the clip opens on: the layer lands on the
       pixels the stop it left is already showing. */
    const video = introVideo(clip);
    video.classList.add('journey-film');
    video.style.opacity = '1';

    let timer;
    const handlers = [];
    const on = (event, handler, options) => {
      handlers.push([event, handler, options]);
      video.addEventListener(event, handler, options);
    };
    /* One owner tears the film down. A film the next stop, the motion switch or a leaving page supersedes lets go of
       its timer, its listeners and its element; a film already replaced does nothing at all. */
    const finish = () => {
      if (this.finishFilm !== finish) return;
      this.finishFilm = null;
      clearTimeout(timer);
      for (const [event, handler, options] of handlers) video.removeEventListener(event, handler, options);
      handlers.length = 0;
      video.pause();
      video.remove();
      this.el.classList.remove('showing-film');
    };
    this.finishFilm = finish;
    timer = setTimeout(finish, WAIT_FIRST_FRAME);
    on(
      'playing',
      () => {
        if (this.finishFilm !== finish) return;
        if (motionOff()) return finish();
        clearTimeout(timer);
        timer = setTimeout(finish, RUN_LIMIT);
        this.el.classList.add('showing-film');
      },
      { once: true },
    );
    on('timeupdate', () => {
      if (this.finishFilm !== finish) return;
      if (video.duration - video.currentTime < 0.32) video.style.opacity = '0';
    });
    on('ended', finish);
    on('error', finish);
    this.el.append(video);
    video.play().catch(finish);
    return ready;
  }
}
