/**
 * The privacy note: fill in the privacy contact from data/collection.json.
 * Until a contact is set, the page keeps its "to be confirmed" line.
 */

import { normaliseConfig } from './responses.js';
import { installCursors } from './cursors.js';

installCursors(); // the pointer glove, before anything else is drawn

async function showContact() {
  try {
    const response = await fetch('data/collection.json');
    if (!response.ok) return;
    const { privacyContact } = normaliseConfig(await response.json());
    if (!privacyContact) return;
    const line = document.querySelector('#contact-line');
    line.textContent = `Contact for privacy questions: ${privacyContact}`;
  } catch {
    /* keep the placeholder */
  }
}

showContact();
