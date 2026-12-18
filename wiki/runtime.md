# Runtime architecture

The runtime is JavaScript ES modules targeting Foundry VTT 14. Foundry loads the generated `module.js` declared by the manifest. Vite bundles the runtime, compiles Sass, and prepares static resources. The design studio and the native query service are ordinary module features; neither needs socketlib or an installed libWrapper module.

## Source layout

| Path                                           | Responsibility                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/module.json`                              | Package identity, compatibility, resource paths, and source version                      |
| `src/module.js`                                | Stylesheet import and one call to register lifecycle hooks                               |
| `src/scripts/constants.js`                     | Literal `MODULE_ID`, `MODULE_TITLE`, and `MODULE_VERSION`; derived paths, flags and keys |
| `src/scripts/hooks/`                           | Foundry `init`, `setup`, and `ready` handlers                                            |
| `src/scripts/api.js`                           | `ModuleApi`, readiness, status, and settings-window access                               |
| `src/scripts/module-registry.js`               | API attachment and guarded runtime socket alias                                          |
| `src/scripts/socket/module-socket.js`          | `ModuleSocket`, backed by native Foundry queries                                         |
| `src/scripts/socket/handlers.js`               | Named remote actions and their authorization policies                                    |
| `src/scripts/socket/socketlib-proxy.js`        | Opt-in socketlib-style instance methods over the native service                          |
| `src/scripts/settings.js`                      | Settings registration, client debug access and the issue-tracker link                    |
| `src/scripts/settings-reset.js`                | Reset the module's visible settings                                                      |
| `src/scripts/context-menus.js`                 | Players list and scene context menu entries                                              |
| `src/scripts/go-to-player.js`                  | Follow the scene and token another user is viewing                                       |
| `src/scripts/pull-players.js`                  | Open the player chooser for a scene                                                      |
| `src/scripts/where-is-my-token.js`             | Open the scene that holds one of the user's tokens                                       |
| `src/scripts/cursor-visibility.js`             | Per-user cursor and ruler hiding, Players list toggle and keybinding                     |
| `src/scripts/feature-toggles.js`               | Per-user pointer, ping and force ping toggles and Players list buttons                   |
| `src/scripts/scene-drop.js`                    | Players list drag source and scene drop targets                                          |
| `src/scripts/handlebars-helpers.js`            | Module-scoped template helper registration during init                                   |
| `src/scripts/logger.js`                        | Module diagnostics and user-facing error reporting                                       |
| `src/scripts/motion.js`                        | Read the browser's reduced-motion preference                                             |
| `src/scripts/pointer-defaults.js`              | Authored designs, control defaults and per-user design resolution                        |
| `src/scripts/pointer-manager.js`               | Realtime pointer transport, canvas ping dispatch and the local control state             |
| `src/scripts/keybindings.js`                   | Foundry keybindings, mouse controls and the stored control format                        |
| `src/scripts/pixi/pointer.js`                  | `Pointer` canvas container                                                               |
| `src/scripts/pixi/ping.js`                     | `PointerPing` and the `CONFIG.Canvas.pings.styles.pointer` registration                  |
| `src/scripts/pixi/container.js`                | Per-user pointer containers on the canvas                                                |
| `src/scripts/applications/module-settings.js`  | `ModuleSettingsApplication`                                                              |
| `src/scripts/applications/pointer-settings.js` | `PointerSettingsMenu` design studio                                                      |
| `src/scripts/applications/pull-players.js`     | `PullPlayersApplication` player chooser                                                  |
| `src/scripts/wrappers.js`                      | Optional libWrapper registrations for ping pull, cursor visibility and rulers            |
| `src/scripts/lib/libwrapper-shim.js`           | Attributed, limited libWrapper fallback                                                  |
| `src/lang/`                                    | Translation JSON rooted under the module id (`pointer`)                                  |
| `src/templates/`                               | Diagnostics, design studio, designer and player chooser templates                        |
| `src/styles/module.scss`                       | Styles scoped using injected `$module-id`                                                |
| `src/assets/`                                  | Static assets, including the module icon and the design artwork                          |

Keep feature logic in the component that owns it. Add focused service or feature directories as the module grows. The module needs no service container or additional event bus.

## Identity and generated resources

Only `src/module.json`, `package.json`, and `src/scripts/constants.js` need manual identity edits. Keep the three versions identical, the package name equal to the module id and `MODULE_ID`, and the manifest title equal to `MODULE_TITLE`. Constants are explicit exported string literals; paths, query names, and localization keys derive from them.

The source language root is the module id (`pointer`). Build, watch, and hot mode validate that root against the manifest id. Sass receives `$module-id` from Vite, so `.#{$module-id}` scopes the module styles. Application class names and template filenames remain generic. See [configuration](configuration.md) for the identity contract.

