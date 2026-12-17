/**
 * Expose the client API and track its initialization.
 * @module
 */

/** @import { LifecycleStatus, ModuleStatus, SettingsView } from "./types.js" */

import { getModuleVersion, MODULE_ID, MODULE_TITLE } from "./constants.js";
import { setCursorHidden, toggleCursorHidden } from "./cursor-visibility.js";
import { setFeatureDisabled, toggleFeatureDisabled } from "./feature-toggles.js";
import { moduleSocket } from "./socket/module-socket.js";

/**
 * Expose module readiness, configuration and the query service.
 */
export class ModuleApi {
  #status = "initializing";
  #error = null;
  #whenReady;
  #resolveReady;
  #rejectReady;
  #opening = null;
  #openApplication;
  #socket;

  /**
   * Create the lifecycle controller and its readiness promise.
   * @param {{openApplication?: () => Promise<SettingsView>, socket?: typeof moduleSocket}} [options]
   */
  constructor({ openApplication = openModuleSettings, socket = moduleSocket } = {}) {
    this.#openApplication = openApplication;
    this.#socket = socket;
    this.#whenReady = new Promise((resolve, reject) => {
      this.#resolveReady = resolve;
      this.#rejectReady = reject;
    });
    // Startup reports failures even when no external consumer is waiting yet.
    void this.#whenReady.catch(() => {});
  }

  /**
   * Foundry package identifier.
   * @returns {string}
   */
  get id() {
    return MODULE_ID;
  }

  /**
   * Display title of the installed module.
   * @returns {string}
   */
  get title() {
    return MODULE_TITLE;
  }

  /**
   * Installed manifest version.
   * @returns {string}
   */
  get version() {
    return getModuleVersion();
  }

  /**
   * Whether initialization completed successfully.
   * @returns {boolean}
   */
  get ready() {
    return this.#status === "ready";
  }

  /**
   * Current lifecycle state.
   * @returns {LifecycleStatus}
   */
  get status() {
    return this.#status;
  }

  /**
   * Startup error recorded when initialization failed.
   * @returns {Error | null}
   */
  get error() {
    return this.#error;
  }

  /**
   * Wait for this API instance, or reject with its startup error.
   * @returns {Promise<this>}
   */
  get whenReady() {
    return this.#whenReady;
  }

  /**
   * The shared native Foundry query service.
   * @returns {typeof moduleSocket}
   */
  get socket() {
    return this.#socket;
  }

  /**
   * Read serializable diagnostics for this client.
   * @returns {ModuleStatus}
   */
  getStatus() {
    return {
      id: this.id,
      title: this.title,
      version: this.version,
      ready: this.ready,
      status: this.status,
      socketActive: this.#socket?.active ?? false,
      socketProvider: this.#socket?.active ? this.#socket.provider : null,
    };
  }

  /**
   * Render the client settings window, sharing any pending render.
   * @returns {Promise<SettingsView>}
   */
  async open() {
    await this.#whenReady;
    this.#opening ??= Promise.resolve().then(this.#openApplication);
    const operation = this.#opening;
    try {
      return await operation;
    } finally {
      if (this.#opening === operation) this.#opening = null;
    }
  }

  /**
   * Render the client settings window, sharing any pending render.
   * @returns {Promise<SettingsView>}
   */
  openSettings() {
    return this.open();
  }

  /**
   * Hide the cursor and ruler of a user from the other clients. Every user hides their own cursor;
   * the game master may hide the cursor of any user.
   * @param {string} [userId] - User whose cursor to hide; the current user by default.
   * @returns {Promise<boolean>} Whether the cursor is hidden after the call.
   */
  hideCursor(userId = game.user?.id) {
    return setCursorHidden(userId, true);
  }

  /**
   * Show the cursor and ruler of a user to the other clients again. Every user shows their own
   * cursor; the game master may show the cursor of any user.
   * @param {string} [userId] - User whose cursor to show; the current user by default.
   * @returns {Promise<boolean>} Whether the cursor is hidden after the call.
   */
  showCursor(userId = game.user?.id) {
    return setCursorHidden(userId, false);
  }

  /**
   * Toggle the cursor and ruler visibility of a user. Every user toggles their own cursor; the game
   * master may toggle the cursor of any user.
   * @param {string} [userId] - User whose cursor to toggle; the current user by default.
   * @returns {Promise<boolean>} Whether the cursor is hidden after the call.
   */
  toggleCursor(userId = game.user?.id) {
    return toggleCursorHidden(userId);
  }

  /**
   * Disable a feature for a user. Every user disables their own features; the game master may
   * disable the features of any user.
   * @param {"pointer" | "ping" | "forcePing"} feature - Feature to disable.
   * @param {string} [userId] - User whose feature to disable; the current user by default.
   * @returns {Promise<boolean>} Whether the feature is disabled after the call.
   */
  disableFeature(feature, userId = game.user?.id) {
    return setFeatureDisabled(userId, feature, true);
  }

  /**
   * Enable a feature for a user again. Every user enables their own features; the game master may
   * enable the features of any user.
   * @param {"pointer" | "ping" | "forcePing"} feature - Feature to enable.
   * @param {string} [userId] - User whose feature to enable; the current user by default.
   * @returns {Promise<boolean>} Whether the feature is disabled after the call.
   */
  enableFeature(feature, userId = game.user?.id) {
    return setFeatureDisabled(userId, feature, false);
  }

  /**
   * Toggle a feature of a user. Every user toggles their own features; the game master may toggle
   * the features of any user.
   * @param {"pointer" | "ping" | "forcePing"} feature - Feature to toggle.
   * @param {string} [userId] - User whose feature to toggle; the current user by default.
   * @returns {Promise<boolean>} Whether the feature is disabled after the call.
   */
  toggleFeature(feature, userId = game.user?.id) {
    return toggleFeatureDisabled(userId, feature);
  }

  /**
   * Resolve the readiness promise after initialization completes.
   * @internal
   * @returns {void}
   */
  _markReady() {
    if (this.#status !== "initializing") return;
    this.#status = "ready";
    this.#resolveReady(this);
  }

  /**
   * Reject readiness and retain the startup failure.
   * @internal
   * @param {unknown} error
   * @returns {void}
   */
  _failInitialization(error) {
    if (this.#status !== "initializing") return;
    this.#error = error instanceof Error ? error : new Error(String(error));
    this.#status = "failed";
    this.#rejectReady(this.#error);
  }
}

let settingsApplication;

/**
 * Create or reuse the module settings application.
 * @returns {Promise<SettingsView>}
 */
async function openModuleSettings() {
  if (!settingsApplication) {
    const { ModuleSettingsApplication } = await import("./applications/module-settings.js");
    settingsApplication = new ModuleSettingsApplication();
  }
  await settingsApplication.render({ force: true });
  return settingsApplication;
}

/** Shared API registered on the installed Foundry module. */
export const moduleApi = new ModuleApi();
/**
 * Complete the shared API's startup.
 * @returns {void}
 */
export const markModuleReady = () => moduleApi._markReady();
/**
 * Record a failure in the shared API.
 * @param {unknown} error
 * @returns {void}
 */
export const failModuleInitialization = (error) => moduleApi._failInitialization(error);
