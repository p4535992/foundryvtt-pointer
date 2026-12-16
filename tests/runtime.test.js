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
let debugValue = false;

const user = {
  id: "current-user",
  active: true,
  isGM: true,
  color: { css: "#ff0000" },
  can: () => true,
  hasPermission: () => true,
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

globalThis.PIXI = { Container: PixiContainer, Sprite: PixiSprite, Point: PixiPoint };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.Handlebars = { helpers, registerHelper: (values) => Object.assign(helpers, values) };
globalThis.CONFIG = { queries, Canvas: { pings: { styles: {} } } };
globalThis.ui = { notifications: { info: (message) => notifications.push(message) } };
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
    layers: {
      ControlsLayer: class {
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
globalThis.Hooks = {
  on: (name, handler) => hookHandlers.set(name, handler),
  once: (name, handler) => hookHandlers.set(name, handler),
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
    "goToPlayer",
    "pingPull",
    "pullPlayers",
    "whereIsMyToken",
  ]);
  assert.deepEqual(menus.map((entry) => entry.key).sort(), ["design-studio", "resetDefaults"]);
  assert.equal(typeof queries[`${MODULE_ID}.getStatus`], "function");
  assert.equal(typeof queries[`${MODULE_ID}.compat-getStatus`], "function");
  assert.equal(typeof helpers[`${MODULE_ID}-t`], "function");
  assert.equal(typeof hookHandlers.get("renderSettingsConfig"), "function");
  assert.equal(typeof hookHandlers.get("canvasReady"), "function");
  assert.equal(typeof hookHandlers.get("canvasTearDown"), "function");
  assert.equal(typeof hookHandlers.get("createUser"), "function");
  assert.equal(typeof hookHandlers.get("deleteUser"), "function");
  assert.equal(typeof hookHandlers.get("getUserContextOptions"), "function");
  assert.equal(typeof hookHandlers.get("getSceneContextOptions"), "function");
  assert.deepEqual([...keybindingActions.keys()].sort(), [
    "pointer.forcePing",
    "pointer.noPull",
    "pointer.ping",
    "pointer.pointer",
  ]);
  assert.equal(keybindingActions.get("pointer.pointer").editable[0].key, "KeyX");
  assert.equal(keybindingActions.get("pointer.forcePing").restricted, true);
  assert.equal(keybindingActions.get("pointer.noPull").restricted, true);
  assert.equal(keybindingActions.get("pointer.noPull").editable[0].key, "KeyN");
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
    assert.deepEqual(context.scene, { id: "scene-1", name: "Scene One", thumb: "scene.webp" });
    assert.deepEqual(context.users, [
      { id: "alice", name: "Alice", color: "#ff0000", checked: true },
      { id: "bob", name: "Bob", color: "#00ff00", checked: false },
    ]);

    const missing = await new PullPlayersApplication("missing-scene")._prepareContext({});
    assert.deepEqual(missing.scene, { id: "missing-scene", name: "", thumb: "" });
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
    const formData = { object: { "users.alice": true, "users.bob": false } };
    await PullPlayersApplication.onSubmit.call(new PullPlayersApplication("scene-1"), {}, {}, formData);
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

  hookHandlers.get("createUser")({ id: "new-user" });
  hookHandlers.get("deleteUser")({ id: "gone-user" });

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

  hookHandlers.get("canvasTearDown")();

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

  hookHandlers.get("canvasTearDown")();

  assert.deepEqual(socketEmits, [{ channel: "module.pointer", data: { senderId: user.id, stop: true } }]);

  // The held key keeps the pointer active across the redraw of a scene or level switch.
  socketEmits.length = 0;
  globalThis.canvas.controls.addChild = (child) => child;
  try {
    hookHandlers.get("canvasReady")();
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

test("the Players list menu exposes the where-is-my-token entry only for the current user", () => {
  const options = [];
  hookHandlers.get("getUserContextOptions")(null, options);

  assert.deepEqual(
    options.map((entry) => entry.label),
    ["pointer.ContextMenu.GoToPlayer", "pointer.ContextMenu.WhereIsMyToken"],
  );
  const entry = options[1];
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
