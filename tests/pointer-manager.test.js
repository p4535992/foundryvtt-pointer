/**
 * Exercise the pointer transport, controls and canvas hooks.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";

const socketHandlers = new Map();
const emitted = [];
const hooks = new Map();
const pointerCalls = [];

globalThis.PIXI = { Container: class {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.game = {
  socket: {
    on: (name, handler) => socketHandlers.set(name, handler),
    emit: (...args) => emitted.push(args),
  },
  user: { id: "user-1" },
  users: [],
};
globalThis.Hooks = { on: (name, handler) => hooks.set(name, handler) };
globalThis.canvas = {
  scene: { id: "scene-1" },
  stage: { scale: { x: 1 } },
  controls: {
    addChild: (child) => child,
    pointer: {
      destroy: () => pointerCalls.push(["destroy"]),
      hidePointer: (id) => pointerCalls.push(["hidePointer", id]),
      movePointer: (id, position) => pointerCalls.push(["movePointer", id, position]),
      ping: (options) => pointerCalls.push(["ping", options]),
      getMouseWorldCoord: () => ({ x: 100, y: 100 }),
      updatePointerPosition: (id, position) => pointerCalls.push(["updatePointerPosition", id, position]),
      showPointer: (id) => pointerCalls.push(["showPointer", id]),
      updateUserColor: (user) => pointerCalls.push(["updateUserColor", user.id]),
      update: (user) => pointerCalls.push(["update", user.id]),
    },
  },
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
  pointerCalls.length = 0;
}

test("registers the module socket channel and the canvas hook", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();

  assert.equal(typeof socketHandlers.get(`module.${MODULE_ID}`), "function");
  assert.equal(typeof hooks.get("canvasReady"), "function");
});

test("applies remote pointer, ping and stop messages", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();
  const handler = socketHandlers.get(`module.${MODULE_ID}`);

  handler({ type: "pointer", senderId: "user-2", position: { x: 50, y: 50 }, sceneId: "scene-1" });
  assert.deepEqual(pointerCalls.at(-1), ["movePointer", "user-2", { x: 50, y: 50 }]);

  handler({ type: "ping", senderId: "user-2", position: { x: 200, y: 200 }, sceneId: "scene-1" });
  assert.equal(
    pointerCalls.some(([name]) => name === "ping"),
    true,
  );
  assert.deepEqual(pointerCalls.at(-1), ["animatePan", { x: 200, y: 200, scale: undefined }]);

  handler({ stop: true, senderId: "user-2" });
  assert.deepEqual(pointerCalls.at(-1), ["hidePointer", "user-2"]);
});

test("ignores messages from another scene", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.registerHooks();
  const handler = socketHandlers.get(`module.${MODULE_ID}`);

  handler({ type: "pointer", senderId: "user-2", position: { x: 1, y: 1 }, sceneId: "other-scene" });
  assert.deepEqual(pointerCalls, []);
});

test("shows a ping locally and broadcasts it", () => {
  resetCalls();
  const manager = new PointerManager();
  manager.ping({ position: { x: 300, y: 300 }, force: true });

  assert.equal(
    pointerCalls.some(([name]) => name === "ping"),
    true,
  );
  assert.deepEqual(pointerCalls.at(-1), ["animatePan", { x: 300, y: 300, scale: 1 }]);
  assert.deepEqual(emitted.at(-1), [
    `module.${MODULE_ID}`,
    {
      senderId: "user-1",
      position: { x: 300, y: 300 },
      sceneId: "scene-1",
      type: "ping",
      force: true,
      scale: 1,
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
