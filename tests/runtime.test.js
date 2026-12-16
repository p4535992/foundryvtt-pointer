/**
 * Exercise the module lifecycle, settings and public API.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";

const loadedTemplates = [];
const emitted = [];
const registered = [];
const menus = [];
const hookHandlers = new Map();
const queries = {};
const helpers = {};
const reads = [];
let debugValue = false;

const user = {
  id: "current-user",
  active: true,
  isGM: true,
  can: () => true,
  getFlag: () => undefined,
  setFlag: async () => {},
  unsetFlag: async () => {},
};
const users = new Map([[user.id, user]]);
const moduleRecord = {
  id: "pointer",
  version: "14.0.0",
  socket: true,
  toObject: () => ({ socket: true }),
  toJSON: () => ({ socket: true }),
};

globalThis.PIXI = { Container: class {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.Handlebars = { helpers, registerHelper: (values) => Object.assign(helpers, values) };
globalThis.CONFIG = { queries };
globalThis.foundry = {
  applications: {
    api: {
      ApplicationV2: class {
        async _prepareContext() {
          return {};
        }
        async render() {
          return this;
        }
      },
      HandlebarsApplicationMixin: (Base) => class extends Base {},
      DialogV2: class {},
    },
    handlebars: { loadTemplates: async (templates) => loadedTemplates.push(...templates) },
  },
  utils: {
    mergeObject: (target, ...sources) => Object.assign(target, ...sources),
    deepClone: (value) => structuredClone(value),
    duplicate: (value) => structuredClone(value),
  },
};
globalThis.game = {
  modules: new Map([[moduleRecord.id, moduleRecord]]),
  user,
  users,
  socket: { on() {}, emit() {} },
  i18n: { localize: (key) => key, format: (key) => key },
  settings: {
    register(namespace, key, options) {
      registered.push({ namespace, key, options });
    },
    registerMenu(namespace, key, options) {
      menus.push({ namespace, key, options });
    },
    get(namespace, key) {
      reads.push({ namespace, key });
      return debugValue;
    },
    async set(namespace, key, value) {
      if (key === "debug") debugValue = value;
      return value;
    },
  },
};
globalThis.canvas = { controls: { pointer: null } };
globalThis.Hooks = {
  on: (name, handler) => hookHandlers.set(name, handler),
  callAll: (...args) => emitted.push(args),
};

const { moduleApi } = await import("../src/scripts/api.js");
const { MODULE_ID, MODULE_PATH } = await import("../src/scripts/constants.js");
const { onInit } = await import("../src/scripts/hooks/init.js");
const { onSetup } = await import("../src/scripts/hooks/setup.js");
const { onReady } = await import("../src/scripts/hooks/ready.js");

test("init registers settings, the design studio, the API and the query handlers", () => {
  onInit();

  assert.equal(moduleRecord.api, moduleApi);
  assert.deepEqual(registered.map((entry) => entry.key).sort(), ["collection", "debug", "goToPlayer", "pullPlayers"]);
  assert.deepEqual(menus.map((entry) => entry.key).sort(), ["design-studio", "resetDefaults"]);
  assert.equal(typeof queries[`${MODULE_ID}.getStatus`], "function");
  assert.equal(typeof queries[`${MODULE_ID}.compat-getStatus`], "function");
  assert.equal(typeof helpers[`${MODULE_ID}-t`], "function");
  assert.equal(typeof hookHandlers.get("renderSettingsConfig"), "function");
  assert.equal(typeof hookHandlers.get("canvasReady"), "function");
  assert.equal(typeof hookHandlers.get("getUserContextOptions"), "function");
  assert.equal(typeof hookHandlers.get("getSceneContextOptions"), "function");
  assert.equal(moduleApi.ready, false);
  assert.equal(moduleRecord.socket, true);
});

test("setup reads the saved debug preference", () => {
  onSetup();
  assert.deepEqual(reads, [{ namespace: MODULE_ID, key: "debug" }]);
});

test("ready loads templates, exposes the socket service and resolves readiness", async () => {
  await onReady();

  assert.deepEqual(loadedTemplates, [
    `${MODULE_PATH}/templates/module-settings.hbs`,
    `${MODULE_PATH}/templates/pointer-settings.hbs`,
    `${MODULE_PATH}/templates/designer.hbs`,
    `${MODULE_PATH}/templates/pull-players.hbs`,
  ]);
  assert.equal(moduleRecord.socket, moduleApi.socket);
  assert.equal(moduleRecord.socket.active, true);
  assert.equal(await moduleApi.whenReady, moduleApi);
  assert.equal(moduleRecord.toObject(true).socket, true);
  assert.deepEqual(emitted, [[`${MODULE_ID}.ready`, moduleApi]]);
  assert.equal(typeof hookHandlers.get("updateUser"), "function");

  const status = await queries[`${MODULE_ID}.getStatus`]({}, { user });
  assert.deepEqual(status, {
    id: MODULE_ID,
    title: "PnP - Pointer and Pings!",
    version: "14.0.0",
    ready: true,
    status: "ready",
    socketActive: true,
    socketProvider: "foundry",
  });
});
