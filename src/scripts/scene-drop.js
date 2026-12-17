/**
 * Let a user drag a Players list entry onto a scene entry to pull or switch that player.
 * @module
 */

import { decoratePlayersList } from "./cursor-visibility.js";
import { decorateFeatureToggles } from "./feature-toggles.js";
import { logger, reportError } from "./logger.js";

/** Drag data type carrying the identifier of the dragged user. */
export const USER_DRAG_TYPE = "application/x-pointer-user";

/** Scene entries that accept a dropped player. */
const SCENE_SELECTOR = ".scene[data-scene-id], .directory-item[data-entry-id]";

/** Class marking the scene entry under the dragged player. */
const DROP_TARGET_CLASS = "pointer-drop-target";

/** Class marking the Players list entry being dragged. */
const DRAGGING_CLASS = "pointer-dragging";

/** Elements already wired to the Players list or scene listeners. */
const wired = new WeakSet();

/** Scene entry currently highlighted as a drop target. */
let highlighted = null;

/**
 * Whether a drag event carries a Players list entry of this module.
 * @param {DragEvent} event - Drag event to inspect.
 * @returns {boolean}
 */
export function isPlayerDrag(event) {
  const types = event.dataTransfer?.types;
  return Boolean(types) && Array.from(types).includes(USER_DRAG_TYPE);
}

/**
 * Resolve the scene entry targeted by a drag event.
 * @param {DragEvent} event - Drag event to inspect.
 * @returns {{entry: HTMLElement, sceneId: string, levelId: string | null} | null}
 */
export function resolveDropTarget(event) {
  const entry = event.target?.closest?.(SCENE_SELECTOR) ?? null;
  if (!entry) return null;
  const sceneId = entry.dataset.sceneId ?? entry.dataset.entryId ?? null;
  if (!sceneId) return null;
  return { entry, sceneId, levelId: entry.dataset.levelId ?? null };
}

/**
 * Whether the current user may drag a Players list entry onto a scene.
 * A game master pulls any connected user; a player switches their own view.
 * @param {string} userId - User of the Players list entry.
 * @returns {boolean}
 */
export function canDragUser(userId) {
  if (!userId) return false;
  const user = game.users?.get?.(userId);
  if (user?.active === false) return false;
  return Boolean(game.user?.isGM) || userId === game.user?.id;
}

/**
 * Pull a player to a scene, or switch the current user's own view to it.
 * @param {string} userId - Dragged user.
 * @param {string} sceneId - Scene that receives the player.
 * @param {string | null} [levelId] - Level of the scene to view.
 * @returns {Promise<boolean>} Whether the drop was applied.
 */
export async function dropPlayerOnScene(userId, sceneId, levelId = null) {
  const scene = game.scenes?.get?.(sceneId);
  if (!scene) {
    logger.debug("Drag player to scene skipped, the scene is unavailable", sceneId);
    return false;
  }
  if (!scene.visible) {
    logger.debug("Drag player to scene skipped, the scene is not visible to the user", sceneId);
    return false;
  }
  const viewOptions = levelId ? { level: levelId } : {};
  if (game.user?.isGM) {
    scene.pullUsers([userId], viewOptions);
    return true;
  }
  if (userId !== game.user?.id || sceneId === canvas?.scene?.id) return false;
  await scene.view(viewOptions);
  return true;
}

/**
 * Highlight one scene entry as the drop target of the dragged player.
 * @param {HTMLElement | null} entry - Scene entry to highlight, or null to clear it.
 * @returns {void}
 */
function highlightDropTarget(entry) {
  if (highlighted === entry) return;
  highlighted?.classList?.remove(DROP_TARGET_CLASS);
  highlighted = entry;
  highlighted?.classList?.add(DROP_TARGET_CLASS);
}

/**
 * Start dragging a Players list entry.
 * @param {DragEvent} event - Drag start event of a Players list entry.
 * @returns {void}
 */
function onPlayerDragStart(event) {
  const row = event.target?.closest?.(".player[data-user-id]") ?? null;
  if (!row || !canDragUser(row.dataset.userId)) return;
  event.dataTransfer?.setData(USER_DRAG_TYPE, row.dataset.userId);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copyMove";
  row.classList?.add(DRAGGING_CLASS);
}

/**
 * Finish dragging a Players list entry.
 * @param {DragEvent} event - Drag end event of a Players list entry.
 * @returns {void}
 */
function onPlayerDragEnd(event) {
  const row = event.target?.closest?.(".player[data-user-id]") ?? null;
  row?.classList?.remove(DRAGGING_CLASS);
  highlightDropTarget(null);
}

/**
 * Accept a dragged player over a scene entry.
 * @param {DragEvent} event - Drag enter event of a scene entry.
 * @returns {void}
 */
function onSceneDragEnter(event) {
  if (!isPlayerDrag(event)) return;
  const target = resolveDropTarget(event);
  if (!target) return;
  // Intercept the drag so the native scene reorder and directory drop handlers never see it.
  event.stopPropagation();
  event.preventDefault();
  highlightDropTarget(target.entry);
}