Release packaging preserves the source version and generates release URLs. The API reports the installed package version, with `MODULE_VERSION` as a development fallback.

## Initialization and readiness

| Stage   | Work                                                                                                                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init`  | Register the settings and the design studio menu, attach `ModuleApi`, register named query handlers, register helpers, pointer hooks, context menus, cursor visibility, feature toggles and scene drag and drop |
| `setup` | Read persisted settings, configure module logging, and register explicitly configured wrappers                                                                                                                  |
| `ready` | Preload the templates, activate the socket service, expose its runtime alias, install the pointer controls, and resolve readiness                                                                               |

Foundry does not await promises returned by hook callbacks. The API therefore owns a `whenReady` promise. Add new asynchronous startup work to this sequence before marking the module ready.

The API is available after `init` at the public path:

```js
const api = game.modules.get(MODULE_ID).api;
await api.whenReady;
await api.openSettings();
```

Import `MODULE_ID` from the constants module when writing module source. In a browser console, substitute the literal id from your manifest. Integrations initialized before this module should look up the API from their `ready` hook or observe `MODULE_ID + ".ready"`.

| API member         | Contract                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- |
| `id`               | Module id                                                                           |
| `title`            | Module title                                                                        |
| `version`          | Installed package version, with the literal source constant as fallback             |
| `ready`            | Whether initialization completed successfully                                       |
| `status`           | `initializing`, `ready`, or `failed`                                                |
| `error`            | Preserved initialization error, or `null`                                           |
| `whenReady`        | Promise resolving to the API or rejecting with the initialization failure           |
| `open()`           | Wait for readiness and render the diagnostics application                           |
| `openSettings()`   | Alias for `open()`                                                                  |
| `getStatus()`      | Read-only status snapshot                                                           |
| `hideCursor()`     | Hide the cursor and ruler of a user; the current user by default                    |
| `showCursor()`     | Show the cursor and ruler of a user again; the current user by default              |
| `toggleCursor()`   | Toggle the cursor and ruler visibility of a user; the current user by default       |
| `disableFeature()` | Disable the pointer, ping or force ping of a user; the current user by default      |
| `enableFeature()`  | Enable the pointer, ping or force ping of a user again; the current user by default |
| `toggleFeature()`  | Toggle the pointer, ping or force ping of a user; the current user by default       |
| `socket`           | Canonical `ModuleSocket` service; present from init, inactive until ready           |

`getStatus()` returns `{ id, title, version, ready, status, socketActive, socketProvider }`. The provider is `"foundry"` while the service is active and `null` otherwise.

Concurrent opening calls share the same in-flight operation and application instance. Rendering failures permit a later opening attempt; initialization failures remain failures for that page session. Startup errors are reported, and the readiness promise retains the original rejection.

## Public socket access

Use **`game.modules.get(MODULE_ID).api.socket`** as the canonical service path. After readiness, while the service is active, the public convenience alias is **`game.modules.get(MODULE_ID).socket`**. Both refer to the same service instance.

```js
const module = game.modules.get(MODULE_ID);
const api = module.api;
await api.whenReady;

const socket = api.socket;
const runtimeAlias = game.modules.get(MODULE_ID).socket;
console.assert(runtimeAlias === socket && socket.active);

