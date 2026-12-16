/**
 * Own the per-user pointer and ping containers on the canvas.
 * @module
 */

import { gsap } from "gsap";
import { FLAGS, MODULE_ID } from "../constants.js";
import { DEFAULT_COLLECTION, mergeSettings } from "../pointer-defaults.js";
import { Ping, Pointer } from "./pointer.js";

/**
 * Keep one pointer and one ping container per world user.
 */
export class PointerContainer extends PIXI.Container {
  /**
   * Create the container and its per-user children.
   */
  constructor() {
    super();
    this.initUsers();
  }

  /**
   * Read the throttling interval used for remote pointer movement.
   * @returns {number}
   */
  get deltaTime() {
    return 1000 / 30;
  }

  /**
   * Create the pointer and ping containers for every world user.
   * @returns {Promise<void>}
   */
  async initUsers() {
    this._users = {};
    for (let user of game.users) {
      const data = this._getUserPointerData(user);
      const pointer = this.addChild(new Pointer(data.pointer, user.id));
      const ping = this.addChild(new Ping(data.ping, user.id));
      ping.hide();
      pointer.hide();
      this._users[user.id] = { pointer, ping };
    }
  }

  /**
   * Resolve the designs selected by a user.
   * @param {object} user
   * @returns {{pointer: object, ping: object}}
   */
  _getUserPointerData(user) {
    const collection = game.settings.get(MODULE_ID, "collection") || DEFAULT_COLLECTION;
    const settings = mergeSettings(user.getFlag(MODULE_ID, FLAGS.settings));
    const pointerData = collection.find((e) => e.id === settings.pointer) || collection[0];
    const pingData = collection.find((e) => e.id === settings.ping) || collection[1] || collection[0];
    return { pointer: pointerData, ping: pingData };
  }

  /**
   * Redraw the designs selected by one user.
   * @param {object} user
   * @returns {void}
   */
  update(user) {
    const data = this._getUserPointerData(user);
    if (!data.pointer || !data.ping) {
      return;
    }
    if (this._users[user.id]) {
      this._users[user.id].pointer.update(data.pointer);
      this._users[user.id].ping.update(data.ping);
    }
  }

  /**
   * Redraw the designs selected by every world user.
   * @returns {void}
   */
  updateAll() {
    for (let user of game.users) {
      this.update(user);
    }
  }

  /**
   * Refresh a user's designs after their Foundry color changed.
   * @param {object} user
   * @returns {void}
   */
  updateUserColor(user) {
    if (!this._users[user.id]) return;
    const pointer = this._users[user.id].pointer;
    pointer.update({ tint: pointer.tint });
    const ping = this._users[user.id].ping;
    ping.update({ tint: ping.tint });
  }

  /**
   * Read the current mouse position in world coordinates.
   * @returns {{x: number, y: number}}
   */
  getMouseWorldCoord() {
    if (canvas.mousePosition) {
      return canvas.mousePosition;
    }
    return canvas.app.renderer.events.pointer.getLocalPosition(canvas.stage);
  }

  /**
   * Show one user's ping at the supplied position.
   * @param {{userId?: string, position?: {x: number, y: number}, force?: boolean, scale?: number}} [options]
   * @returns {void}
   */
  ping({
    userId = game.user.id,
    position = this.getMouseWorldCoord(),
    force: _force = false,
    scale: _scale = canvas.stage.scale.x,
  } = {}) {
    if (!this._users[userId]) return;
    const ping = this._users[userId].ping;
    ping.update({ position });
  }

  /**
   * Animate a remote pointer toward its reported position.
   * @param {string} userId
   * @param {{x: number, y: number}} position
   * @returns {void}
   */
  movePointer(userId, { x, y }) {
    if (!this._users[userId]) return;
    const pointer = this._users[userId].pointer;
    if (pointer.renderable) {
      gsap.to(pointer.position, { duration: this.deltaTime / 1000, x, y });
    } else {
      pointer.renderable = true;
      this._users[userId].pointer.update({ position: { x, y } });
    }
  }

  /**
   * Move the local pointer without animation.
   * @param {string} userId
   * @param {{x: number, y: number}} position
   * @returns {void}
   */
  updatePointerPosition(userId, { x, y }) {
    if (!this._users[userId]) return;
    this._users[userId].pointer.update({ position: { x, y } });
  }

  /**
   * Reveal one user's pointer.
   * @param {string} userId
   * @returns {void}
   */
  showPointer(userId) {
    if (!this._users[userId]) return;
    this._users[userId].pointer.renderable = true;
  }

  /**
   * Hide one user's pointer.
   * @param {string} userId
   * @returns {void}
   */
  hidePointer(userId) {
    if (!this._users[userId]) return;
    const pointer = this._users[userId].pointer;
    pointer.hide();
  }

  /**
   * Destroy the container and every child design.
   * @param {object} options
   * @returns {void}
   */
  destroy(options) {
    super.destroy(options);
  }
}
