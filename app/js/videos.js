/**
 * The films page (videos.html): one player per film, and the notes a reviewer leaves against a time code.
 *
 * The list lives in media/videos/films.json — name, version, files — so a new version of a film is a change to
 * that file alone, on this page and in the second assessment alike.
 */

import { mediaUrl } from './media.js';
import { motionMode } from './motion.js';
import { initSlide } from './slide.js';

// This page has no head script of its own, so it writes the attribute here: the stored choice, or the device while
// nobody has chosen. js/slide.js then answers to the same one source the sheets do.
document.documentElement.setAttribute('data-motion', motionMode());

const FPS = 24;
const STEP = 1 / FPS;
const snap = (t) => Math.round(t * FPS) / FPS;
const FILMS_URL = new URL('../media/videos/films.json', import.meta.url);

const list = document.getElementById('film-list');
const status = document.getElementById('status');
const count = document.getElementById('film-count');

let films = [];

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

const timecode = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`;
};

const frame = (entry) => `f${Math.round(entry.t * FPS)}`;

const keyOf = (film) => `craftit.videos.${film.id}.${film.version}`;

/** The comments kept for one film in this browser, newest seek first. Blocked storage reads as none. */
function saved(film) {
  try {
    const notes = JSON.parse(localStorage.getItem(keyOf(film)) || '[]');
    return Array.isArray(notes) ? notes.filter((c) => typeof c?.text === 'string' && Number.isFinite(c?.t)) : [];
  } catch {
    return [];
  }
}

function keep(film, comment) {
  const notes = saved(film);
  notes.push(comment);
  notes.sort((a, b) => a.t - b.t);
  localStorage.setItem(keyOf(film), JSON.stringify(notes));
}

/** The whole page's notes as text, one block per film that has any. */
function clipboardText() {
  const blocks = films
    .map((film) => ({ film, notes: saved(film) }))
    .filter(({ notes }) => notes.length)
    .map(({ film, notes }) => [
      `${film.name} ${film.version}`,
      ...notes.map((c) => `${timecode(c.t)}  frame ${Math.round(c.t * FPS)}  ${c.text}`),
    ]);
  return blocks.length ? blocks.join('\n\n').concat('\n') : 'No comments in this browser.';
}

function button(text) {
  const el = node('button', 'vid-btn is-quiet', text);
  el.type = 'button';
  return el;
}

/** One film: its player, and the tools that read and move it a frame at a time. */
function playerFor(film) {
  const video = node('video');
  video.controls = true;
  video.preload = 'metadata';
  video.playsInline = true;
  video.setAttribute('aria-label', `${film.name} ${film.version}`);
  if (film.posterFirst) video.poster = mediaUrl(film.posterFirst);
  for (const kind of ['webm', 'mp4']) {
    if (!film[kind]) continue;
    const source = document.createElement('source');
    source.src = mediaUrl(film[kind]);
    // The webm files are not one codec (the opening film is AV1, the transition clips VP9), so the type names only
    // the container. A declared codec the file does not carry makes the browser skip the source.
    source.type = kind === 'webm' ? 'video/webm' : 'video/mp4';
    video.append(source);
  }

  const el = node('div', 'player');
  const tools = node('div', 'player-tools');
  const prev = button('‹ frame');
  const next = button('frame ›');
  const loop = button('Loop off');
  loop.setAttribute('aria-pressed', 'false');
  const readout = node('span', 'readout');
  el.append(video, tools);
  tools.append(prev, next, loop, readout);

  video.addEventListener('play', () => {
    document.querySelectorAll('video').forEach((other) => {
      if (other !== video) other.pause();
    });
  });

  const show = () => {
    readout.textContent = `${timecode(video.currentTime)} · frame ${Math.round(video.currentTime * FPS)}`;
  };
  const last = () => (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity);
  const step = (delta) => {
    video.pause();
    video.currentTime = Math.min(Math.max(snap(video.currentTime + delta), 0), last());
    show();
  };

  prev.addEventListener('click', () => step(-STEP));
  next.addEventListener('click', () => step(STEP));
  loop.addEventListener('click', () => {
    video.loop = !video.loop;
    loop.textContent = video.loop ? 'Loop on' : 'Loop off';
    loop.setAttribute('aria-pressed', String(video.loop));
  });
  for (const event of ['timeupdate', 'seeked', 'loadedmetadata']) video.addEventListener(event, show);
  show();

  return { el, video };
}

/** The notes of one film, added at whatever time code the player is on. */
function commentsFor(film, video) {
  const items = node('ol', 'comment-list');
  const note = node('textarea', 'comment-input');
  note.rows = 2;
  note.placeholder = 'Comment on the frame the player is on';
  note.setAttribute('aria-label', `Comment on ${film.name}`);
  note.addEventListener('focus', () => video.pause());
  const save = node('button', 'vid-btn', 'Add comment');
  save.type = 'button';

  const draw = () => {
    items.replaceChildren();
    status.textContent = '';
    const notes = saved(film);
    if (!notes.length) {
      items.append(node('li', 'empty', 'No comments in this browser yet.'));
      return;
    }
    for (const c of notes) items.append(node('li', null, `${timecode(c.t)} (${frame(c)}) ${c.text}`));
  };
  const arm = () => {
    save.textContent = `Add comment at ${timecode(video.currentTime)}`;
  };

  for (const event of ['timeupdate', 'seeked']) video.addEventListener(event, arm);
  arm();

  save.addEventListener('click', () => {
    const text = note.value.trim();
    if (!text) {
      status.textContent = 'Write the comment first.';
      return;
    }
    try {
      keep(film, { t: video.currentTime, text });
    } catch {
      status.textContent = 'Browser storage unavailable. Copy your note before closing.';
      return;
    }
    note.value = '';
    draw();
  });

  const box = node('div', 'comments');
  box.append(node('h3', null, 'Comments'), items, note, save);
  draw();
  return box;
}

function filmSection(film) {
  const section = node('section', 'film');
  section.dataset.id = film.id;
  section.setAttribute('data-slide', '');
  const head = node('header', 'film-head');
  head.append(node('h2', null, film.name), node('span', 'film-version', film.version));
  const player = playerFor(film);
  section.append(head, player.el, commentsFor(film, player.video));
  return section;
}

document.getElementById('copy-all').addEventListener('click', async () => {
  const text = clipboardText();
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = text.includes('No comments') ? text : 'Comments copied to the clipboard.';
  } catch {
    status.textContent = 'The clipboard is blocked here; select the comments on the page to copy them.';
  }
});

document.getElementById('save-notes').addEventListener('click', () => {
  const link = node('a');
  const url = URL.createObjectURL(new Blob([clipboardText()], { type: 'text/plain' }));
  link.download = 'CraftIT-feedback.txt';
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

async function start() {
  initSlide();
  let entries;
  try {
    const response = await fetch(FILMS_URL);
    if (!response.ok) return fail();
    entries = (await response.json()).films;
  } catch {
    return fail();
  }
  films = (Array.isArray(entries) ? entries : []).filter((film) => film?.id && film?.name && (film.mp4 || film.webm));
  count.textContent = films.length === 1 ? '1 film' : `${films.length} films`;
  list.replaceChildren(...films.map(filmSection));
  initSlide();
}

function fail() {
  count.textContent = '';
  status.textContent = 'The list of films did not load. Reload the page to try again.';
}

start();
