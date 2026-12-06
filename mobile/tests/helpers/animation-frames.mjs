// Manual animation frames keep swipe-entry assertions independent of wall-clock timing.
export function installAnimationFrames() {
  const callbacks = new Map();
  let nextId = 0;
  globalThis.requestAnimationFrame = callback => {
    callbacks.set(++nextId, callback);
    return nextId;
  };
  globalThis.cancelAnimationFrame = id => { callbacks.delete(id); };
  return () => {
    for (const [id, callback] of [...callbacks]) {
      if (callbacks.delete(id)) callback(0);
    }
  };
}