const gmStatus = await socket.executeAsGM("getStatus", {}, { timeout: 5000 });
console.log(gmStatus);
```

Foundry's `module.socket` field is also the core manifest flag. The source manifest keeps `"socket": true` as a boolean. The registry helper installs the runtime alias only when it finds an independent writable boolean property and confirms that `module.toObject(true).socket` and `module.toJSON().socket` remain boolean. It restores the original property if serialization changes and refuses unknown accessors.

This guard is a deliberate compatibility check, not evidence of completed Foundry runtime verification. Test the alias and manifest serialization on the actual supported build. The service uses native query APIs; enabling the raw module socket namespace in the manifest does not make raw messages part of this service.

## Native query contract

`ModuleSocket` is an original adapter over [CONFIG.queries](https://foundryvtt.com/api/v14/variables/CONFIG.queries.html), [User.query](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html#query), and [User.queryMany](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html#queryMany). It uses core request handling and timeouts.

Register each action on every client during `init`:

```js
moduleSocket.register(
    "readSummary",
    async (payload, { user }) => ({ requesterId: user.id, requested: payload.label }),
    {
        authorize: (user, payload) => user.active && typeof payload.label === "string",
    },
);
```

The service prefixes the action with `MODULE_ID + "."`. Action names start with a letter and contain only letters, digits, underscores, or hyphens. Duplicate or conflicting registrations are refused. Repeating the same registration is safe only when its handler, policy, and registry entry are unchanged.

The handler receives `(payload, { user })`. The authorization function receives `(user, payload)` and may be asynchronous; it must resolve to exactly `true`. Omitting it permits GM callers only. The module registers only `getStatus`, with an explicit policy allowing active users to read its status. It registers that operation separately on the native and compatibility interfaces.

The service resolves the caller from core's query context back to the canonical active User in `game.users`. A claimed user id inside the payload never replaces that caller. Feature handlers must still validate operation-specific fields, ownership, and permissions before making changes. The current caller also needs the core [QUERY_USER permission](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html).

Payloads must be JSON objects or arrays, without cycles or class instances. Return a JSON value from the handler; use `null` when there is no result. Document instances, functions, undefined values, and Error objects are not serializable service results.

| Method                                                         | Behavior                                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `executeAsUser(action, userId, payload = {}, options = {})`    | Query one active user and return its result                                       |
| `executeAsGM(action, payload = {}, options = {})`              | Query the one user selected by `game.users.activeGM`; fail when none is available |
| `executeForUsers(action, userIds, payload = {}, options = {})` | Query a unique set of active users; duplicate ids are queried once                |
| `executeForEveryone(action, payload = {}, options = {})`       | Query all active users, including the current user                                |
| `executeForOthers(action, payload = {}, options = {})`         | Query active users other than the current user                                    |

`options.timeout` is a positive finite duration in milliseconds; the service default is 10,000 ms. Self-targeted calls use the same native query path and authorization checks. Unknown or inactive targets fail explicitly.

Multi-user methods return core's `Map<User, PromiseSettledResult>` unchanged. Inspect each outcome:

```js
const results = await api.socket.executeForEveryone("getStatus");
for (const [user, outcome] of results) {
    if (outcome.status === "fulfilled") console.log(user.name, outcome.value);
    else console.warn(user.name, outcome.reason);
}
```

These calls collect settled outcomes; they do not promise socketlib's fire-and-forget broadcast semantics. Errors propagate through core's promises or individual settled results. There are no automatic retries or alternate transports. A timeout is not a safe signal to repeat a write: the remote action may already have run. Define an explicit idempotency policy before adding retries to a mutating feature.

Socketlib remains useful for projects with different compatibility or API requirements. Its [current README](https://github.com/farling42/foundryvtt-socketlib/blob/develop/README.md) recommends considering native queries on Foundry 14+, and its [official package](https://foundryvtt.com/packages/socketlib) declares Foundry 14 compatibility. This module has no socketlib dependency, fallback, or copied socketlib implementation.

## Opt-in SocketlibProxy

`ModuleSocket.compat` lazily creates and caches a `SocketlibProxy` backed by that service. Register compatibility handlers on every client inside `registerSocketHandlers` during init, then wait for `api.whenReady` before executing them. The module registers its read-only `getStatus` operation on both interfaces during init, so both share the same readiness and lifetime.

After readiness, **`game.modules.get(MODULE_ID).socket.compat`** and **`game.modules.get(MODULE_ID).api.socket.compat`** refer to the same proxy. Its `active` and `provider` getters reflect the native service. It introduces no independent transport or socketlib readiness event.

The proxy's calls use variadic handler arguments. `executeAsGM` and `executeAsUser` await and return the result; `undefined` results are preserved. The `executeFor*` methods resolve after initiating native fan-out, including self-targeted queries, without awaiting remote handlers. Later failures go to an error reporter, with `logger.error` as the default. Use the unchanged native API when the caller needs per-user settled outcomes or explicit per-call timeout options.

Registration defaults to GM caller authorization. An explicit `authorize(user, ...args)` policy can permit other callers and must resolve to exactly `true`. Ordinary function handlers receive a frozen `this.socketdata.userId` from the canonical core caller; arrow functions retain lexical `this`. QUERY_USER, JSON serialization, native timeouts, and operation-specific permission checks still apply.

The [socketlib migration guide](socketlib-migration.md) lists the supported instance methods, handler-reference lookup, recipient selection, lifecycle helpers, and error behavior. This is an original API adapter, not a replacement for every socketlib integration or its global API.

## Realtime pointer transport

The pointer state is high-frequency and ephemeral, so it does not use the request/response query service. `PointerManager` uses Foundry's module socket channel `module.pointer` through the global `game.socket`:

| Message                                                     | Meaning                                        |
| ----------------------------------------------------------- | ---------------------------------------------- |
| `{ senderId, position, sceneId, levelId, type: "pointer" }` | The sender's pointer moved to a world position |
| `{ senderId, stop: true }`                                  | The sender released the pointer control        |

The manager throttles pointer messages to 30 frames per second and sends them over `game.socket.volatile`, because a lost pointer position is replaced by the next one. Stop messages use the reliable `game.socket.emit` path. Messages whose `sceneId` or `levelId` does not match the receiving canvas are not drawn: they hide the sender's pointer instead, so a pointer never stays on a scene or level the sender left. A missing `levelId` on either side keeps the message valid. A user without the **Show Cursor** permission neither broadcasts its pointer nor sees another user's pointer, matching Foundry's own cursor visibility.

Pings do not use this channel. `PointerManager.ping` calls Foundry's `canvas.ping(position, { style: "pointer", pull, zoom, pointer: { userId } })`, which broadcasts the ping through the user activity API and draws it locally through `canvas.controls.handlePing`. The module registers `CONFIG.Canvas.pings.styles.pointer` during `init`; its `PointerPing` class extends `foundry.canvas.interaction.Ping`, draws the sender's ping design and uses the design `pingDuration` as Foundry's animation duration. Foundry therefore owns scene and level filtering, the off-screen arrow, the photosensitive style fallback and the `pull` pan of the game master's force ping. The ping control requires the **Ping Canvas** permission, as Foundry's own ping does.

Foundry 14 levels are embedded `Level` documents of a `Scene` (`scene.levels`), and the viewed level is `canvas.level`; `game.user.viewedScene` and `game.user.viewedLevel` are broadcast with each activity message. The receiving client drops the whole activity, ping included, unless the sender's `viewedScene` and `viewedLevel` match its own scene and level, and `ControlsLayer#handlePing` repeats the scene check before drawing. A force ping therefore never draws or pans on a client that views another scene or another level, and the pull never changes the viewer's scene or level. Switching scene or level redraws the canvas, so `canvasTearDown` and `canvasReady` rebuild the pointer container and no pointer survives the switch.

