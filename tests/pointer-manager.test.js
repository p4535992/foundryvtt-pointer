/**
 * Exercise the pointer transport, controls and canvas hooks.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";

const socketHandlers = new Map();
const emitted = [];
const volatileEmitted = [];
const hooks = new Map();
const pointerCalls = [];

globalThis.PIXI = { Container: class {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.game = {
  socket: {
    on: (name, handler) => socketHandlers.set(name, handler),
    emit: (...args) => emitted.push(args),
    volatile: { emit: (...args) => volatileEmitted.push(args) },
  },
  user: { id: "user-1", hasPermission: () => true },
  users: new Map([["user-2", { id: "user-2", getFlag: () => undefined }]]),
  settings: { get: () => true },
};
globalThis.Hooks = { on: (name, handler) => hooks.set(name, handler) };
globalThis.canvas = {
  scene: { id: "scene-1" },
  level: { id: "level-1" },
  stage: { scale: { x: 1 } },
  ping: (position, options) => {
    pointerCalls.push(["ping", position, options]);
    return Promise.resolve(true);
  },
  controls: {
    addChild: (child) => child,
    pointer: {
      destroy: () => pointerCalls.push(["destroy"]),
      hidePointer: (id) => pointerCalls.push(["hidePointer", id]),
      movePointer: (id, position) => pointerCalls.push(["movePointer", id, position]),
      getMouseWorldCoord: () => ({ x: 100, y: 100 }),
      updatePointerPosition: (id, position) => pointerCalls.push(["updatePointerPosition", id, position]),
      showPointer: (id) => pointerCalls.push(["showPointer", id]),
      updateUserColor: (user) => pointerCalls.push(["updateUserColor", user.id]),
      update: (user) => pointerCalls.push(["update", user.id]),
    },
  },
  pan: (options) => pointerCalls.push(["pan", options]),
  animatePan: (options) => pointerCalls.push(["animatePan", options]),
};

const { MODULE_ID } = await import("../src/scripts/constants.js");
const { PointerManager } = await import("../src/scripts/pointer-manager.js");

/**
 * Reset the recorded calls before each test.
 * @returns {void}
 */
function resetCalls() {
  emitted.length = 0;
  volatileEmitted.length = 0;
  pointerCalls.length = 0;
}

test("registers the module socket channel and the canvas hook", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();

  assert.equal(typeof socketHandlers.get(`module.${MODULE_ID}`), "function");
  assert.equal(typeof hooks.get("canvasReady"), "function");
  assert.equal(typeof hooks.get("canvasTearDown"), "function");
  assert.equal(typeof hooks.get("createUser"), "function");
  assert.equal(typeof hooks.get("deleteUser"), "function");
  assert.equal(typeof hooks.get("userConnected"), "function");
});

test("applies remote pointer and stop messages", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();
  const handler = socketHandlers.get(`module.${MODULE_ID}`);

  handler({ type: "pointer", senderId: "user-2", position: { x: 50, y: 50 }, sceneId: "scene-1", levelId: "level-1" });
  assert.deepEqual(pointerCalls.at(-1), ["movePointer", "user-2", { x: 50, y: 50 }]);

  handler({ stop: true, senderId: "user-2" });
  assert.deepEqual(pointerCalls.at(-1), ["hidePointer", "user-2"]);
});

test("ignores remote pointers from a user who may not show a cursor", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();
  const handler = socketHandlers.get(`module.${MODULE_ID}`);
  const previous = globalThis.game.users;
  globalThis.game.users = new Map([
    ["user-2", { id: "user-2", hasPermission: (permission) => permission !== "SHOW_CURSOR" }],
  ]);

  try {
    handler({ type: "pointer", senderId: "user-2", position: { x: 1, y: 1 }, sceneId: "scene-1", levelId: "level-1" });
    assert.deepEqual(pointerCalls, []);
  } finally {
    globalThis.game.users = previous;
  }
});

test("hides the sender's pointer for messages from another scene or level", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();
  const handler = socketHandlers.get(`module.${MODULE_ID}`);

  handler({
    type: "pointer",
    senderId: "user-2",
    position: { x: 1, y: 1 },
    sceneId: "other-scene",
    levelId: "level-1",
  });
  handler({ type: "pointer", senderId: "user-2", position: { x: 1, y: 1 }, sceneId: "scene-1", levelId: "level-2" });
  assert.deepEqual(pointerCalls, [
    ["hidePointer", "user-2"],
    ["hidePointer", "user-2"],
  ]);
});

test("places a ping through Foundry's canvas ping", async () => {
  resetCalls();
  const manager = new PointerManager();
  await manager.ping({ position: { x: 300, y: 300 }, force: true, scale: 1.5 });

  assert.deepEqual(pointerCalls, [
    ["ping", { x: 300, y: 300 }, { style: "pointer", pull: true, zoom: 1.5, pointer: { userId: "user-1" } }],
  ]);
  assert.deepEqual(emitted, []);
});

test("hides the pointer of a disconnected user", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();

  hooks.get("userConnected")({ id: "user-2" }, false);
  assert.deepEqual(pointerCalls.at(-1), ["hidePointer", "user-2"]);

  hooks.get("userConnected")({ id: "user-2" }, true);
  assert.equal(pointerCalls.length, 1);
});

test("reports pointer motion over the volatile channel", () => {
  resetCalls();
  const manager = new PointerManager();
  manager._mouseMove({});

  assert.deepEqual(emitted, []);
  assert.deepEqual(volatileEmitted.at(-1), [
    `module.${MODULE_ID}`,
    {
      senderId: "user-1",
      position: { x: 100, y: 100 },
      sceneId: "scene-1",
      levelId: "level-1",
      type: "pointer",
    },
  ]);
});

test("starts and stops the local pointer", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.start();
  assert.deepEqual(pointerCalls.at(-1), ["showPointer", "user-1"]);

  manager.stop();
  assert.deepEqual(pointerCalls.at(-1), ["hidePointer", "user-1"]);
  assert.deepEqual(emitted.at(-1), [`module.${MODULE_ID}`, { senderId: "user-1", stop: true }]);
});
