/**
 * Add the game master tools to Foundry's context menus.
 * @module
 */

import { translationKey } from "./constants.js";
import { goToPlayer } from "./go-to-player.js";
import { logger, reportError } from "./logger.js";
import { openPullPlayers } from "./pull-players.js";
import { isGoToPlayerEnabled, isPullPlayersEnabled } from "./settings.js";

/**
 * Read the scene identifier of a scene navigation or scene directory entry.
 * @param {HTMLElement} target - Entry the context menu was opened for.
 * @returns {string | null}
 */
function sceneIdFrom(target) {
  return target.dataset.sceneId ?? target.dataset.entryId ?? null;
}

/**
 * Add the "Go To Player" entry to the Players list context menu.
 * @param {unknown} _application - Application that owns the context menu.
 * @param {object[]} options - Mutable context menu entries.
 * @returns {void}
 */
function addGoToPlayerOption(_application, options) {
  options.push({
    label: translationKey("ContextMenu.GoToPlayer"),
    icon: "fa-solid fa-street-view",
    // Foundry builds the menu entries once, so the setting is read whenever the menu opens.
    visible: (target) => game.user.isGM && isGoToPlayerEnabled() && Boolean(target.dataset.userId),
    onClick: (_event, target) => {
      goToPlayer(target.dataset.userId).catch((error) => reportError("Go to player", error));
    },
  });
}

/**
 * Add the "Pull Players to Scene" entry to the scene context menus.
 * @param {unknown} _application - Application that owns the context menu.
 * @param {object[]} options - Mutable context menu entries.
 * @returns {void}
 */
function addPullPlayersOption(_application, options) {
  options.push({
    label: translationKey("ContextMenu.PullPlayers"),
    icon: "fa-solid fa-diamond-turn-right",
    // Foundry builds the menu entries once, so the setting is read whenever the menu opens.
    visible: (target) => game.user.isGM && isPullPlayersEnabled() && Boolean(sceneIdFrom(target)),
    onClick: (_event, target) => {
      const sceneId = sceneIdFrom(target);
      if (sceneId) openPullPlayers(sceneId).catch((error) => reportError("Pull players", error));
    },
  });
}

/**
 * Register the context menu entries for the Players list and for scenes.
 * @returns {void}
 */
export function registerContextMenus() {
  Hooks.on("getUserContextOptions", addGoToPlayerOption);
  Hooks.on("getSceneContextOptions", addPullPlayersOption);
  logger.debug("Context menus registered");
}
