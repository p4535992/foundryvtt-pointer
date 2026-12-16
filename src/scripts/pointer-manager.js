/**
 * Synchronize pointer and ping state between clients.
 * @module
 */

import { FLAGS, MODULE_ID } from "./constants.js";
import { initializeControls } from "./keybindings.js";
import { logger } from "./logger.js";
import { prefersReducedMotion } from "./motion.js";
import { PointerContainer } from "./pixi/container.js";

/**
 * Own the local pointer state and the module's realtime socket channel.
 */
export class PointerManager {
  /**
   * Prepare the socket channel name and throttling state.
   */
  constructor() {
    this._socket = `module.${MODULE_ID}`;
    this.lastTime = 0;
    this.deltaTime = 1000 / 30; // 30 FPS
    /**
     * Bound mouse-move listener used while the pointer is active.
     * @type {(event: MouseEvent) => void}
     */
    this._onMouseMove = this._mouseMove.bind(this);
  }

  /**
   * Create the manager and register its hooks.
   * @returns {PointerManager}
   */
  static init() {
    const manager = new PointerManager();
    manager.registerHooks();
    return manager;
  }

  /**
   * Listen for remote messages, canvas replacement and user membership changes.
   * @returns {void}
   */
  registerHooks() {
    game.socket.on(this._socket, this._socketHandler.bind(this));

    Hooks.on("canvasReady", this._onCanvasReady.bind(this));
    Hooks.on("canvasTearDown", this._onCanvasTearDown.bind(this));
    Hooks.on("createUser", this._onCreateUser.bind(this));
    Hooks.on("deleteUser", this._onDeleteUser.bind(this));
  }

  /**
   * Install a fresh pointer container on the active canvas.
   * @returns {void}
   */
  _onCanvasReady() {
    if (canvas.controls.pointer) {
      canvas.controls.pointer.destroy({ children: true });
    }
    canvas.controls.pointer = canvas.controls.addChild(new PointerContainer());
  }

  /**
   * Release the pointer container before Foundry tears the canvas down.
   * @returns {void}
   */
  _onCanvasTearDown() {
    const container = canvas.controls?.pointer;
    if (!container) return;
    container.destroy({ children: true });
    canvas.controls.pointer = null;
  }

  /**
   * Add the designs of a user created after the canvas was ready.
   * @param {object} user
   * @returns {void}
   */
  _onCreateUser(user) {
    canvas.controls?.pointer?.addUser(user);
  }

  /**
   * Drop the designs of a deleted user.
   * @param {object} user
   * @returns {void}
   */
  _onDeleteUser(user) {
    canvas.controls?.pointer?.removeUser(user.id);
  }

  /**
   * Apply a remote pointer, ping or stop message.
   * @param {{senderId: string, stop?: boolean, sceneId?: string, levelId?: string, type?: string, position?: {x: number, y: number}, force?: boolean, scale?: number}} data
   * @returns {void}
   */
  _socketHandler(data) {
    const container = canvas.controls.pointer;
    if (!container) return;

    if (data.stop) {
      container.hidePointer(data.senderId);
    } else if (data.sceneId !== canvas.scene?.id) {
      return;
    } else if (data.levelId && canvas.level?.id && data.levelId !== canvas.level.id) {
      return;
    } else if (data.type === "pointer") {
      container.movePointer(data.senderId, data.position);
    } else if (data.type === "ping") {
      container.ping({
        userId: data.senderId,
        position: data.position,
        force: data.force,
        scale: data.scale,
      });
      // Only the game master's force ping moves the receiving view, as it does for the sender.
      if (data.force) this._panTo(data.position, data.scale);
    }
  }

  /**
   * Move the receiving canvas to a pinged position, honouring the reduced-motion preference.
   * @param {{x: number, y: number}} position
   * @param {number} scale
   * @returns {void}
   */
  _panTo({ x, y }, scale) {
    if (prefersReducedMotion()) canvas.pan({ x, y, scale });
    else canvas.animatePan({ x, y, scale });
  }

  /**
   * Send one message over the module channel, using the volatile transport when asked.
   * @param {object} data
   * @param {{volatile?: boolean}} [options]
   * @returns {void}
   */
  _emit(data, { volatile = false } = {}) {
    if (volatile && game.socket.volatile) game.socket.volatile.emit(this._socket, data);
    else game.socket.emit(this._socket, data);
  }

  /**
   * Show the local pointer and start reporting its position.
   * @returns {void}
   */
  start() {
    this.lastTime = 0;
    window.addEventListener("mousemove", this._onMouseMove);

    const container = canvas.controls.pointer;
    if (container) {
      container.showPointer(game.user.id);
    }
  }

  /**
   * Hide the local pointer and notify the other clients.
   * @returns {void}
   */
  stop() {
    window.removeEventListener("mousemove", this._onMouseMove);

    const container = canvas.controls.pointer;
    if (container) {
      container.hidePointer(game.user.id);
    }

    const data = {
      senderId: game.user.id,
      stop: true,
    };
    this._emit(data);
  }

  /**
   * Report the throttled local pointer position to the other clients.
   * @param {MouseEvent} _ev
   * @returns {void}
   */
  _mouseMove(_ev) {
    const container = canvas.controls.pointer;
    if (!container) return;

    const { x, y } = container.getMouseWorldCoord();
    container.updatePointerPosition(game.user.id, { x, y });

    const dt = Date.now() - this.lastTime;
    if (dt < this.deltaTime) return;

    this.lastTime = Date.now();
    const mdata = {
      senderId: game.user.id,
      position: { x, y },
      sceneId: canvas.scene.id,
      levelId: canvas.level?.id,
      type: "pointer",
    };
    // Pointer motion is loss-tolerant, so it travels over the volatile channel.
    this._emit(mdata, { volatile: true });
  }

  /**
   * Show a ping locally and notify the other clients.
   * @param {{userId?: string, position?: {x: number, y: number}, force?: boolean, scale?: number}} [options]
   * @returns {void}
   */
  ping(options = {}) {
    const container = canvas.controls.pointer;
    if (!container) return;

    const defaults = {
      userId: game.user.id,
      position: container.getMouseWorldCoord(),
      force: false,
      scale: canvas.stage.scale.x,
    };
    const finalOptions = { ...defaults, ...options };

    container.ping(finalOptions);

    if (finalOptions.force) {
      this._panTo(finalOptions.position, finalOptions.scale);
    }

    const data = {
      senderId: finalOptions.userId,
      position: finalOptions.position,
      sceneId: canvas.scene.id,
      levelId: canvas.level?.id,
      type: "ping",
      force: finalOptions.force,
      scale: finalOptions.scale,
    };
    this._emit(data);
  }
}

/** Shared manager used by the lifecycle hooks and the settings application. */
export const pointerManager = new PointerManager();

/**
 * Register the manager's socket and canvas hooks during init.
 * @returns {void}
 */
export function initializePointer() {
  pointerManager.registerHooks();
}

/**
 * Refresh the local controls and react to user setting changes once the world is ready.
 * @returns {void}
 */
export function activatePointer() {
  Hooks.on("updateUser", (entity, udata) => {
    if (udata.color) {
      canvas.controls.pointer?.updateUserColor(entity);
    }
    if (udata.flags?.[MODULE_ID]?.[FLAGS.settings]) {
      canvas.controls.pointer?.update(entity);
    }
    if (udata.flags?.[MODULE_ID]?.[FLAGS.settings]?.controls && entity.id === game.user.id) {
      initializeControls(pointerManager);
    }
  });

  initializeControls(pointerManager);
  logger.debug("Pointer controls activated");
}
