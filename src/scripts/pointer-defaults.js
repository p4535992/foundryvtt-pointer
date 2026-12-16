/**
 * Provide the authored pointer and ping designs and control defaults.
 * @module
 */

import { FLAGS, MODULE_ID, MODULE_PATH } from "./constants.js";

/**
 * Designs offered to a world before it customizes its collection.
 * @type {ReadonlyArray<object>}
 */
export const DEFAULT_COLLECTION = Object.freeze([
  {
    name: "Pointer Hand",
    id: "wztq19uwjl",
    scale: 1,
    angle: 0,
    offset: {
      x: 0.5,
      y: 0.5,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 1,
    animations: {
      rotation: {
        use: false,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: 0,
        max: 180,
      },
      scale: {
        use: false,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: 0.5,
        max: 2,
      },
    },
    img: `${MODULE_PATH}/assets/pointer.svg`,
  },
  {
    name: "Ping Round",
    id: "gw4tu2ov86",
    scale: 1,
    angle: 0,
    offset: {
      x: 0,
      y: 0,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 5,
    animations: {
      rotation: {
        use: true,
        dur: 5,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: -180,
        max: 180,
      },
      scale: {
        use: false,
        dur: 2.5,
        easing: {
          method: "sine",
          type: "inOut",
        },
        yoyo: true,
        min: 1,
        max: 1.5,
      },
    },
    img: `${MODULE_PATH}/assets/focus.svg`,
    gridSize: 50,
    default: "ping",
  },
  {
    name: "Ping Arrows",
    id: "6p55sd7xi3",
    scale: 1,
    angle: 0,
    offset: {
      x: 0,
      y: 0,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 5,
    animations: {
      rotation: {
        use: false,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: 0,
        max: 180,
      },
      scale: {
        use: true,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: true,
        min: 0.9,
        max: 1.3,
      },
    },
    img: `${MODULE_PATH}/assets/convergence-target.svg`,
  },
  {
    name: "Ping Triangle",
    id: "eogjz9yjn3",
    scale: 1,
    angle: 0,
    offset: {
      x: 0,
      y: -0.1,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 5,
    animations: {
      rotation: {
        use: true,
        dur: 4,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: -180,
        max: 180,
      },
      scale: {
        use: true,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: true,
        min: 0.9,
        max: 1.3,
      },
    },
    img: `${MODULE_PATH}/assets/triangle-target.svg`,
  },
  {
    name: "Pointer Pin",
    id: "dvs2vb9y0y",
    scale: 1,
    angle: -15,
    offset: {
      x: 0.35,
      y: -0.6,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 1,
    animations: {
      rotation: {
        use: false,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: 0,
        max: 180,
      },
      scale: {
        use: true,
        dur: 1.5,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: true,
        min: 0.9,
        max: 1,
      },
    },
    img: `${MODULE_PATH}/assets/pin.svg`,
  },
  {
    name: "Pointer Arrow",
    id: "6njoyebxpf",
    scale: 1,
    angle: 0,
    offset: {
      x: 0,
      y: -0.5,
    },
    tint: {
      useUser: true,
      color: "#ffffff",
    },
    pingDuration: 1,
    animations: {
      rotation: {
        use: false,
        dur: 1,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: false,
        min: 0,
        max: 180,
      },
      scale: {
        use: true,
        dur: 1.5,
        easing: {
          method: "none",
          type: "in",
        },
        yoyo: true,
        min: 0.9,
        max: 1,
      },
    },
    img: `${MODULE_PATH}/assets/plain-arrow.svg`,
  },
]);

/**
 * Authored control defaults for a user who has not customized them.
 * @type {{controls: {pointer: {key: string}, ping: {key: string, force: string, pointerActive: boolean}}}}
 */
export const DEFAULT_SETTINGS = {
  controls: {
    pointer: {
      key: "X",
    },
    ping: {
      key: "Left Click",
      force: "Right Click",
      pointerActive: true,
    },
  },
};

/**
 * Merge the authored defaults with a stored user preference without mutating either input.
 * @param {object} [stored]
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function mergeSettings(stored = {}) {
  return foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_SETTINGS), stored ?? {});
}

/**
 * Resolve the pointer and ping designs selected by a user.
 * @param {object} user
 * @returns {{pointer: object, ping: object}}
 */
export function resolveDesigns(user) {
  const collection = globalThis.game?.settings?.get(MODULE_ID, "collection") || DEFAULT_COLLECTION;
  const settings = mergeSettings(user?.getFlag?.(MODULE_ID, FLAGS.settings));
  const pointer = collection.find((e) => e.id === settings.pointer) || collection[0];
  const ping = collection.find((e) => e.id === settings.ping) || collection[1] || collection[0];
  return { pointer, ping };
}
