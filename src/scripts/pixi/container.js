/**
 * Own the per-user pointer and ping containers on the canvas.
 * @module
 */

import { gsap } from "gsap";
import { FLAGS, MODULE_ID } from "../constants.js";
import { prefersReducedMotion } from "../motion.js";
import { DEFAULT_COLLECTION, mergeSettings } from "../pointer-defaults.js";
import { Ping, Pointer } from "./pointer.js";

/**
 * Keep one pointer and one ping container per world user.
 */
export class PointerContainer extends PIXI.Container {
  /**
   * Create the container and prepare the per-user registry.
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
   * Reset the per-user registry and prepare the local designs.
   * @returns {Promise<void>}
   */
  async initUsers() {
    this._users = {};
    // The local designs are ready before the first control press; other users are created on demand.
    this._ensureUser(game.user.id);
  }

  /**
   * Return the designs of one user, creating them the first time they are needed.
   * @param {string} userId
   * @returns {{pointer: Pointer, ping: Ping} | null}
   */
  _ensureUser(userId) {
    const existing = this._users[userId];
    if (existing) return existing;
    const user = game.users.get(userId);
    if (!user) return null;
    const data = this._getUserPointerData(user);
    const pointer = this.addChild(new Pointer(data.pointer, user.id));
    const ping = this.addChild(new Ping(data.ping, user.id));
    ping.hide();
    pointer.hide();
    return (this._users[userId] = { pointer, ping });
  }

  /**
   * Create the designs of a user added to the world after the canvas was ready.
   * @param {object} user
   * @returns {void}
   */
  addUser(user) {
    this._ensureUser(user.id);
  }

  /**
   * Destroy the designs of a user removed from the world.
   * @param {string} userId
   * @returns {void}
   */
  removeUser(userId) {
    const entry = this._users[userId];
    if (!entry) return;
    entry.pointer.destroy({ children: true });
    entry.ping.destroy({ children: true });
    delete this._users[userId];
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
    // Redraw with the stored design so the tint reads the user's current colour.
    this._users[user.id].pointer.draw();
    this._users[user.id].ping.draw();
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
    const entry = this._ensureUser(userId);
    if (!entry) return;
    entry.ping.update({ position });
  }

  /**
   * Animate a remote pointer toward its reported position.
   * @param {string} userId
   * @param {{x: number, y: number}} position
   * @returns {void}
   */
  movePointer(userId, { x, y }) {
    const entry = this._ensureUser(userId);
    if (!entry) return;
    const pointer = entry.pointer;
    if (pointer.renderable) {
      if (prefersReducedMotion()) pointer.update({ position: { x, y } });
      else gsap.to(pointer.position, { duration: this.deltaTime / 1000, x, y });
    } else {
      pointer.renderable = true;
      pointer.update({ position: { x, y } });
    }
  }

  /**
   * Move the local pointer without animation.
   * @param {string} userId
   * @param {{x: number, y: number}} position
   * @returns {void}
   */
  updatePointerPosition(userId, { x, y }) {
    const entry = this._ensureUser(userId);
    if (!entry) return;
    entry.pointer.update({ position: { x, y } });
  }

  /**
   * Reveal one user's pointer.
   * @param {string} userId
   * @returns {void}
   */
  showPointer(userId) {
    const entry = this._ensureUser(userId);
    if (!entry) return;
    entry.pointer.renderable = true;
  }

  /**
   * Hide one user's pointer.
   * @param {string} userId
   * @returns {void}
   */
  hidePointer(userId) {
    const entry = this._users[userId];
    if (!entry) return;
    entry.pointer.hide();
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
