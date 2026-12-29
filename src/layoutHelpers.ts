export type LayoutRect = { x: number; y: number; width: number; height: number }
export type LayoutGuide = { axis: 'x' | 'y'; position: number }

export type PopupAnchor = { x: number; top: number; bottom: number }

export function placePopup(anchor: PopupAnchor, size: { width: number; height: number }, viewport: { width: number; height: number }, gap = 12, margin = 8) {
  const clamp = (value: number, length: number, available: number) => Math.max(margin, Math.min(value, available - length - margin))
  const right = anchor.x + gap
  const left = right + size.width + margin <= viewport.width ? right : anchor.x - gap - size.width
  const below = anchor.bottom + gap
  const above = anchor.top - gap - size.height
  const top = below + size.height + margin <= viewport.height || above < margin ? below : above
  return { left: clamp(left, size.width, viewport.width), top: clamp(top, size.height, viewport.height) }
}

export function unionRects(rects: LayoutRect[]): LayoutRect | null {
  if (!rects.length) return null
  const left = Math.min(...rects.map((rect) => rect.x))
  const top = Math.min(...rects.map((rect) => rect.y))
  const right = Math.max(...rects.map((rect) => rect.x + rect.width))
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

export function snapMovement(rect: LayoutRect, dx: number, dy: number, others: LayoutRect[], width: number, height: number, threshold = 6) {
  const closest = (moving: number[], targets: number[]) => {
    let best: { adjustment: number; position: number } | null = null
    for (const target of targets) {
      for (const value of moving) {
        const adjustment = target - value
        if (Math.abs(adjustment) <= threshold && (!best || Math.abs(adjustment) < Math.abs(best.adjustment))) best = { adjustment, position: target }
      }
    }
    return best
  }
  const horizontal = closest(
    [rect.x + dx, rect.x + dx + rect.width / 2, rect.x + dx + rect.width],
    [0, width / 2, width, ...others.flatMap((other) => [other.x, other.x + other.width / 2, other.x + other.width])],
  )
  const vertical = closest(
    [rect.y + dy, rect.y + dy + rect.height / 2, rect.y + dy + rect.height],
    [0, height / 2, height, ...others.flatMap((other) => [other.y, other.y + other.height / 2, other.y + other.height])],
  )
  const guides: LayoutGuide[] = []
  if (horizontal) guides.push({ axis: 'x', position: horizontal.position })
  if (vertical) guides.push({ axis: 'y', position: vertical.position })
  return { dx: dx + (horizontal?.adjustment ?? 0), dy: dy + (vertical?.adjustment ?? 0), guides }
}

export function expandTextSelection(selected: string[], groups: string[][]): string[] {
  const expanded = new Set(selected)
  for (const group of groups) {
    if (group.some((id) => expanded.has(id))) group.forEach((id) => expanded.add(id))
  }
  return [...expanded]
}

export function groupTexts(selected: string[], groups: string[][]): string[][] {
  const expanded = expandTextSelection(selected, groups)
  if (expanded.length < 2) return groups
  return [...groups.filter((group) => !group.some((id) => expanded.includes(id))), expanded]
}

export function ungroupTexts(selected: string[], groups: string[][]): string[][] {
  return groups.filter((group) => !group.some((id) => selected.includes(id)))
}
