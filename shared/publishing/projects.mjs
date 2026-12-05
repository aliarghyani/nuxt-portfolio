export const publicationProjects = /** @type {const} */ ({
  portfolio: "nuxt-portfolio",
  elara: "elara-panel",
  artemis: "artemis-clinics",
});

/** @typedef {(typeof publicationProjects)[keyof typeof publicationProjects]} PublicationProject */

/** @param {PublicationProject} id */
export function projectAnchor(id) {
  return "project-" + id;
}
