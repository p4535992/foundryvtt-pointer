/**
 * Render the pointer and ping design studio.
 * @module
 */

import { FLAGS, MODULE_ID, MODULE_PATH, translationKey } from "../constants.js";
import { getKey } from "../keybindings.js";
import { logger } from "../logger.js";
import { DEFAULT_COLLECTION, mergeSettings } from "../pointer-defaults.js";
import { Pointer } from "../pixi/pointer.js";

/**
 * Configure the user's controls and the world's pointer and ping designs.
 */
export class PointerSettingsMenu extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2,
) {
  static DEFAULT_OPTIONS = {
    id: "pointer-settings-menu",
    classes: ["pointer", "pointer-settings"],
    form: {
      /** Submit handler for the design studio form. */
      handler: PointerSettingsMenu.myOnSubmit,
      submitOnClose: true,
      submitOnChange: true,
      closeOnSubmit: false,
    },
    window: {
      contentClasses: ["standard-form"],
    },
    position: {
      width: 700,
      height: "auto",
    },
    tag: "form",
    maxScale: 3,
    pixiOptions: {
      width: 300,
      height: 300,
      transparent: true,
      sharedTicker: true,
      sharedLoader: true,
    },
    gridSize: 50,
  };

  static PARTS = {
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    content: {
      template: `${MODULE_PATH}/templates/pointer-settings.hbs`,
    },
  };

  /**
   * Read the localized window title.
   * @returns {string}
   */
  get title() {
    return game.i18n.localize(translationKey("Settings.WindowTitle"));
  }

  /**
   * Wire the chooser, designer and GM actions after each render.
   * @param {object} _context
   * @param {object} _options
   * @returns {Promise<void>}
   */
  async _onRender(_context, _options) {
    const html = this.element;
    html.querySelectorAll(".pointer-control-chooser").forEach((e) => this._initControlChooser(e));

    this._initDesigner(html.querySelector(".designer"));

    const chooser = html.querySelector(".chooser");
    chooser.addEventListener("click", (ev) => {
      let target = ev.target.closest(".pointer-name");
      if (target) {
        this._onClickName(ev);
      }

      target = ev.target.closest(".delete-pointer");
      if (target) {
        const li = target.closest("li");
        let collection = foundry.utils.duplicate(game.settings.get(MODULE_ID, "collection"));
        const pointerData = li.dataset.pointerId === this.pointer.id ? {} : foundry.utils.duplicate(this.pointer.data);
        collection = collection.filter((e) => e.id !== li.dataset.pointerId);
        if (collection.length === 0) collection = foundry.utils.duplicate(DEFAULT_COLLECTION);
        game.settings.set(MODULE_ID, "collection", collection).then(async () => {
          await this.render();
          this._selectPointer(pointerData);
        });
      }

      target = ev.target.closest(".add-pointer");
      if (target) {
        this._addPointer();
      }
    });

    chooser.querySelectorAll("input").forEach((e) =>
      e.addEventListener("change", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const target = ev.currentTarget;
        const list = target.closest(".chooser");
        const checkboxes = Array.from(list.querySelectorAll(`input[name=${target.name}]`)).filter((e) => e !== target);
        target.checked = true;
        for (let checkbox of checkboxes) {
          checkbox.checked = false;
        }

        await this.submit(ev);
      }),
    );

    if (!game.user.isGM) {
      return;
    }
    html.querySelector(".pointer-apply-settings").addEventListener("click", async () => {
      const settings = this.userData;
      logger.debug("Flag 'settings' updated :", settings);
      for (let user of game.users) {
        await user.unsetFlag(MODULE_ID, FLAGS.settings);
        await user.setFlag(MODULE_ID, FLAGS.settings, settings);
      }
      ui.notifications.info("Finished applying settings to all users!");
    });
  }

  /**
   * Append a new design copied from a random default and select it.
   * @returns {Promise<void>}
   */
  async _addPointer() {
    const idx = Math.floor(Math.random() * DEFAULT_COLLECTION.length);
    const pointerData = foundry.utils.duplicate(DEFAULT_COLLECTION[idx]);
    pointerData.name = "New";
    pointerData.id = foundry.utils.randomID();

    const collection = foundry.utils.duplicate(game.settings.get(MODULE_ID, "collection"));
    collection.push(pointerData);
    await game.settings.set(MODULE_ID, "collection", collection);

    await this.render(false);

    this._selectPointer(pointerData);
  }

  /**
   * Save the current design and select the clicked one.
   * @param {MouseEvent} ev
   * @returns {Promise<void>}
   */
  async _onClickName(ev) {
    const li = ev.target.closest(".pointer-selection");
    if (this.canConfigure) {
      await this.pointer.save();
    }
    const pointerId = li.dataset.pointerId;

    const collection = game.settings.get(MODULE_ID, "collection");
    const pointerData = collection.find((e) => e.id === pointerId);

    this._selectPointer(pointerData);
  }

  /**
   * Load a design into the preview and the designer inputs.
   * @param {object} pointerData
   * @returns {Promise<void>}
   */
  async _selectPointer(pointerData) {
    this.pointer.update(pointerData);

    const designer = this.form.querySelector(".designer");
    const flatData = foundry.utils.flattenObject(pointerData);
    logger.debug("Flatdata updated:", flatData);
    for (let key of Object.keys(flatData)) {
      const inp = designer.querySelector(`input[name="pointer.${key}"]`);
      if (!inp) {
        continue;
      }
      if (inp.type === "checkbox") {
        inp.checked = flatData[key];
      } else if (inp.type === "range") {
        inp.value = flatData[key];
        inp.parentNode.querySelector(".range-value").innerText = flatData[key];
      } else {
        inp.value = flatData[key];
      }
    }
  }

  /**
   * Capture keyboard and mouse shortcuts in a control input.
   * @param {HTMLInputElement} inp
   * @returns {void}
   */
  _initControlChooser(inp) {
    inp.addEventListener("focusout", (ev) => {
      this.submit(ev);
      this._focusedControl = null;
      ev.preventDefault();
      ev.stopPropagation();
    });

    inp.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      if (this._focusedControl !== ev.currentTarget) {
        this._focusedControl = ev.currentTarget;
        return;
      }
      ev.currentTarget.value = this._getMetaKeys(ev) + "Left Click";
    });

    inp.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      if (this._focusedControl !== ev.currentTarget) {
        this._focusedControl = ev.currentTarget;
        return;
      }
      ev.currentTarget.value = this._getMetaKeys(ev) + "Right Click";
    });

    inp.addEventListener("keydown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      if (this._focusedControl !== ev.currentTarget) {
        this._focusedControl = ev.currentTarget;
        return;
      }
      let key = getKey(ev);
      if (["Control", "Shift", "Alt", "Meta"].includes(key)) {
        ev.currentTarget.value = key;
        return;
      }
      ev.currentTarget.value = this._getMetaKeys(ev) + getKey(ev).toUpperCase();
    });
  }

  /**
   * Serialize the modifier keys held during an event.
   * @param {KeyboardEvent | MouseEvent} ev
   * @returns {string}
   */
  _getMetaKeys(ev) {
    let keys = [];
    if (ev.shiftKey) {
      keys.push("Shift");
    }
    if (ev.ctrlKey) {
      keys.push("Ctrl");
    }
    if (ev.altKey) {
      keys.push("Alt");
    }
    if (ev.metaKey) {
      keys.push("Meta");
    }
    if (keys.length > 0) {
      return keys.join(" + ") + " + ";
    }
    return "";
  }

  /**
   * Whether the current user may create, edit and delete designs.
   * @returns {boolean}
   */
  get canConfigure() {
    return game.user.can("SETTINGS_MODIFY");
  }

  /**
   * Read the current user's stored control and design selection.
   * @returns {object}
   */
  get userData() {
    return mergeSettings(game.user.getFlag(MODULE_ID, FLAGS.settings) || {});
  }

  /**
   * Prepare the controls, designs and tabs consumed by the settings template.
   * @param {object} options
   * @returns {object}
   */
  _prepareContext(options) {
    let data = foundry.utils.mergeObject(options, this.userData);
    data = foundry.utils.mergeObject(data, this.userData);

    data.canConfigure = this.canConfigure;
    data.designerTemplate = `${MODULE_PATH}/templates/designer.hbs`;
    data.easingMethod = {
      none: "Linear",
      sine: "Sine",
      expo: "Exponential",
      elastic: "Elastic",
      bounce: "Bounce",
    };
    data.easingType = {
      in: "In",
      out: "Out",
      inOut: "In and Out",
    };

    data.collection = game.settings.get(MODULE_ID, "collection") ?? foundry.utils.duplicate(DEFAULT_COLLECTION);
    if (data.canConfigure && !data.collection.length) {
      data.collection = foundry.utils.duplicate(DEFAULT_COLLECTION);
      game.settings.set(MODULE_ID, "collection", data.collection);
    }

    const userSettings = this.userData;

    let selectedPointer = data.collection.find((e) => e.id === userSettings.pointer);
    if (!userSettings.pointer || !selectedPointer) {
      selectedPointer = data.collection[0];
      userSettings.pointer = selectedPointer.id;
    }

    data.collection.forEach((pointer) => {
      pointer.selectedAsPointer = pointer.id === userSettings.pointer;
    });

    data.pixi = foundry.utils.expandObject(selectedPointer);

    let selectedPing = data.collection.find((e) => e.id === userSettings.ping);
    if (!userSettings.ping || !selectedPing) {
      selectedPing = data.collection[1] || data.collection[0];
      userSettings.ping = selectedPing.id;
    }

    data.collection.forEach((ping) => {
      ping.selectedAsPing = ping.id === userSettings.ping;
    });

    selectedPing.selectedAsPing = true;

    data.isGM = game.user.isGM;

    if (!this.tabGroups.primary) {
      this.tabGroups.primary = "info";
    }

    data.tabs = {
      info: {
        id: "info",
        group: "primary",
        label: "Info",
        cssClass: this.tabGroups.primary === "info" ? "active" : "",
      },
      general: {
        id: "general",
        group: "primary",
        label: "General",
        cssClass: this.tabGroups.primary === "general" ? "active" : "",
      },
      chooser: {
        id: "chooser",
        group: "primary",
        label: "Choose your Pointer!",
        cssClass: this.tabGroups.primary === "chooser" ? "active" : "",
      },
    };

    return data;
  }

  /**
   * Persist the submitted controls and design changes.
   * @param {SubmitEvent} event
   * @param {HTMLFormElement} form
   * @param {object} formData
   * @returns {Promise<void>}
   */
  static async myOnSubmit(event, form, formData) {
    const data = foundry.utils.expandObject(formData.object);
    if (this.canConfigure) {
      this.pointer.save();
      data.pointer.img = this.pointer.data.img;
      this.pointer.save(data.pointer);
    }
    if (event.currentTarget?.closest(".designer")) {
      return;
    }
    let settings = foundry.utils.duplicate(this.userData);
    settings = foundry.utils.mergeObject(settings, data.user);
    const chooser = form.querySelector(".chooser");
    const pingId = chooser.querySelector('input[name="selectedAsPing"]:checked').closest("li").dataset.pointerId;
    settings.ping = pingId;
    const pointerId = chooser.querySelector('input[name="selectedAsPointer"]:checked').closest("li").dataset.pointerId;
    settings.pointer = pointerId;

    await game.user.setFlag(MODULE_ID, FLAGS.settings, settings);
    await this.render();

    // Keep the updated pointer in sync with the settings.
    const updatedPointerId = this.pointer.data.id;
    const collection = game.settings.get(MODULE_ID, "collection");
    const pointerData = collection.find((e) => e.id === updatedPointerId);
    this._selectPointer(pointerData);
  }

  /**
   * Create the preview application and its design editor.
   * @param {HTMLElement} container
   * @returns {void}
   */
  _initDesigner(container) {
    container.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("input", this._designerInputChange.bind(this));
      el.addEventListener("wheel", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      });
    });
    if (this._pixiApp) {
      container.querySelector(".canvas-container").appendChild(this._pixiApp.view);
      return;
    }
    const { stage } = this._initPixiApp(container);

    this._pixiApp.view.addEventListener("click", () => {
      new foundry.applications.apps.FilePicker.implementation({
        type: "imagevideo",
        current: this.pointer.img || "",
        callback: (path) => {
          this.pointer.update({ img: path });
          this.pointer.save();
        },
        top: this.position.top + 40,
        left: this.position.left + 10,
      }).browse(this.pointer.img);
    });
    const pointerId = this.userData.pointer;
    const collection = game.settings.get(MODULE_ID, "collection");

    const pointerData = collection.find((e) => e.id === pointerId) || collection[0];
    pointerData.position = new PIXI.Point(this._pixiApp.view.width / 2, this._pixiApp.view.height / 2);

    this.pointer = stage.addChild(new Pointer(pointerData, game.user.id, this.options.gridSize));
  }

  /**
   * Apply one designer input change to the preview and the world collection.
   * @param {Event} ev
   * @returns {void}
   */
  _designerInputChange(ev) {
    ev.stopPropagation();
    ev.preventDefault();
    let udata = {};
    const val =
      ev.currentTarget.type === "range"
        ? Number(ev.currentTarget.value)
        : ev.currentTarget.type === "checkbox"
          ? !!ev.currentTarget.checked
          : ev.currentTarget.value;

    if (ev.currentTarget.type === "range") {
      const rangevalue = ev.currentTarget.parentNode.querySelector(".range-value");
      rangevalue.innerText = ev.currentTarget.value;
    }
    const prop = ev.currentTarget.name.split(".").slice(1).join(".");
    udata[prop] = val;

    this.pointer.update(udata).then(async () => {
      const collection = game.settings.get(MODULE_ID, "collection");
      const pointerId = this.pointer.data.id;
      const pointerData = collection.find((e) => e.id === pointerId);
      pointerData[prop] = val;
      if (prop === "name") {
        const chooser = this.form.querySelector(".chooser");
        if (!chooser) {
          return;
        }
        chooser.querySelector(`.pointer-selection[data-pointer-id="${pointerId}"] .pointer-name`).innerText = val;
        this._selectPointer(pointerData);
      }
    });
  }

  /**
   * Create the preview PIXI application with its grid and target marker.
   * @param {HTMLElement} container
   * @returns {{stage: object}}
   */
  _initPixiApp(container) {
    const pixiOptions = this.options.pixiOptions;

    const app = new PIXI.Application(pixiOptions);
    this._pixiApp = app;
    container.querySelector(".canvas-container").appendChild(app.view);
    app.view.style.cursor = "pointer";
    const stage = app.stage;
    const grid = app.stage.addChild(new PIXI.Graphics());
    this.grid = grid;
    const gridColor = document.body.classList.contains("dark-mode") ? 0xaaaaaa : 0x666666;
    const gridSize = this.options.gridSize;
    grid.lineStyle(3, gridColor, 0.8);
    const gridLength = 20 * gridSize;
    for (let x = 0; x <= gridLength; x += gridSize) {
      for (let y = 0; y <= gridLength; y += gridSize) {
        grid.moveTo(x, 0).lineTo(x, gridLength).moveTo(0, y).lineTo(gridLength, y);
      }
    }
    grid.position = new PIXI.Point(pixiOptions.width * 0.5, pixiOptions.height * 0.5);
    grid.pivot = new PIXI.Point(gridLength * 0.5, gridLength * 0.5);
    const target = app.stage.addChild(new PIXI.Graphics());
    target.lineStyle(5, 0xcc0000, 1.0);
    const targetSize = gridSize * 0.25;
    const x = pixiOptions.width * 0.5,
      y = pixiOptions.height * 0.5;
    target
      .moveTo(x - targetSize, y - targetSize)
      .lineTo(x + targetSize, y + targetSize)
      .moveTo(x - targetSize, y + targetSize)
      .lineTo(x + targetSize, y - targetSize);

    return {
      stage,
    };
  }
}
