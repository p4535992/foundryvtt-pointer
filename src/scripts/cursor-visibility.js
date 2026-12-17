/**
 * Let every user hide their own cursor and ruler from the other clients, except while pinging.
 * @module
 */

import { FLAGS, MODULE_ID, translationKey } from "./constants.js";
import { CONTROL_ACTIONS } from "./keybindings.js";
import { logger, reportError } from "./logger.js";
import { isHideCursorEnabled } from "./settings.js";

/** Class of the cursor toggle button inside a Players list entry. */
const TOGGLE_CLASS = "pointer-cursor-toggle";

/** Selector of the cursor toggle button inside a Players list entry. */
const TOGGLE_SELECTOR = `.${TOGGLE_CLASS}`;

/** Users whose cursor is temporarily visible while their ping is drawn. */
const pinging = new Set();

/**
 * Whether the cursor and ruler of a user are hidden from the other clients.
 * @param {object} [user] - Foundry user to inspect.
 * @returns {boolean}
 */
export function isCursorHidden(user) {
  if (!user || !isHideCursorEnabled()) return false;
  return user.getFlag?.(MODULE_ID, FLAGS.hidden) === true;
}

/**
 * Whether the cursor of a hidden user is temporarily visible because its ping is drawn.
 * @param {object} [user] - Foundry user to inspect.
 * @returns {boolean}
 */
export function isCursorPinging(user) {
  return Boolean(user?.id) && pinging.has(user.id);
}

/**
 * Remember that the cursor of a hidden user is shown while its ping is drawn.
 * @param {object} user - User whose ping is being drawn.
 * @returns {void}
 */
export function beginCursorPing(user) {
  if (user?.id) pinging.add(user.id);
}

/**
 * Forget the temporary cursor visibility of a finished ping.
 * @param {object} user - User whose ping finished.
 * @returns {void}
 */
export function endCursorPing(user) {
  if (user?.id) pinging.delete(user.id);
}

/**
 * Whether the current user may change the cursor visibility of a user.
 * Every user hides their own cursor; the game master may also hide the cursor of any user.
 * @param {string | null} [userId] - User whose cursor would change.
 * @returns {boolean}
 */
export function canToggleCursor(userId) {
  if (!userId) return false;
  return Boolean(game.user?.isGM) || userId === game.user?.id;
}

/**
 * Store the cursor visibility of a user.
 * @param {string} userId - User whose cursor visibility changes.
 * @param {boolean} hidden - Whether the cursor and ruler are hidden.
 * @returns {Promise<boolean>} Whether the cursor is hidden after the call.
 */
export async function setCursorHidden(userId, hidden) {
  if (!isHideCursorEnabled() || !canToggleCursor(userId)) return false;
  const user = game.users?.get?.(userId);
  if (!user) return false;
  if (isCursorHidden(user) !== hidden) await user.setFlag(MODULE_ID, FLAGS.hidden, hidden);
  return hidden;
}

/**
 * Toggle the cursor visibility of a user.
 * @param {string} [userId] - User whose cursor visibility toggles; the current user by default.
 * @returns {Promise<boolean>} Whether the cursor is hidden after the call.
 */
export function toggleCursorHidden(userId = game.user?.id) {
  const user = game.users?.get?.(userId);
  if (!user) return Promise.resolve(false);
  return setCursorHidden(userId, !isCursorHidden(user));
}

/**
 * Hide the cursor of one user on a controls layer without moving it.
 * @param {object | null} controls - Controls layer that owns the cursor of the user.
 * @param {object} user - User whose cursor is hidden.
 * @returns {void}
 */
export function hideUserCursor(controls, user) {
  const cursor = controls?.getCursorForUser?.(user.id);
  if (cursor) cursor.visible = false;
}

/**
 * Hide or clear the cursor and ruler of one user on the local canvas.
 * @param {object} user - User whose cursor visibility changed.
 * @returns {void}
 */
