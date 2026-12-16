# Verification

## Current scope

The module targets Foundry VTT 14 and is built with the JavaScript and Vite module template. Development dependencies are pinned in `package.json` and resolved in the committed `package-lock.json`; use `npm ci` for reproducible installations.

The validation gates for the current source are:

- ESLint for JavaScript and a source-contract check for JSON, the three identity files, literal constants, version equality, and the translation layout.
- Prettier formatting checks using the repository's configuration.
- Behavioral tests with the built-in Node test runner for the module lifecycle, settings registration, API readiness, query registration and the realtime pointer transport.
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

No Foundry runtime validation has been recorded for the migrated layout yet. The previous release history covers earlier module versions and does not verify this source tree.

Before setting `compatibility.verified` for a release of this layout, complete the [runtime smoke tests](runtime.md#runtime-smoke-test) with a licensed Foundry 14 build and separate GM and player browser sessions. Record the exact build, the system and version, and the client roles used.

## Maintaining the verification record

Keep release-specific test results separate from compatibility claims. Adding a dependency, integration, compendium, or permission-sensitive feature may require additional focused checks. Record the exact Foundry build and client roles used when completing runtime validation.
