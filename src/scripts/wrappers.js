/**
 * Select the wrapper implementation and register module hooks.
 * @module
 */

import { MODULE_ID, translationKey } from "./constants.js";
import {
  beginCursorPing,
  endCursorPing,
  hideUserCursor,
  isCursorHidden,
  isCursorPinging,
} from "./cursor-visibility.js";
import { FEATURES, isFeatureEnabled } from "./feature-toggles.js";
import { getLibWrapper } from "./lib/libwrapper-shim.js";
import { logger } from "./logger.js";
import { prefersReducedMotion } from "./motion.js";
import { isPingPullEnabled, SETTING_KEYS } from "./settings.js";

/**
 * Whether a ruler activity value asks the other clients to clear the ruler.
 * @param {unknown} ruler - Broadcast ruler value.
 * @returns {boolean}
 */
function isRulerClear(ruler) {
  if (ruler === null || ruler === undefined) return true;
  return Array.isArray(ruler) && ruler.length === 0;
}

/**
 * Draw a ping of this module without moving the camera when the client disabled the pull or the
 * sender disabled the force ping feature, and pan instantly when the browser requests reduced
 * motion. A ping of another scene is left to Foundry, which drops it.
 * @param {(...args: unknown[]) => unknown} wrapped
 * @param {object} user
 * @param {{x: number, y: number}} position
 * @param {object} [data]
 * @returns {unknown}
 */
function drawPing(wrapped, user, position, data = {}) {
  if (!data?.pointer) return wrapped.call(this, user, position, data);
  // Foundry draws a ping only when the canvas is ready and views the pinged scene.
  if (!canvas.ready || canvas.scene?.id !== data.scene) return wrapped.call(this, user, position, data);
  const pull = Boolean(data.pull) && isPingPullEnabled() && isFeatureEnabled(FEATURES.forcePing, user);
  if (pull && prefersReducedMotion()) {
    canvas.pan({ x: position.x, y: position.y, scale: data.zoom ?? canvas.stage.scale.x });
    return wrapped.call(this, user, position, { ...data, pull: false });
  }
  if (pull === Boolean(data.pull)) return wrapped.call(this, user, position, data);
  return wrapped.call(this, user, position, { ...data, pull });
}

