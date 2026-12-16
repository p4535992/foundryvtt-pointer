/**
 * Activate the query service, the pointer controls and the ready hook.
 * @module
 */

import { markModuleReady, moduleApi } from "../api.js";
import { MODULE_ID, MODULE_PATH } from "../constants.js";
import { registerModuleSocket } from "../module-registry.js";
import { activatePointer } from "../pointer-manager.js";
import { moduleSocket } from "../socket/module-socket.js";

/**
 * Activate services, install the pointer controls and announce API readiness.
 * @returns {Promise<void>}
 */
export async function onReady() {
  await foundry.applications.handlebars.loadTemplates([
    `${MODULE_PATH}/templates/module-settings.hbs`,
    `${MODULE_PATH}/templates/pointer-settings.hbs`,
    `${MODULE_PATH}/templates/designer.hbs`,
    `${MODULE_PATH}/templates/pull-players.hbs`,
  ]);
  moduleSocket.activate();
  try {
    registerModuleSocket(moduleSocket);
  } catch (error) {
    moduleSocket.deactivate();
    throw error;
  }
  activatePointer();
  markModuleReady();
  Hooks.callAll(`${MODULE_ID}.ready`, moduleApi);
}
