/**
 * Bind the configured pointer and ping controls through Foundry's keybindings and the mouse.
 * @module
 */

import { FLAGS, MODULE_ID, translationKey } from "./constants.js";
import { FEATURES, isFeatureEnabled, isFeatureSettingEnabled, toggleFeatureDisabled } from "./feature-toggles.js";
import { logger, reportError } from "./logger.js";
import { mergeSettings } from "./pointer-defaults.js";

/** Keybinding actions owned by the module. */
export const CONTROL_ACTIONS = Object.freeze({
  pointer: "pointer",
  ping: "ping",
  forcePing: "forcePing",
  noPull: "noPull",
  hideCursor: "hideCursor",
  togglePointer: "togglePointer",
  togglePing: "togglePing",
  toggleForcePing: "toggleForcePing",
});

/** Stored modifier names mapped to Foundry's keybinding modifiers. */
const MODIFIER_NAMES = Object.freeze({
  Ctrl: "Control",
  Control: "Control",
  Shift: "Shift",
  Alt: "Alt",
  Meta: "Control",
});

/** KeyboardEvent#code values of the modifier keys themselves. */
const MODIFIER_CODES = Object.freeze({
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Control",
  ControlRight: "Control",
  AltLeft: "Alt",
  AltRight: "Alt",
  MetaLeft: "Meta",
  MetaRight: "Meta",
});

let controls;
let pointerManager;
let pointerActive = false;
let suppressPull = false;

/**
 * Register the module's actions in Foundry's Configure Controls screen.
 * @returns {void}
 */
