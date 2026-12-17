/**
 * Register services and settings at initialization.
 * @module
 */

import { moduleApi } from "../api.js";
import { registerContextMenus } from "../context-menus.js";
import { registerCursorVisibility } from "../cursor-visibility.js";
import { registerFeatureToggles } from "../feature-toggles.js";
import { HandlebarsHelpers } from "../handlebars-helpers.js";
import { registerKeybindings } from "../keybindings.js";
import { registerModuleApi } from "../module-registry.js";
import { registerPingStyle } from "../pixi/ping.js";
import { initializePointer } from "../pointer-manager.js";
import { registerSceneDrop } from "../scene-drop.js";
import { registerSettings } from "../settings.js";
import { registerSocketHandlers } from "../socket/handlers.js";

/**
 * Register the API, client settings, Handlebars helpers, query handlers, keybindings, cursor visibility,
 * feature toggles, pointer hooks, context menus and scene drag and drop.
 * @returns {void}
 */
export function onInit() {
  registerModuleApi(moduleApi);
  registerSettings();
  HandlebarsHelpers.register();
  registerSocketHandlers();
  registerKeybindings();
  registerCursorVisibility();
  registerFeatureToggles();
  registerPingStyle();
  initializePointer();
  registerContextMenus();
  registerSceneDrop();
}