function applyUserCursorVisibility(user) {
  if (!isCursorHidden(user) || !canvas?.controls) return;
  hideUserCursor(canvas.controls, user);
  canvas.controls.updateRuler?.(user, null);
}

/**
 * Clear the cursors and rulers of the hidden users on the local canvas and refresh the Players list.
 * @returns {void}
 */
export function refreshCursorVisibility() {
  for (const user of game.users?.values?.() ?? []) applyUserCursorVisibility(user);
  refreshPlayersList();
}

/**
 * Mirror the cursor visibility of a user into its Players list toggle button.
 * @param {HTMLElement} button - Toggle button of one Players list entry.
 * @returns {void}
 */
function updateToggleButton(button) {
  const user = game.users?.get?.(button.dataset.userId);
  const hidden = isCursorHidden(user);
  const label = game.i18n.localize(translationKey(hidden ? "Players.ShowCursor" : "Players.HideCursor"));
  button.classList.toggle("active", hidden);
  button.setAttribute("aria-pressed", String(hidden));
  button.setAttribute("aria-label", label);
  button.dataset.tooltip = label;
  button.innerHTML = `<i class="fa-solid ${hidden ? "fa-eye" : "fa-eye-slash"}" inert></i>`;
}

/**
 * Update the cursor toggle buttons of the rendered Players list.
 * @returns {void}
 */
function refreshPlayersList() {
  const element = globalThis.ui?.players?.element;
  if (!element) return;
  for (const button of element.querySelectorAll(TOGGLE_SELECTOR)) updateToggleButton(button);
}

/**
 * Toggle the cursor visibility of the player whose button was clicked.
 * @param {MouseEvent} event - Click event of a Players list toggle button.
 * @returns {void}
 */
function onToggleClick(event) {
  event.preventDefault();
  event.stopPropagation();
  toggleCursorHidden(event.currentTarget.dataset.userId).catch((error) => reportError("Toggle cursor", error));
}

/**
 * Add the cursor toggle to the Players list entries the current user may change.
 * @param {HTMLElement} element - Rendered Players list application element.
 * @returns {void}
 */
export function decoratePlayersList(element) {
  if (!element) return;
  const enabled = isHideCursorEnabled();
  for (const row of element.querySelectorAll(".player[data-user-id]")) {
    const userId = row.dataset.userId;
    const existing = row.querySelector(TOGGLE_SELECTOR);
    if (!enabled || !canToggleCursor(userId)) {
      existing?.remove();
      continue;
    }
    let button = existing;
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = TOGGLE_CLASS;
      button.dataset.userId = userId;
      button.addEventListener("click", onToggleClick);
      row.append(button);
    }
    updateToggleButton(button);
  }
}

/**
 * Toggle the cursor visibility of the local user from its keybinding.
 * @returns {boolean}
 */
function onKeyHideCursor() {
  if (!isHideCursorEnabled()) return false;
  toggleCursorHidden(game.user?.id).catch((error) => reportError("Toggle cursor", error));
  return true;
}

/**
 * Apply a changed cursor visibility flag and refresh the Players list toggle.
 * @param {object} user - Updated user document.
 * @param {object} changes - Changed document data.
 * @returns {void}
 */
function onUpdateUser(user, changes) {
  const flags = changes?.flags?.[MODULE_ID];
  if (!flags || !(FLAGS.hidden in flags)) return;
  applyUserCursorVisibility(user);
  refreshPlayersList();
}

/**
 * Register the cursor toggle keybinding, the Players list toggle and the visibility hooks.
 * @returns {void}
 */
export function registerCursorVisibility() {
  game.keybindings?.register?.(MODULE_ID, CONTROL_ACTIONS.hideCursor, {
    name: translationKey("Keybindings.HideCursor.Name"),
    hint: translationKey("Keybindings.HideCursor.Hint"),
    editable: [{ key: "KeyC", modifiers: ["Alt"] }],
    onDown: onKeyHideCursor,
  });
  Hooks.on("updateUser", onUpdateUser);
  logger.debug("Cursor visibility registered");
}