export function registerKeybindings() {
  if (!game.keybindings?.register) return;
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.pointer, {
    name: translationKey("Keybindings.Pointer.Name"),
    hint: translationKey("Keybindings.Pointer.Hint"),
    editable: [{ key: "KeyX", modifiers: [] }],
    onDown: onKeyPointerDown,
    onUp: onKeyPointerUp,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.ping, {
    name: translationKey("Keybindings.Ping.Name"),
    hint: translationKey("Keybindings.Ping.Hint"),
    editable: [],
    onDown: onKeyPing,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.forcePing, {
    name: translationKey("Keybindings.ForcePing.Name"),
    hint: translationKey("Keybindings.ForcePing.Hint"),
    restricted: true,
    editable: [],
    onDown: onKeyForcePing,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.noPull, {
    name: translationKey("Keybindings.NoPull.Name"),
    hint: translationKey("Keybindings.NoPull.Hint"),
    restricted: true,
    editable: [{ key: "KeyN", modifiers: [] }],
    onDown: onKeyNoPullDown,
    onUp: onKeyNoPullUp,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.togglePointer, {
    name: translationKey("Keybindings.TogglePointer.Name"),
    hint: translationKey("Keybindings.TogglePointer.Hint"),
    editable: [],
    onDown: onKeyTogglePointer,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.togglePing, {
    name: translationKey("Keybindings.TogglePing.Name"),
    hint: translationKey("Keybindings.TogglePing.Hint"),
    editable: [],
    onDown: onKeyTogglePing,
  });
  game.keybindings.register(MODULE_ID, CONTROL_ACTIONS.toggleForcePing, {
    name: translationKey("Keybindings.ToggleForcePing.Name"),
    hint: translationKey("Keybindings.ToggleForcePing.Hint"),
    restricted: true,
    editable: [],
    onDown: onKeyToggleForcePing,
  });
  // A key released while the window is unfocused never reaches Foundry's keyup handler.
  globalThis.window?.addEventListener?.("blur", resetNoPull);
}

/**
 * Install the configured controls for the current user.
 * @param {object} [manager]
 * @returns {void}
 */
export function initializeControls(manager) {
  if (manager) pointerManager = manager;
  logger.debug("Pointer Initializing controls");
  const settings = mergeSettings(game.user.getFlag(MODULE_ID, FLAGS.settings)).controls;
  removeMouseListeners();
  controls = parseControls(settings);
  addMouseListeners();
  void syncKeybindings(settings);
}

/**
 * Read the key or mouse button represented by a keyboard event.
 * @param {KeyboardEvent} event
 * @returns {string}
 */
export function getKey(event) {
  const code = event.code ?? "";
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (code) return code;
  return event.key ?? "";
}

/**
 * Read the modifier name when the event pressed a modifier key itself.
 * @param {KeyboardEvent} event
 * @returns {string | null}
 */
export function getModifier(event) {
  return MODIFIER_CODES[event.code] ?? null;
}

/**
 * Translate a stored control string into its mouse or keybinding parts.
 * @param {string} value
 * @returns {{mouse: boolean, button: number | null, key: string | null, modifiers: string[]}}
 */
export function parseControl(value) {
  const parts = String(value ?? "")
    .split(" + ")
    .map((part) => part.trim())
    .filter(Boolean);
  const key = parts.pop() ?? "";
  const modifiers = [];
  for (const part of parts) {
    const modifier = MODIFIER_NAMES[part];
    if (modifier && !modifiers.includes(modifier)) modifiers.push(modifier);
  }
  if (/^(left|right) click$/i.test(key)) {
    return { mouse: true, button: /^left/i.test(key) ? 0 : 2, key: null, modifiers };
  }
  return { mouse: false, button: null, key: keyToCode(key), modifiers };
}

/**
 * Translate a stored control string into the bindings accepted by Foundry.
 * @param {string} value
 * @returns {Array<{key: string, modifiers: string[]}>}
 */
export function controlToBinding(value) {
  const control = parseControl(value);
  if (control.mouse || !control.key) return [];
  return [{ key: control.key, modifiers: control.modifiers }];
}

/**
 * Translate Foundry's bindings back into a stored control string.
 * @param {Array<{key: string, modifiers?: string[]}>} bindings
 * @returns {string | null}
 */
export function bindingToControl(bindings) {
  const binding = Array.isArray(bindings) ? bindings[0] : null;
  if (!binding?.key) return null;
  const modifiers = (binding.modifiers ?? []).map((modifier) => (modifier === "Control" ? "Ctrl" : modifier));
  return [...modifiers, codeToKey(binding.key)].join(" + ");
}

/**
 * Convert a displayed key into its KeyboardEvent#code value.
 * @param {string} key
 * @returns {string | null}
 */
function keyToCode(key) {
  if (!key) return null;
  if (/^[A-Za-z]$/.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  const protectedKeys = globalThis.foundry?.helpers?.interaction?.KeyboardManager?.PROTECTED_KEYS ?? [];
  if (protectedKeys.includes(key)) return null;
  return key;
}

/**
 * Convert a KeyboardEvent#code value into the displayed key.
 * @param {string} code
 * @returns {string}
 */
function codeToKey(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  return code;
}

/**
 * Translate the stored control strings into the active control state.
 * @param {object} settings
 * @returns {object}
 */
function parseControls(settings) {
  return {
    pointer: parseControl(settings.pointer?.key),
    ping: { ...parseControl(settings.ping?.key), pointerActive: settings.ping?.pointerActive !== false },
    force: game.user.isGM ? parseControl(settings.ping?.force) : null,
  };
}

/**
 * Mirror the stored controls into Foundry's keybindings.
 * @param {object} settings
 * @returns {Promise<void>}
 */
async function syncKeybindings(settings) {
  if (!game.keybindings?.get || !game.keybindings?.set) return;
  await applyKeybinding(CONTROL_ACTIONS.pointer, settings.pointer?.key);
  await applyKeybinding(CONTROL_ACTIONS.ping, settings.ping?.key);
  if (game.user.isGM) await applyKeybinding(CONTROL_ACTIONS.forcePing, settings.ping?.force);
}

/**
 * Store one control as the Foundry keybinding of its action.
 * @param {string} action
 * @param {string} value
 * @returns {Promise<void>}
 */
async function applyKeybinding(action, value) {
  let current;
  try {
    current = game.keybindings.get(MODULE_ID, action);
  } catch (error) {
    logger.debug(`Pointer keybinding ${action} is not registered`, error);
    return;
  }
  const bindings = controlToBinding(value);
  if (sameBindings(current, bindings)) return;
  try {
    await game.keybindings.set(MODULE_ID, action, bindings);
  } catch (error) {
    logger.warn(`Pointer could not store the ${action} keybinding`, error);
  }
}

/**
 * Compare two binding lists by key and modifiers.
 * @param {Array<{key: string, modifiers?: string[]}>} left
 * @param {Array<{key: string, modifiers?: string[]}>} right
 * @returns {boolean}
 */
function sameBindings(left, right) {
  const normalize = (bindings) =>
    (bindings ?? []).map((binding) => `${binding.key}|${[...(binding.modifiers ?? [])].sort().join(",")}`);
  const a = normalize(left);
  const b = normalize(right);
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Copy a binding changed in Configure Controls back into the user's stored controls.
 * @param {string} key
 * @returns {void}
 */
export function onClientSettingChanged(key) {
  if (key !== "core.keybindings" || !game.keybindings?.get) return;
  const stored = mergeSettings(game.user.getFlag(MODULE_ID, FLAGS.settings));
  const controlsData = stored.controls;
  let changed = false;
  /**
   * Read one action's binding and keep the stored control when it has no keyboard binding.
   * @param {string} action
   * @param {string} current
   * @returns {string}
   */
  const update = (action, current) => {
    let bindings;
    try {
      bindings = game.keybindings.get(MODULE_ID, action);
    } catch (error) {
      logger.debug(`Pointer keybinding ${action} is not registered`, error);
      return current;
    }
    const next = bindingToControl(bindings);
    if (next === null || next === current) return current;
    changed = true;
    return next;
  };
  const pointer = update(CONTROL_ACTIONS.pointer, controlsData.pointer?.key);
  const ping = update(CONTROL_ACTIONS.ping, controlsData.ping?.key);
  const force = game.user.isGM ? update(CONTROL_ACTIONS.forcePing, controlsData.ping?.force) : controlsData.ping?.force;
  if (!changed) return;
  const settings = foundry.utils.mergeObject(stored, {
    controls: { pointer: { key: pointer }, ping: { key: ping, force } },
  });
  void game.user.setFlag(MODULE_ID, FLAGS.settings, settings);
}

/**
 * Whether the local user may place pings on the canvas.
 * @returns {boolean}
 */
function canPing() {
  if (!pointerManager || !isFeatureEnabled(FEATURES.ping)) return false;
  return game.user.hasPermission ? game.user.hasPermission("PING_CANVAS") : true;
}

/**
 * Whether a ping is allowed with the current pointer state.
 * @returns {boolean}
 */
function pingAllowed() {
  return !(controls?.ping.pointerActive && !pointerActive);
}

/**
 * Show the local pointer and start reporting its position.
 * @returns {void}
 */
function startPointer() {
  if (pointerActive || !pointerManager || !isFeatureEnabled(FEATURES.pointer)) return;
  pointerActive = true;
  pointerManager.start();
}

/**
 * Hide the local pointer and notify the other clients.
 * @returns {void}
 */
function stopPointer() {
  if (!pointerActive) return;
  pointerActive = false;
  pointerManager?.stop();
}

/**
 * Place a ping with the local manager.
 * @param {{force?: boolean, pull?: boolean}} [options]
 * @returns {void}
 */
function placePing(options) {
  if (!canPing()) return;
  if (options?.force && !isFeatureEnabled(FEATURES.forcePing)) return;
  pointerManager.ping(options);
}

/**
 * Start the pointer from its keybinding.
 * @returns {boolean}
 */
function onKeyPointerDown() {
  if (pointerActive || !pointerManager || !isFeatureEnabled(FEATURES.pointer)) return false;
  startPointer();
  return true;
}

/**
 * Stop the pointer from its keybinding.
 * @returns {boolean}
 */
function onKeyPointerUp() {
  if (!pointerActive) return false;
  stopPointer();
  return true;
}

/**
 * Place a ping from its keybinding.
 * @returns {boolean}
 */
function onKeyPing() {
  if (!pingAllowed() || !canPing()) return false;
  placePing();
  return true;
}

/**
 * Place a force ping from its keybinding.
 * @returns {boolean}
 */
function onKeyForcePing() {
  if (!pingAllowed() || !canPing() || !isFeatureEnabled(FEATURES.forcePing)) return false;
  placePing({ force: true, pull: !suppressPull });
  return true;
}

/**
 * Keep the camera still for the force pings placed while the key is held.
 * @returns {boolean}
 */
function onKeyNoPullDown() {
  suppressPull = true;
  return true;
}

/**
 * Restore the camera pull of force pings when the key is released.
 * @returns {boolean}
 */
function onKeyNoPullUp() {
  if (!suppressPull) return false;
  suppressPull = false;
  return true;
}

/**
 * Clear the held no-pull state when the window loses focus before the key is released.
 * @returns {void}
 */
function resetNoPull() {
  suppressPull = false;
}

/**
 * Toggle a feature of the local user from its keybinding.
 * @param {string} feature - Feature to toggle.
 * @returns {boolean} Whether the keybinding was handled.
 */
function toggleFeatureFromKey(feature) {
  if (!isFeatureSettingEnabled(feature)) return false;
  toggleFeatureDisabled(game.user?.id, feature).catch((error) => reportError("Toggle feature", error));
  return true;
}

/**
 * Toggle the pointer feature of the local user from its keybinding.
 * @returns {boolean}
 */
function onKeyTogglePointer() {
  return toggleFeatureFromKey(FEATURES.pointer);
}

/**
 * Toggle the ping feature of the local user from its keybinding.
 * @returns {boolean}
 */
function onKeyTogglePing() {
  return toggleFeatureFromKey(FEATURES.ping);
}

/**
 * Toggle the force ping feature of the local user from its keybinding.
 * @returns {boolean}
 */
function onKeyToggleForcePing() {
  return toggleFeatureFromKey(FEATURES.forcePing);
}

/**
 * Check whether a mouse event matches a stored mouse control.
 * @param {MouseEvent} event
 * @param {object} control
 * @returns {boolean}
 */
function matchesMouse(event, control) {
  if (!control?.mouse) return false;
  if (event.target !== document.body && event.target !== canvas.app?.view) return false;
  if (event.button !== control.button) return false;
  const modifiers = { Control: event.ctrlKey || event.metaKey, Shift: event.shiftKey, Alt: event.altKey };
  for (const [name, active] of Object.entries(modifiers)) {
    if (control.modifiers.includes(name) !== active) return false;
  }
  event.preventDefault();
  event.stopPropagation();
  return true;
}

/**
 * Start the pointer from its mouse control.
 * @param {MouseEvent} event
 * @returns {void}
 */
function onMousePointerDown(event) {
  if (pointerActive || !isFeatureEnabled(FEATURES.pointer)) return;
  if (!matchesMouse(event, controls?.pointer)) return;
  startPointer();
}

/**
 * Stop the pointer when its mouse control is released.
 * @param {MouseEvent} event
 * @returns {void}
 */
function onMousePointerUp(event) {
  if (!pointerActive || !controls?.pointer?.mouse) return;
  if (event.button !== controls.pointer.button) return;
  stopPointer();
}

/**
 * Place a ping from its mouse control.
 * @param {MouseEvent} event
 * @returns {void}
 */
function onMousePing(event) {
  if (!pingAllowed() || !isFeatureEnabled(FEATURES.ping)) return;
  if (!matchesMouse(event, controls?.ping)) return;
  placePing();
}

/**
 * Place a force ping from its mouse control.
 * @param {MouseEvent} event
 * @returns {void}
 */
function onMouseForcePing(event) {
  if (!pingAllowed() || !isFeatureEnabled(FEATURES.forcePing)) return;
  if (!matchesMouse(event, controls?.force)) return;
  placePing({ force: true, pull: !suppressPull });
}

/**
 * Remove the mouse listeners installed for the previous control configuration.
 * @returns {void}
 */
function removeMouseListeners() {
  if (!controls) return;
  if (controls.pointer?.mouse) {
    window.removeEventListener("mousedown", onMousePointerDown);
    window.removeEventListener("mouseup", onMousePointerUp);
  }
  if (controls.ping?.mouse) window.removeEventListener("mousedown", onMousePing);
  if (controls.force?.mouse) window.removeEventListener("mousedown", onMouseForcePing);
}

/**
 * Install the mouse listeners for the current control configuration.
 * @returns {void}
 */
function addMouseListeners() {
  if (controls.pointer?.mouse) {
    window.addEventListener("mousedown", onMousePointerDown);
    window.addEventListener("mouseup", onMousePointerUp);
  }
  if (controls.ping?.mouse) window.addEventListener("mousedown", onMousePing);
  if (controls.force?.mouse) window.addEventListener("mousedown", onMouseForcePing);
}
