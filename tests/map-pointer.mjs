// Locate a visible map position using the same hit testing as a pointer.
export async function mapPoint(map, id, exclude = false) {
  return map.evaluate((svg, { id, exclude }) => {
    const bounds = svg.getBoundingClientRect();
    const left = Math.max(0, bounds.left), right = Math.min(innerWidth, bounds.right);
    const top = Math.max(0, bounds.top, (document.querySelector(".hud")?.getBoundingClientRect().bottom ?? 0));
    const bottom = Math.min(innerHeight, bounds.bottom);
    for (let y = top + 2; y < bottom; y += 3) {
      for (let x = left + 2; x < right; x += 3) {
        const hit = document.elementFromPoint(x, y)?.closest("[data-country-id]")?.getAttribute("data-country-id");
        if (hit && (exclude ? hit !== id : hit === id)) return { x, y };
      }
    }
    return null;
  }, { id, exclude });
}