The force-ping pan uses `canvas.animatePan`; when the browser requests reduced motion, the module's `ControlsLayer#handlePing` wrapper pans with `canvas.pan` instead and clears the `pull` flag so Foundry does not pan twice. The same wrapper clears `pull` on the module's own pings when the client setting `pointer.pingPull` (**Move camera on force ping**) is disabled, so the ping is drawn without moving the camera; Foundry's own pull pings are left untouched. The reduced-motion preference also disables the rotation and scale timelines of a design.

`PointerManager` registers `game.socket.on("module.pointer", …)` during `init` and listens for `canvasReady`, `canvasTearDown`, `createUser`, `deleteUser` and `userConnected`. `canvasReady` installs a fresh `PointerContainer` and re-shows the local pointer when the pointer control is still held; `canvasTearDown` destroys the container before Foundry tears the canvas down and, while the pointer is active, sends a stop message so the other clients hide it across a scene or level switch. The container creates the local user's pointer design immediately and the design of every other user on first use, so offline users allocate no textures. `createUser` adds a late user, `deleteUser` destroys that user's design and `userConnected` hides the pointer of a user who disconnected.

The local control state lives in `keybindings.js`. `registerKeybindings` registers the `pointer`, `ping`, `forcePing`, `noPull`, `togglePointer`, `togglePing` and `toggleForcePing` actions during `init`, so they appear in Foundry's **Configure Controls** screen; the force-ping, no-pull and toggle-force-ping actions are GM-only, and the three toggle actions start unbound. The pointer, ping and force ping controls check `isFeatureEnabled` before they act, so a feature disabled for the user or by its world setting ignores its control. `initializeControls` reads the user flag `pointer.settings`, merges it with the authored defaults from `pointer-defaults.js`, installs mouse listeners only for controls stored as mouse buttons and mirrors the keyboard controls into Foundry's keybindings with `game.keybindings.set`. A stored control is a display string such as `X`, `Shift + X`, `Left Click` or `Shift + Right Click`; `parseControl` converts it to a `KeyboardEvent#code` binding or a mouse button and modifier list. `clientSettingChanged` copies a binding changed in Configure Controls back into the user flag, while an empty binding keeps the stored control. `getKey` and `getModifier` translate keyboard events for the design studio picker.

The `noPull` action (**Ping without moving the camera**, `N` by default) is a hold keybinding that is not part of the stored controls. While it is held, `placePing` sends the force ping with `pull: false`, so that single ping is drawn on every client without moving a view; releasing the key restores the pull, and a window blur clears the held state. It complements the persistent `pointer.pingPull` client setting, which is read by the `ControlsLayer#handlePing` wrapper instead.

This channel is separate from `ModuleSocket`. It has no authorization layer of its own and carries only positional data for active users; do not send commands or secrets through it. The module socket namespace in the manifest is enabled because the channel is part of the module's design.

## Cursor visibility and scene drag and drop

