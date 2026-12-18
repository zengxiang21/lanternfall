// Lanternfall: the table's hands. It turns the pointer and the keyboard into
// stage coordinates and hands the topmost thing under them to the session,
// which decides what, if anything, that thing does.

/** Convert a pointer event to 1280x720 stage coordinates through the viewport. */
function stagePoint(event, viewport) {
  const rect = event.target.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - viewport.ox) / viewport.scale,
    y: (event.clientY - rect.top - viewport.oy) / viewport.scale,
  };
}

/** The topmost recorded hit at a point, or null. `hits` is drawn back to front. */
export function hitAt(hits, point) {
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const hit = hits[i];
    if (point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h) return hit;
  }
  return null;
}

/**
 * Listen on the canvas and the window, calling `actions.hover(hit)`,
 * `actions.click(hit)`, `actions.right(hit)` and `actions.key(key, event)`.
 */
export function bindInput(canvas, table, actions) {
  canvas.addEventListener('pointermove', (event) => {
    const hit = hitAt(table.hits, stagePoint(event, table.viewport));
    canvas.style.cursor = hit && hit.kind !== 'button' ? 'pointer' : hit ? 'pointer' : 'default';
    actions.hover(hit);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const hit = hitAt(table.hits, stagePoint(event, table.viewport));
    if (event.button === 0) actions.click(hit, event);
    else if (event.button === 2) actions.right(hit, event);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowleft', 'arrowright', ' ', 'enter', 'escape'].includes(key)) event.preventDefault();
    actions.key(key, event);
  });
}