// Add deliberate module integrations here. Each entry has { target, wrapper, type: "WRAPPER", options: {} }.
const definitions = [
  {
    target: "foundry.applications.ux.ContextMenu.prototype._onRenderEntries",
    /** Label the native player menu before Foundry measures and positions it. */
    async wrapper(wrapped, menu, options) {
      const result = await wrapped.call(this, menu, options);
      const target = this.target;
      if (!target?.matches?.("#players .player[data-user-id]")) return result;
      if (!game.settings.get(MODULE_ID, SETTING_KEYS.showPlayerContextActions)) return result;
      for (const { label, element } of this.menuItems) {
        if (typeof label === "string" && label.startsWith(MODULE_ID + ".ContextMenu.") && menu.contains(element)) {
          element.title = game.i18n.localize(label.replace(".ContextMenu.", ".ContextMenuHints."));
        }
      }
      const user = game.users.get(target.dataset.userId);
      if (user) {
        const heading = menu.ownerDocument.createElement("h2");
        heading.id = "pointer-context-player-name";
        heading.textContent = user.name;
        menu.before(heading);
        menu.parentElement.setAttribute("aria-labelledby", heading.id);
      }
      return result;
    },
    type: "WRAPPER",
    options: {},
  },
  {
    target: "foundry.canvas.layers.ControlsLayer.prototype.handlePing",
    /**
     * Drop a module ping of a sender whose ping feature is disabled, draw a ping with the module
     * pull rules and show the cursor of a hidden sender at the ping, hiding it again once the ping
     * is drawn. The cursor of the local user is never shown.
     * @param {(...args: unknown[]) => unknown} wrapped
     * @param {object} user
     * @param {{x: number, y: number}} position
     * @param {object} [data]
     * @returns {unknown}
     */
    wrapper(wrapped, user, position, data = {}) {
      // A module ping of a user whose ping feature is disabled is dropped on every client.
      if (data?.pointer && !isFeatureEnabled(FEATURES.ping, user)) return Promise.resolve(false);
      const hidden = isCursorHidden(user);
      // Foundry draws a ping only when the canvas is ready and views the pinged scene.
      const showCursor = hidden && user.id !== game.user?.id && canvas.ready && canvas.scene?.id === data.scene;
      if (showCursor) {
        beginCursorPing(user);
        this.updateCursor?.(user, position);
      }
      const result = drawPing.call(this, wrapped, user, position, data);
      if (!showCursor) return result;
      return Promise.resolve(result).then((value) => {
        endCursorPing(user);
        hideUserCursor(this, user);
        return value;
      });
    },
    type: "MIXED",
    options: {},
  },
  {
    target: "foundry.documents.User.prototype.broadcastActivity",
    /**
     * Drop the cursor and ruler of a hidden user from its activity broadcast, keeping pings,
     * targets, scene and level data. A ruler clear is kept so the other clients still remove a
     * ruler drawn before the cursor was hidden.
     * @param {(...args: unknown[]) => unknown} wrapped
     * @param {object} [activityData]
     * @param {{volatile?: boolean}} [options]
     * @returns {unknown}
     */
    wrapper(wrapped, activityData = {}, options = {}) {
      if (!isCursorHidden(this) || "ping" in activityData) return wrapped.call(this, activityData, options);
      const filtered = { ...activityData };
      delete filtered.cursor;
      // A ruler clear is kept so the other clients still remove a ruler drawn before hiding.
      if (!isRulerClear(filtered.ruler)) delete filtered.ruler;
      return wrapped.call(this, filtered, options);
    },
    type: "WRAPPER",
    options: {},
  },
  {
    target: "foundry.canvas.containers.Cursor.prototype.refreshVisibility",
    /**
     * Keep the cursor of a hidden user invisible, unless its ping is being drawn.
     * @param {(...args: unknown[]) => unknown} wrapped
     * @param {object} user
     * @returns {unknown}
     */
    wrapper(wrapped, user) {
      const result = wrapped.call(this, user);
      if (isCursorHidden(user) && !isCursorPinging(user)) this.visible = false;
      return result;
    },
    type: "WRAPPER",
    options: {},
  },
  {
    target: "foundry.canvas.layers.ControlsLayer.prototype.updateRuler",
    /**
     * Clear the ruler of a hidden user instead of drawing the measurement it broadcast.
     * @param {(...args: unknown[]) => unknown} wrapped
     * @param {object} user
     * @param {{path: object[], hidden: boolean} | null} data
     * @returns {unknown}
     */
    wrapper(wrapped, user, data) {
      return wrapped.call(this, user, isCursorHidden(user) ? null : data);
    },
    type: "WRAPPER",
    options: {},
  },
];
let fallbackWarningScheduled = false;

/**
 * Notify the GM once when the basic wrapper implementation is in use.
 * @returns {void}
 */
function warnAboutFallback() {
  if (fallbackWarningScheduled) return;
  fallbackWarningScheduled = true;
  logger.warn("Using the basic libWrapper fallback. Enable libWrapper for better compatibility.");

  /**
   * Notify the GM once when the basic wrapper implementation is in use.
   * @returns {void}
   */
  const notify = () => {
    if (game.user?.isGM) {
      ui.notifications.warn(game.i18n.localize(translationKey("Warnings.LibWrapperFallback")));
    }
  };
  if (game.ready) notify();
  else Hooks.once("ready", notify);
}

/**
 * Register a wrapper with the selected implementation.
 * @param {string} target
 * @param {(...args: unknown[]) => unknown} wrapper
 * @param {string} [type]
 * @param {{chain?: boolean, bind?: unknown[]}} [options]
 * @returns {unknown}
 */
export function registerWrapper(target, wrapper, type = "WRAPPER", options = {}) {
  const implementation = getLibWrapper();
  const registration = implementation.register(MODULE_ID, target, wrapper, type, options);
  if (implementation.is_fallback) warnAboutFallback();
  return registration;
}

/**
 * Install wrappers declared by the module configuration.
 * @returns {void}
 */
export function registerConfiguredWrappers() {
  for (const { target, wrapper, type, options } of definitions) {
    registerWrapper(target, wrapper, type, options);
  }
}
