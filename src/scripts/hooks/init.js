/**
 * Register services and settings at initialization.
 * @module
 */

import { moduleApi } from "../api.js";
import { HandlebarsHelpers } from "../handlebars-helpers.js";
import { registerModuleApi } from "../module-registry.js";
import { initializePointer } from "../pointer-manager.js";
import { registerSettings } from "../settings.js";
import { registerSocketHandlers } from "../socket/handlers.js";

/**
 * Register the API, client settings, Handlebars helpers, query handlers and pointer hooks.
 * @returns {void}
 */
export function onInit() {
  registerModuleApi(moduleApi);
  registerSettings();
  HandlebarsHelpers.register();
  registerSocketHandlers();
  initializePointer();
}
