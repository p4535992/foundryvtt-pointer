# Verification

## Current scope

The module targets Foundry VTT 14 and is built with the JavaScript and Vite module template. Development dependencies are pinned in `package.json` and resolved in the committed `package-lock.json`; use `npm ci` for reproducible installations.

The validation gates for the current source are:

- ESLint for JavaScript and a source-contract check for JSON, the three identity files, literal constants, version equality, and the translation layout.
- Prettier formatting checks using the repository's configuration.
- Behavioral tests with the built-in Node test runner for the module lifecycle, settings registration, API readiness, query registration, context menu hooks, the realtime pointer transport (scene and level filtering, the Show Cursor permission, volatile channel), the keybinding registration and flag synchronization, the canvas ping dispatch and ping style, the per-user container lifecycle, the design ping duration, the "Where is my token" chooser, the per-user cursor and ruler hiding (broadcast filtering, ping exception, context menu, keybinding, clear on hide), the per-user feature toggles (flag round trip, keybindings, pointer and ping enforcement, API, context menu, world setting) and the scene drag and drop (game master pull, player view switch, native drag passthrough, draggable decoration).
- A production Vite build and distribution validation, including structural language namespaces, injected Sass identity, and reusable settings resources.
- An isolated release build, exact-tag manifest validation, ZIP layout and checksum checks, and byte-for-byte comparison of both manifest copies.

Publication uses the explicit version entered in the Create Release workflow and requires its exact dated changelog entry. Source manifest, package, and literal MODULE_VERSION remain synchronized for development builds; release packaging stamps the selected version only into generated artifacts. Tags use strict, unprefixed SemVer. The stable channel rejects prerelease suffixes; the prerelease channel requires one.

Run `npm run check` before preparing a release. It builds the module, compiles declared source packs in a temporary directory, and verifies the combined distribution. The check leaves development compendiums in place. The GitHub Check workflow uses the same command. The Create Release workflow repeats these checks for both channels and verifies the uploaded module.json and module.zip before publishing the release.

## Migration baseline

The project was moved onto the template layout without changing the user-visible pointer, ping and design-studio behavior. The migration replaced the Svelte/TyphonJS build, the Vitest suite and the legacy lint/format configuration. The runtime behavior that must remain identical is:

- Pointer and ping designs stored in the world collection and selected per user.
- Per-user controls, including the GM-only force ping.
- The GM action that copies the GM's settings to every user.
- The design studio preview and its image or video selection.
- Realtime pointer and ping messages over the `module.pointer` channel, throttled to 30 frames per second and filtered by scene.

## Foundry runtime validation

The migrated layout was exercised on 2026-12-16 with Foundry VTT 14.371 (Node 26.13.1) and D&D 5e 6.1.2 in a disposable world, using separate GM and PLAYER browser sessions. The built distribution was installed in a local Foundry laboratory, the server was started from the bundled Foundry build, and Chromium opened both clients.

Verified in that run:

- The module initializes, activates and reports `api.getStatus()` as `{ ready: true, status: "ready", socketActive: true, socketProvider: "foundry" }` without JavaScript exceptions after login.
- `canvas.controls.pointer` holds one pointer and one ping container per world user, and the world collection contains the six authored designs.
- Holding the pointer control (`X`) shows the pointer locally and on the second client, moving the mouse updates its world position, a left click places a ping on both clients, and releasing the control hides the pointer on both clients.
- A numpad key press does not raise an error in the control matcher.
- A user colour change redraws the pointer and ping from the stored design.
- The design studio renders its three tabs, the chooser, the preview canvas and the GM actions; editing the scale persists in the world collection, selecting another design loads it into the designer, and creating then deleting a design returns the collection to its previous size.
- The diagnostics window renders with the debug toggle and the installed version, and the module category in Configure Settings shows the issue-tracker link.

