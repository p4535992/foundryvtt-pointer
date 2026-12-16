/**
 * Synchronize pointer and ping state between clients.
 * @module
 */

import { FLAGS, MODULE_ID } from "./constants.js";
import { initializeControls } from "./keybindings.js";
import { logger } from "./logger.js";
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
   * Listen for remote messages and canvas replacement.
   * @returns {void}
   */
  registerHooks() {
    game.socket.on(this._socket, this._socketHandler.bind(this));

    Hooks.on("canvasReady", this._onCanvasReady.bind(this));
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
   * Apply a remote pointer, ping or stop message.
   * @param {{senderId: string, stop?: boolean, sceneId?: string, type?: string, position?: {x: number, y: number}, force?: boolean, scale?: number}} data
   * @returns {void}
   */
  _socketHandler(data) {
    const container = canvas.controls.pointer;
    if (!container) return;

    if (data.stop) {
      container.hidePointer(data.senderId);
    } else if (data.sceneId !== canvas.scene.id) {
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
      // Move the canvas to the pinged position.
      canvas.animatePan({ x: data.position.x, y: data.position.y, scale: data.scale });
    }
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
    game.socket.emit(this._socket, data);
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
      type: "pointer",
    };
    game.socket.emit(this._socket, mdata);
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
      canvas.animatePan({ x: finalOptions.position.x, y: finalOptions.position.y, scale: finalOptions.scale });
    }

    const data = {
      senderId: finalOptions.userId,
      position: finalOptions.position,
      sceneId: canvas.scene.id,
      type: "ping",
      force: finalOptions.force,
      scale: finalOptions.scale,
    };
    game.socket.emit(this._socket, data);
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
