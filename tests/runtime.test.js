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
const socketEmits = [];
const volatileEmits = [];
const panCalls = [];
const animatePanCalls = [];
const notifications = [];
const settingValues = new Map();
const keybindingActions = new Map();
const keybindingStored = new Map();
const keybindingWrites = [];
const pingCalls = [];
const activityBroadcasts = [];
const cursorUpdates = [];
const rulerUpdates = [];
const userFlags = new Map();
const cursors = new Map();
let debugValue = false;

/**
 * Read one stored user flag of the user doubles.
 * @param {string} userId
 * @param {string} moduleId
 * @param {string} key
 * @returns {unknown}
 */
function readFlag(userId, moduleId, key) {
  return userFlags.get(`${userId}.${moduleId}.${key}`);
}

/**
 * Store one user flag of the user doubles.
 * @param {string} userId
 * @param {string} moduleId
 * @param {string} key
 * @param {unknown} value
 * @returns {unknown}
 */
function writeFlag(userId, moduleId, key, value) {
  userFlags.set(`${userId}.${moduleId}.${key}`, value);
  return value;
}

const user = {
  id: "current-user",
  active: true,
  isGM: true,
  isSelf: true,
  color: { css: "#ff0000" },
  can: () => true,
  hasPermission: () => true,
  getFlag: (moduleId, key) => readFlag(user.id, moduleId, key),
  setFlag: async (moduleId, key, value) => writeFlag(user.id, moduleId, key, value),
  unsetFlag: async (moduleId, key) => {
    userFlags.delete(`${user.id}.${moduleId}.${key}`);
  },
};
const remoteUser = {
  id: "remote-user",
  name: "Remote",
  active: true,
  isGM: false,
  isSelf: false,
  color: { css: "#00ff00" },
  hasPermission: () => true,
  getFlag: (moduleId, key) => readFlag(remoteUser.id, moduleId, key),
  setFlag: async (moduleId, key, value) => writeFlag(remoteUser.id, moduleId, key, value),
};
const users = new Map([[user.id, user]]);
const moduleRecord = {
  id: "pointer",
  version: "14.0.0",
  socket: true,
  toObject: () => ({ socket: true }),
  toJSON: () => ({ socket: true }),
};

/** Minimal PIXI container double for the canvas designs. */
class PixiContainer {
  constructor() {
    this.children = [];
    this.renderable = true;
    this.position = { x: 0, y: 0 };
    this.scale = { x: 1, y: 1 };
    this.rotation = 0;
    this.angle = 0;
  }
  addChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  destroy() {
    this.destroyed = true;
    const index = this.parent?.children.indexOf(this) ?? -1;
    if (index !== -1) this.parent.children.splice(index, 1);
  }
}

/** Minimal PIXI sprite double for the loaded design texture. */
class PixiSprite extends PixiContainer {
  constructor(texture) {
    super();
    this.texture = texture;
    this.pivot = { x: 0, y: 0 };
  }
}

/** Minimal PIXI point double. */
class PixiPoint {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
}

/** Scene collection double exposing the Collection filter used by the module. */
class SceneCollection extends Map {
  filter(predicate) {
    return [...this.values()].filter(predicate);
  }
}

/** Minimal DOM element double for the Players list and the scene entries. */
class FakeElement {
  /**
   * Create an element double.
   * @param {object} [dataset]
   * @param {string[]} [selectors]
   */
  constructor(dataset = {}, selectors = []) {
    this.dataset = { ...dataset };
    this.selectors = selectors;
    this.children = [];
    this.classes = new Set();
    this.listeners = new Map();
    this.attributes = new Map();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
      toggle: (name, force) => {
        const active = force ?? !this.classes.has(name);
        if (active) this.classes.add(name);
        else this.classes.delete(name);
        return active;
      },
    };
  }
  addEventListener(type, handler, capture = false) {
    const key = `${type}:${capture === true || capture?.capture === true ? "capture" : "bubble"}`;
    const handlers = this.listeners.get(key) ?? [];
    handlers.push(handler);
    this.listeners.set(key, handlers);
  }
  dispatch(type, event, capture = false) {
    for (const handler of this.listeners.get(`${type}:${capture ? "capture" : "bubble"}`) ?? []) handler(event);
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  append(...children) {
    for (const child of children) {
      child.parent = this;
      this.children.push(child);
    }
  }
  remove() {
    const index = this.parent?.children.indexOf(this) ?? -1;
    if (index !== -1) this.parent.children.splice(index, 1);
  }
  contains(node) {
    return node === this || this.children.some((child) => child.contains(node));
  }
  matches(selector) {
    const parts = selector.split(",").map((part) => part.trim());
    if (parts.some((part) => this.selectors.includes(part))) return true;
    return parts.some((part) => part.startsWith(".") && (this.className ?? "").split(" ").includes(part.slice(1)));
  }
  closest(selector) {
    if (this.matches(selector)) return this;
    return this.parent?.closest(selector) ?? null;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  querySelectorAll(selector) {
    const found = [];
    for (const child of this.children) {
      if (child.matches(selector)) found.push(child);
      found.push(...child.querySelectorAll(selector));
    }
    return found;
  }
}

globalThis.document = { createElement: () => new FakeElement() };
globalThis.PIXI = { Container: PixiContainer, Sprite: PixiSprite, Point: PixiPoint };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.Handlebars = { helpers, registerHelper: (values) => Object.assign(helpers, values) };
globalThis.CONFIG = { queries, Canvas: { pings: { styles: {} } } };
globalThis.ui = { notifications: { info: (message) => notifications.push(message) } };
globalThis.foundry = {
  applications: {
    ux: {
      ContextMenu: class {
        /** Render the native menu entries before module decorations. */
        async _onRenderEntries() {}
      },
    },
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
      DialogV2: class {
        static async input() {
          return {};
        }
      },
    },
    handlebars: { loadTemplates: async (templates) => loadedTemplates.push(...templates) },
  },
  canvas: {
    loadTexture: async () => ({
      baseTexture: { resource: { source: { tagName: "IMG" } } },
      height: 10,
      width: 10,
    }),
    containers: {
      Cursor: class {
        constructor() {
          this.visible = true;
        }
        /**
         * Mirror Foundry's visibility rule for a user cursor.
         * @param {object} cursorUser
         * @returns {void}
         */
        refreshVisibility(cursorUser) {
          this.visible = !cursorUser.isSelf && cursorUser.hasPermission("SHOW_CURSOR");
        }
      },
    },
    layers: {
      ControlsLayer: class {
        /**
         * Record the cursor Foundry would update.
         * @param {object} cursorUser
         * @param {{x: number, y: number} | null} position
         * @returns {void}
         */
        updateCursor(cursorUser, position) {
          cursorUpdates.push([cursorUser.id, position]);
        }
        /**
         * Record the ruler Foundry would update.
         * @param {object} rulerUser
         * @param {{path: object[], hidden: boolean} | null} data
         * @returns {Promise<void>}
         */
        async updateRuler(rulerUser, data) {
          rulerUpdates.push([rulerUser.id, data]);
        }
        /**
         * Return the cursor double of one user, creating it on first use.
         * @param {string} userId
         * @returns {{visible: boolean}}
         */
        getCursorForUser(userId) {
          if (!cursors.has(userId)) cursors.set(userId, { visible: true });
          return cursors.get(userId);
        }
        /**
         * Record the ping Foundry would draw.
         * @param {object} pingUser
         * @param {{x: number, y: number}} position
         * @param {object} data
         * @returns {Promise<boolean>}
         */
        async handlePing(pingUser, position, data) {
          pingCalls.push([pingUser, position, data]);
          return true;
        }
      },
    },
  },
  documents: {
    User: class {
      constructor(record) {
        Object.assign(this, record);
      }
      /**
       * Record the activity broadcast Foundry would send.
       * @param {object} [activityData]
       * @param {{volatile?: boolean}} [options]
       * @returns {void}
       */
      broadcastActivity(activityData = {}, options = {}) {
        activityBroadcasts.push({ user: this.id, activityData, options });
      }
    },
  },
  utils: {
    mergeObject: (target, ...sources) => Object.assign(target, ...sources),
    deepClone: (value) => structuredClone(value),
    duplicate: (value) => structuredClone(value),
    escapeHTML: (value) => String(value),
    expandObject: (object) => {
      const expanded = {};
      for (const [key, value] of Object.entries(object ?? {})) {
        const path = key.split(".");
        const leaf = path.pop();
        let target = expanded;
        for (const part of path) target = target[part] ??= {};
        target[leaf] = value;
      }
      return expanded;
    },
  },
};
globalThis.game = {
  modules: new Map([[moduleRecord.id, moduleRecord]]),
  user,
  users,
  socket: {
    on() {},
    emit(channel, data) {
      socketEmits.push({ channel, data });
    },
    volatile: {
      emit(channel, data) {
        volatileEmits.push({ channel, data });
      },
    },
  },
  i18n: { localize: (key) => key, format: (key) => key },
  settings: {
    register(namespace, key, options) {
      registered.push({ namespace, key, options });
      settingValues.set(`${namespace}.${key}`, options.default);
    },
    registerMenu(namespace, key, options) {
      menus.push({ namespace, key, options });
    },
    get(namespace, key) {
      reads.push({ namespace, key });
      const id = `${namespace}.${key}`;
      return settingValues.has(id) ? settingValues.get(id) : debugValue;
    },
    async set(namespace, key, value) {
      if (key === "debug") debugValue = value;
      settingValues.set(`${namespace}.${key}`, value);
      return value;
    },
  },
  keybindings: {
    register(namespace, action, data) {
      keybindingActions.set(`${namespace}.${action}`, data);
    },
    get(namespace, action) {
      const id = `${namespace}.${action}`;
      if (!keybindingActions.has(id)) throw new Error("This is not a registered keybind action");
      return keybindingStored.get(id) ?? keybindingActions.get(id).editable ?? [];
    },
    async set(namespace, action, bindings) {
      const id = `${namespace}.${action}`;
      if (!keybindingActions.has(id)) throw new Error("This is not a registered keybind");
      keybindingWrites.push([id, bindings]);
      keybindingStored.set(id, bindings);
    },
  },
};
globalThis.canvas = {
  ready: true,
  controls: { pointer: null },
  scene: { id: "scene-1" },
  level: { id: "level-1" },
  grid: { size: 100 },
  stage: { scale: { x: 1 } },
  async ping(position, options) {
    pingCalls.push([user, position, options]);
    return true;
  },
  pan(options) {
    panCalls.push(options);
  },
  animatePan(options) {
    animatePanCalls.push(options);
  },
};
/**
 * Register one hook handler in the Foundry hook double.
 * @param {string} name
 * @param {(...args: unknown[]) => unknown} handler
 * @param {boolean} once
 * @returns {void}
 */
