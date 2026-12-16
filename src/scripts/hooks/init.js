/**
 * Register services and settings at initialization.
 * @module
 */

import { moduleApi } from "../api.js";
import { registerContextMenus } from "../context-menus.js";
import { HandlebarsHelpers } from "../handlebars-helpers.js";
import { registerModuleApi } from "../module-registry.js";
import { initializePointer } from "../pointer-manager.js";
import { registerSettings } from "../settings.js";
import { registerSocketHandlers } from "../socket/handlers.js";

/**
 * Register the API, client settings, Handlebars helpers, query handlers, pointer hooks and context menus.
 * @returns {void}
 */
export function onInit() {
  registerModuleApi(moduleApi);
  registerSettings();
  HandlebarsHelpers.register();
  registerSocketHandlers();
  initializePointer();
  registerContextMenus();
}