/**
 * Keep accepting a dragged player over a scene entry.
 * @param {DragEvent} event - Drag over event of a scene entry.
 * @returns {void}
 */
function onSceneDragOver(event) {
  if (!isPlayerDrag(event)) return;
  const target = resolveDropTarget(event);
  if (!target) return;
  event.stopPropagation();
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  highlightDropTarget(target.entry);
}

/**
 * Clear the drop target highlight when the dragged player leaves its entry.
 * @param {DragEvent} event - Drag leave event of a scene entry.
 * @returns {void}
 */
function onSceneDragLeave(event) {
  if (!isPlayerDrag(event)) return;
  const target = resolveDropTarget(event);
  if (!target) return;
  const next = event.relatedTarget;
  if (next && target.entry.contains?.(next)) return;
  if (highlighted === target.entry) highlightDropTarget(null);
}

/**
 * Pull the dragged player to the scene entry it was dropped on.
 * @param {DragEvent} event - Drop event of a scene entry.
 * @returns {void}
 */
function onSceneDrop(event) {
  if (!isPlayerDrag(event)) return;
  const target = resolveDropTarget(event);
  if (!target) return;
  event.stopPropagation();
  event.preventDefault();
  highlightDropTarget(null);
  const userId = event.dataTransfer?.getData?.(USER_DRAG_TYPE) ?? "";
  if (!userId) return;
  dropPlayerOnScene(userId, target.sceneId, target.levelId).catch((error) =>
    reportError("Drag player to scene", error),
  );
}

/**
 * Install the drag source listeners on a Players list element, once per element.
 * @param {HTMLElement} element - Rendered Players list application element.
 * @returns {void}
 */
function wirePlayersList(element) {
  if (!element || wired.has(element)) return;
  wired.add(element);
  element.addEventListener("dragstart", onPlayerDragStart);
  element.addEventListener("dragend", onPlayerDragEnd);
}

/**
 * Install the drop listeners on a scene container, once per element.
 * @param {HTMLElement} element - Scene navigation or scene directory element.
 * @returns {void}
 */
function wireSceneContainer(element) {
  if (!element || wired.has(element)) return;
  wired.add(element);
  // The native scene reorder and directory drop handlers listen on descendants, so a capture
  // listener on the container intercepts a dragged player before they receive it.
  element.addEventListener("dragenter", onSceneDragEnter, true);
  element.addEventListener("dragover", onSceneDragOver, true);
  element.addEventListener("dragleave", onSceneDragLeave, true);
  element.addEventListener("drop", onSceneDrop, true);
}

/**
 * Mark the Players list entries the current user may drag onto a scene.
 * @param {HTMLElement} element - Rendered Players list application element.
 * @returns {void}
 */
export function decoratePlayerDrag(element) {
  if (!element) return;
  wirePlayersList(element);
  for (const row of element.querySelectorAll(".player[data-user-id]")) {
    if (canDragUser(row.dataset.userId)) row.draggable = true;
    else row.removeAttribute?.("draggable");
  }
}

/**
 * Resolve the rendered element of a render hook payload. ApplicationV2 hooks pass the application
 * and its render context, so the element is read from the application; a classic application
 * passes the rendered element itself as the second argument.
 * @param {unknown} application - Application that rendered the element.
 * @param {unknown} [rendered] - Render context or rendered element of the hook.
 * @returns {HTMLElement | null}
 */
function renderElement(application, rendered) {
  const element = application?.element ?? null;
  if (element) return element;
  return rendered?.addEventListener ? rendered : null;
}

/**
 * Decorate a rendered Players list with the cursor toggle, the feature toggles and the drag source.
 * @param {unknown} application - Application that rendered the list.
 * @param {unknown} [rendered] - Render context or rendered element of the hook.
 * @returns {void}
 */
function onRenderPlayers(application, rendered) {
  const element = renderElement(application, rendered);
  if (!element) return;
  decoratePlayersList(element);
  decorateFeatureToggles(element);
  decoratePlayerDrag(element);
}

/**
 * Wire the scene navigation entries as player drop targets.
 * @param {unknown} application - Application that rendered the navigation.
 * @param {unknown} [rendered] - Render context or rendered element of the hook.
 * @returns {void}
 */
function onRenderSceneNavigation(application, rendered) {
  wireSceneContainer(renderElement(application, rendered));
}

/**
 * Wire the scene directory entries as player drop targets.
 * @param {unknown} application - Application that rendered the directory.
 * @param {unknown} [rendered] - Render context or rendered element of the hook.
 * @returns {void}
 */
function onRenderSceneDirectory(application, rendered) {
  wireSceneContainer(renderElement(application, rendered));
}

/**
 * Register the Players list drag source and the scene drop targets.
 * @returns {void}
 */
export function registerSceneDrop() {
  Hooks.on("renderPlayers", onRenderPlayers);
  Hooks.on("renderSceneNavigation", onRenderSceneNavigation);
  Hooks.on("renderSceneDirectory", onRenderSceneDirectory);
  logger.debug("Scene drag and drop registered");
}