That run found three defects that only appear on Foundry 14 and are fixed in the source: an HTML entity inside a Handlebars subexpression that the core parser rejects, the removed `game.keyboard.zoomKeys` property, and a numeric tint merged into the stored design when a user colour changes.

Not yet covered by a recorded run: the GM force ping moving the player view, the GM action that applies settings to every user, container recreation after a scene change, video pointer sources, locales other than English, and systems other than D&D 5e.

### Game master tools run

A second run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions covered the two game master tools integrated from the former _Go to or pull player_ module:

- Both world settings exist and default to `true`.
- The GM Players list menu contains **Go To Player**; the scene navigation menu and the scene directory menu contain **Pull Players to Scene**. A player client sees neither entry.
- Setting both world settings to `false` removes the entries from the next menu opening without a reload, and restoring them brings the entries back.
- **Pull Players to Scene** opens the chooser from the scene navigation entry with the scene name, the connected other player, the checkbox and the submit button; submitting calls `scene.pullUsers([playerId])` and closes the window.
- The same entry in the scene directory opens the chooser for the same scene, so both menu targets resolve the scene identifier.
- The player checkbox starts unchecked without a character and pre-selected once the player has one.
- **Go To Player** on the current scene pans to the token of the user's character (`canvas.animatePan` with the token centre and scale `1`).
- **Go To Player** while the other client views a different scene switches the GM canvas to that scene; both clients were returned to the original scene afterwards.

That run found one defect, fixed in the source: the entries were added to the menu only when the setting was enabled while the hook ran, so turning a setting off did not hide the entry until the Players list or scene navigation re-rendered. Both entries now read the setting in their `visible` callback.

The chooser was exercised with one connected player. Pulling several players at once, the chooser with no other connected player, and the pan after a scene switch to a scene that contains the user's token were not separately recorded.

### Hardening run

A third run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions exercised the hardening changes. The distribution was installed with `prepare --offline --module-copy --module-dist` and the run produced the artifact `dnd5e-20261216T170852Z-291a6647` with no page errors and no core races. `npm run check` passed with 22 Node tests.

Verified in that run:

- `canvas.controls.pointer._users` holds only the local user's pointer and ping at canvas ready, while the world has two users; the player client creates its own design on demand and shows it.
- A left-click ping appears on both clients and leaves the receiving view where it was.
- The game master force ping (right click while the pointer is active) pans the player's canvas to the pinged position and scale.
- The ping lifetime reported at runtime equals the `pingDuration` stored in its design (5 seconds).
- The GM's own Players list entry offers **Where Is My Token**; another user's entry does not; the player's own entry offers it too.
- The two game master tools, the design studio, the diagnostics window and the scene switch still behave as recorded above.

Not covered by this run: the `levelId` filter with a multi-level scene, the `createUser` and `deleteUser` hooks with a real user change, the `canvasTearDown` release during a scene transition, the reduced-motion path, and the volatile channel under packet loss.

### Keybindings and core ping run

A fourth run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions exercised the keybinding and ping changes. The distribution was installed with `prepare --offline --module-dist --module-copy` and the run produced the artifact `dnd5e-20261216T174247Z-7df29a2d` with no page errors and no core races. `npm run check` passed with 26 Node tests.

Verified in that run:

- `game.keybindings.get("pointer", "pointer")` returns `[{ key: "KeyX", modifiers: [] }]` and `CONFIG.Canvas.pings.styles.pointer` is registered after initialization.
- Holding `X` shows the pointer on both clients, the left-click ping appears on both clients, and the game master force ping pans the player's canvas to the pinged position and scale.
- The ping is a Foundry ping in `canvas.controls.pings` whose animation duration equals the `pingDuration` of its design (`5000` ms for a design of `5` seconds).
- The design studio control inputs show `X`, `Left Click` and `Right Click` and are picker-only.
- Picking `Y` in the pointer control stores `Y` in the user flag and writes `[{ key: "KeyY", modifiers: [] }]` to Foundry's keybindings; restoring `X` returns the binding to `KeyX`.
- The design studio, the diagnostics window, the game master tools and the scene switch still behave as recorded above.

