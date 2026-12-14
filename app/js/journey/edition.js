/** Both routes share the questionnaire but keep separate visits and report choices. */
export const videoEdition = typeof location !== 'undefined' && /^\/self-assessment-video(?:\.html)?\/?$/.test(location.pathname);
export const visitKey = (name) => videoEdition ? name + '.video' : name;
