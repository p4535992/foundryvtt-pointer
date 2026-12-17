/**
 * Synchronize pointer and ping state between clients.
 * @module
 */

import { FLAGS, MODULE_ID } from "./constants.js";
import { FEATURES, isFeatureEnabled } from "./feature-toggles.js";
import { initializeControls, onClientSettingChanged } from "./keybindings.js";
import { logger } from "./logger.js";
import { PointerContainer } from "./pixi/container.js";
import { PING_STYLE } from "./pixi/ping.js";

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
    /**
     * Whether the local pointer is currently shown to the other clients.
     * @type {boolean}
     */
    this.active = false;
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
    Hooks.on("userConnected", this._onUserConnected.bind(this));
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
    // The pointer key may still be held across a scene or level switch.
    if (this.active && isFeatureEnabled(FEATURES.pointer)) canvas.controls.pointer.showPointer(game.user.id);
  }

  /**
   * Release the pointer container before Foundry tears the canvas down.
   * @returns {void}
   */
  _onCanvasTearDown() {
    const container = canvas.controls?.pointer;
    if (!container) return;
    // The redraw hides the local pointer, so the other clients must hide it too.
    if (this.active) this._emit({ senderId: game.user.id, stop: true });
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
   * Drop the design of a deleted user.
   * @param {object} user
   * @returns {void}
   */
  _onDeleteUser(user) {
    canvas.controls?.pointer?.removeUser(user.id);
  }

  /**
   * Hide the pointer of a user who disconnected.
   * @param {object} user
   * @param {boolean} connected
   * @returns {void}
   */
  _onUserConnected(user, connected) {
    if (connected) return;
    canvas.controls?.pointer?.hidePointer(user.id);
  }

  /**
   * Apply a remote pointer or stop message.
   * @param {{senderId: string, stop?: boolean, sceneId?: string, levelId?: string, type?: string, position?: {x: number, y: number}}} data
   * @returns {void}
   */
  _socketHandler(data) {
    const container = canvas.controls.pointer;
    if (!container) return;

    if (data.stop) {
      container.hidePointer(data.senderId);
    } else if (data.sceneId !== canvas.scene?.id) {
      // A sender who moved to another scene no longer draws on this canvas.
      container.hidePointer(data.senderId);
    } else if (data.levelId && canvas.level?.id && data.levelId !== canvas.level.id) {
      // Foundry hides a cursor of another level, so its pointer is hidden as well.
      container.hidePointer(data.senderId);
    } else if (data.type === "pointer") {
      // Foundry hides other users' cursors unless the sender may show its cursor.
      const sender = game.users?.get?.(data.senderId);
      if (sender?.hasPermission && !sender.hasPermission("SHOW_CURSOR")) return;
      // A user whose pointer feature is disabled no longer draws a pointer on any client.
      if (!isFeatureEnabled(FEATURES.pointer, sender)) {
        container.hidePointer(data.senderId);
        return;
      }
      container.movePointer(data.senderId, data.position);
    }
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
    if (!isFeatureEnabled(FEATURES.pointer)) return;
    this.lastTime = 0;
    this.active = true;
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
    this.active = false;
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
    if (!isFeatureEnabled(FEATURES.pointer)) return;
    const container = canvas.controls.pointer;
    if (!container) return;

    const { x, y } = container.getMouseWorldCoord();
    container.updatePointerPosition(game.user.id, { x, y });

    // Foundry does not share a cursor the user is not allowed to show.
    if (game.user.hasPermission && !game.user.hasPermission("SHOW_CURSOR")) return;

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
   * Place a ping through Foundry's canvas ping, which broadcasts it to the other clients.
   * @param {{position?: {x: number, y: number}, force?: boolean, pull?: boolean, scale?: number}} [options]
   * @returns {Promise<boolean>}
   */
  async ping({ position, force = false, pull, scale = canvas.stage.scale.x } = {}) {
    if (!isFeatureEnabled(FEATURES.ping)) return false;
    if (force && !isFeatureEnabled(FEATURES.forcePing)) return false;
    const container = canvas.controls.pointer;
    const origin = position ?? container?.getMouseWorldCoord?.() ?? canvas.mousePosition;
    if (!origin || !canvas.ping) return false;
    return canvas.ping(origin, {
      style: PING_STYLE,
      pull: pull ?? force,
      zoom: scale,
      pointer: { userId: game.user.id },
    });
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
 * Stop the local pointer when the pointer feature of the local user is disabled.
 * @param {object} user - User whose feature flag changed.
 * @returns {void}
 */
function stopDisabledPointer(user) {
  if (user.id !== game.user?.id || !pointerManager.active) return;
  if (isFeatureEnabled(FEATURES.pointer, user)) return;
  pointerManager.stop();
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
    if (udata.flags?.[MODULE_ID]?.[FLAGS.disabled] !== undefined) {
      stopDisabledPointer(entity);
    }
  });
  Hooks.on("clientSettingChanged", onClientSettingChanged);

  initializeControls(pointerManager);
  logger.debug("Pointer controls activated");
}
