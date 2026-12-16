/**
 * Select the wrapper implementation and register module hooks.
 * @module
 */

import { MODULE_ID, translationKey } from "./constants.js";
import { getLibWrapper } from "./lib/libwrapper-shim.js";
import { logger } from "./logger.js";
import { prefersReducedMotion } from "./motion.js";
import { isPingPullEnabled } from "./settings.js";

// Add deliberate module integrations here. Each entry has { target, wrapper, type: "WRAPPER", options: {} }.
const definitions = [
  {
    target: "foundry.canvas.layers.ControlsLayer.prototype.handlePing",
    /**
     * Draw this module's pings without moving the camera when the client disabled the pull, and pan
     * instantly when the browser requests reduced motion. A ping of another scene is left to Foundry,
     * which drops it.
     * @param {(...args: unknown[]) => unknown} wrapped
     * @param {object} user
     * @param {{x: number, y: number}} position
     * @param {object} [data]
     * @returns {unknown}
     */
    wrapper(wrapped, user, position, data = {}) {
      if (!data?.pointer) return wrapped.call(this, user, position, data);
      // Foundry draws a ping only when the canvas is ready and views the pinged scene.
      if (!canvas.ready || canvas.scene?.id !== data.scene) return wrapped.call(this, user, position, data);
      const pull = Boolean(data.pull) && isPingPullEnabled();
      if (pull && prefersReducedMotion()) {
        canvas.pan({ x: position.x, y: position.y, scale: data.zoom ?? canvas.stage.scale.x });
        return wrapped.call(this, user, position, { ...data, pull: false });
      }
      if (pull === Boolean(data.pull)) return wrapped.call(this, user, position, data);
      return wrapped.call(this, user, position, { ...data, pull });
    },
    type: "MIXED",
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
