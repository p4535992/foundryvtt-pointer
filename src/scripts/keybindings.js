/**
 * Bind the configured pointer and ping controls to the browser window.
 * @module
 */

import { FLAGS, MODULE_ID } from "./constants.js";
import { logger } from "./logger.js";
import { mergeSettings } from "./pointer-defaults.js";

let controls;
let pointerManager;

/**
 * Install the configured controls for the current user.
 * @param {object} [manager]
 * @returns {void}
 */
export function initializeControls(manager) {
  if (manager) pointerManager = manager;
  logger.debug("Pointer Initializing controls");
  const settings = mergeSettings(game.user.getFlag(MODULE_ID, FLAGS.settings)).controls;
  removeListeners();

  setUpControls(settings);

  addListeners();
}

/**
 * Read the key or mouse button represented by a keyboard event.
 * @param {KeyboardEvent} event
 * @returns {string}
 */
export function getKey(event) {
  if (event.code === "Space") return event.code;
  if (/^Digit/.test(event.code)) return event.code[5];
  // Foundry 14 exposes the movement bindings as a Set and has no zoom-key set.
  if (event.location === 3 && game.keyboard.moveKeys.has(event.code)) {
    return event.code;
  }
  return event.key;
}

/**
 * Translate the stored control strings into listener configuration.
 * @param {object} settings
 * @returns {void}
 */
function setUpControls(settings) {
  controls = { pointer: {}, ping: {}, force: {} };

  for (let objKey of ["ping", "pointer"]) {
    const keys = settings[objKey].key.split(" + ");
    const metaKeys = keys.splice(0, keys.length - 1);
    controls[objKey].meta = {};
    for (const meta of ["Ctrl", "Shift", "Meta", "Alt"])
      controls[objKey].meta[meta.toLowerCase() + "Key"] = metaKeys.includes(meta);

    if (keys[0]?.includes("Click")) {
      controls[objKey].event = "mouse";
      if (keys[0].includes("Left")) controls[objKey].button = 0;
      else controls[objKey].button = 2;
    } else {
      controls[objKey].event = "key";
      controls[objKey].key = keys[0];
    }
  }
  controls.ping.pointerActive = settings.ping.pointerActive;

  if (game.user.isGM) {
    const keys = settings.ping.force.split(" + ");

    const metaKeys = keys.splice(0, keys.length - 1);
    controls.force.meta = {};
    for (const meta of ["Ctrl", "Shift", "Meta", "Alt"])
      controls.force.meta[meta.toLowerCase() + "Key"] = metaKeys.includes(meta);

    if (keys[0]?.includes("Click")) {
      controls.force.event = "mouse";
      if (keys[0].includes("Left")) controls.force.button = 0;
      else controls.force.button = 2;
    } else {
      controls.force.event = "key";
      controls.force.key = keys[0];
    }
  }
}

/**
 * Remove the listeners installed for the previous control configuration.
 * @returns {void}
 */
function removeListeners() {
  if (!controls) return;
  if (controls.pointer.event === "key") {
    window.removeEventListener(`${controls.pointer.event}down`, onPointerDown);
    window.removeEventListener(`${controls.pointer.event}up`, onPointerUp);
  } else {
    window.removeEventListener(`${controls.pointer.event}down`, onPointerDown);
    window.removeEventListener(`${controls.pointer.event}up`, onPointerUp);
  }

  if (controls.ping.event === "key") {
    window.removeEventListener(`${controls.ping.event}down`, onPing);
  } else {
    window.removeEventListener(`${controls.ping.event}down`, onPing);
  }

  if (controls.force.event) {
    if (controls.force.event === "key") {
      window.removeEventListener(`${controls.ping.event}down`, onForcePing);
    } else {
      window.removeEventListener(`${controls.ping.event}down`, onForcePing);
    }
  }
}

/**
 * Install the listeners for the current control configuration.
 * @returns {void}
 */
function addListeners() {
  if (controls.pointer.event === "key") {
    window.addEventListener(`${controls.pointer.event}down`, onPointerDown);
    window.addEventListener(`${controls.pointer.event}up`, onPointerUp);
  } else {
    window.addEventListener(`${controls.pointer.event}down`, onPointerDown);
    window.addEventListener(`${controls.pointer.event}up`, onPointerUp);
  }

  if (controls.ping.event === "key") {
    window.addEventListener(`${controls.ping.event}down`, onPing);
  } else {
    window.addEventListener(`${controls.ping.event}down`, onPing);
  }

  if (controls.force.event) {
    if (controls.force.event === "key") {
      window.addEventListener(`${controls.ping.event}down`, onForcePing);
    } else {
      window.addEventListener(`${controls.ping.event}down`, onForcePing);
    }
  }
}

/**
 * Check whether an event matches the configured control.
 * @param {KeyboardEvent | MouseEvent} ev
 * @param {object} obj
 * @returns {boolean}
 */
function checkKey(ev, obj) {
  if (ev.target !== document.body && ev.target !== canvas.app.view) return false;

  const key = getKey(ev);
  if (key) {
    if (key?.toUpperCase() !== obj.key?.toUpperCase()) return false;
  } else {
    if (ev.button !== obj.button) return false;
  }

  for (let key of Object.keys(obj.meta)) {
    if (obj.meta[key] !== ev[key]) return false;
  }
  ev.preventDefault();
  ev.stopPropagation();
  return true;
}

/**
 * Start the pointer when its control is pressed.
 * @param {KeyboardEvent} ev
 * @returns {void}
 */
function onPointerDown(ev) {
  if (ev.repeat) {
    return;
  }
  if (!checkKey(ev, controls.pointer) || controls.pointer.active || !pointerManager) {
    return;
  }
  logger.debug("Pointer Key down", ev);
  controls.pointer.active = true;
  pointerManager.start();
}

/**
 * Stop the pointer when its control is released.
 * @param {KeyboardEvent} ev
 * @returns {void}
 */
function onPointerUp(ev) {
  // Be a bit more liberal here, since checkKey does not work as well for key up events.
  if (ev.key && ev.key.toUpperCase() !== controls.pointer.key.toUpperCase()) {
    return;
  } else if (ev.button && !checkKey(ev, controls.pointer)) {
    return;
  }
  if (!pointerManager) {
    logger.debug("Pointer controls not available, cannot stop pointer");
    return;
  }
  logger.debug("Pointer Key up", ev);
  controls.pointer.active = false;
  pointerManager.stop();
}

/**
 * Create a ping when its control is pressed.
 * @param {KeyboardEvent} ev
 * @returns {void}
 */
function onPing(ev) {
  if (controls.ping.pointerActive && !controls.pointer.active) {
    return;
  }
  if (!checkKey(ev, controls.ping)) {
    return;
  }
  logger.debug("Pointer on Ping", ev);
  if (pointerManager) pointerManager.ping();
}

/**
 * Create a ping that moves every player's view.
 * @param {KeyboardEvent} ev
 * @returns {void}
 */
function onForcePing(ev) {
  if (controls.ping.pointerActive && !controls.pointer.active) {
    return;
  }
  if (!checkKey(ev, controls.force)) {
    return;
  }
  logger.debug("Pointer on Force Ping", ev);
  if (pointerManager) pointerManager.ping({ force: true });
}