`cursor-visibility.js` lets every user hide their own cursor and ruler from the other clients. The state is the user flag `pointer.hidden` (`FLAGS.hidden`), read through `isCursorHidden(user)`; the world setting `pointer.hideCursor` (**Hide cursor**, enabled by default) gates the whole feature, so with the setting off `isCursorHidden` is always false and the module stops stripping cursors and rulers from the next activity messages. `canToggleCursor(userId)` allows the user themselves and the game master for any user; `setCursorHidden(userId, hidden)` writes the flag and `toggleCursorHidden(userId)` flips it. `ModuleApi` exposes the same operations as `hideCursor`, `showCursor` and `toggleCursor`, documented in the [API guide](api/api.md#cursor-visibility).

The feature is wired through four wrappers and two hooks:

| Integration                 | Effect                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `User#broadcastActivity`    | Drops `cursor` and a drawn `ruler` from the broadcast of a hidden user, keeping pings, targets, scene and level; a ruler clear stays so a ruler drawn before hiding is removed |
| `Cursor#refreshVisibility`  | Keeps the cursor of a hidden user invisible, unless its ping is being drawn                                                                                                    |
| `ControlsLayer#updateRuler` | Clears the ruler of a hidden user instead of drawing the measurement it broadcast                                                                                              |
| `ControlsLayer#handlePing`  | Shows the cursor of a hidden remote sender at the ping, remembers the ping in `beginCursorPing` and hides the cursor again with `hideUserCursor` once the ping is drawn        |
| `updateUser`                | Clears the cursor with `getCursorForUser(user.id).visible = false` and the ruler with `updateRuler(user, null)` when the flag changes, then refreshes the Players list toggle  |
| `renderPlayers`             | Adds the cursor toggle button (`.pointer-cursor-toggle`) to the entries the current user may change and marks the draggable entries                                            |

`registerCursorVisibility` registers the `hideCursor` keybinding action (**Hide or show your cursor**, `Alt + C` by default) and the `updateUser` hook; the broadcast filter and the canvas wrappers are declared in `wrappers.js`. The Players list toggle is a `<button>` with `aria-pressed`, an `aria-label` and the eye icon, and it reads its state from the user flag, so a change made by another client or by the API updates it on the next render or flag change. The Players list context menu offers **Hide Cursor** and **Show Cursor** with the same permission rule.

`scene-drop.js` makes a Players list entry a drag source and the scene navigation and scene directory entries drop targets. `decoratePlayerDrag` sets `draggable` on the entries `canDragUser(userId)` accepts: online users for the game master, and the user's own entry for a player. A drag start writes the user id under the module data type `application/x-pointer-user`, so a native scene drag, which uses another type, is left untouched. The scene containers are wired once with capture listeners for `dragenter`, `dragover`, `dragleave` and `drop`; they call `stopPropagation` and `preventDefault` only for the module data type, so Foundry's own scene reorder and directory drop handlers never see a dragged player. The scene entry under the pointer receives the `pointer-drop-target` class while the drag is over it. On drop, `dropPlayerOnScene(userId, sceneId, levelId)` refuses an unknown scene and a scene the user cannot see, then calls `scene.pullUsers([userId], { level })` for the game master, or `scene.view({ level })` for a player dropping their own entry on another scene. The level comes from `data-level-id` when the scene navigation entry exposes it.

Both features are registered during `init` by `registerCursorVisibility` and `registerSceneDrop`. The `renderPlayers`, `renderSceneNavigation` and `renderSceneDirectory` hooks resolve their element through `renderElement(application, rendered)`, which prefers `application.element` and falls back to a rendered element passed as the second argument, covering the ApplicationV2 and classic hook signatures.

## Feature toggles

`feature-toggles.js` lets every user disable the `pointer`, `ping` and `forcePing` features for themselves, and the game master for any user. The state is the user flag `pointer.disabled` (`FLAGS.disabled`), an array of the disabled feature ids, read through `isFeatureDisabled(user, feature)` and `isFeatureEnabled(feature, user)`. Each feature id is also the key of its world setting, `pointer.pointer`, `pointer.ping` and `pointer.forcePing` (**Enable pointer**, **Enable ping**, **Enable force ping**, all enabled by default); `isFeatureSettingEnabled(feature)` reads that setting, so with the setting off the feature is unavailable to everyone and its toggles disappear. `canToggleFeature(userId, feature)` allows the user themselves and the game master for any user, and only a game master entry exposes the force ping. `setFeatureDisabled(userId, feature, disabled)` writes the flag and `toggleFeatureDisabled(userId, feature)` flips it. `ModuleApi` exposes the same operations as `disableFeature`, `enableFeature` and `toggleFeature`, documented in the [API guide](api/api.md#feature-toggles).

The feature is wired through these integration points:

| Integration          | Effect                                                                                                                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pointer-manager.js` | Refuses `start` and `_mouseMove` when the pointer feature is disabled, hides the pointer of a disabled sender in `_socketHandler`, refuses `ping` when the ping or force ping feature is disabled, and stops the local pointer on the `updateUser` flag change |
| `keybindings.js`     | Guards the pointer, ping and force ping controls and the mouse controls with `isFeatureEnabled`, and registers the `togglePointer`, `togglePing` and `toggleForcePing` actions                                                                                 |
| `wrappers.js`        | Drops a module ping of a sender whose ping feature is disabled in `ControlsLayer#handlePing`, and clears the `pull` of a force ping whose sender disabled the force ping feature                                                                               |
| `settings.js`        | Registers the three world settings with `refreshFeatureToggles` as `onChange`                                                                                                                                                                                  |
| `updateUser`         | Refreshes the Players list buttons and hides the pointers of the users whose pointer feature is disabled when the flag changes                                                                                                                                 |
| `renderPlayers`      | Adds the feature toggle buttons (`.pointer-feature-toggle`) through `decorateFeatureToggles`, called beside the cursor toggle and the drag source                                                                                                              |

`registerFeatureToggles` registers the `updateUser` hook during `init`; the toggle keybindings are registered by `registerKeybindings` and start unbound. The Players list button is a `<button>` with `data-feature`, `aria-pressed`, an `aria-label` and the feature icon, and it reads its state from the user flag, so a change made by another client or by the API updates it on the next render or flag change. The Players list context menu offers **Disable**/**Enable** entries for each feature with the same permission rule.

## Design studio and controls

`PointerSettingsMenu` extends Foundry's [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) with `HandlebarsApplicationMixin`. It renders `templates/pointer-settings.hbs` with three tabs and includes `templates/designer.hbs` as a partial.

- The **Info** tab documents the module and links to the issue tracker and changelog.
- The **General** tab edits the per-user controls and shows the GM action that copies the GM's settings to every user.
- The **Chooser** tab selects the pointer and ping designs, creates and deletes designs, and hosts the live PIXI preview.

The world setting `pointer.collection` stores the designs available to every user. The user flag `pointer.settings` stores the selected design ids and the control strings. `pointer-defaults.js` holds the authored designs and default controls; the settings application, the canvas containers and the ping style merge stored values over those defaults.

The three control inputs are picker-only text fields. The first click or key press focuses a field and the next one stores the picked control: a mouse button with its modifiers, or a key with its modifiers. The stored keyboard controls are mirrored into Foundry's keybindings, so the same actions can also be changed in **Configure Controls**.

Only users with the `SETTINGS_MODIFY` permission can create, edit or delete designs. The preview uses the canvas `PIXI` namespace provided by Foundry; the module never imports or bundles PIXI.js.

Foundry 14 reads the ApplicationV2 form options `handler`, `submitOnChange` and `closeOnSubmit`; `submitOnClose` belongs to the legacy FormApplication and is ignored by ApplicationV2, so the studio does not declare it. A submit saves the edited design once and then stores the user's selection in the user flag.

Write Handlebars subexpressions inside HTML attributes with single-quoted string arguments, for example `title="{{pointer-t 'General.delete'}}"`. Prettier escapes double quotes to `&quot;` when it formats a double-quoted attribute, and Foundry's Handlebars parser rejects that entity inside an expression.

## Context menu tools

`context-menus.js` registers eleven entries during init. Foundry 14 builds the Players list menu entries once per application and calls the hook with the application and the mutable entry list, so the module pushes its entries once and reads the world setting inside `visible` instead of when the hook runs. Toggling **Go to player**, **Pull players to scene**, **Where is my token**, **Hide cursor**, **Enable pointer**, **Enable ping** or **Enable force ping** therefore hides or shows the entries the next time the menu opens, without a reload.

| Hook                     | Fired by                                          | Entry                                  | Target data              | Audience                                                 |
| ------------------------ | ------------------------------------------------- | -------------------------------------- | ------------------------ | -------------------------------------------------------- |
| `getUserContextOptions`  | Players list, selector `.player`                  | `pointer.ContextMenu.GoToPlayer`       | `target.dataset.userId`  | Game Master                                              |
| `getUserContextOptions`  | Players list, own `.player` entry                 | `pointer.ContextMenu.WhereIsMyToken`   | `target.dataset.userId`  | Every user                                               |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.HideCursor`       | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.ShowCursor`       | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.DisablePointer`   | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.EnablePointer`    | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.DisablePing`      | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, `.player` entry                     | `pointer.ContextMenu.EnablePing`       | `target.dataset.userId`  | Every user for their own entry; Game Master for any user |
| `getUserContextOptions`  | Players list, game master `.player` entry         | `pointer.ContextMenu.DisableForcePing` | `target.dataset.userId`  | Game Master for a game master entry                      |
| `getUserContextOptions`  | Players list, game master `.player` entry         | `pointer.ContextMenu.EnableForcePing`  | `target.dataset.userId`  | Game Master for a game master entry                      |
| `getSceneContextOptions` | Scene navigation, selector `.scene`               | `pointer.ContextMenu.PullPlayers`      | `target.dataset.sceneId` | Game Master                                              |
| `getSceneContextOptions` | Scene directory, `.directory-item[data-entry-id]` | `pointer.ContextMenu.PullPlayers`      | `target.dataset.entryId` | Game Master                                              |

Entries use the Foundry 14 shape `{ label, icon, visible(target), onClick(event, target) }`; `label` is localized by the context menu, `visible` receives the HTML element and `onClick` receives the pointer event and that element. The two game master entries require the Game Master role; **Where Is My Token** appears only on the user's own entry, because it always searches the current user's tokens. **Hide Cursor** appears while the cursor of that entry is visible and **Show Cursor** while it is hidden, both only when the world setting **Hide cursor** is enabled and `canToggleCursor` accepts the user. **Disable Pointer** appears while the pointer feature is enabled for that entry and **Enable Pointer** while it is disabled, both only when the world setting **Enable pointer** is enabled and `canToggleFeature` accepts the user; the ping and force ping pairs follow the same rule, and a force ping entry appears only on a game master entry. The pre-14 hooks `getSceneNavigationContext` and `getSceneDirectoryEntryContext` no longer exist in Foundry 14.

`whereIsMyToken()` collects the scenes whose tokens give the current user the `OWNER` permission through `token.testUserPermission`. It opens the only match directly, reports that no scene contains an owned token when the list is empty, and otherwise asks with `foundry.applications.api.DialogV2.input` before calling `scene.view()` on the chosen scene.

`goToPlayer(userId)` reads `user.viewedScene`, switches the canvas with `scene.view()` when needed and pans to the token whose actor matches `user.character` once `canvasReady` fires. When the user already views the current scene it pans immediately. `openPullPlayers(sceneId)` renders `PullPlayersApplication`, an ApplicationV2 form with `templates/pull-players.hbs`, which lists the active users other than the caller and pre-selects the ones that have a character through Foundry's `checked` helper. On submit the form handler reads the checked names and calls `scene.pullUsers(userIds)`, the Foundry 14 API that emits the core `pullToScene` socket for each active user.

The chooser replaces the dialog from the former _Go to or pull player_ module, whose scene context menu failed on Foundry 12: its `defaultOptions` called the removed `mergeObject` global, its template read the removed `scene.data.thumb`, and the scene directory entry was read as `documentId` while the element exposes `data-entry-id`. This module reads `target.dataset.sceneId ?? target.dataset.entryId`, uses `scene.thumb` and `scene.pullUsers`, and never touches those removed globals.

## Settings application, localization, and styles

`ModuleSettingsApplication` uses Foundry's [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) with `HandlebarsApplicationMixin`. It renders `templates/module-settings.hbs`, shows the module identity and current debug state, and changes the real debug setting through `game.settings`.

Debug uses client scope and defaults to false. A player changing it changes that client's diagnostics, not shared world behavior or global hook debugging. Setting definitions are registered during init; saved values are read from setup onward.

The application builds localization keys and resource paths from the constants module. It uses Foundry's built-in `localize` helper. Its generic `ModuleSettingsApplication` class, template filename, and `.module-settings` styles remain reusable after an identity change.

### Writing templates and helpers for Foundry 14

Author application parts as HTML in `.hbs` files under `src/templates/`. Give each part a single outer HTML element and list its template path in `static PARTS` on a class extending `HandlebarsApplicationMixin(ApplicationV2)`. Prepare values in `_prepareContext` and use `_preparePartContext` for part-specific data. For an HTML string outside an application, call `foundry.applications.handlebars.renderTemplate(path, data)`. See [Foundry's application guide](https://foundryvtt.com/api/v14/modules/foundry.applications.html) and [core Handlebars helpers](https://foundryvtt.com/api/v14/modules/foundry.applications.handlebars.html).

The module-scoped registry in `src/scripts/handlebars-helpers.js` owns the `t` helper. It localizes a key relative to the module id, so templates never hard-code the module identity:

```hbs
{{pointer-t "Settings.Controls.header"}}
```

The init hook registers each function as `<module-id>-<name>`. Add further helpers to the class when a reusable display transformation is needed. Regular Handlebars expressions escape returned text. If you rename the module, update its helper names in your templates.

The design studio passes its partial path as the `designerTemplate` context value, so the template does not hard-code the module id either.

## Optional libWrapper integration

The module registers four wrappers in `src/scripts/wrappers.js`:

- `foundry.canvas.layers.ControlsLayer.prototype.handlePing` drops a module ping whose sender disabled the ping feature, clears the `pull` flag of this module's pings when the client disabled **Move camera on force ping** or the sender disabled the force ping feature, and pans instantly when the browser requests reduced motion, then draws the ping without Foundry's own pan. A ping of another scene, or one that arrives before the canvas is ready, is passed through untouched, so the module's own pan path follows the same guard as Foundry and never moves a view for a ping the client does not display. The same wrapper shows the cursor of a hidden remote sender at the ping and hides it again once the ping is drawn.
- `foundry.documents.User.prototype.broadcastActivity` strips the cursor and a drawn ruler from the broadcast of a hidden user, keeping pings, targets, scene and level data and a ruler clear.
- `foundry.canvas.containers.Cursor.prototype.refreshVisibility` keeps the cursor of a hidden user invisible, unless its ping is being drawn.
- `foundry.canvas.layers.ControlsLayer.prototype.updateRuler` clears the ruler of a hidden user instead of drawing the measurement it broadcast.

Add further definitions in `src/scripts/wrappers.js` only when a feature needs them, and prefer public hooks or extension points when they fit.

The adapter selects `globalThis.libWrapper` when available. Its attributed fallback supports basic methods and getters/setters through explicit property paths, preserving the wrapped context and result. It does not promise complete libWrapper priorities, conflict handling, or unregistration. Features needing the full library should declare that dependency.

A successful fallback registration logs a warning once and schedules a localized GM notification after Foundry is ready. Preserve the Rui Pinheiro attribution and the full notices in the distribution.

## Development reloads

CSS can update through Vite hot replacement. Runtime JavaScript, templates, translations, manifest, and asset changes use full-page reloads so registration and readiness restart coherently. There is no custom runtime HMR protocol or automatic rerender of other modules.

## Runtime smoke test

Use a licensed Foundry installation and a disposable world. Record the exact Foundry build and client roles in [verification](verification.md) before setting `compatibility.verified`. Steps 1 to 8 were exercised on Foundry VTT 14.371 with D&D 5e 6.1.2; the [verification record](verification.md#foundry-runtime-validation) lists the checks and the remaining gaps.

1. Install the built ZIP or link the build, enable the module, and reload. Confirm clean initialization with a GM and player client.
2. Retrieve `game.modules.get(MODULE_ID).api`, await `whenReady`, and check its identity, ready status, and `getStatus()` snapshot.
3. Confirm that `game.modules.get(MODULE_ID).socket` is the active `api.socket` instance. Check that both `toObject(true).socket` and `toJSON().socket` still equal the manifest's boolean. Exercise Foundry's module management and serialization paths.
4. Open the diagnostics window with both public opening methods. Toggle debug, close, reopen, and reload. Confirm persistence for that client, correct localization, and unchanged global hook debugging.
5. Open the design studio from Configure Settings as a GM. Create a design, edit its scale, angle, offset, tint and animations, and confirm the preview follows the inputs.
6. Select a pointer and a ping, then press the configured controls on the canvas. Confirm the local pointer follows the mouse and the ping appears at the cursor.
7. Repeat as a player. Confirm the player sees the GM's pointer and pings, that the GM sees the player's pointer and pings, that a normal ping leaves the receiving view where it was, and that the GM force-ping moves the player's view. Confirm the ping disappears after the lifetime configured in its design.
8. Change the controls in the design studio, confirm the old listeners stop working, and use the GM action to apply the GM's settings to every user.
9. Change the scene and confirm the pointer and ping containers are recreated without console errors.
10. As GM, right-click a player in the Players list and use **Go To Player**; confirm the entry is missing for a player client. Right-click a scene in the navigation and in the scene directory and confirm **Pull Players to Scene** opens the chooser and pulls the selected players. Right-click your own Players list entry and confirm **Where Is My Token** opens the scene holding one of your tokens, and that it is missing on another user's entry. Disable the three world settings and confirm the entries disappear without a reload.
11. Hide your cursor with the Players list button, the **Hide Cursor** context menu entry and the **Hide or show your cursor** keybinding (`Alt + C`), and confirm the other client stops drawing your cursor and ruler while a ping still shows your cursor at the ping. As GM, hide the cursor of the player client from its Players list entry and confirm the same, then show it again. Disable the **Hide cursor** world setting and confirm the toggle and the context menu entries disappear without a reload.
12. Drag a player from the Players list onto a scene in the scene navigation and in the scene directory. As GM, confirm the player is pulled to that scene; as a player, confirm dropping your own entry switches your view to the scene. Confirm dragging a scene entry still reorders the scenes.
13. Disable your pointer, ping and force ping with the Players list buttons, the context menu entries and the keybindings, and confirm the other client stops drawing your pointer, drops your pings and draws your force pings without moving its view. As GM, disable the pointer of the player client from its Players list entry and confirm the same, then enable it again. Disable the **Enable pointer**, **Enable ping** and **Enable force ping** world settings and confirm the toggles and the context menu entries disappear without a reload.
14. Change the ID in a test copy of the manifest, package metadata, constants and translation roots, rebuild, and verify translated keys, style scoping, template paths, API identity, and query names. Test translation/style changes in watch and hot mode.

Controlled Node tests do not establish real Foundry socket delivery, caller context, rendering, browser timeouts, multiplayer behavior, or runtime alias compatibility. Complete those checks on the installed package.