Not covered by this run: a binding changed from Foundry's Configure Controls screen, the `SHOW_CURSOR` and `PING_CANVAS` permissions with a restricted role, the reduced-motion pan, and a ping placed while the pointer is inactive with **Ping only when pointer is active?** enabled.

### Upstream issues

Two open issues of the former _Go to or pull player_ module describe the behavior the integrated tools must provide:

- **Issue 1, "Add dialog for pull players"**: asks for a dialog with one checkbox per player that pulls the checked players to a scene. The chooser implements it, including the macro's pre-selection of players that have a character; the entry point is the scene context menu, which pulls to the chosen scene, instead of the macro's fixed `canvas.scene`.
- **Issue 2, "[BUG] Menu from scene right click doesn't work on v12"**: reports that the scene context menu entry did nothing and logged an error on Foundry 12. The 0.1.3 source calls the removed `mergeObject` global in its application options, reads the removed `scene.data.thumb`, and reads the directory entry as `documentId` while the element exposes `data-entry-id`. This module has none of those paths, and the run above opened the chooser from both scene menus without console errors. The original report ran on Foundry 12.330 with Pathfinder 2e; the verification here used Foundry 14.371 with D&D 5e.

The unit tests in `tests/runtime.test.js` cover the chooser context and submit: active players other than the caller, the character pre-selection, `scene.thumb` for a present and a missing scene, and `scene.pullUsers` receiving only the checked identifiers.

### Ping pull setting run

A fifth run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions exercised the **Move camera on force ping** setting. The distribution was installed with `prepare --offline --module-dist --module-copy` and the run produced the artifact `dnd5e-20261216T180335Z-8cc15165` with no page errors and no core races. `npm run check` passed with 27 Node tests.

Verified in that run:

- The game master force ping still pans the player's canvas to the pinged position and scale.
- With **Move camera on force ping** disabled on the player client, the same force ping draws its ping on that client without any `canvas.animatePan` call.
- The pointer control returns to `X` and `KeyX` once the design studio closes, because the studio form can no longer submit the picked value.

### No-pull keybinding run

A sixth run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions exercised the **Ping without moving the camera** keybinding. The distribution was installed with `prepare --offline --module-dist --module-copy` and the run produced the artifact `dnd5e-20261216T184428Z-27f244e7` with no page errors and no core races. `npm run check` passed with 28 Node tests.

Verified in that run:

- Holding `N` on the game master client while right-clicking places the force ping and draws it on the player client without any `canvas.animatePan` call.
- Releasing `N` restores the pull: the next force ping pans the player's canvas again.
- The **Move camera on force ping** switch and the pointer control restore checks of the previous run still pass.

### Cross-scene ping run

A seventh run on 2026-12-16 with the same Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions checked that a force ping stays on the game master's scene. The distribution was installed with `prepare --offline --module-dist --module-copy` and the run produced the artifact `dnd5e-20261216T191251Z-b74049ca` with no page errors and no core races. `npm run check` passed with 29 Node tests.

Verified in that run:

- With the player viewing another scene, a game master force ping is neither drawn nor panned on the player client (`pans: []`, `draws: 0`), while the ping is placed on the game master's client.
- The player returns to the game master's scene afterwards.
- The scene switch, no-pull keybinding, pull switch and pointer control checks of the previous runs still pass.

Foundry 14 levels follow the same rule in core: the activity handler drops the ping unless the sender's `viewedLevel` matches the receiving `canvas.level`. The lab world has one level per scene, so the level case is covered by that core check and by the unit tests, not by a separate lab run: `tests/runtime.test.js` covers the wrapper guard ("a force ping of another scene never moves the camera") and the pointer transport, and `tests/pointer-manager.test.js` covers the pointer level filter and the stop message sent on a canvas redraw. `npm run check` passes with 30 Node tests.

