// Claude (Anthropic), 2026-12-05: Overall review kept a copy of its scores with an effect that stored every new scores
// object. The score hooks return a new (equal) object on every render, so storing it rendered the page again, which
// returned another new object: the page re-rendered every frame for as long as it was open, keeping the JavaScript
// thread busy (the pause at the start of the Audience Q&A pull, and general lag on that page).
/** `previous` when `next` shows the same data (compared through `shown`, as JSON); otherwise `next`. */
export function keepIfSame<T>(previous: T, next: T, shown: (value: T) => unknown = value => value): T {
  if (Object.is(previous, next)) return previous;
  try {
    return JSON.stringify(shown(previous)) === JSON.stringify(shown(next)) ? previous : next;
  } catch {
    return next;
  }
}