function addHookHandler(name, handler, once) {
  const handlers = hookHandlers.get(name) ?? [];
  const entry = once
    ? (...args) => {
        hookHandlers.set(
          name,
          (hookHandlers.get(name) ?? []).filter((item) => item !== entry),
        );
        return handler(...args);
      }
    : handler;
  handlers.push(entry);
  hookHandlers.set(name, handlers);
}

/**
 * Call every handler registered for a hook in the Foundry hook double.
 * @param {string} name
 * @param {...unknown} args
 * @returns {number} Number of handlers called.
 */
function emitHook(name, ...args) {
  const handlers = [...(hookHandlers.get(name) ?? [])];
  for (const handler of handlers) handler(...args);
  return handlers.length;
}

/**
 * Whether at least one handler is registered for a hook.
 * @param {string} name
 * @returns {boolean}
 */
function hasHook(name) {
  return (hookHandlers.get(name)?.length ?? 0) > 0;
}

globalThis.Hooks = {
  on: (name, handler) => addHookHandler(name, handler, false),
  once: (name, handler) => addHookHandler(name, handler, true),
  off: (name, handler) => {
    hookHandlers.set(
      name,
      (hookHandlers.get(name) ?? []).filter((entry) => entry !== handler),
    );
  },
  callAll: (...args) => emitted.push(args),
};

const { moduleApi } = await import("../src/scripts/api.js");
const { MODULE_ID, MODULE_PATH } = await import("../src/scripts/constants.js");
const { onInit } = await import("../src/scripts/hooks/init.js");
const { onSetup } = await import("../src/scripts/hooks/setup.js");
const { onReady } = await import("../src/scripts/hooks/ready.js");
const { pointerManager } = await import("../src/scripts/pointer-manager.js");

