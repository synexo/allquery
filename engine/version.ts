/**
 * Generator versions.
 *
 * A released generator version never changes what it produces. Every region
 * records the version that first generated it (a `pin` delta) and keeps it
 * forever; only regions nobody has observed yet use the newest version.
 *
 * The current version is the larger of:
 * - CODE_GENERATOR_VERSION: bump this when engine code changes what a
 *   generator produces, and gate the new behaviour with `if (v >= N)`;
 * - the newest `since` in any loaded pack: adding content with a new `since`
 *   bumps the version by itself.
 *
 * Every version needs an entry in CHANGELOG.md (a test checks).
 */
export const CODE_GENERATOR_VERSION = 2;
