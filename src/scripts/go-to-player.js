/**
 * Move the game master's view to the scene and token another user is viewing.
 * @module
 */

import { logger, reportError } from "./logger.js";

/**
 * Pan the canvas to the token controlled by the given user, when it is on the canvas.
 * @param {object} user - Foundry user whose character token is the target.
 * @returns {boolean} Whether a token was found and the canvas started panning.
 */
function panToUserToken(user) {
  const actorId = user.character?.id;
  const token = actorId ? canvas.tokens?.placeables.find((placeable) => placeable.actor?.id === actorId) : null;
  if (!token) return false;
  canvas.animatePan({ x: token.center.x, y: token.center.y, scale: 1 });
  return true;
}

/**
 * Move the game master's view to the scene another user is viewing and pan to their token.
 * @param {string} userId - Identifier of the user to follow.
 * @returns {Promise<void>}
 */
export async function goToPlayer(userId) {
  if (!game.user.isGM) return;
  const user = game.users.get(userId);
  const sceneId = user?.viewedScene;
  if (!sceneId) {
    logger.debug("Go to player skipped, the user is not viewing a scene", userId);
    return;
  }

  if (sceneId === canvas.scene?.id) {
    panToUserToken(user);
    return;
  }

  const scene = game.scenes.get(sceneId);
  if (!scene) {
    logger.debug("Go to player skipped, the viewed scene is unavailable", sceneId);
    return;
  }

  const onCanvasReady = () => {
    panToUserToken(user);
  };
  Hooks.once("canvasReady", onCanvasReady);
  try {
    await scene.view();
    // A view request is refused while the canvas is still loading, so drop the pending pan.
    if (canvas.scene?.id !== scene.id) Hooks.off("canvasReady", onCanvasReady);
  } catch (error) {
    Hooks.off("canvasReady", onCanvasReady);
    reportError("Go to player", error);
  }
}
