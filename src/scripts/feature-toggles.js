/**
 * Let every user disable the pointer, ping and force ping features for themselves, and the game
 * master for any user, with a world switch for each feature.
 * @module
 */

import { FLAGS, MODULE_ID, translationKey } from "./constants.js";
import { logger, reportError } from "./logger.js";

/**
 * Features a user may disable. Each feature id is also the key of its world setting.
 */
export const FEATURES = Object.freeze({
  pointer: "pointer",
  ping: "ping",
  forcePing: "forcePing",
});

/** Ordered list of the features exposed by the toggles. */
export const FEATURE_LIST = Object.freeze([FEATURES.pointer, FEATURES.ping, FEATURES.forcePing]);

/** Icon and translation key suffix of each feature. */
export const FEATURE_META = Object.freeze({
  [FEATURES.pointer]: Object.freeze({ icon: "fa-arrow-pointer", key: "Pointer" }),
  [FEATURES.ping]: Object.freeze({ icon: "fa-location-dot", key: "Ping" }),
  [FEATURES.forcePing]: Object.freeze({ icon: "fa-crosshairs", key: "ForcePing" }),
});

/** Class of a feature toggle button inside a Players list entry. */
const TOGGLE_CLASS = "pointer-feature-toggle";

/** Selector of the feature toggle buttons inside a Players list entry. */
const TOGGLE_SELECTOR = `.${TOGGLE_CLASS}`;

/**
 * Whether a value names a feature of the module.
 * @param {unknown} feature - Value to check.
 * @returns {boolean}
 */
export function isFeature(feature) {
  return typeof feature === "string" && Object.hasOwn(FEATURE_META, feature);
}

/**
 * Read whether the world setting of a feature is enabled.
 * @param {string} feature - Feature to inspect.
 * @returns {boolean}
 */
export function isFeatureSettingEnabled(feature) {
  if (!isFeature(feature)) return false;
  return Boolean(game.settings.get(MODULE_ID, feature));
}

/**
 * Read the features a user disabled for themselves.
 * @param {object} [user] - Foundry user to inspect.
 * @returns {string[]}
 */
function disabledFeatures(user) {
  const disabled = user?.getFlag?.(MODULE_ID, FLAGS.disabled);
  return Array.isArray(disabled) ? disabled : [];
}

/**
 * Whether a user disabled a feature for themselves.
 * @param {object} user - Foundry user to inspect.
 * @param {string} feature - Feature to inspect.
 * @returns {boolean}
 */
export function isFeatureDisabled(user, feature) {
  if (!user || !isFeature(feature)) return false;
  return disabledFeatures(user).includes(feature);
}

/**
 * Whether a feature is available to a user: its world setting is enabled and the user did not
 * disable it for themselves.
 * @param {string} feature - Feature to inspect.
 * @param {object} [user] - Foundry user to inspect; the current user by default.
 * @returns {boolean}
 */
export function isFeatureEnabled(feature, user = game.user) {
  if (!isFeature(feature) || !isFeatureSettingEnabled(feature)) return false;
  if (!user) return false;
  return !isFeatureDisabled(user, feature);
}

/**
 * Whether the current user may change a feature of a user. Every user changes their own features
 * and the game master may change the features of any user. Force ping belongs to the game master,
 * so only a game master entry exposes it.
 * @param {string | null} userId - User whose feature would change.
 * @param {string} feature - Feature to inspect.
 * @returns {boolean}
 */
export function canToggleFeature(userId, feature) {
  if (!userId || !isFeature(feature)) return false;
  const user = game.users?.get?.(userId);
  if (!user) return false;
  if (feature === FEATURES.forcePing && !user.isGM) return false;
  return Boolean(game.user?.isGM) || userId === game.user?.id;
}

/**
 * Store whether a user disabled a feature for themselves.
 * @param {string} userId - User whose feature changes.
 * @param {string} feature - Feature to change.
 * @param {boolean} disabled - Whether the feature is disabled.
 * @returns {Promise<boolean>} Whether the feature is disabled after the call.
 */
export async function setFeatureDisabled(userId, feature, disabled) {
  if (!isFeature(feature) || !isFeatureSettingEnabled(feature) || !canToggleFeature(userId, feature)) return false;
  const user = game.users?.get?.(userId);
  if (!user) return false;
  const current = disabledFeatures(user);
  if (current.includes(feature) === disabled) return disabled;
  const next = disabled ? [...current, feature] : current.filter((item) => item !== feature);
  await user.setFlag(MODULE_ID, FLAGS.disabled, next);
  return disabled;
}

