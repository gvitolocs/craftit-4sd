import { visitKey } from './edition.js';
/**
 * Whether a reload should drop the person back where they were.
 *
 * The answers live in localStorage and outlive the tab. Whether this tab is in the middle of a visit lives in
 * sessionStorage, which a reload (or the browser restoring the tab) keeps and a new tab or a later session does
 * not. So a reload resumes by itself, while a new visit still opens on the intro with the "Continue" link: another
 * person may use the same device, and the app must not open on their answers.
 *
 * Both storages are passed in, and every access is guarded: blocked or throwing storage behaves like a new visit.
 */

export const ACTIVE_KEY = visitKey('craftit.journey.active');

/** Mark this tab as being in a visit (on = true) or clear the mark. Storage errors are swallowed. */
export function setActive(session, on) {
  try {
    if (on) session.setItem(ACTIVE_KEY, '1');
    else session.removeItem(ACTIVE_KEY);
  } catch {
    /* storage may be blocked; the journey still works in memory */
  }
}

/**
 * The saved option ids to resume, or null when the intro should show (a new visit, or nothing usable saved).
 * An empty array means the person began but has not answered the seat question yet.
 */
export function resumableIds(session, local, key) {
  try {
    if (session.getItem(ACTIVE_KEY) !== '1') return null;
    const ids = JSON.parse(local.getItem(key) || '[]');
    return Array.isArray(ids) ? ids : null;
  } catch {
    return null;
  }
}