### Documentation clips

The README clips come from the demonstration scenarios in the laboratory, which run only by explicit selection and prepare a persistent **Pointer Demo** scene in the `lab-dnd5e` world. Four runs on 2026-12-16 with Foundry VTT 14.371, D&D 5e 6.1.2 and GM plus PLAYER sessions produced the artifacts `dnd5e-20261216T194822Z-5c7ae5f8` (game master view: pointer, design studio, context menus), `dnd5e-20261216T204008Z-769a5f95` and `dnd5e-20261216T204222Z-528cdc26` (ping, force ping and no-pull control from the game master and the player view), and `dnd5e-20261216T205014Z-12f2530b` with `dnd5e-20261216T205330Z-f2f3a38b` (ping and no-pull control again after the recording layout changed), with no page errors. The player scenarios measure the receiving canvas: the force ping moved the camera from `480,420` to `1240,300`, while the ping placed with the no-pull control held left it at `480,420`. Each scenario records the selected viewport as WebM and exports MP4 and GIF; the ping, force ping and no-pull clips place the player view on the left and the game master view on the right, composited from the matching recordings of the two views. The clips in `wiki/images/` are re-encoded at 8 FPS, and the WebM recordings themselves are kept in `wiki/videos/`. The clips document the features; they do not replace the runtime checks above.

### Pointer issues

Two issues of this module's tracker describe ping behavior that the core ping migration and the client setting address:

- **Issue 16, "Option to make the camera stop moving"**: reports that a normal ping moved every connected camera, as a force ping does. The former socket handler called `canvas.animatePan` for every incoming ping regardless of its `force` flag. Pings now go through Foundry's `canvas.ping`, where only the force ping sends `pull: true`, so a normal ping never moves a view. The requested option is the client setting **Move camera on force ping** (`pointer.pingPull`): when disabled, the `ControlsLayer#handlePing` wrapper clears `pull` on the module's pings, so the ping is shown without moving the camera. The unit test "a force ping keeps the camera still when the client disabled the pull" covers the wrapper. For a single request, the GM-only **Ping without moving the camera** keybinding (`N` by default) sends the force ping with `pull: false` while it is held; the unit test "holding the no-pull keybinding keeps the camera still for that force ping only" covers it.
- **Issue 10, "[BUG] Version 14.0.0 trouble in The Forge"**: reported that The Forge offered a `14.0.0` version that this repository had not released. The repository now publishes a real `14.0.0` release of its own (tag `14.0.0`, commit `72186c3`, released 2026-05-01, marked latest), whose manifest asset declares version `14.0.0` with `download` pointing at `releases/download/14.0.0/module.zip`. The Forge package listing itself was not contacted; whether its bazaar entry reads this repository's manifest is outside this check.

### Cursor visibility and scene drag and drop

The initial automated checks covered cursor visibility and scene drag and drop. `npm run check` passed with 41 Node tests when they were added, eleven of them in `tests/runtime.test.js` for these features:

- "a hidden user hides its cursor and ruler from the other clients" covers the `pointer.hidden` flag round trip through `setCursorHidden`.
- "a hidden user broadcasts no cursor or ruler but keeps its pings" covers the `User#broadcastActivity` wrapper: `cursor` and a drawn `ruler` are stripped, a ruler clear and the cursor of a ping are kept.
- "the incoming cursor and ruler of a hidden user stay hidden" covers `Cursor#refreshVisibility`, which hides the cursor unless its ping is drawn, and `ControlsLayer#updateRuler`, which clears the ruler.
- "a ping shows the cursor of a hidden sender while it is drawn" covers the `handlePing` wrapper, which shows the cursor with the ping exception and hides it again once the ping is drawn.
- "the Players list toggle hides the cursor of its user" covers the toggle button state, its accessible label and the flag write.
- "the hide cursor keybinding toggles the user flag" covers the `hideCursor` action.
- "hiding a cursor clears the cursor and the ruler already drawn" covers the `updateUser` hook and the effect of disabling the world setting.
- "dragging a player onto a scene pulls that player for the game master" covers the capture listeners, the drop target highlight and `scene.pullUsers` with the level.
- "a native scene drag is left to Foundry" covers a drag of another data type, which is not intercepted.
- "a player switches scenes only by dropping their own Players list entry" covers `scene.view` for the own entry and the refusal of the viewed scene, of an invisible scene and of another user.
- "the Players list entries the current user may move are draggable" covers the `draggable` decoration, the `application/x-pointer-user` payload and the dragging class.

