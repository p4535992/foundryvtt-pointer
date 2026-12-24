# PnP - Pointer and Pings!

> [!NOTE]
> Please [report any issues or feature requests here](https://github.com/p4535992/foundryvtt-pointer/issues)!

![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-pointer/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)
[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fpointer&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=pointer)
![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-pointer%2Fmain%2Fsrc%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange&style=for-the-badge)
![Latest Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-pointer%2Fmain%2Fsrc%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge)
[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fpointer%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/pointer/)
![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-pointer/total?style=for-the-badge)

## Summary

Give every player a customizable pointer and ping. Hold a key to show a cursor that follows the mouse over the canvas, or press a button to place a ping that fades after a while. As the GM you can also move every player's view to your ping, jump to the scene a player is viewing and pull selected players to a scene. Every user can hide their own cursor and ruler from the other clients, disable the pointer, ping or force ping for themselves, and a player can be dragged from the Players list onto a scene to pull or switch them there.

Hotkeys, pings, pointers and animations are configured per user, and the GM can copy their own setup to everyone in the world.

[Explore the API](wiki/api/api.md)

## Features

- Show a pointer that follows the mouse while its control is held, with an optional animation.
- Place a ping at the cursor position, with a configurable lifetime and animation.
- Move every player's view to a ping when the GM uses the force-ping control.
- Keep your own camera still on force pings with the client **Move camera on force ping** switch, or keep every camera still for a single force ping by holding the **Ping without moving the camera** keybinding.
- Choose the pointer and ping designs from a shared world collection in the design studio.
- Create, edit and delete designs, including the image or video, scale, angle, offset, tint and animations.
- Configure the pointer, ping and force-ping controls per user in the design studio or in Foundry's **Configure Controls** screen, and let the GM apply their own controls to every user.
- Jump to the scene and token a player is viewing from the Players list context menu, as GM.
- Pull the selected players to a scene from a scene or player context menu, as GM.
- Find your own tokens from your own Players list entry, which opens the scene that holds one of them.
- Hide your own cursor and ruler from the other clients, from the Players list context menu, your keybinding or the API; a ping still shows your cursor while it is drawn, and the GM can hide the cursor of any user.
- Disable the pointer, ping or force ping for yourself from the Players list context menu, a keybinding or the API; the GM can disable any of them for any user, and each feature has its own world switch in the module settings.
- Drag a player from the Players list onto a scene in the scene navigation or the scene directory: the GM pulls that player to the scene, and a player switches their own view.
- Switch the three context menu tools and the pointer, ping and force ping features on or off independently from the module settings.
- Enable diagnostic logging for your own client from the module settings.

## Compatibility

Foundry Virtual Tabletop 14 (verified on build 14.371). The module has no required dependencies; pings travel through Foundry's canvas ping and activity broadcast, while pointer motion uses the module's volatile socket channel.

## Default controls

| Action                         | Default control | Notes                                                                                                                                 |
| ------------------------------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Pointer                        | `X` (hold)      | The pointer follows the mouse while the control is held and the cursor is over the canvas.                                            |
| Ping                           | Left click      | Only while the pointer is active, because **Ping only when pointer is active?** starts enabled.                                       |
| Move player view on ping       | Right click     | Game master only. Places a ping and moves every player's view to it, unless that client disabled **Move camera on force ping**.       |
| Ping without moving the camera | `N` (hold)      | Game master only. While held, a force ping is drawn without moving any player's view, for that ping only.                             |
| Hide or show your cursor       | `Alt + C`       | Every user hides their own cursor and ruler; the GM can hide the cursor of any user. A ping still shows the cursor while it is drawn. |

Every user can change these controls and choose a different pointer and ping design in the design studio. Keyboard controls also appear in Foundry's **Configure Controls** screen under **PnP - Pointer and Pings!**: the pointer action is bound to `X` there, while the ping and force-ping actions start unbound because their default controls are mouse buttons. A key assigned in Configure Controls replaces the stored control of that action; mouse buttons are chosen in the design studio. The GM-only **Ping without moving the camera** action is bound to `N`: while it is held, a force ping is drawn without moving any player's view, for that ping only. **Hide or show your cursor** is bound to `Alt + C` and toggles the cursor and ruler of the user who presses it. The **Disable or enable your pointer**, **Disable or enable your ping** and **Disable or enable your force ping** actions start unbound and toggle the matching feature of the user who presses them. The pointer requires the **Show Cursor** permission and pings require **Ping Canvas**, as they do in Foundry core. Pointer and pings stay on the scene and level they were placed on: Foundry drops a ping when its sender views another scene or another level, and the module hides a pointer as soon as its sender leaves the scene or level. The module ships English, Spanish, German, Japanese and Italian translations.

## Installation

It is always easiest to install modules from the in-game add-on browser.

To install this module manually:

1. Inside the Foundry "Configuration and Setup" screen, click "Add-on Modules".
2. Click "Install Module".
3. In the "Manifest URL" field, paste the following url:
   `https://raw.githubusercontent.com/p4535992/foundryvtt-pointer/main/src/module.json`
4. Click "Install" and wait for installation to complete.
5. Do not forget to enable the module in game using the "Manage Module" button.

## Feature overview

Press buttons, stuff happens! Press a button and a pointer will follow your mouse while the button is pressed. Press another button and a stationary ping will appear at your cursor position, which disappears after some time. As GM you can even press another different button and a stationary ping will appear _and_ every player's view will get moved to that ping!

Each clip below is also kept as a WebM recording in [wiki/videos](wiki/videos). The ping, force ping, no-pull and scene drag and drop clips show two clients at once: the player view on the left and the game master view on the right.

### Pointer

Hold the pointer control (`X` by default) and the pointer follows the mouse over the canvas:

![](wiki/images/pointer.gif)

### Ping

Left click while the pointer is active to place a ping at the cursor position:

![](wiki/images/ping-split.gif)

### Force ping and camera control

As GM, right click while the pointer is active to place a ping **and** move every player's view to it:

![](wiki/images/force-ping-split.gif)

Hold the **Ping without moving the camera** control (`N` by default) while placing the force ping to draw the ping without moving any camera, for that ping only:

![](wiki/images/no-pull-split.gif)

### Settings menu

Open **Configure Settings → PnP - Pointer and Pings! → Settings and Design Studio**. The window has three tabs:

- **Info** explains the module and links to the issue tracker and changelog.
- **General** edits your pointer, ping and force-ping controls. The GM also finds the button that copies their own controls and selected designs to every user; players can still change them afterwards.
- **Chooser** selects the pointer and the ping design, creates and deletes designs, and hosts the preview.

The module's category in Configure Settings also contains the client switches **Enable debug logging**, **Move camera on force ping** and **Show Pointer actions in the player context menu**, the world switches **Go to player**, **Pull players to scene**, **Where is my token**, **Hide cursor**, **Enable pointer**, **Enable ping** and **Enable force ping**, and the **Restore defaults** menu. **Move camera on force ping** is enabled by default; disabled, a force ping only shows the ping on that client without moving its camera. **Hide cursor** is a world switch, enabled by default: turned off, the module stops stripping cursors and rulers from the next activity messages and removes the toggle from the Players list context menu. **Enable pointer**, **Enable ping** and **Enable force ping** are world switches, enabled by default: turned off, the matching feature is unavailable to every user and its toggles disappear from the Players list context menu.

### Context menu tools

The three tools come from the former _Go to or pull player_ module and are enabled by default. Each is a world setting, so a GM decides for the whole table.

| Setting                   | Context menu entry        | Where it appears                                             | What it does                                                                                                                                                                                                  |
| ------------------------- | ------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Go to player**          | **Go To Player**          | Players list, right-click a user (Game Master only)          | Moves your view to the scene that user is viewing and pans the canvas to their character's token.                                                                                                             |
| **Pull players to scene** | **Pull Players to Scene** | Scene navigation, Scenes directory or Players list (GM only) | Right-click a scene to choose which connected players to pull there. From a player name, the chooser starts on the GM’s viewed scene and preselects the clicked player if connected and distinct from the GM. |
| **Where is my token**     | **Where Is My Token**     | Players list, right-click your own entry (every user)        | Opens the scene that contains a token you own, asking which one when several scenes match.                                                                                                                    |

Turning a setting off removes its entry from the context menu without a reload. Foundry 14 already offers **Pull To Scene** for a single player on the Players list and **Pull Everyone** for a scene; this module adds the multi-player chooser and the follow-the-player view.

| Right-click a scene in navigation                                                                                                                      | Right-click a scene in the Scenes directory                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Scene navigation menu showing Pull Players to Scene](wiki/images/pull-players-scene-navigation.png)](wiki/images/pull-players-scene-navigation.png) | [![Scenes directory menu showing Pull Players to Scene](wiki/images/pull-players-scene-directory.png)](wiki/images/pull-players-scene-directory.png) |

