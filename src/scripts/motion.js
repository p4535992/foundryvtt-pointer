/**
 * Respect the browser's reduced-motion preference for canvas animations.
 * @module
 */

/** Media query that reports the operating system's reduced-motion request. */
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Read whether the user asked the browser to reduce motion.
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  return globalThis.matchMedia?.(REDUCED_MOTION_QUERY)?.matches === true;
}