/**
 * Toggle whether a user disabled a feature for themselves.
 * @param {string} userId - User whose feature toggles.
 * @param {string} feature - Feature to toggle.
 * @returns {Promise<boolean>} Whether the feature is disabled after the call.
 */
export function toggleFeatureDisabled(userId, feature) {
  const user = game.users?.get?.(userId);
  if (!user) return Promise.resolve(false);
  return setFeatureDisabled(userId, feature, !isFeatureDisabled(user, feature));
}

/**
 * Read the feature toggle button of one feature inside a Players list entry.
 * @param {HTMLElement} row - Players list entry.
 * @param {string} feature - Feature of the button.
 * @returns {HTMLElement | null}
 */
function findToggle(row, feature) {
  for (const button of row.querySelectorAll(TOGGLE_SELECTOR)) {
    if (button.dataset.feature === feature) return button;
  }
  return null;
}

/**
 * Mirror the feature state of a user into its Players list toggle button.
 * @param {HTMLElement} button - Toggle button of one Players list entry.
 * @returns {void}
 */
function updateToggleButton(button) {
  const user = game.users?.get?.(button.dataset.userId);
  const feature = button.dataset.feature;
  const meta = FEATURE_META[feature];
  if (!meta) return;
  const disabled = !isFeatureEnabled(feature, user);
  const label = game.i18n.localize(translationKey(`Players.${disabled ? "Enable" : "Disable"}${meta.key}`));
  button.classList.toggle("active", disabled);
  button.setAttribute("aria-pressed", String(disabled));
  button.setAttribute("aria-label", label);
  button.dataset.tooltip = label;
  button.innerHTML = `<i class="fa-solid ${meta.icon}" inert></i>`;
}

/**
 * Update the feature toggle buttons of the rendered Players list.
 * @returns {void}
 */
function refreshPlayersList() {
  const element = globalThis.ui?.players?.element;
  if (!element) return;
  for (const button of element.querySelectorAll(TOGGLE_SELECTOR)) updateToggleButton(button);
}

/**
 * Hide the pointers of the users whose pointer feature is disabled and refresh the Players list.
 * @returns {void}
 */
export function refreshFeatureToggles() {
  for (const user of game.users?.values?.() ?? []) {
    if (!isFeatureEnabled(FEATURES.pointer, user)) canvas.controls?.pointer?.hidePointer?.(user.id);
  }
  refreshPlayersList();
}

/**
 * Toggle the feature of the player whose button was clicked.
 * @param {MouseEvent} event - Click event of a Players list toggle button.
 * @returns {void}
 */
function onToggleClick(event) {
  event.preventDefault();
  event.stopPropagation();
  const { userId, feature } = event.currentTarget.dataset;
  toggleFeatureDisabled(userId, feature).catch((error) => reportError("Toggle feature", error));
}

/**
 * Add the feature toggles to the Players list entries the current user may change.
 * @param {HTMLElement} element - Rendered Players list application element.
 * @returns {void}
 */
export function decorateFeatureToggles(element) {
  if (!element) return;
  for (const row of element.querySelectorAll(".player[data-user-id]")) {
    const userId = row.dataset.userId;
    for (const feature of FEATURE_LIST) {
      const existing = findToggle(row, feature);
      if (!isFeatureSettingEnabled(feature) || !canToggleFeature(userId, feature)) {
        existing?.remove();
        continue;
      }
      let button = existing;
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = TOGGLE_CLASS;
        button.dataset.userId = userId;
        button.dataset.feature = feature;
        button.addEventListener("click", onToggleClick);
        row.append(button);
      }
      updateToggleButton(button);
    }
  }
}

/**
 * Refresh the feature toggles after a user feature flag changes.
 * @param {object} _user - Updated user document.
 * @param {object} changes - Changed document data.
 * @returns {void}
 */
function onUpdateUser(_user, changes) {
  const flags = changes?.flags?.[MODULE_ID];
  if (!flags || !(FLAGS.disabled in flags)) return;
  refreshFeatureToggles();
}

/**
 * Register the feature toggle hooks.
 * @returns {void}
 */
export function registerFeatureToggles() {
  Hooks.on("updateUser", onUpdateUser);
  logger.debug("Feature toggles registered");
}
