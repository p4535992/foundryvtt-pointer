# Changelog

Notable changes to this module are recorded here. Entries are curated by maintainers, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [14.1.3] - 2026-12-19

### Fixed

- Package only runtime files from `src/` and compiled packs. Keep the wiki, tests and repository documents out of the module ZIP.

## [14.1.2] - 2026-12-18

### Added

- GMs can open **Pull Players to Scene** from the Players list. Right-clicking another connected user preselects that player and the scene the GM is viewing. Only checked users move.
- The Players list context menu shows the selected user's name, localized tooltips and color-coded actions. Turn off **Show Pointer actions in the player context menu** to hide the module's entries and heading.

### Changed

- Use the Players list context menu in place of the inline buttons to control cursor visibility, pointers and pings. GMs can toggle force ping on GM entries. Existing keybindings and macros still work.
- Opening **Pull Players to Scene** from scene navigation or the Scenes directory preselects the scene you clicked.
- The build validates translations and preserves the source language files byte for byte.

### Removed

- Removed the module renaming tool from the development scripts.

## [14.1.1] - 2026-12-17

### Added

- Every user can hide their own cursor and ruler from the other clients: the world setting **Hide cursor** (enabled by default) enables the toggle button on the Players list entries, the **Hide Cursor** and **Show Cursor** Players list context menu entries, the **Hide or show your cursor** keybinding (`Alt + C` by default) and the `hideCursor`, `showCursor` and `toggleCursor` API methods. The game master can hide the cursor of any user, and a ping still shows the cursor while it is drawn.
- Every user can disable the pointer, ping and force ping features for themselves, and the game master for any user: the world settings **Enable pointer**, **Enable ping** and **Enable force ping** (enabled by default) enable the feature toggle buttons on the Players list entries, the **Disable**/**Enable Pointer**, **Disable**/**Enable Ping** and **Disable**/**Enable Force Ping** Players list context menu entries, the **Disable or enable your pointer**, **Disable or enable your ping** and **Disable or enable your force ping** keybindings and the `disableFeature`, `enableFeature` and `toggleFeature` API methods. A disabled pointer is hidden on every client, a disabled ping is dropped, and a disabled force ping draws its ping without moving any camera.
- A player dragged from the Players list onto a scene in the scene navigation or the scene directory: the game master pulls that player to the scene, and a player switches their own view to it.

### Fixed

- The README badges now read the module version and Foundry compatibility from the `main` branch.

## [14.1.0] - 2026-12-16

### Changed

- Rebuilt the project on the JavaScript and Vite module template: `src/` now holds the manifest, entry point, translations, styles, templates, assets and scripts, while `build/` holds the development, packaging and release commands.
- Moved translations to `src/lang/` under the module id root, so the build validates the namespace without rewriting translated text.
- Replaced the legacy ESLint, Prettier and EditorConfig setup with the template's flat ESLint configuration, shared formatting rules and `.githooks` pre-commit hook.
- Replaced the Vitest suite with the Node.js built-in test runner.
- Documented configuration, development, runtime, releasing and verification in `wiki/`.
- Pointer motion travels over Foundry's volatile socket channel, while stop messages stay on the reliable channel.
- Pointer designs are created for the local user at canvas ready and for other users on first use, so offline users no longer allocate textures.
- Design animations and the force-ping pan honour the browser's reduced-motion preference.
- `compatibility.verified` records the Foundry build used for the recorded runtime validation.
- Pointer, ping and force-ping are registered as Foundry keybindings, so keyboard controls can be changed in **Configure Controls**; the design studio picker stores keys in Foundry's keybinding format and keeps mouse buttons for the studio.
- Pings are placed through Foundry's `canvas.ping` and the user activity broadcast, with the module's ping design registered as a `CONFIG.Canvas.pings.styles` entry; the module socket now carries only pointer motion and stop messages.
- Pointer motion and pings follow Foundry's **Show Cursor** and **Ping Canvas** permissions, and the pointer of a disconnected user is hidden.
- The GM-only **Ping without moving the camera** keybinding (`N` by default) keeps every camera still for the force pings placed while it is held, complementing the **Move camera on force ping** client switch.
- The ping wrapper leaves pings of another scene, and pings that arrive before the canvas is ready, to Foundry, which drops them, so the reduced-motion pan can never move a view for a ping the client does not display.
- A pointer message from another scene or another level hides the sender's pointer, and a canvas redraw while the pointer control is held tells the other clients to hide it, so no pointer stays on a scene or level the sender left.
- The README shows a recorded clip for the pointer, the ping, the force ping, the no-pull control, the design studio and the context menu tools; the ping, force ping and no-pull clips show the player view on the left and the game master view on the right, the source WebM recordings are versioned in `wiki/videos/` and the images in `wiki/images/`.
- Documentation media stays out of the module package: the build copies the wiki guides but skips `wiki/images/` and `wiki/videos/`.
- Removed the `wiki/api.md` redirect stub and the `wiki/README.md` guide index; the README links the guides directly.

### Added

- The client setting **Move camera on force ping** (`pointer.pingPull`), which draws the module's force pings without moving the camera when disabled.
- The Italian translation (`src/lang/it.json`).
- A public module API at `game.modules.get("pointer").api` with readiness, status, settings access and a native Foundry query service.
- A client debug setting, a settings reset menu and an issue-tracker link in Foundry's settings.
- Optional libWrapper integration with the attributed fallback shim.
- The **Go To Player** game master entry in the Players list context menu, which moves the GM view to the scene and token another user is viewing.
- The **Pull Players to Scene** game master entry in the scene navigation and scene directory context menus, with a chooser that lists the connected players, pre-selects those with a character and pulls the selected ones to that scene through Foundry's `scene.pullUsers`.
- The **Where Is My Token** entry on the user's own Players list entry, which opens the scene holding one of their tokens and asks which one when several scenes match, with the world setting **Where is my token** enabled by default.
- The world settings **Go to player** and **Pull players to scene**, both enabled by default, which show or hide the two context menu entries without a reload.

### Removed

- The unused Svelte, TyphonJS, Font Awesome, Moment and Rollup build dependencies, the legacy `utils/` scripts and the Gulp backup directory.
- The obsolete info tab of the settings window, which announced a Pointer v2 rename that no longer applies; the controls tab is now the first tab.

### Fixed

- A remote ping no longer moves the receiving view unless the game master used the force-ping control, matching the local behaviour and the README.
- A ping now disappears after the lifetime configured in its design instead of always after three seconds.
- Pointer and ping messages carry the level id, so a message from another level of the same scene is ignored.
- Users created after the canvas was ready receive pointer and ping designs, and deleted users no longer leave orphan containers.
- The pointer container is released on `canvasTearDown` instead of waiting for the next `canvasReady`.
- The design studio template uses a single-quoted Handlebars argument inside its delete tooltip, so Foundry 14's Handlebars parser no longer rejects the `&quot;` entity left by the formatter.
- The control matcher reads Foundry 14's `game.keyboard.moveKeys` set instead of the removed `zoomKeys` property, so pressing a numpad key no longer raises an error.
- Changing a user's colour redraws the pointer and ping from the stored design instead of merging a numeric tint into the design data.
- The design studio no longer declares the ApplicationV2-ignored `submitOnClose` form option and saves the edited design once per submit.

## [14.0.0] - 2026-12-16

### Added

- Foundry VTT 14 compatibility for the pointer, ping and force-ping controls.
- A design studio that creates, edits and deletes pointer and ping designs with image or video sources, scale, angle, offset, tint and animations.
- Per-user control and design preferences, with a GM action that applies the GM's settings to every user.
- A world design collection shared by every user.

### Changed

- The settings window uses Foundry's ApplicationV2 with Handlebars templates.
- Pointer and ping state is synchronized over the module's namespaced socket channel.

### Fixed

- The pointer container is recreated after every canvas replacement instead of keeping destroyed children.

## Earlier releases

### 13.2.6

- Fixed the pointer container lookup reported in issue 13.

### 13.2.5

- Fixed the ping position reported in issue 9, thanks to samulopez and pull request 12.

### 13.2.4

- Fixed the pointer position reported in issue 9, thanks to samulopez and pull request 11.

### 13.2.1-2-3

- Updated the manifest with the available languages.

### 13.2.0

- Added full Foundry VTT 13 support.
- Moved the core logic into `PointerManager`.
- Removed jQuery from the settings menu in favor of the native DOM API.
- Added unit tests with Vitest.
- Added Shr1mps to the authors list.

### 13.1.0

- Updated the module for Foundry VTT 13, thanks to samulopez and pull request 7.

### 13.0.0 and 12.0.0 (BETA)

- Updated the manifest for Foundry VTT 13 and 12.

### 2.6.2 (BETA)

- Updated the manifest for Foundry VTT 12 and fixed small issues, thanks to farling42.

### 2.6.1 (BETA)

- Synchronized with the jravolio fork and added the debug setting and logger utility.

### 2.6.0 (BETA)

- New maintainer and new module structure.

### 2.5.0

- Merged the Foundry VTT 11 fix from Thorarin and the Japanese translation from Brother Sharp.

### 2.4.1

- Fixed the animations, thanks to DavidAremaCarretero.

### 2.4

- Added Foundry VTT 10 compatibility, thanks to xdy.

### 2.3.4

- Added Foundry VTT 9 support, thanks to spaceotter, and the German translation, thanks to BlueSkyBlackBird.

### 2.3.3

- Added support for the Bug Reporter module and the Manifest+ cover and icon.

### 2.3.2

- Removed deprecated attribute usage for Foundry 0.8.x.

### 2.3.1

- Fixed small key-checking issues and the asynchronous pointer update.
- Used `Timeline.kill()` instead of `Timeline.clear()` for proper timeline removal.

### 2.3.0

- Fixed the apply-to-all button visibility for non-GM users and the pointer and ping checkbox selection.
- Made the settings menu styling more flexible across themes.

### 2.2.0

- Added the Spanish localization, thanks to lozalojo.

### 2.1.2

- Used the new gsap distribution path again.

### 2.1.1

- Fixed the links in the settings menu.

### 2.1.0

- Added Grape Juice isometric module compatibility and a cleaner cursor position lookup.

### 2.0.1

- Fixed the GSAP timeline not being cleared on scene change.
- Used relative paths to import the gsap library, so Foundry installations with route prefixes work.

### 2.0.0

- Rebuilt the module for a more flexible and better looking experience, including the new settings menu.
