/**
 * Add the game master tools to Foundry's context menus.
 * @module
 */

import { MODULE_ID, translationKey } from "./constants.js";
import { canToggleCursor, isCursorHidden, setCursorHidden } from "./cursor-visibility.js";
import {
  canToggleFeature,
  FEATURE_LIST,
  FEATURE_META,
  isFeatureEnabled,
  isFeatureSettingEnabled,
  setFeatureDisabled,
} from "./feature-toggles.js";
import { goToPlayer } from "./go-to-player.js";
import { logger, reportError } from "./logger.js";
import { openPullPlayers } from "./pull-players.js";
import {
  isGoToPlayerEnabled,
  isHideCursorEnabled,
  isPullPlayersEnabled,
  isWhereIsMyTokenEnabled,
  SETTING_KEYS,
} from "./settings.js";
import { whereIsMyToken } from "./where-is-my-token.js";

/**
 * Read the user of a Players list entry.
 * @param {HTMLElement} target - Entry the context menu was opened for.
 * @returns {object | undefined}
 */
function userFromTarget(target) {
  return game.users?.get?.(target.dataset.userId);
}

/**
 * Whether the cursor visibility entries apply to a Players list entry.
 * Every user hides their own cursor; the game master may hide the cursor of any user.
 * @param {HTMLElement} target - Entry the context menu was opened for.
 * @returns {boolean}
 */
function canToggleCursorEntry(target) {
  const userId = target.dataset.userId;
  return isHideCursorEnabled() && canToggleCursor(userId) && Boolean(game.users?.get?.(userId));
}

/**
 * Whether the feature entries apply to a Players list entry.
 * @param {HTMLElement} target - Entry the context menu was opened for.
 * @param {string} feature - Feature of the entries.
 * @returns {boolean}
 */
function canToggleFeatureEntry(target, feature) {
  return isFeatureSettingEnabled(feature) && canToggleFeature(target.dataset.userId, feature);
}

/**
 * Create a chooser entry with the initial destination supplied by the menu that opened it.
 * @param {(target: HTMLElement) => string | undefined} getSceneId
 * @returns {object}
 */
function pullPlayersOption(getSceneId) {
  return {
    label: translationKey("ContextMenu.PullPlayers"),
    icon: "fa-solid fa-diamond-turn-right",
    visible: (target) => game.user.isGM && isPullPlayersEnabled() && Boolean(getSceneId(target)),
    onClick: (_event, target) =>
      openPullPlayers(getSceneId(target), target.dataset.userId).catch((error) => reportError("Pull players", error)),
  };
}

/**
 * Add the "Go To Player", "Where Is My Token", cursor visibility and feature entries to the Players
 * list context menu.
 * @param {unknown} _application - Application that owns the context menu.
 * @param {object[]} options - Mutable context menu entries.
 * @returns {void}
 */
function addPlayerOptions(_application, options) {
  function add(entry) {
    options.push({
      ...entry,
      visible: (target) => game.settings.get(MODULE_ID, SETTING_KEYS.showPlayerContextActions) && entry.visible(target),
    });
  }

  add({
    label: translationKey("ContextMenu.GoToPlayer"),
    icon: "fa-solid fa-street-view",
    // Foundry builds the menu entries once, so the setting is read whenever the menu opens.
    visible: (target) => game.user.isGM && isGoToPlayerEnabled() && Boolean(target.dataset.userId),
    onClick: (_event, target) => {
      goToPlayer(target.dataset.userId).catch((error) => reportError("Go to player", error));
    },
  });
  add(pullPlayersOption(() => canvas.scene?.id ?? game.scenes.active?.id ?? game.scenes.contents?.[0]?.id));
  add({
    label: translationKey("ContextMenu.WhereIsMyToken"),
    icon: "fa-solid fa-search-location",
    // Every user finds their own tokens, so the entry is limited to their own Players list entry.
    visible: (target) => isWhereIsMyTokenEnabled() && target.dataset.userId === game.user.id,
    onClick: () => {
      whereIsMyToken().catch((error) => reportError("Where is my token", error));
    },
  });
  add({
    label: translationKey("ContextMenu.HideCursor"),
    icon: "fa-solid fa-eye-slash",
    classes: "pointer-action-disable",
    visible: (target) => canToggleCursorEntry(target) && !isCursorHidden(game.users?.get?.(target.dataset.userId)),
    onClick: (_event, target) => {
      setCursorHidden(target.dataset.userId, true).catch((error) => reportError("Toggle cursor", error));
    },
  });
  add({
    label: translationKey("ContextMenu.ShowCursor"),
    icon: "fa-solid fa-eye",
    classes: "pointer-action-enable",
    visible: (target) => canToggleCursorEntry(target) && isCursorHidden(game.users?.get?.(target.dataset.userId)),
    onClick: (_event, target) => {
      setCursorHidden(target.dataset.userId, false).catch((error) => reportError("Toggle cursor", error));
    },
  });
  for (const feature of FEATURE_LIST) {
    const meta = FEATURE_META[feature];
    add({
      label: translationKey(`ContextMenu.Disable${meta.key}`),
      icon: `fa-solid ${meta.icon}`,
      classes: "pointer-action-disable",
      visible: (target) => canToggleFeatureEntry(target, feature) && isFeatureEnabled(feature, userFromTarget(target)),
      onClick: (_event, target) => {
        setFeatureDisabled(target.dataset.userId, feature, true).catch((error) => reportError("Toggle feature", error));
      },
    });
    add({
      label: translationKey(`ContextMenu.Enable${meta.key}`),
      icon: `fa-solid ${meta.icon}`,
      classes: "pointer-action-enable",
      visible: (target) => canToggleFeatureEntry(target, feature) && !isFeatureEnabled(feature, userFromTarget(target)),
      onClick: (_event, target) => {
        setFeatureDisabled(target.dataset.userId, feature, false).catch((error) =>
          reportError("Toggle feature", error),
        );
      },
    });
  }
}

/**
 * Register context actions for the Players list, scene navigation and Scenes directory.
 * @returns {void}
 */
export function registerContextMenus() {
  Hooks.on("getUserContextOptions", addPlayerOptions);
  Hooks.on("getSceneContextOptions", (_application, options) => {
    options.push(pullPlayersOption((target) => target.dataset.sceneId ?? target.dataset.entryId));
  });
  logger.debug("Context menus registered");
}