test("init registers settings, the design studio, the API and the query handlers", () => {
  onInit();

  assert.equal(moduleRecord.api, moduleApi);
  assert.deepEqual(registered.map((entry) => entry.key).sort(), [
    "collection",
    "debug",
    "forcePing",
    "goToPlayer",
    "hideCursor",
    "ping",
    "pingPull",
    "pointer",
    "pullPlayers",
    "showPlayerContextActions",
    "whereIsMyToken",
  ]);
  assert.deepEqual(menus.map((entry) => entry.key).sort(), ["design-studio", "resetDefaults"]);
  assert.equal(typeof queries[`${MODULE_ID}.getStatus`], "function");
  assert.equal(typeof queries[`${MODULE_ID}.compat-getStatus`], "function");
  assert.equal(typeof helpers[`${MODULE_ID}-t`], "function");
  assert.equal(hasHook("renderSettingsConfig"), true);
  assert.equal(hasHook("canvasReady"), true);
  assert.equal(hasHook("canvasTearDown"), true);
  assert.equal(hasHook("createUser"), true);
  assert.equal(hasHook("deleteUser"), true);
  assert.equal(hasHook("getUserContextOptions"), true);
  assert.equal(hasHook("getSceneContextOptions"), true);
  assert.equal(hasHook("updateUser"), true);
  assert.equal(hasHook("renderPlayers"), true);
  assert.equal(hasHook("renderSceneNavigation"), true);
  assert.equal(hasHook("renderSceneDirectory"), true);
  assert.deepEqual([...keybindingActions.keys()].sort(), [
    "pointer.forcePing",
    "pointer.hideCursor",
    "pointer.noPull",
    "pointer.ping",
    "pointer.pointer",
    "pointer.toggleForcePing",
    "pointer.togglePing",
    "pointer.togglePointer",
  ]);
  assert.equal(keybindingActions.get("pointer.pointer").editable[0].key, "KeyX");
  assert.equal(keybindingActions.get("pointer.forcePing").restricted, true);
  assert.equal(keybindingActions.get("pointer.noPull").restricted, true);
  assert.equal(keybindingActions.get("pointer.noPull").editable[0].key, "KeyN");
  assert.equal(keybindingActions.get("pointer.hideCursor").editable[0].key, "KeyC");
  assert.equal(keybindingActions.get("pointer.toggleForcePing").restricted, true);
  assert.deepEqual(keybindingActions.get("pointer.togglePointer").editable, []);
  for (const key of ["pointer", "ping", "forcePing"]) {
    const setting = registered.find((entry) => entry.key === key);
    assert.equal(setting.options.scope, "world");
    assert.equal(setting.options.config, true);
    assert.equal(setting.options.default, true);
    assert.equal(typeof setting.options.onChange, "function");
  }
  assert.equal(typeof globalThis.CONFIG.Canvas.pings.styles.pointer?.class, "function");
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
  assert.equal(hasHook("updateUser"), true);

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

test("the controls mirror the user flag into Foundry keybindings", async () => {
  const { initializeControls } = await import("../src/scripts/keybindings.js");
  const previousGetFlag = user.getFlag;
  user.getFlag = () => ({
    controls: { pointer: { key: "Shift + X" }, ping: { key: "Left Click", force: "Right Click" } },
  });
  keybindingWrites.length = 0;
  try {
    initializeControls(pointerManager);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(keybindingWrites, [["pointer.pointer", [{ key: "KeyX", modifiers: ["Shift"] }]]]);

    // The same stored controls do not rewrite Foundry's setting.
    keybindingWrites.length = 0;
    initializeControls(pointerManager);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(keybindingWrites, []);
  } finally {
    user.getFlag = previousGetFlag;
    initializeControls(pointerManager);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
});

test("a binding changed in Configure Controls is copied back into the user flag", async () => {
  const { onClientSettingChanged } = await import("../src/scripts/keybindings.js");
  const previousGetFlag = user.getFlag;
  const previousSetFlag = user.setFlag;
  const writes = [];
  user.getFlag = () => ({
    controls: { pointer: { key: "X" }, ping: { key: "Left Click", force: "Right Click" } },
  });
  user.setFlag = async (moduleId, flag, value) => writes.push(value);
  keybindingStored.set("pointer.ping", [{ key: "KeyQ", modifiers: [] }]);
  try {
    onClientSettingChanged("core.keybindings");
    assert.equal(writes.length, 1);
    assert.equal(writes[0].controls.ping.key, "Q");
    assert.equal(writes[0].controls.pointer.key, "X");
    assert.equal(writes[0].controls.ping.force, "Right Click");
  } finally {
    keybindingStored.delete("pointer.ping");
    user.getFlag = previousGetFlag;
    user.setFlag = previousSetFlag;
  }
});

test("the pull players chooser lists active players and pre-selects those with a character", async () => {
  const { PullPlayersApplication } = await import("../src/scripts/applications/pull-players.js");
  const previous = { users: globalThis.game.users, scenes: globalThis.game.scenes };
  globalThis.game.scenes = new Map([["scene-1", { id: "scene-1", name: "Scene One", thumb: "scene.webp" }]]);
  globalThis.game.users = [
    {
      id: "alice",
      name: "Alice",
      active: true,
      isSelf: false,
      character: { id: "actor-1" },
      color: { css: "#ff0000" },
    },
    { id: "bob", name: "Bob", active: true, isSelf: false, character: null, color: { css: "#00ff00" } },
    {
      id: "gm",
      name: "Game Master",
      active: true,
      isSelf: true,
      character: { id: "actor-2" },
      color: { css: "#0000ff" },
    },
    {
      id: "offline",
      name: "Offline",
      active: false,
      isSelf: false,
      character: { id: "actor-3" },
      color: { css: "#ffffff" },
    },
  ];
  try {
    const context = await new PullPlayersApplication("scene-1")._prepareContext({});
    assert.equal(context.sceneId, "scene-1");
    assert.deepEqual(context.scenes, [{ id: "scene-1", name: "Scene One" }]);
    assert.deepEqual(context.users, [
      { id: "alice", name: "Alice", color: "#ff0000", checked: true },
      { id: "bob", name: "Bob", color: "#00ff00", checked: false },
    ]);

    const selected = await new PullPlayersApplication("scene-1", "bob")._prepareContext({});
    assert.deepEqual(
      selected.users.filter((candidate) => candidate.checked).map((candidate) => candidate.id),
      ["bob"],
    );
  } finally {
    globalThis.game.users = previous.users;
    globalThis.game.scenes = previous.scenes;
  }
});

test("the pull players chooser pulls only the checked players to the chosen scene", async () => {
  const { PullPlayersApplication } = await import("../src/scripts/applications/pull-players.js");
  const previous = { scenes: globalThis.game.scenes };
  const pulled = [];
  globalThis.game.scenes = new Map([
    ["scene-1", { id: "scene-1", name: "Scene One", thumb: "scene.webp", pullUsers: (ids) => pulled.push(ids) }],
  ]);
  try {
    const formData = { object: { sceneId: "scene-1", "users.alice": true, "users.bob": false } };
    await PullPlayersApplication.onSubmit.call(new PullPlayersApplication("different-scene"), {}, {}, formData);
    assert.deepEqual(pulled, [["alice"]]);

    await PullPlayersApplication.onSubmit.call(
      new PullPlayersApplication("missing-scene"),
      {},
      {},
      { object: { "users.alice": true } },
    );
    assert.deepEqual(pulled, [["alice"]]);
  } finally {
    globalThis.game.scenes = previous.scenes;
  }
});

test("a forced ping pans instantly when the browser requests reduced motion", async () => {
  const previousMatchMedia = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  panCalls.length = 0;
  pingCalls.length = 0;
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();

  try {
    await layer.handlePing(
      user,
      { x: 10, y: 20 },
      {
        scene: "scene-1",
        pointer: { userId: user.id },
        pull: true,
        zoom: 1.5,
      },
    );
    assert.deepEqual(panCalls, [{ x: 10, y: 20, scale: 1.5 }]);
    assert.equal(pingCalls.length, 1);
    assert.equal(pingCalls[0][2].pull, false);

    panCalls.length = 0;
    globalThis.matchMedia = () => ({ matches: false });
    await layer.handlePing(
      user,
      { x: 10, y: 20 },
      {
        scene: "scene-1",
        pointer: { userId: user.id },
        pull: true,
        zoom: 1.5,
      },
    );
    assert.deepEqual(panCalls, []);
    assert.equal(pingCalls.at(-1)[2].pull, true);
  } finally {
    globalThis.matchMedia = previousMatchMedia;
  }
});

test("a force ping of another scene never moves the camera", async () => {
  const previousMatchMedia = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  panCalls.length = 0;
  pingCalls.length = 0;
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();

  try {
    await layer.handlePing(
      user,
      { x: 10, y: 20 },
      {
        scene: "other-scene",
        pointer: { userId: user.id },
        pull: true,
        zoom: 1.5,
      },
    );
    assert.deepEqual(panCalls, []);
    assert.equal(pingCalls[0][2].pull, true);
  } finally {
    globalThis.matchMedia = previousMatchMedia;
  }
});

test("a force ping keeps the camera still when the client disabled the pull", async () => {
  pingCalls.length = 0;
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();

  try {
    await globalThis.game.settings.set(MODULE_ID, "pingPull", false);
    await layer.handlePing(
      user,
      { x: 10, y: 20 },
      {
        scene: "scene-1",
        pointer: { userId: user.id },
        pull: true,
        zoom: 1.5,
      },
    );
    assert.equal(pingCalls.at(-1)[2].pull, false);

    await layer.handlePing(user, { x: 10, y: 20 }, { scene: "scene-1", pull: true, zoom: 1.5 });
    assert.equal(pingCalls.at(-1)[2].pull, true);
  } finally {
    await globalThis.game.settings.set(MODULE_ID, "pingPull", true);
  }
});

test("holding the no-pull keybinding keeps the camera still for that force ping only", async () => {
  const { initializeControls } = await import("../src/scripts/keybindings.js");
  const previousGetFlag = user.getFlag;
  const previousPosition = globalThis.canvas.mousePosition;
  user.getFlag = () => ({
    controls: { pointer: { key: "X" }, ping: { key: "Left Click", force: "Right Click", pointerActive: false } },
  });
  globalThis.canvas.mousePosition = { x: 5, y: 6 };
  pingCalls.length = 0;
  try {
    initializeControls(pointerManager);
    const forcePing = keybindingActions.get("pointer.forcePing");
    const noPull = keybindingActions.get("pointer.noPull");

    forcePing.onDown();
    assert.equal(pingCalls.at(-1)[2].pull, true);

    // The held key suppresses the pull of a single force ping.
    noPull.onDown();
    forcePing.onDown();
    assert.equal(pingCalls.at(-1)[2].pull, false);

    noPull.onUp();
    forcePing.onDown();
    assert.equal(pingCalls.at(-1)[2].pull, true);
  } finally {
    user.getFlag = previousGetFlag;
    globalThis.canvas.mousePosition = previousPosition;
    initializeControls(pointerManager);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
});

test("remote messages from another scene or level hide the sender's pointer", () => {
  const moved = [];
  const hidden = [];
  globalThis.canvas.controls.pointer = {
    hidePointer: (userId) => hidden.push(userId),
    movePointer: (userId, position) => moved.push([userId, position]),
    ping() {},
  };
  pointerManager._socketHandler({
    senderId: "p",
    type: "pointer",
    sceneId: "scene-2",
    levelId: "level-1",
    position: { x: 1, y: 2 },
  });
  pointerManager._socketHandler({
    senderId: "p",
    type: "pointer",
    sceneId: "scene-1",
    levelId: "level-2",
    position: { x: 1, y: 2 },
  });
  assert.equal(moved.length, 0);
  assert.deepEqual(hidden, ["p", "p"]);

  pointerManager._socketHandler({
    senderId: "p",
    type: "pointer",
    sceneId: "scene-1",
    levelId: "level-1",
    position: { x: 1, y: 2 },
  });
  assert.deepEqual(moved, [["p", { x: 1, y: 2 }]]);
  assert.deepEqual(hidden, ["p", "p"]);
  globalThis.canvas.controls.pointer = null;
});

test("pointer motion uses the volatile socket channel and reports the level", () => {
  globalThis.canvas.controls.pointer = {
    getMouseWorldCoord: () => ({ x: 5, y: 6 }),
    updatePointerPosition() {},
  };
  socketEmits.length = 0;
  volatileEmits.length = 0;
  pointerManager.lastTime = 0;
  pointerManager._mouseMove({});

  assert.equal(socketEmits.length, 0);
  assert.deepEqual(volatileEmits, [
    {
      channel: "module.pointer",
      data: {
        senderId: user.id,
        position: { x: 5, y: 6 },
        sceneId: "scene-1",
        levelId: "level-1",
        type: "pointer",
      },
    },
  ]);
  globalThis.canvas.controls.pointer = null;
});

test("the local ping goes through Foundry's canvas ping", async () => {
  globalThis.canvas.controls.pointer = {
    getMouseWorldCoord: () => ({ x: 7, y: 8 }),
  };
  pingCalls.length = 0;
  socketEmits.length = 0;

  await pointerManager.ping();
  assert.deepEqual(pingCalls.at(-1), [
    user,
    { x: 7, y: 8 },
    { style: "pointer", pull: false, zoom: 1, pointer: { userId: user.id } },
  ]);
  assert.equal(socketEmits.length, 0);

  await pointerManager.ping({ force: true, position: { x: 1, y: 2 }, scale: 2 });
  assert.deepEqual(pingCalls.at(-1), [
    user,
    { x: 1, y: 2 },
    { style: "pointer", pull: true, zoom: 2, pointer: { userId: user.id } },
  ]);
  globalThis.canvas.controls.pointer = null;
});

test("user membership hooks add and remove pointer designs", () => {
  const added = [];
  const removed = [];
  globalThis.canvas.controls.pointer = {
    addUser: (entry) => added.push(entry.id),
    removeUser: (userId) => removed.push(userId),
  };

  emitHook("createUser", { id: "new-user" });
  emitHook("deleteUser", { id: "gone-user" });

  assert.deepEqual(added, ["new-user"]);
  assert.deepEqual(removed, ["gone-user"]);
  globalThis.canvas.controls.pointer = null;
});

test("canvas teardown releases the pointer container", () => {
  let destroyed = false;
  globalThis.canvas.controls.pointer = {
    destroy: () => {
      destroyed = true;
    },
  };
  socketEmits.length = 0;

  emitHook("canvasTearDown");

  assert.equal(destroyed, true);
  assert.equal(globalThis.canvas.controls.pointer, null);
  // An inactive pointer has nothing to hide on the other clients.
  assert.equal(socketEmits.length, 0);
});

test("canvas teardown hides an active pointer on the other clients", () => {
  const shown = [];
  globalThis.canvas.controls.pointer = {
    showPointer: (userId) => shown.push(userId),
    destroy() {},
  };
  socketEmits.length = 0;
  pointerManager.start();

  emitHook("canvasTearDown");

  assert.deepEqual(socketEmits, [{ channel: "module.pointer", data: { senderId: user.id, stop: true } }]);

  // The held key keeps the pointer active across the redraw of a scene or level switch.
  socketEmits.length = 0;
  globalThis.canvas.controls.addChild = (child) => child;
  try {
    emitHook("canvasReady");
    assert.deepEqual(shown, [user.id]);
    assert.equal(pointerManager.active, true);
  } finally {
    delete globalThis.canvas.controls.addChild;
  }

  pointerManager.stop();
  assert.equal(pointerManager.active, false);
  globalThis.canvas.controls.pointer = null;
});

test("the pointer container creates user designs on demand", async () => {
  const { PointerContainer } = await import("../src/scripts/pixi/container.js");
  const collectionId = `${MODULE_ID}.collection`;
  const previousCollection = settingValues.get(collectionId);
  // Static designs keep the test free of animation timelines.
  const design = (id, pingDuration) => ({
    id,
    name: id,
    img: `${id}.svg`,
    scale: 1,
    angle: 0,
    offset: { x: 0, y: 0 },
    tint: { useUser: true, color: "#ffffff" },
    pingDuration,
  });
  settingValues.set(collectionId, [design("pointer-1", 1), design("ping-1", 4)]);
  const other = { id: "other-user", color: { css: "#00ff00" }, getFlag: () => undefined };
  users.set(other.id, other);
  const container = new PointerContainer();
  // Only the local design exists until another user needs it.
  assert.deepEqual(Object.keys(container._users), [user.id]);
  assert.equal(container.children.length, 1);

  try {
    const local = container._users[user.id];
    assert.equal(local.pointer.renderable, false);

    container.addUser(other);
    assert.deepEqual(Object.keys(container._users).sort(), [other.id, user.id].sort());
    assert.equal(container.children.length, 2);

    container.removeUser(other.id);
    assert.deepEqual(Object.keys(container._users), [user.id]);
    assert.equal(container.children.length, 1);

    container.removeUser(user.id);
    assert.deepEqual(Object.keys(container._users), []);
    assert.equal(local.pointer.destroyed, true);
    // Let the pending texture loads finish before the test ends.
    await new Promise((resolve) => setTimeout(resolve, 0));
  } finally {
    settingValues.set(collectionId, previousCollection);
    users.delete(other.id);
  }
});

test("a ping uses the duration of its design", async () => {
  const { PointerPing } = await import("../src/scripts/pixi/ping.js");
  const collectionId = `${MODULE_ID}.collection`;
  const previousCollection = settingValues.get(collectionId);
  const design = (id, pingDuration) => ({
    id,
    name: id,
    img: `${id}.svg`,
    scale: 1,
    angle: 0,
    offset: { x: 0, y: 0 },
    tint: { useUser: true, color: "#ffffff" },
    pingDuration,
  });
  settingValues.set(collectionId, [design("pointer-1", 1), design("ping-1", 5)]);

  try {
    const ping = new PointerPing({ x: 10, y: 20 }, { pointer: { userId: user.id } });
    assert.equal(ping.options.duration, 5000);
    assert.equal(ping.x, 10);
    assert.equal(ping.y, 20);
    ping.destroy();

    settingValues.set(collectionId, [design("pointer-1", 1), design("ping-1", 0)]);
    const fallback = new PointerPing({ x: 0, y: 0 }, { pointer: { userId: user.id } });
    assert.equal(fallback.options.duration, 3000);
    fallback.destroy();
  } finally {
    settingValues.set(collectionId, previousCollection);
  }
});

test("the scene menus pass the clicked scene to the GM chooser", async () => {
  const { game } = globalThis;
  const options = [];
  emitHook("getSceneContextOptions", null, options);
  assert.deepEqual(
    options.map((entry) => entry.label),
    ["pointer.ContextMenu.PullPlayers"],
  );
  const [entry] = options;
  const previous = { user: game.user, scenes: game.scenes, pull: game.settings.get(MODULE_ID, "pullPlayers") };
  const lookup = [];
  game.scenes = {
    get: (id) => {
      lookup.push(id);
      return { id };
    },
  };
  try {
    for (const dataset of [{ sceneId: "from-navigation" }, { entryId: "from-directory" }]) {
      assert.equal(entry.visible({ dataset }), true);
      await entry.onClick({}, { dataset });
    }
    assert.deepEqual(lookup, ["from-navigation", "from-directory"]);
    const target = { dataset: { sceneId: "from-navigation" } };
    assert.equal(entry.visible({ dataset: {} }), false);
    settingValues.set("pointer.pullPlayers", false);
    assert.equal(entry.visible(target), false);
    settingValues.set("pointer.pullPlayers", true);
    game.user = remoteUser;
    assert.equal(entry.visible(target), false);
  } finally {
    game.user = previous.user;
    game.scenes = previous.scenes;
    settingValues.set("pointer.pullPlayers", previous.pull);
  }
});

test("the Players list menu exposes the where-is-my-token entry only for the current user", () => {
  const options = [];
  emitHook("getUserContextOptions", null, options);

  assert.deepEqual(
    options.map((entry) => entry.label),
    [
      "pointer.ContextMenu.GoToPlayer",
      "pointer.ContextMenu.PullPlayers",
      "pointer.ContextMenu.WhereIsMyToken",
      "pointer.ContextMenu.HideCursor",
      "pointer.ContextMenu.ShowCursor",
      "pointer.ContextMenu.DisablePointer",
      "pointer.ContextMenu.EnablePointer",
      "pointer.ContextMenu.DisablePing",
      "pointer.ContextMenu.EnablePing",
      "pointer.ContextMenu.DisableForcePing",
      "pointer.ContextMenu.EnableForcePing",
    ],
  );
  const entry = options.find((option) => option.label === "pointer.ContextMenu.WhereIsMyToken");
  assert.equal(entry.visible({ dataset: { userId: user.id } }), true);

  test("where is my token opens the only scene that holds an owned token", async () => {
    const { whereIsMyToken } = await import("../src/scripts/where-is-my-token.js");
    const viewed = [];
    const previous = globalThis.game.scenes;
    const scene = (id, owned) => ({
      id,
      name: `Scene ${id}`,
      tokens: [{ testUserPermission: () => owned }],
      view: async () => viewed.push(id),
    });

    try {
      globalThis.game.scenes = new SceneCollection([["scene-1", scene("scene-1", true)]]);
      await whereIsMyToken();
      assert.deepEqual(viewed, ["scene-1"]);

      globalThis.game.scenes = new SceneCollection([
        ["scene-1", scene("scene-1", true)],
        ["scene-2", scene("scene-2", false)],
      ]);
      await whereIsMyToken();
      assert.deepEqual(viewed, ["scene-1", "scene-1"]);

      globalThis.game.scenes = new SceneCollection([["scene-1", scene("scene-1", false)]]);
      notifications.length = 0;
      await whereIsMyToken();
      assert.deepEqual(viewed, ["scene-1", "scene-1"]);
      assert.deepEqual(notifications, ["pointer.WhereIsMyToken.None"]);
    } finally {
      globalThis.game.scenes = previous;
    }
  });

  test("where is my token asks which scene when several hold an owned token", async () => {
    const { whereIsMyToken } = await import("../src/scripts/where-is-my-token.js");
    const viewed = [];
    const dialogs = [];
    const previous = { scenes: globalThis.game.scenes, input: globalThis.foundry.applications.api.DialogV2.input };
    const scene = (id) => ({
      id,
      name: `Scene ${id}`,
      tokens: [{ testUserPermission: () => true }],
      view: async () => viewed.push(id),
    });
    globalThis.game.scenes = new SceneCollection([
      ["scene-1", scene("scene-1")],
      ["scene-2", scene("scene-2")],
    ]);
    globalThis.foundry.applications.api.DialogV2.input = async (config) => {
      dialogs.push(config);
      return { scene: "scene-2" };
    };

    try {
      await whereIsMyToken();
      assert.equal(dialogs.length, 1);
      assert.equal(dialogs[0].window.title, "pointer.WhereIsMyToken.Title");
      assert.match(dialogs[0].content, /<option value="scene-1">Scene scene-1<\/option>/);
      assert.deepEqual(viewed, ["scene-2"]);
    } finally {
      globalThis.game.scenes = previous.scenes;
      globalThis.foundry.applications.api.DialogV2.input = previous.input;
    }
  });

  assert.equal(entry.visible({ dataset: { userId: "someone-else" } }), false);
});

/**
 * Create a drag event double for a Players list entry or a scene entry.
 * @param {FakeElement} target
 * @param {object} dataTransfer
 * @returns {object}
 */
function dragEvent(target, dataTransfer) {
  return {
    target,
    dataTransfer,
    relatedTarget: null,
    defaultPrevented: false,
    propagationStopped: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      this.propagationStopped = true;
    },
  };
}

test("a hidden user hides its cursor and ruler from the other clients", async () => {
  const { isCursorHidden, setCursorHidden } = await import("../src/scripts/cursor-visibility.js");
  users.set(remoteUser.id, remoteUser);
  try {
    assert.equal(isCursorHidden(remoteUser), false);
    assert.equal(await setCursorHidden(remoteUser.id, true), true);
    assert.equal(isCursorHidden(remoteUser), true);
    assert.equal(readFlag(remoteUser.id, MODULE_ID, "hidden"), true);
    assert.equal(await setCursorHidden(remoteUser.id, false), false);
    assert.equal(isCursorHidden(remoteUser), false);
  } finally {
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.hidden`);
  }
});

test("a hidden user broadcasts no cursor or ruler but keeps its pings", async () => {
  const { setCursorHidden } = await import("../src/scripts/cursor-visibility.js");
  const actor = new globalThis.foundry.documents.User({
    id: remoteUser.id,
    isSelf: true,
    getFlag: remoteUser.getFlag,
  });
  users.set(remoteUser.id, remoteUser);
  try {
    actor.broadcastActivity({ sceneId: "scene-1", cursor: { x: 1, y: 2 }, ruler: [{ x: 0, y: 0 }] });
    assert.deepEqual(activityBroadcasts.at(-1).activityData.cursor, { x: 1, y: 2 });

    await setCursorHidden(remoteUser.id, true);
    actor.broadcastActivity({ sceneId: "scene-1", cursor: { x: 1, y: 2 }, ruler: [{ x: 0, y: 0 }], targets: ["t"] });
    assert.deepEqual(activityBroadcasts.at(-1).activityData, { sceneId: "scene-1", targets: ["t"] });

    // A ruler clear still reaches the other clients so a drawn ruler is removed.
    actor.broadcastActivity({ ruler: null });
    assert.deepEqual(activityBroadcasts.at(-1).activityData, { ruler: null });

    // A ping keeps its cursor so the ping shows where it was placed.
    actor.broadcastActivity({ cursor: { x: 3, y: 4 }, ping: { scene: "scene-1" } });
    assert.deepEqual(activityBroadcasts.at(-1).activityData.cursor, { x: 3, y: 4 });
  } finally {
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.hidden`);
  }
});

test("the incoming cursor and ruler of a hidden user stay hidden", async () => {
  const { beginCursorPing, endCursorPing, setCursorHidden } = await import("../src/scripts/cursor-visibility.js");
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();
  const cursor = new globalThis.foundry.canvas.containers.Cursor();
  users.set(remoteUser.id, remoteUser);
  try {
    await setCursorHidden(remoteUser.id, true);

    cursor.refreshVisibility(remoteUser);
    assert.equal(cursor.visible, false);

    // The cursor of a hidden user is shown while its ping is drawn.
    beginCursorPing(remoteUser);
    cursor.refreshVisibility(remoteUser);
    assert.equal(cursor.visible, true);
    endCursorPing(remoteUser);
    cursor.refreshVisibility(remoteUser);
    assert.equal(cursor.visible, false);

    rulerUpdates.length = 0;
    await layer.updateRuler(remoteUser, { path: [{ x: 1, y: 2 }], hidden: false });
    assert.deepEqual(rulerUpdates, [[remoteUser.id, null]]);
  } finally {
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.hidden`);
  }
});

test("a ping shows the cursor of a hidden sender while it is drawn", async () => {
  const { isCursorPinging, setCursorHidden } = await import("../src/scripts/cursor-visibility.js");
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();
  const pinging = [];
  const updateCursor = layer.updateCursor.bind(layer);
  layer.updateCursor = (cursorUser, position) => {
    pinging.push(isCursorPinging(cursorUser));
    updateCursor(cursorUser, position);
  };
  users.set(remoteUser.id, remoteUser);
  cursorUpdates.length = 0;
  try {
    await setCursorHidden(remoteUser.id, true);
    await layer.handlePing(remoteUser, { x: 10, y: 20 }, { scene: "scene-1", pointer: { userId: remoteUser.id } });

    assert.deepEqual(pinging, [true]);
    assert.deepEqual(cursorUpdates, [[remoteUser.id, { x: 10, y: 20 }]]);
    assert.equal(layer.getCursorForUser(remoteUser.id).visible, false);
    assert.equal(isCursorPinging(remoteUser), false);
  } finally {
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.hidden`);
  }
});

test("the Players list context menu hides and shows its user's cursor", async () => {
  const options = [];
  emitHook("getUserContextOptions", null, options);
  const target = { dataset: { userId: user.id } };
  const hide = options.find((item) => item.label === "pointer.ContextMenu.HideCursor");
  const show = options.find((item) => item.label === "pointer.ContextMenu.ShowCursor");
  try {
    assert.equal(hide.classes, "pointer-action-disable");
    assert.equal(show.classes, "pointer-action-enable");
    assert.equal(hide.visible(target), true);
    assert.equal(show.visible(target), false);
    hide.onClick({}, target);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(readFlag(user.id, MODULE_ID, "hidden"), true);
    assert.equal(hide.visible(target), false);
    assert.equal(show.visible(target), true);
    show.onClick({}, target);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(readFlag(user.id, MODULE_ID, "hidden"), false);
  } finally {
    userFlags.delete(`${user.id}.${MODULE_ID}.hidden`);
  }
});

test("the hide cursor keybinding toggles the user flag", async () => {
  const hideCursor = keybindingActions.get("pointer.hideCursor");
  try {
    assert.equal(hideCursor.onDown(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(readFlag(user.id, MODULE_ID, "hidden"), true);

    assert.equal(hideCursor.onDown(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(readFlag(user.id, MODULE_ID, "hidden"), false);
  } finally {
    userFlags.delete(`${user.id}.${MODULE_ID}.hidden`);
  }
});

test("hiding a cursor clears the cursor and the ruler already drawn", async () => {
  const { refreshCursorVisibility, setCursorHidden } = await import("../src/scripts/cursor-visibility.js");
  const previousControls = globalThis.canvas.controls;
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();
  globalThis.canvas.controls = layer;
  users.set(remoteUser.id, remoteUser);
  rulerUpdates.length = 0;
  try {
    await setCursorHidden(remoteUser.id, true);
    emitHook("updateUser", remoteUser, { flags: { pointer: { hidden: true } } });
    assert.equal(layer.getCursorForUser(remoteUser.id).visible, false);
    assert.deepEqual(rulerUpdates, [[remoteUser.id, null]]);

    // Switching the feature off stops hiding the cursor of the flagged users.
    settingValues.set(`${MODULE_ID}.hideCursor`, false);
    rulerUpdates.length = 0;
    refreshCursorVisibility();
    assert.deepEqual(rulerUpdates, []);
  } finally {
    settingValues.set(`${MODULE_ID}.hideCursor`, true);
    globalThis.canvas.controls = previousControls;
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.hidden`);
  }
});

test("dragging a player onto a scene pulls that player for the game master", async () => {
  const { USER_DRAG_TYPE } = await import("../src/scripts/scene-drop.js");
  const pulled = [];
  const previousScenes = globalThis.game.scenes;
  globalThis.game.scenes = new Map([
    [
      "scene-2",
      {
        id: "scene-2",
        visible: true,
        pullUsers: (ids, options) => pulled.push([ids, options]),
      },
    ],
  ]);
  const navigation = new FakeElement();
  const entry = new FakeElement({ sceneId: "scene-2", levelId: "level-2" }, [".scene[data-scene-id]"]);
  navigation.append(entry);
  emitHook("renderSceneNavigation", { element: navigation });
  const event = dragEvent(entry, { types: [USER_DRAG_TYPE], getData: () => remoteUser.id });
  try {
    navigation.dispatch("dragover", event, true);
    assert.equal(event.defaultPrevented, true);
    assert.equal(event.propagationStopped, true);
    assert.equal(entry.classes.has("pointer-drop-target"), true);

    navigation.dispatch("drop", event, true);
    assert.equal(entry.classes.has("pointer-drop-target"), false);
    assert.deepEqual(pulled, [[[remoteUser.id], { level: "level-2" }]]);
  } finally {
    globalThis.game.scenes = previousScenes;
  }
});

test("a native scene drag is left to Foundry", () => {
  const navigation = new FakeElement();
  const entry = new FakeElement({ sceneId: "scene-2" }, [".scene[data-scene-id]"]);
  navigation.append(entry);
  emitHook("renderSceneNavigation", { element: navigation });
  const event = dragEvent(entry, { types: ["text/plain"], getData: () => "{}" });

  navigation.dispatch("dragover", event, true);
  navigation.dispatch("drop", event, true);

  assert.equal(event.defaultPrevented, false);
  assert.equal(event.propagationStopped, false);
});

test("a player switches scenes only by dropping their own Players list entry", async () => {
  const { dropPlayerOnScene } = await import("../src/scripts/scene-drop.js");
  const viewed = [];
  const previous = { scenes: globalThis.game.scenes, user: globalThis.game.user };
  const scene = (id, visible) => ({
    id,
    visible,
    pullUsers() {
      throw new Error("A player cannot pull other users.");
    },
    view: async (options) => viewed.push([id, options]),
  });
  globalThis.game.scenes = new Map([
    ["scene-1", scene("scene-1", true)],
    ["scene-2", scene("scene-2", true)],
    ["scene-3", scene("scene-3", false)],
  ]);
  globalThis.game.user = { ...user, isGM: false };
  try {
    assert.equal(await dropPlayerOnScene(user.id, "scene-2", "level-2"), true);
    assert.deepEqual(viewed, [["scene-2", { level: "level-2" }]]);

    // The viewed scene needs no switch, and a scene the user cannot see is refused.
    assert.equal(await dropPlayerOnScene(user.id, "scene-1"), false);
    assert.equal(await dropPlayerOnScene(user.id, "scene-3"), false);
    // A player never pulls another user.
    assert.equal(await dropPlayerOnScene(remoteUser.id, "scene-2"), false);
    assert.deepEqual(viewed, [["scene-2", { level: "level-2" }]]);
  } finally {
    globalThis.game.scenes = previous.scenes;
    globalThis.game.user = previous.user;
  }
});

test("the Players list entries the current user may move are draggable", async () => {
  const { USER_DRAG_TYPE } = await import("../src/scripts/scene-drop.js");
  const list = new FakeElement();
  const ownRow = new FakeElement({ userId: user.id }, [".player[data-user-id]"]);
  const offlineRow = new FakeElement({ userId: "offline-user" }, [".player[data-user-id]"]);
  list.append(ownRow);
  list.append(offlineRow);
  users.set("offline-user", { id: "offline-user", active: false });
  try {
    emitHook("renderPlayers", { element: list });
    assert.equal(ownRow.draggable, true);
    assert.equal(offlineRow.draggable, undefined);

    const written = [];
    const event = { target: ownRow, dataTransfer: { setData: (type, data) => written.push([type, data]) } };
    list.dispatch("dragstart", event);
    assert.deepEqual(written, [[USER_DRAG_TYPE, user.id]]);
    assert.equal(event.dataTransfer.effectAllowed, "copyMove");
    assert.equal(ownRow.classes.has("pointer-dragging"), true);

    list.dispatch("dragend", event);
    assert.equal(ownRow.classes.has("pointer-dragging"), false);
  } finally {
    users.delete("offline-user");
  }
});

test("a user can disable a feature for themselves and the game master for any user", async () => {
  const { canToggleFeature, isFeatureDisabled, isFeatureEnabled, setFeatureDisabled, toggleFeatureDisabled } =
    await import("../src/scripts/feature-toggles.js");
  users.set(remoteUser.id, remoteUser);
  try {
    assert.equal(isFeatureEnabled("pointer", remoteUser), true);
    assert.equal(isFeatureEnabled("unknown", remoteUser), false);
    assert.equal(await setFeatureDisabled(remoteUser.id, "pointer", true), true);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), ["pointer"]);
    assert.equal(isFeatureDisabled(remoteUser, "pointer"), true);
    assert.equal(isFeatureEnabled("pointer", remoteUser), false);
    assert.equal(isFeatureEnabled("ping", remoteUser), true);

    assert.equal(await setFeatureDisabled(remoteUser.id, "ping", true), true);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), ["pointer", "ping"]);
    assert.equal(await setFeatureDisabled(remoteUser.id, "pointer", false), false);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), ["ping"]);
    assert.equal(await toggleFeatureDisabled(remoteUser.id, "ping"), false);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), []);

    // Force ping belongs to the game master, so a player entry does not expose it.
    assert.equal(canToggleFeature(remoteUser.id, "forcePing"), false);
    assert.equal(canToggleFeature(user.id, "forcePing"), true);

    // A player changes only their own features.
    const previousUser = globalThis.game.user;
    globalThis.game.user = { ...remoteUser, isSelf: true };
    try {
      assert.equal(canToggleFeature(user.id, "pointer"), false);
      assert.equal(canToggleFeature(remoteUser.id, "pointer"), true);
      assert.equal(await setFeatureDisabled(user.id, "pointer", true), false);
    } finally {
      globalThis.game.user = previousUser;
    }

    // The world setting of a feature gates its per-user toggle.
    settingValues.set(`${MODULE_ID}.pointer`, false);
    assert.equal(isFeatureEnabled("pointer", remoteUser), false);
    assert.equal(await setFeatureDisabled(remoteUser.id, "pointer", true), false);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), []);
  } finally {
    settingValues.set(`${MODULE_ID}.pointer`, true);
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});

test("hiding the module actions preserves Foundry's own context menu entries", () => {
  const native = { label: "Native action", visible: () => true };
  const options = [native];
  const target = { dataset: { userId: user.id } };
  const preference = registered.find((entry) => entry.key === "showPlayerContextActions");
  assert.equal(preference.options.scope, "client");
  assert.equal(preference.options.default, true);
  emitHook("getUserContextOptions", null, options);
  try {
    settingValues.set("pointer.showPlayerContextActions", false);
    assert.deepEqual(
      options.filter((item) => item.visible(target)),
      [native],
    );
    settingValues.set("pointer.showPlayerContextActions", true);
    assert.ok(options.filter((item) => item.visible(target)).length > 1);
    assert.ok(options.slice(1).every((item) => item.icon && item.label));
    const list = new FakeElement();
    const row = new FakeElement({ userId: user.id }, [".player[data-user-id]"]);
    list.append(row);
    emitHook("renderPlayers", { element: list });
    assert.equal(row.children.length, 0);
  } finally {
    settingValues.set("pointer.showPlayerContextActions", true);
  }
});

test("a player sees only their own supported actions in the context menu", () => {
  const options = [];
  emitHook("getUserContextOptions", null, options);
  const previous = globalThis.game.user;
  users.set(remoteUser.id, remoteUser);
  globalThis.game.user = remoteUser;
  try {
    const visibleLabels = (userId) =>
      options.filter((item) => item.visible({ dataset: { userId } })).map((item) => item.label);
    assert.deepEqual(visibleLabels(remoteUser.id), [
      "pointer.ContextMenu.WhereIsMyToken",
      "pointer.ContextMenu.HideCursor",
      "pointer.ContextMenu.DisablePointer",
      "pointer.ContextMenu.DisablePing",
    ]);
    assert.deepEqual(visibleLabels(user.id), []);
  } finally {
    globalThis.game.user = previous;
    users.delete(remoteUser.id);
  }
});

test("the feature keybindings toggle the user flag", async () => {
  const togglePointer = keybindingActions.get("pointer.togglePointer");
  const togglePing = keybindingActions.get("pointer.togglePing");
  const toggleForcePing = keybindingActions.get("pointer.toggleForcePing");
  try {
    assert.equal(togglePointer.onDown(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), ["pointer"]);

    assert.equal(togglePointer.onDown(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), []);

    assert.equal(togglePing.onDown(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), ["ping"]);

    // A feature whose world setting is off is not toggled.
    settingValues.set(`${MODULE_ID}.forcePing`, false);
    assert.equal(toggleForcePing.onDown(), false);
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), ["ping"]);
  } finally {
    settingValues.set(`${MODULE_ID}.forcePing`, true);
    userFlags.delete(`${user.id}.${MODULE_ID}.disabled`);
  }
});

test("a disabled pointer feature stops the local pointer and hides remote pointers", async () => {
  const shown = [];
  const hidden = [];
  const moved = [];
  globalThis.canvas.controls.pointer = {
    showPointer: (userId) => shown.push(userId),
    hidePointer: (userId) => hidden.push(userId),
    movePointer: (userId, position) => moved.push([userId, position]),
    getMouseWorldCoord: () => ({ x: 1, y: 2 }),
    updatePointerPosition() {},
    ping() {},
  };
  users.set(remoteUser.id, remoteUser);
  socketEmits.length = 0;
  volatileEmits.length = 0;
  pointerManager.lastTime = 0;
  try {
    // The local user cannot start the pointer while the feature is disabled.
    userFlags.set(`${user.id}.${MODULE_ID}.disabled`, ["pointer"]);
    pointerManager.start();
    assert.equal(pointerManager.active, false);
    assert.deepEqual(shown, []);
    pointerManager._mouseMove({});
    assert.deepEqual(volatileEmits, []);

    // A remote pointer of a user whose pointer feature is disabled is hidden.
    userFlags.set(`${remoteUser.id}.${MODULE_ID}.disabled`, ["pointer"]);
    pointerManager._socketHandler({
      senderId: remoteUser.id,
      type: "pointer",
      sceneId: "scene-1",
      levelId: "level-1",
      position: { x: 1, y: 2 },
    });
    assert.deepEqual(moved, []);
    assert.deepEqual(hidden, [remoteUser.id]);

    // Disabling the pointer of the local user stops the active pointer.
    userFlags.delete(`${user.id}.${MODULE_ID}.disabled`);
    pointerManager.start();
    assert.equal(pointerManager.active, true);
    userFlags.set(`${user.id}.${MODULE_ID}.disabled`, ["pointer"]);
    emitHook("updateUser", user, { flags: { pointer: { disabled: ["pointer"] } } });
    assert.equal(pointerManager.active, false);
    assert.deepEqual(socketEmits.at(-1), {
      channel: "module.pointer",
      data: { senderId: user.id, stop: true },
    });
  } finally {
    pointerManager.stop();
    globalThis.canvas.controls.pointer = null;
    users.delete(remoteUser.id);
    userFlags.delete(`${user.id}.${MODULE_ID}.disabled`);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});

test("a disabled ping feature blocks local pings and drops incoming ones", async () => {
  globalThis.canvas.controls.pointer = {
    getMouseWorldCoord: () => ({ x: 7, y: 8 }),
  };
  users.set(remoteUser.id, remoteUser);
  const layer = new globalThis.foundry.canvas.layers.ControlsLayer();
  pingCalls.length = 0;
  try {
    userFlags.set(`${user.id}.${MODULE_ID}.disabled`, ["ping"]);
    assert.equal(await pointerManager.ping(), false);
    assert.equal(pingCalls.length, 0);

    // A force ping also requires the force ping feature.
    userFlags.set(`${user.id}.${MODULE_ID}.disabled`, ["forcePing"]);
    assert.equal(await pointerManager.ping({ force: true }), false);

    // An incoming module ping of a user whose ping feature is disabled is dropped.
    userFlags.set(`${remoteUser.id}.${MODULE_ID}.disabled`, ["ping"]);
    assert.equal(
      await layer.handlePing(remoteUser, { x: 1, y: 2 }, { scene: "scene-1", pointer: { userId: remoteUser.id } }),
      false,
    );
    assert.equal(pingCalls.length, 0);

    // A force ping of a user whose force ping feature is disabled is drawn without the pull.
    userFlags.set(`${remoteUser.id}.${MODULE_ID}.disabled`, ["forcePing"]);
    await layer.handlePing(
      remoteUser,
      { x: 1, y: 2 },
      { scene: "scene-1", pointer: { userId: remoteUser.id }, pull: true, zoom: 1.5 },
    );
    assert.equal(pingCalls.at(-1)[2].pull, false);
  } finally {
    globalThis.canvas.controls.pointer = null;
    users.delete(remoteUser.id);
    userFlags.delete(`${user.id}.${MODULE_ID}.disabled`);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});

test("the API disables and enables a feature of a user", async () => {
  users.set(remoteUser.id, remoteUser);
  try {
    assert.equal(await moduleApi.disableFeature("ping"), true);
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), ["ping"]);
    assert.equal(await moduleApi.enableFeature("ping"), false);
    assert.deepEqual(readFlag(user.id, MODULE_ID, "disabled"), []);
    assert.equal(await moduleApi.toggleFeature("pointer", remoteUser.id), true);
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), ["pointer"]);
  } finally {
    users.delete(remoteUser.id);
    userFlags.delete(`${user.id}.${MODULE_ID}.disabled`);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});

test("the Players list menu toggles the features of the entry", async () => {
  const options = [];
  emitHook("getUserContextOptions", null, options);
  users.set(remoteUser.id, remoteUser);
  try {
    const disablePointer = options.find((entry) => entry.label === "pointer.ContextMenu.DisablePointer");
    const enablePointer = options.find((entry) => entry.label === "pointer.ContextMenu.EnablePointer");
    const disableForcePing = options.find((entry) => entry.label === "pointer.ContextMenu.DisableForcePing");
    assert.equal(disablePointer.classes, "pointer-action-disable");
    assert.equal(enablePointer.classes, "pointer-action-enable");
    assert.equal(disablePointer.visible({ dataset: { userId: user.id } }), true);
    assert.equal(enablePointer.visible({ dataset: { userId: user.id } }), false);
    // Force ping belongs to the game master, so a player entry exposes no force ping entry.
    assert.equal(disableForcePing.visible({ dataset: { userId: remoteUser.id } }), false);
    assert.equal(disablePointer.visible({ dataset: { userId: remoteUser.id } }), true);

    disablePointer.onClick({}, { dataset: { userId: remoteUser.id } });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(readFlag(remoteUser.id, MODULE_ID, "disabled"), ["pointer"]);
    assert.equal(disablePointer.visible({ dataset: { userId: remoteUser.id } }), false);
    assert.equal(enablePointer.visible({ dataset: { userId: remoteUser.id } }), true);

    // Switching the world setting off hides both entries.
    settingValues.set(`${MODULE_ID}.pointer`, false);
    assert.equal(enablePointer.visible({ dataset: { userId: remoteUser.id } }), false);
  } finally {
    settingValues.set(`${MODULE_ID}.pointer`, true);
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});

test("switching a feature setting off hides the pointer of the flagged users", async () => {
  const { refreshFeatureToggles } = await import("../src/scripts/feature-toggles.js");
  const previousControls = globalThis.canvas.controls;
  const hidden = [];
  globalThis.canvas.controls = { pointer: { hidePointer: (userId) => hidden.push(userId) } };
  users.set(remoteUser.id, remoteUser);
  userFlags.set(`${remoteUser.id}.${MODULE_ID}.disabled`, ["pointer"]);
  try {
    refreshFeatureToggles();
    assert.deepEqual(hidden, [remoteUser.id]);

    // The pointer of an enabled user stays untouched.
    hidden.length = 0;
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
    refreshFeatureToggles();
    assert.deepEqual(hidden, []);
  } finally {
    globalThis.canvas.controls = previousControls;
    users.delete(remoteUser.id);
    userFlags.delete(`${remoteUser.id}.${MODULE_ID}.disabled`);
  }
});
