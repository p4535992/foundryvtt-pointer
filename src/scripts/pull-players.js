/**
 * Open the chooser that pulls players to a scene.
 * @module
 */

import { PullPlayersApplication } from "./applications/pull-players.js";
import { logger } from "./logger.js";

/**
 * Render the player chooser for a scene.
 * @param {string} sceneId - Identifier of the scene that receives the selected players.
 * @param {string} [userId] - Players list entry that opened the chooser.
 * @returns {Promise<void>}
 */
export async function openPullPlayers(sceneId, userId) {
  if (!game.user.isGM) return;
  const scene = game.scenes.get(sceneId);
  if (!scene) {
    logger.debug("Pull players skipped, the scene is unavailable", sceneId);
    return;
  }
  await new PullPlayersApplication(scene.id, userId).render({ force: true });
}
