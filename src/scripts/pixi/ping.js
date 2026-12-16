/**
 * Render a user's ping design through Foundry's ping registry.
 * @module
 */

import { FLAGS, MODULE_ID } from "../constants.js";
import { DEFAULT_COLLECTION, mergeSettings } from "../pointer-defaults.js";
import { Pointer } from "./pointer.js";

/** Name of the ping style registered in `CONFIG.Canvas.pings.styles`. */
export const PING_STYLE = "pointer";

/**
 * Stand-in base used when Foundry's ping class is unavailable, as in Node tests.
 */
class FallbackPing extends PIXI.Container {
  /**
   * Finish the ping immediately.
   * @returns {Promise<boolean>}
   */
  async animate() {
    this.destroy({ children: true });
    return true;
  }

  /**
   * Accept Foundry's animation callback.
   * @returns {void}
   */
  _animateFrame() {}

  /**
   * Destroy the ping and its children.
   * @param {object} [options]
   * @returns {void}
   */
  destroy(options = {}) {
    options.children = true;
    super.destroy(options);
  }
}

/**
 * Select Foundry's ping base class for this client.
 * @returns {typeof FallbackPing}
 */
function getBasePing() {
  return globalThis.foundry?.canvas?.interaction?.Ping ?? FallbackPing;
}

/**
 * Resolve the ping design selected by a user.
 * @param {string} userId
 * @returns {object | null}
 */
function resolvePingDesign(userId) {
  const user = game.users?.get?.(userId);
  if (!user) return null;
  const collection = game.settings.get(MODULE_ID, "collection") || DEFAULT_COLLECTION;
  const settings = mergeSettings(user.getFlag?.(MODULE_ID, FLAGS.settings));
  return collection.find((e) => e.id === settings.ping) || collection[1] || collection[0] || null;
}

/**
 * A Foundry ping that draws the sender's custom ping design for its configured lifetime.
 */
export class PointerPing extends getBasePing() {
  /**
   * Read the sender's ping design and its lifetime.
   * @param {{x: number, y: number}} origin
   * @param {object} [options]
   */
  constructor(origin, options = {}) {
    super(origin, options);
    this.userId = options.pointer?.userId ?? game.user?.id;
    this.design = resolvePingDesign(this.userId);
    this.pingDuration = Math.max(1, Number(this.design?.pingDuration) || 3) * 1000;
    this.x = origin?.x ?? 0;
    this.y = origin?.y ?? 0;
    this.options = foundry.utils.mergeObject(this.options ?? { ...options }, { duration: this.pingDuration });
  }

  /**
   * Draw the design and run Foundry's ping animation lifecycle.
   * @returns {Promise<boolean>}
   */
  async animate() {
    if (this.design) {
      this.sprite = this.addChild(new Pointer(this.design, this.userId, canvas.grid?.size));
      await this.sprite.ready;
    }
    return super.animate();
  }

  /**
   * Keep Foundry's animation contract; the design animates through its own timeline.
   * @returns {void}
   */
  _animateFrame() {}
}

/**
 * Register the module's ping style so `canvas.ping` can draw custom designs.
 * @returns {void}
 */
export function registerPingStyle() {
  const styles = globalThis.CONFIG?.Canvas?.pings?.styles;
  if (!styles) return;
  styles[PING_STYLE] = { class: PointerPing, size: 1, duration: 900 };
}
