/**
 * Add the game master tools to Foundry's context menus.
 * @module
 */

import { translationKey } from "./constants.js";
import { goToPlayer } from "./go-to-player.js";
import { logger, reportError } from "./logger.js";
import { openPullPlayers } from "./pull-players.js";
import { isGoToPlayerEnabled, isPullPlayersEnabled, isWhereIsMyTokenEnabled } from "./settings.js";
import { whereIsMyToken } from "./where-is-my-token.js";

/**
 * Read the scene identifier of a scene navigation or scene directory entry.
 * @param {HTMLElement} target - Entry the context menu was opened for.
 * @returns {string | null}
 */
function sceneIdFrom(target) {
  return target.dataset.sceneId ?? target.dataset.entryId ?? null;
}

/**
 * Add the "Go To Player" and "Where Is My Token" entries to the Players list context menu.
 * @param {unknown} _application - Application that owns the context menu.
 * @param {object[]} options - Mutable context menu entries.
 * @returns {void}
 */
function addPlayerOptions(_application, options) {
  options.push({
    label: translationKey("ContextMenu.GoToPlayer"),
    icon: "fa-solid fa-street-view",
    // Foundry builds the menu entries once, so the setting is read whenever the menu opens.
    visible: (target) => game.user.isGM && isGoToPlayerEnabled() && Boolean(target.dataset.userId),
    onClick: (_event, target) => {
      goToPlayer(target.dataset.userId).catch((error) => reportError("Go to player", error));
    },
  });
  options.push({
    label: translationKey("ContextMenu.WhereIsMyToken"),
    icon: "fa-solid fa-search-location",
    // Every user finds their own tokens, so the entry is limited to their own Players list entry.
    visible: (target) => isWhereIsMyTokenEnabled() && target.dataset.userId === game.user.id,
    onClick: () => {
      whereIsMyToken().catch((error) => reportError("Where is my token", error));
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
  Hooks.on("getUserContextOptions", addPlayerOptions);
  Hooks.on("getSceneContextOptions", addPullPlayersOption);
  logger.debug("Context menus registered");
}
