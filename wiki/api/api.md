# Module API

Macros and other modules can access the API at `game.modules.get("pointer").api` after Foundry's `init` hook. In a running world, try this in the browser console.

```js
const api = game.modules.get("pointer").api;
await api.whenReady;
console.log(api.getStatus());
await api.openSettings();
```

## Editor support

From a checkout, run `npm ci` and `npm run types`. A JavaScript macro source at the checkout root can use the generated public interface through a JSDoc import.

```js
/** @param {typeof import("./.generated/types/src/scripts/api.js").moduleApi} api */
export async function inspectModule(api) {
    return (await api.whenReady).getStatus();
}
```

## Readiness and status

- `id`, `title`, and `version` identify the running module.
- `status` starts as `"initializing"` and becomes `"ready"` or `"failed"`. The boolean `ready` is true once initialization succeeds.
- `whenReady` resolves to the API instance on success. If initialization fails, it rejects with the same `Error` exposed by `error`. Before a failure, `error` is `null`.
- `getStatus()` returns a snapshot with `id`, `title`, `version`, `ready`, `status`, `socketActive`, and `socketProvider`. The provider is `"foundry"` while the service is active and `null` otherwise.
- `openSettings()` and its alias `open()` wait for readiness and return a promise for the rendered settings application.

A ready client reports:

```json
{
    "id": "pointer",
    "title": "PnP - Pointer and Pings!",
    "version": "14.0.0",
    "ready": true,
    "status": "ready",
    "socketActive": true,
    "socketProvider": "foundry"
}
```

An integration that starts before the module can register a listener for the module-specific ready hook. Foundry passes the initialized API to the callback.

```js
Hooks.once("pointer.ready", (api) => {
    console.log(api.getStatus());
});
```

## Remote calls

After `await api.whenReady`, use `api.socket` for named calls to other clients. The active service is also available at `game.modules.get("pointer").socket`. The built-in `getStatus` action returns the receiving client's status snapshot.

```js
const gmStatus = await api.socket.executeAsGM("getStatus", {}, { timeout: 5000 });
console.log(gmStatus);
```

- `executeAsGM(action, payload?, options?)` and `executeAsUser(action, userId, payload?, options?)` return a promise for one recipient's result. The GM call requires an active GM.
- `executeForUsers(action, userIds, payload?, options?)`, `executeForEveryone(action, payload?, options?)`, and `executeForOthers(action, payload?, options?)` return a promise for a map keyed by Foundry user, with a fulfilled or rejected result for each recipient.
- The payload defaults to `{}` and accepts a JSON object or array. Set `options.timeout` in milliseconds to limit how long the caller waits. Remote calls require Foundry's `QUERY_USER` permission and the action's authorization.

The pointer, ping and control state does not travel through these queries. It uses the module's own realtime socket channel, described in the [runtime guide](../runtime.md#realtime-pointer-transport).

See the [runtime guide](../runtime.md) for action registration and authorization, and the [socketlib migration guide](../socketlib-migration.md) for the optional `api.socket.compat` interface.

## Cursor visibility

Every user can hide their own cursor and ruler from the other clients, except while their ping is drawn. The visibility is stored as the `hidden` flag of the module on the user document (`user.getFlag("pointer", "hidden")`), so every client applies the same state.

| Method                  | Result                                                      | Who may call it                                    |
| ----------------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `hideCursor(userId?)`   | Promise resolving to `true` once the cursor is hidden       | The user themselves, or a game master for any user |
| `showCursor(userId?)`   | Promise resolving to `false` once the cursor is shown again | The user themselves, or a game master for any user |
| `toggleCursor(userId?)` | Promise resolving to the hidden state after the toggle      | The user themselves, or a game master for any user |

`userId` defaults to the current user. The methods resolve to the hidden state after the call, and return `false` without writing anything when the world setting **Hide cursor** (`pointer.hideCursor`) is disabled, the caller may not change that user, or the user does not exist.

```js
const api = game.modules.get("pointer").api;
await api.whenReady;

// Hide your own cursor and ruler from the other clients.
await api.hideCursor();

// As game master, hide and then show the cursor of another user.
await api.hideCursor("playerUserId");
await api.showCursor("playerUserId");

// Toggle your own cursor; the result is the hidden state afterwards.
const hidden = await api.toggleCursor();
console.log(hidden);
```

The same state is toggled by the Players list button, the **Hide Cursor** and **Show Cursor** Players list context menu entries, and the **Hide or show your cursor** keybinding (`Alt + C` by default). A ping placed by a hidden user shows its cursor at the ping position while the ping is drawn and hides it again afterwards. The module strips the cursor and ruler from the activity broadcast of a hidden user and clears the cursor and ruler already drawn on the other clients; see the [runtime guide](../runtime.md#cursor-visibility-and-scene-drag-and-drop) for the wrappers.

## Feature toggles

Every user can disable the `pointer`, `ping` and `forcePing` features for themselves, and the game master can disable any of them for any user. The state is stored as the `disabled` flag of the module on the user document (`user.getFlag("pointer", "disabled")`), an array of the disabled feature ids, so every client applies the same state.

| Method                         | Result                                                         | Who may call it                                    |
| ------------------------------ | -------------------------------------------------------------- | -------------------------------------------------- |
| `disableFeature(feature, id?)` | Promise resolving to `true` once the feature is disabled       | The user themselves, or a game master for any user |
| `enableFeature(feature, id?)`  | Promise resolving to `false` once the feature is enabled again | The user themselves, or a game master for any user |
| `toggleFeature(feature, id?)`  | Promise resolving to the disabled state after the toggle       | The user themselves, or a game master for any user |

`feature` is `"pointer"`, `"ping"` or `"forcePing"`, and `userId` defaults to the current user. The methods resolve to the disabled state after the call, and return `false` without writing anything when the world setting of that feature (`pointer.pointer`, `pointer.ping` or `pointer.forcePing`) is disabled, the caller may not change that user, the user does not exist, or the feature is unknown. The force ping belongs to the game master, so only a game master user can have it changed.

```js
const api = game.modules.get("pointer").api;
await api.whenReady;

// Disable your own pings, then enable them again.
await api.disableFeature("ping");
await api.enableFeature("ping");

// As game master, disable the pointer of another user and toggle a force ping.
await api.disableFeature("pointer", "playerUserId");
const disabled = await api.toggleFeature("forcePing", "otherGmUserId");
console.log(disabled);
```

The same state is toggled by the Players list buttons, the **Disable Pointer**/**Enable Pointer**, **Disable Ping**/**Enable Ping** and **Disable Force Ping**/**Enable Force Ping** Players list context menu entries, and the **Disable or enable your pointer**, **Disable or enable your ping** and **Disable or enable your force ping** keybindings, which start unbound. A disabled pointer feature hides the pointer of that user on every client, a disabled ping feature drops the module pings of that user, and a disabled force ping feature draws the force pings of that user without moving any camera; see the [runtime guide](../runtime.md#feature-toggles) for the enforcement points.

## Settings application

`api.openSettings()` renders the module's diagnostics window. The design studio is a separate Foundry settings menu entry, registered as **Configure Settings → PnP - Pointer and Pings! → Settings and Design Studio**. It is not part of the public API.

## Documenting a derived module

Keep this page as the public API reference for your module. When you expose a method or remote action, document its name, arguments, result, readiness and permission requirements, and a working example.
