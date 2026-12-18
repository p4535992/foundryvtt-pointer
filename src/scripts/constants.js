/**
 * Define the package identity, namespaced localization keys and user flags.
 * @module
 */

/** Stable Foundry package identifier. */
export const MODULE_ID = "pointer";
/** Display name used in application windows. */
export const MODULE_TITLE = "PnP - Pointer and Pings!";
/** Source version validated against the manifest. */
export const MODULE_VERSION = "14.1.2";
/** Base path for resources served by this module. */
export const MODULE_PATH = `modules/${MODULE_ID}`;

/** User flag keys owned by this module. */
export const FLAGS = Object.freeze({
  settings: "settings",
  hidden: "hidden",
  disabled: "disabled",
});

/**
 * Read the installed version, falling back to the authored module version.
 * @returns {string}
 */
export function getModuleVersion() {
  return globalThis.game?.modules?.get(MODULE_ID)?.version ?? MODULE_VERSION;
}

/**
 * Qualify a localization key with the module identifier.
 * @param {string} key
 * @returns {string}
 */
export function translationKey(key) {
  return `${MODULE_ID}.${key}`;
}
