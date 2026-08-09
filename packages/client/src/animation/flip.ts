export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface FlipTransform {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

export function measureRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** Classic FLIP inverse: how far/how scaled `last` must start to visually sit at `first`. */
export function computeFlipTransform(first: Rect, last: Rect): FlipTransform {
  return {
    dx: first.left - last.left,
    dy: first.top - last.top,
    sx: first.width / last.width,
    sy: first.height / last.height,
  };
}

/** Apply the inverted transform with no transition — must run before the browser paints. */
export function invert(el: HTMLElement, t: FlipTransform): void {
  el.style.transition = 'none';
  el.style.transform = `translate(${t.dx}px, ${t.dy}px) scale(${t.sx}, ${t.sy})`;
}

/** Release the transform on the next paint so the browser animates it back to identity. */
export function play(el: HTMLElement, durationMs = 320): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.style.transition = `transform ${durationMs}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
      el.style.transform = 'translate(0, 0) scale(1, 1)';
    });
  });
}
