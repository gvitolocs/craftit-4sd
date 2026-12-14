import { visitKey } from './edition.js';
/**
 * The optional "share your anonymous answers" card on the report.
 *
 * Only mounted when data/collection.json enables collection. Nothing is sent
 * until the visitor presses the button, and each completed journey is shared
 * once: the random id is kept in this browser (with a flag once it was sent),
 * so a retry after a failure re-sends the same id and the endpoint treats it
 * as the same response. Starting again forgets the id.
 *
 * With the size step on the report, the band chosen there travels with the
 * click. The model's estimate is never sent: only a choice the visitor made.
 */

import { newResponseId, submitResponse } from '../responses.js';

const STORAGE_KEY = visitKey('craftit.share.v1');

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeSaved(value) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage may be disabled; the card still works for this visit */
  }
}

/** Forget the id of the last journey (used by "Start again"). */
export function forgetShare() {
  writeSaved(null);
}

/** The saved share for exactly this route, or a fresh one. */
function shareFor(optionIds) {
  const route = optionIds.join(',');
  const saved = readSaved();
  if (saved && saved.route === route && typeof saved.id === 'string') return saved;
  return { route, id: newResponseId(), shared: false };
}

function cardMarkup(withSize) {
  return (
    '<section class="share-card" aria-labelledby="share-title">' +
    '<h3 id="share-title">Share your anonymous answers with CRAFT-IT4SD</h3>' +
    '<div class="share-body">' +
    '<p>This is optional. If you press the button, we send the answer choices you made on this route. ' +
    'Your scores are worked out from them afterwards. We do not ask for your name or email address, ' +
    'nothing you type is sent, and only the date is kept, not the time.' +
    (withSize ? ' If you picked an organisation size above, that is sent too.' : '') +
    '</p>' +
    '<p><a class="quiet-link" href="privacy.html" target="_blank" rel="noopener noreferrer">Read the privacy note ↗</a></p>' +
    '</div>' +
    '<div class="share-actions">' +
    '<button class="btn" id="share-send" type="button">Share anonymously</button>' +
    '<p class="share-status" id="share-status" role="status"></p>' +
    '</div>' +
    '</section>'
  );
}

const THANKS = 'Thank you. Your anonymous answers have been shared with CRAFT-IT4SD.';
const FAILED = 'We could not send your answers just now. Nothing was lost. You can try again.';

/**
 * Show the card in `slot`. `config` is the normalised collection config; the
 * card appears only when it is enabled. `getSize`, when the desk has the size
 * step, gives the band chosen there (or null) at the moment of the click.
 */
export function mountShareCard(slot, { config, optionIds, fetchFn, getSize = null }) {
  if (!slot || !config?.enabled) return;
  slot.innerHTML = cardMarkup(typeof getSize === 'function');

  const button = slot.querySelector('#share-send');
  const status = slot.querySelector('#share-status');
  let share = shareFor(optionIds);

  const showThanks = () => {
    button.hidden = true;
    status.textContent = THANKS;
    status.classList.add('is-done');
  };

  if (share.shared) {
    showThanks();
    return;
  }

  button.onclick = async () => {
    button.disabled = true;
    status.textContent = 'Sending…';
    status.classList.remove('is-error');
    writeSaved(share);
    // Read the size at the click, so it is the choice the visitor can see above, and only that choice.
    const size = typeof getSize === 'function' ? getSize() : null;
    const result = await submitResponse(config, { id: share.id, optionIds, size }, fetchFn);
    if (result.ok) {
      share = { ...share, shared: true };
      writeSaved(share);
      showThanks();
      return;
    }
    button.disabled = false;
    status.textContent = FAILED;
    status.classList.add('is-error');
  };
}