### Cursor visibility

Every user can hide their own cursor and ruler from the other clients, so the canvas stays clean while they measure or move around. The cursor is stored as the `pointer.hidden` flag on the user document, so every client applies the same visibility:

- **Context menu**: Right-click your name for **Hide Cursor** (red crossed-out eye). After hiding it, the same menu offers **Show Cursor** (green eye). The GM can also change these settings for other users.
- **Keybinding**: **Hide or show your cursor** (`Alt + C` by default) toggles the cursor of the user who presses it.
- **API**: `api.hideCursor(userId?)`, `api.showCursor(userId?)` and `api.toggleCursor(userId?)`, described in the [API guide](wiki/api/api.md#cursor-visibility).

While a hidden user places a ping, its cursor is shown at the ping position and hidden again once the ping is drawn, so a ping still shows where it came from. The module strips the cursor and the ruler from the activity broadcast of a hidden user, keeps a ruler clear so a ruler drawn before hiding is removed, and clears the cursor and ruler already drawn on the other clients. The world switch **Hide cursor** (enabled by default) turns the whole feature on or off; the GM decides for the table.

### Feature toggles

Every user can disable their own pointer and ping. The GM can also change these settings for others and toggle force ping for GM users. The disabled features are stored as the `pointer.disabled` flag on the user document, so every client applies the same state:

- **Context menu**: **Disable Pointer**/**Enable Pointer**, **Disable Ping**/**Enable Ping** and **Disable Force Ping**/**Enable Force Ping** on your own name. The GM can also change these settings for other users.
- **Keybindings**: **Disable or enable your pointer**, **Disable or enable your ping** and **Disable or enable your force ping** (unbound by default) toggle the feature of the user who presses them.
- **API**: `api.disableFeature(feature, userId?)`, `api.enableFeature(feature, userId?)` and `api.toggleFeature(feature, userId?)`, described in the [API guide](wiki/api/api.md#feature-toggles).

Right-click a player name to see the actions available to you. The heading shows the selected user's name. Hover over a module action to read what it does. A red icon marks a **Disable** action. After disabling the feature, right-click the same name to see the green **Enable** action. On their own name, players can find their token, hide or show their cursor, and enable or disable their pointer and ping. The GM can also follow a player, pull players to a scene, and toggle force ping on GM entries.

Turn off **Show Pointer actions in the player context menu** in this module’s settings to hide its entries on your client.

| GM on Gamemaster                                                                                       | GM on Lab Player                                                                                                                     | Lab Player on their own name                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| [![GM's own context menu](wiki/images/player-list-controls.png)](wiki/images/player-list-controls.png) | [![GM's context menu on Lab Player](wiki/images/player-list-controls-gm-player.png)](wiki/images/player-list-controls-gm-player.png) | [![Lab Player's own context menu](wiki/images/player-list-controls-player.png)](wiki/images/player-list-controls-player.png) |

A disabled pointer feature stops the user's pointer control, hides their pointer on every client and stops the pointer while it is active. A disabled ping feature blocks the user's pings and drops the module pings that user placed on every client. A disabled force ping feature blocks the force-ping control and draws the user's force pings without moving any camera. The world switches **Enable pointer**, **Enable ping** and **Enable force ping** (enabled by default) turn each feature on or off for the whole table.

### Scene drag and drop

Drag a Players list entry onto a scene entry in the scene navigation or in the scene directory. The scene entry is highlighted while the dragged player is over it, and the native scene reorder and directory drop handlers never receive the event:

- As GM, dropping a player pulls that player to the scene with Foundry's `scene.pullUsers`, including the level of a scene navigation entry. Any connected user can be dragged.
- As a player, dropping your own entry switches your view to that scene, including the level of the entry. A player can drag only their own entry, and a scene the user cannot see is refused.

Offline users are not draggable. The drag carries the `application/x-pointer-user` data type, so a native scene drag keeps working unchanged.

![](wiki/images/scene-drop-split.gif)

### Creating pointers and pings

![](wiki/images/design-studio.gif)

GM view of the design studio (1). 2. Here you can choose which custom pointer you want to use as pointer or as ping. Just click on one of the checkboxes. The GM can also create new custom pointers or delete any existing one. 3. A small preview of your custom pointer. The red X in the center is the location of your mouse pointer when displaying the pointer on the canvas. This view helps to properly position your chosen image relative to your mouse pointer.
Clicking on the canvas also lets you choose the image or video file used for the custom pointer. You can choose all file types compatible with core Foundry's canvas. 4. Configuration panel for your pointer. Configure some basic transformations, like position, rotation and add some animations.

Due to core Foundry limitations it is currently only possible for users allowed to edit world settings to create and delete custom pointers. (Screenshot below)

![](wiki/images/global_settings.webp)

_Beware that this allows them to edit most Foundry settings. It is up to you, the GM, whether you trust your players with that much power!_

## Issues

To report a bug or request a feature, visit the project's [GitHub Issues page](https://github.com/p4535992/foundryvtt-pointer/issues) and search for similar issues. If you don't find a match, select **New issue**.

## License

See **[Third-party notices](THIRD_PARTY_NOTICES.md)** for the bundled libraries, the artwork attribution and Foundry's platform terms.

- **Module** — MIT License. Copyright (c) 2020 Valentin Henkys. See the [project license](LICENSE).
- **GSAP** — the animation library is bundled from the `gsap` package and used under its standard "no charge" license. See the [GSAP licensing page](https://gsap.com/community/standard-license/).
- **PIXI.js** — provided by Foundry's canvas; the module uses the global `PIXI` namespace and does not bundle it.
- **Foundry Virtual Tabletop** — the platform has its own [End User License Agreement](https://foundryvtt.com/article/license/), including the Limited License for Package Development.

### MIT terms

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Acknowledgements

- Thank you to [Moerill](https://github.com/Moerill) for the module [Pointer](https://github.com/Moerill/fvtt-pointer), the original project.
- Thank you to [farling42](https://github.com/farling42) for the module [Pointer (fork farling42)](https://github.com/farling42/fvtt-pointer) and its bug fixes.
- Thank you to [samulopez](https://github.com/samulopez) and [Shr1mps](https://github.com/Shr1mps) for their contributions.
- Thank you to [Brother Sharp](https://github.com/BrotherSharper) for the Japanese translation.
- Thank you to [p4535992](https://github.com/p4535992) for the module [Go to or pull player](https://github.com/p4535992/foundryvtt-go-to-or-pull-player), which combined [Go To Player](https://github.com/theripper93/go-to-player) by theripper93 and [Pull players to scene](https://github.com/Mr-Byte/pull-players-to-scene) by Mr-Byte; its two game master tools are integrated here.

## Attribution

The arrow pointer was made by [Iga from the Noun Project](https://thenounproject.com/term/pointer/1727334/) and modified by ayan and the original author for compatibility.
The Focus was made by [Creative Stall from the Noun Project](https://thenounproject.com/term/pointer/1727334/).
Both are licensed under [Creative Commons](https://creativecommons.org/licenses/by/3.0/us/legalcode).

The following items are from [game-icons.net](https://game-icons.net), all licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/):

- [Pin](https://game-icons.net/1x1/delapouite/pin.html)
- [Triangle](https://game-icons.net/1x1/delapouite/triangle-target.html)
- [Plain Arrow](https://game-icons.net/1x1/delapouite/plain-arrow.html)
- [Convergence Target](https://game-icons.net/1x1/delapouite/convergence-target.html)

All were slightly modified to fully fill their square and width/height attributes were added so they are compatible with Foundry as SVG.
