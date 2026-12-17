// jsdom has no canvas support, and logs a warning each time getContext is called.
// The animations polyfill in vitest-setup.ts calls it on load, so stub it to
// return null (what jsdom returns anyway) without the warning. This has to be
// its own setup file, listed first, so it runs before the polyfill is imported.
HTMLCanvasElement.prototype.getContext = () => null;
