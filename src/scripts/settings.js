/**
 * Manage client diagnostics, pointer designs and configuration.
 * @module
 */

import { PointerSettingsMenu } from "./applications/pointer-settings.js";
import { MODULE_ID, translationKey } from "./constants.js";
import { FEATURES, refreshFeatureToggles } from "./feature-toggles.js";
import { configureLogging, logger } from "./logger.js";
import { DEFAULT_COLLECTION } from "./pointer-defaults.js";
import { registerResetMenu } from "./settings-reset.js";

/** Module-scoped settings keys. */
export const SETTING_KEYS = Object.freeze({
  debug: "debug",
  pingPull: "pingPull",
  showPlayerContextActions: "showPlayerContextActions",
  collection: "collection",
  goToPlayer: "goToPlayer",
  pullPlayers: "pullPlayers",
  whereIsMyToken: "whereIsMyToken",
  hideCursor: "hideCursor",
  pointer: FEATURES.pointer,
  ping: FEATURES.ping,
  forcePing: FEATURES.forcePing,
});

/**
 * Read the issue tracker from the installed module's manifest.
 * @returns {string | null}
 */
export function getIssueTrackerUrl() {
  const url = URL.parse(game.modules.get(MODULE_ID)?.bugs ?? "");
  return url?.protocol === "https:" || url?.protocol === "http:" ? url.href : null;
}

/**
 * Add a read-only link beside this module's registered settings.
 * @param {unknown} _app
 * @param {HTMLElement} element
 * @returns {void}
 */
function addIssueTrackerLink(_app, element) {
  const settings =
    element.querySelector(`[name="${MODULE_ID}.${SETTING_KEYS.debug}"]`)?.closest(".form-group")?.parentElement ??
    element.querySelector(`.tab[data-tab="${MODULE_ID}"]`);
  if (!settings || settings.querySelector(`[id="${MODULE_ID}-issue-tracker"]`)) return;

  const href = getIssueTrackerUrl();
  if (!href) return;

  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = game.i18n.localize(translationKey("Settings.ReportIssue"));

  const row = document.createElement("div");
  row.id = `${MODULE_ID}-issue-tracker`;
  row.className = "form-group";
  row.append(link);
  settings.append(row);
}

/**
 * Register the world design collection, the design studio and the client debug setting.
 * @returns {void}
 */
export function registerSettings() {
  game.settings.register(MODULE_ID, SETTING_KEYS.collection, {
    name: translationKey("Settings.Collection.Name"),
    hint: translationKey("Settings.Collection.Hint"),
    config: false,
    restricted: false,
    scope: "world",
    type: Object,
    default: DEFAULT_COLLECTION,
    onChange: () => canvas.controls?.pointer?.updateAll(),
  });

  game.settings.registerMenu(MODULE_ID, "design-studio", {
    name: translationKey("Settings.Name"),
    label: translationKey("Settings.Button"),
    icon: "fas fa-paint-roller",
    type: PointerSettingsMenu,
    restricted: false,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.debug, {
    name: translationKey("Settings.Debug.Name"),
    hint: translationKey("Settings.Debug.Hint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    /**
     * Update the client logger after a settings change.
     * @param {boolean} debug
     * @returns {void}
     */
    onChange: (debug) => configureLogging({ debug }),
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.pingPull, {
    name: translationKey("Settings.PingPull.Name"),
    hint: translationKey("Settings.PingPull.Hint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.showPlayerContextActions, {
    name: translationKey("Settings.ShowPlayerContextActions.Name"),
    hint: translationKey("Settings.ShowPlayerContextActions.Hint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.goToPlayer, {
    name: translationKey("Settings.GoToPlayer.Name"),
    hint: translationKey("Settings.GoToPlayer.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.pullPlayers, {
    name: translationKey("Settings.PullPlayers.Name"),
    hint: translationKey("Settings.PullPlayers.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.whereIsMyToken, {
    name: translationKey("Settings.WhereIsMyToken.Name"),
    hint: translationKey("Settings.WhereIsMyToken.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.hideCursor, {
    name: translationKey("Settings.HideCursor.Name"),
    hint: translationKey("Settings.HideCursor.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    /**
     * Clear the cursors of the hidden users after the feature is switched on or off.
     * @returns {void}
     */
    onChange: () => {
      void import("./cursor-visibility.js")
        .then(({ refreshCursorVisibility }) => refreshCursorVisibility())
        .catch((error) => logger.warn("Pointer could not refresh the hidden cursors", error));
    },
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.pointer, {
    name: translationKey("Settings.Pointer.Name"),
    hint: translationKey("Settings.Pointer.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refreshFeatureToggles,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.ping, {
    name: translationKey("Settings.Ping.Name"),
    hint: translationKey("Settings.Ping.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refreshFeatureToggles,
  });

  game.settings.register(MODULE_ID, SETTING_KEYS.forcePing, {
    name: translationKey("Settings.ForcePing.Name"),
    hint: translationKey("Settings.ForcePing.Hint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refreshFeatureToggles,
  });

  registerResetMenu();
  Hooks.on("renderSettingsConfig", addIssueTrackerLink);
}

/**
 * Apply the saved logging preference during setup.
 * @returns {void}
 */
export function initializeSettings() {
  // Stored settings become readable during setup, after registration in init.
  configureLogging({ debug: game.settings.get(MODULE_ID, SETTING_KEYS.debug) });
}

/**
 * Read this client's debug setting.
 * @returns {boolean}
 */
export function getDebugEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.debug);
}

/**
 * Persist the client's debug preference.
 * @param {boolean} enabled
 * @returns {Promise<boolean>}
 */
export async function setDebugEnabled(enabled) {
  if (typeof enabled !== "boolean") throw new TypeError("The debug setting must be a boolean.");
  return game.settings.set(MODULE_ID, SETTING_KEYS.debug, enabled);
}

/**
 * Read whether a force ping may move this client's camera.
 * @returns {boolean}
 */
export function isPingPullEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.pingPull);
}

/**
 * Read whether the game master's "Go To Player" action is enabled.
 * @returns {boolean}
 */
export function isGoToPlayerEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.goToPlayer);
}

/**
 * Read whether the game master's "Pull Players to Scene" action is enabled.
 * @returns {boolean}
 */
export function isPullPlayersEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.pullPlayers);
}

/**
 * Read whether the "Where Is My Token" action is enabled.
 * @returns {boolean}
 */
export function isWhereIsMyTokenEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.whereIsMyToken);
}

/**
 * Read whether users may hide their cursor and ruler from the other clients.
 * @returns {boolean}
 */
export function isHideCursorEnabled() {
  return game.settings.get(MODULE_ID, SETTING_KEYS.hideCursor);
}
