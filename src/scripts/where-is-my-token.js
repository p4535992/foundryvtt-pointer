/**
 * Let a user find and open the scenes that contain a token they own.
 * @module
 */

import { translationKey } from "./constants.js";
import { logger } from "./logger.js";

/**
 * List the scenes containing a token the current user owns.
 * @returns {object[]}
 */
export function ownedTokenScenes() {
  return game.scenes.filter((scene) => scene.tokens.some((token) => token.testUserPermission(game.user, "OWNER")));
}

/**
 * Build the scene chooser form.
 * @param {object[]} scenes
 * @returns {string}
 */
function sceneChooserContent(scenes) {
  const options = scenes
    .map((scene) => `<option value="${scene.id}">${foundry.utils.escapeHTML(scene.name)}</option>`)
    .join("");
  const label = foundry.utils.escapeHTML(game.i18n.localize(translationKey("WhereIsMyToken.Scene")));
  return `<form><div class="form-group"><label>${label}</label><div class="form-fields"><select name="scene">${options}</select></div></div></form>`;
}

/**
 * Open the scene that holds one of the user's tokens, asking which one when several scenes match.
 * @returns {Promise<void>}
 */
export async function whereIsMyToken() {
  const scenes = ownedTokenScenes();
  if (!scenes.length) {
    ui.notifications.info(game.i18n.localize(translationKey("WhereIsMyToken.None")));
    return;
  }
  if (scenes.length === 1) {
    await scenes[0].view();
    return;
  }

  const result = await foundry.applications.api.DialogV2.input({
    window: { title: game.i18n.localize(translationKey("WhereIsMyToken.Title")) },
    content: sceneChooserContent(scenes),
    ok: { label: game.i18n.localize(translationKey("WhereIsMyToken.Submit")) },
  });
  const scene = result?.scene ? game.scenes.get(result.scene) : null;
  if (!scene) {
    logger.debug("Where is my token closed without a scene");
    return;
  }
  await scene.view();
}