The initial Node tests did not exercise the `renderPlayers`, `renderSceneNavigation` and `renderSceneDirectory` hooks on Foundry 14 (the tests call them with an application-like payload), the hiding of a cursor and ruler between two real clients, the ping exception on the receiving client, the Players list toggle and the drag and drop in a browser. An already-hidden cursor is restored by the next activity message of the user, not immediately when the user shows it again or the world setting is disabled.

### Feature toggles

When the per-user feature toggles were introduced, `npm run check` passed with 49 Node tests, eight of them in `tests/runtime.test.js` for the feature toggles:

- "a user can disable a feature for themselves and the game master for any user" covers the `pointer.disabled` flag round trip, the permission rule, the game master-only force ping and the world setting gate.
- "the Players list feature toggles disable a feature of their user" covers the toggle buttons, their accessible label, the flag write and the removal of the toggle when the world setting is off.
- "the feature keybindings toggle the user flag" covers the `togglePointer`, `togglePing` and `toggleForcePing` actions.
- "a disabled pointer feature stops the local pointer and hides remote pointers" covers `start`, `_mouseMove`, the socket handler and the `updateUser` stop.
- "a disabled ping feature blocks local pings and drops incoming ones" covers `PointerManager#ping` and the `handlePing` wrapper for a dropped ping and a force ping without the pull.
- "the API disables and enables a feature of a user" covers `disableFeature`, `enableFeature` and `toggleFeature`.
- "the Players list menu toggles the features of the entry" covers the context menu entries, the flag write and the world setting gate.
- "switching a feature setting off hides the pointer of the flagged users" covers `refreshFeatureToggles`.

The initial Node tests did not exercise the Players list in a browser, the pointer and ping hiding between two real clients, the force ping without the pull on the receiving client, the toggle keybindings and the three world settings in Foundry's settings window. A pointer hidden by a world setting change stays hidden while its control is held and stops on the next release.

Before setting `compatibility.verified` for a release of this layout, complete the remaining [runtime smoke tests](runtime.md#runtime-smoke-test) on the target build and record the exact build, the system and version, and the client roles used.

### Player and scene context menus for 14.1.2 (pre-release)

On 2026-12-18, Gamemaster and Lab Player used separate browser sessions in a D&D 5e 6.1.2 world on Foundry VTT 14.371. The GM opened the Players list menu on both names. Lab Player used their own menu to hide and show their cursor and to disable and enable their pointer. Reopening the menu showed the opposite action and icon colour. Turning off the client setting hid the module's entries and heading.

The GM opened **Pull Players to Scene** from scene navigation, the Scenes directory and Lab Player's name. Each scene menu preselected the clicked scene. The player menu preselected Lab Player and the GM's viewed scene. Submitting the directory chooser moved only Lab Player to the selected scene. The GM stayed on the original scene and returned Lab Player there after the check. The [README](../README.md#context-menu-tools) shows the captured menus.

## Maintaining the verification record

Keep release-specific test results separate from compatibility claims. Adding a dependency, integration, compendium, or permission-sensitive feature may require additional focused checks. Record the exact Foundry build and client roles used when completing runtime validation.
