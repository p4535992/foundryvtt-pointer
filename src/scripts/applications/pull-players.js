/**
 * Choose the players to pull to a scene.
 * @module
 */

import { MODULE_ID, MODULE_PATH, translationKey } from "../constants.js";
import { logger } from "../logger.js";

/**
 * Render the active players of the world and pull the selected ones to a scene.
 */
export class PullPlayersApplication extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2,
) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-pull-players`,
    classes: [MODULE_ID, "pull-players"],
    tag: "form",
    position: {
      width: 360,
      height: "auto",
    },
    window: {
      icon: "fa-solid fa-diamond-turn-right",
      resizable: false,
    },
    form: {
      /** Submit handler for the player chooser. */
      handler: PullPlayersApplication.onSubmit,
      submitOnChange: false,
      closeOnSubmit: true,
    },
  };

  static PARTS = {
    content: {
      template: `${MODULE_PATH}/templates/pull-players.hbs`,
    },
  };

  /** Scene that receives the selected players. @type {string} */
  #sceneId;

  /**
   * Store the scene the selected players are pulled to.
   * @param {string} sceneId - Identifier of the target scene.
   */
  constructor(sceneId) {
    super();
    this.#sceneId = sceneId;
  }

  /**
   * Read the localized window title including the scene name.
   * @returns {string}
   */
  get title() {
    const scene = game.scenes.get(this.#sceneId);
    return game.i18n.format(translationKey("PullPlayers.Title"), { scene: scene?.name ?? "" });
  }

  /**
   * Prepare the scene summary and the selectable players.
   * @param {Record<string, unknown>} options
   * @returns {Promise<object>}
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const scene = game.scenes.get(this.#sceneId);
    const users = game.users
      .filter((user) => user.active && !user.isSelf)
      .map((user) => ({ id: user.id, name: user.name, color: user.color.css, checked: Boolean(user.character) }));
    return {
      ...context,
      scene: { id: scene?.id ?? this.#sceneId, name: scene?.name ?? "", thumb: scene?.thumb ?? "" },
      users,
      labels: {
        prompt: translationKey("PullPlayers.Prompt"),
        submit: translationKey("PullPlayers.Submit"),
        empty: translationKey("PullPlayers.Empty"),
      },
    };
  }

  /**
   * Pull the checked players to the scene.
   * @param {SubmitEvent} _event
   * @param {HTMLFormElement} _form
   * @param {object} formData
   * @returns {Promise<void>}
   */
  static async onSubmit(_event, _form, formData) {
    const data = foundry.utils.expandObject(formData.object);
    const selection = data.users && typeof data.users === "object" ? data.users : {};
    const userIds = Object.entries(selection)
      .filter(([, checked]) => checked === true)
      .map(([id]) => id);
    const scene = game.scenes.get(this.#sceneId);
    if (!scene || !userIds.length) return;
    scene.pullUsers(userIds);
    logger.debug("Pulled players to scene", scene.id, userIds);
  }
}
