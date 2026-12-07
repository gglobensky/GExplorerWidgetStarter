// NEW (0.24.1, 2026-12-07, Guillaume): the page turn as a page turns: the page turned peels from its lower corner, its
// back folding over, and the page under it shows as it goes. Only that page moves (was: the whole spread swung).
//
// How: before the pages change, the ones on screen are copied (cloneNode: their look and attributes, never their
// behaviour: inert, no keys or ids) into a layer over the stage; the new pages are put in at once underneath. The copy
// of the page turned is clipped to what is still flat, and a flap (the fold's mirror image of the part lifted) is
// drawn over it: the paper's back, and in a spread the page it becomes on the other side (the new left page going
// forward). The corner travels on a low arc to the far edge; done, the layer goes.

export type Point = { x: number; y: number }
export interface Curl { front: Point[]; flap: Point[]; fold: [Point, Point] | null }

/** <poly> cut to the side of the line through <m> normal to <n> where (p - m)·n <= 0 (Sutherland-Hodgman, one edge) */
function cut(poly: Point[], m: Point, n: Point, keepBelow: boolean): Point[] {
  const side = (p: Point) => ((p.x - m.x) * n.x + (p.y - m.y) * n.y) * (keepBelow ? 1 : -1)
  const out: Point[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const sa = side(a), sb = side(b)
    if (sa <= 0) out.push(a)
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

/**
 * The page (w x h, its own coordinates) with its corner <corner> lifted to <to>: the part still flat, the flap (the
 * lifted part folded over the line halfway between them), and the fold's ends. Pure: tested in tests/page-curl.test.ts.
 */
export function curl(w: number, h: number, corner: Point, to: Point): Curl {
  const rect: Point[] = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]
  const n = { x: corner.x - to.x, y: corner.y - to.y }
  const len = Math.hypot(n.x, n.y)
  if (len < 0.5) return { front: rect, flap: [], fold: null }
  const m = { x: (corner.x + to.x) / 2, y: (corner.y + to.y) / 2 }
  const front = cut(rect, m, n, true)
  const lifted = cut(rect, m, n, false)
  const u = { x: n.x / len, y: n.y / len }
  // Reflected across the fold: p - 2((p - m)·u)u
  const flap = lifted.map(p => { const d = (p.x - m.x) * u.x + (p.y - m.y) * u.y; return { x: p.x - 2 * d * u.x, y: p.y - 2 * d * u.y } })
  const onFold = lifted.filter(p => Math.abs((p.x - m.x) * u.x + (p.y - m.y) * u.y) < 0.01)
  return { front, flap, fold: onFold.length >= 2 ? [onFold[0], onFold[onFold.length - 1]] : null }
}

/** Where the lifted corner is at <t> (0 to 1, eased): from its corner to the far edge, a page's width past the spine */
export function cornerAt(w: number, h: number, forward: boolean, t: number): { corner: Point; to: Point } {
  const corner = forward ? { x: w, y: h } : { x: 0, y: h }
  const lift = h * 0.22 * Math.sin(Math.PI * t)
  const x = forward ? w - 2 * w * t : 2 * w * t
  return { corner, to: { x, y: h - lift } }
}

const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const poly = (points: Point[], dx = 0, dy = 0) => points.length ? `polygon(${points.map(p => `${(p.x + dx).toFixed(1)}px ${(p.y + dy).toFixed(1)}px`).join(', ')})` : 'polygon(0 0)'

/**
 * A page's copy for the layer: its look, never its behaviour. CHANGED (0.24.4): inside a sheet of the paper's colour,
 * which takes the clip: the copy can't be see-through whatever its skin paints (a skin whose page had no fill let the
 * new page show through the turning one)
 */
function copyOf(el: HTMLElement, box: DOMRect, origin: DOMRect): HTMLElement {
  const copy = el.cloneNode(true) as HTMLElement
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('inert', '')
  for (const e of [copy, ...copy.querySelectorAll<HTMLElement>('[data-gem-key], [id]')]) { e.removeAttribute('data-gem-key'); e.removeAttribute('id') }
  Object.assign(copy.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', margin: '0' })
  const sheet = document.createElement('div')
  sheet.className = 'turn-sheet'
  Object.assign(sheet.style, { position: 'absolute', left: `${box.left - origin.left}px`, top: `${box.top - origin.top}px`, width: `${box.width}px`, height: `${box.height}px` })
  // The desk beside the closed paper is no paper: no sheet under it
  if (el.classList.contains('bugle-page')) sheet.style.backgroundColor = 'var(--paper)'
  sheet.append(copy)
  return sheet
}

export interface Turning { stop(): void }

/**
 * Turns the page on <stage> (its children: the pages, or the desk beside the closed paper) inside <layer> (an empty
 * element of the widget's, over the stage). <change> puts the new pages in and resolves once they're drawn.
 * <onDone> when it ends (or is stopped).
 */
export function turnPageCurl(stage: HTMLElement, layer: HTMLElement, forward: boolean, change: () => Promise<void>, onDone: () => void, ms = 620): Turning {
  const t0 = performance.now()
  // NEW (0.24.3): globalThis.__bugleTurnDebug = true in the console logs each step's time (a turn's first frames)
  const log = (what: string) => { if ((globalThis as { __bugleTurnDebug?: boolean }).__bugleTurnDebug) console.log(`[gem-bugle] turn ${what} at ${(performance.now() - t0).toFixed(1)} ms`) }
  const origin = stage.getBoundingClientRect()
  // CHANGED (0.24.3): measured shown (a hidden layer has no offsetParent: it was placed from the stage's own corner)
  layer.hidden = false
  const parent = layer.offsetParent?.getBoundingClientRect() ?? origin
  Object.assign(layer.style, { left: `${origin.left - parent.left}px`, top: `${origin.top - parent.top}px`, width: `${origin.width}px`, height: `${origin.height}px` })
  const sheets = [...stage.children].filter((c): c is HTMLElement => c instanceof HTMLElement && (c.classList.contains('bugle-page') || c.classList.contains('bugle-desk')))
  const boxes = sheets.map(s => s.getBoundingClientRect())
  const spread = sheets.length === 2
  const turned = spread ? (forward ? 1 : 0) : 0
  const copies = sheets.map((s, i) => copyOf(s, boxes[i], origin))
  const box = boxes[turned]
  const front = copies[turned]
  // The flap: the paper's back, shaded across; in a spread, the page it lands as over it
  const back = document.createElement('div')
  back.className = 'turn-flap'
  // CHANGED (0.24.2): nothing of the flap before its first frame (it flashed over the whole spread)
  back.style.clipPath = 'polygon(0 0)'
  const shadow = document.createElement('div')
  shadow.className = 'turn-shadow'
  shadow.append(back)
  // The other page of the spread first (under the flap), then the page turned, then the flap
  if (spread) layer.append(copies[1 - turned])
  layer.append(front, shadow)
  log('copies in')

  let frame = 0, stopped = false, landing: HTMLElement | null = null
  // NEW (0.24.5, Guillaume): turning from a page alone (the desk beside it), the new page on the desk's side waits
  // hidden: the desk's copy is see-through (the desk is the widget's own background), so it showed at once
  const besideDesk = spread && sheets[1 - turned].classList.contains('bugle-desk')
  let waiting: HTMLElement | null = null
  const finish = () => {
    if (stopped) return
    stopped = true
    if (waiting) waiting.style.visibility = ''
    cancelAnimationFrame(frame)
    layer.replaceChildren()
    layer.hidden = true
    log('done')
    onDone()
  }
  // CHANGED (0.24.3): the new pages go in once the copies are on screen (a frame later), never before
  frame = requestAnimationFrame(() => { log('copies drawn'); if (!stopped) void change().then(() => {
    if (stopped) return
    log('pages changed')
    // The new page on the other side of the spread: what the flap shows as it lands there
    if (spread) {
      const now = [...stage.children].filter((c): c is HTMLElement => c instanceof HTMLElement && (c.classList.contains('bugle-page') || c.classList.contains('bugle-desk')))
      const other = now[1 - turned]
      if (other) {
        landing = copyOf(other, other.getBoundingClientRect(), origin)
        landing.classList.add('turn-landing')
        Object.assign(landing.style, { clipPath: 'polygon(0 0)', opacity: '0' })
        shadow.append(landing)
        if (besideDesk && other.classList.contains('bugle-page')) { waiting = other; other.style.visibility = 'hidden' }
      }
    }
    const dx = box.left - origin.left, dy = box.top - origin.top
    const start = performance.now()
    let first = true
    const step = (now: number) => {
      if (first) { first = false; log('first frame') }
      const t = Math.min(1, (now - start) / ms)
      const { corner, to } = cornerAt(box.width, box.height, forward, ease(t))
      const c = curl(box.width, box.height, corner, to)
      front.style.clipPath = poly(c.front)
      const flap = poly(c.flap, dx, dy)
      back.style.clipPath = flap
      // CHANGED (0.24.2, Guillaume): in the air the flap is the paper's back; the page it becomes shows only as it lands
      // (it showed all the way, like the page under it seen through)
      if (landing) {
        landing.style.clipPath = poly(c.flap, dx - landing.offsetLeft, dy - landing.offsetTop)
        landing.style.opacity = String(Math.max(0, Math.min(1, (t - 0.62) / 0.33)))
      }
      // The back shaded from the fold (light) to the lifted edge
      const angle = Math.atan2(to.x - corner.x, -(to.y - corner.y)) * 180 / Math.PI
      back.style.setProperty('--turn-angle', `${angle.toFixed(1)}deg`)
      if (t < 1) frame = requestAnimationFrame(step)
      else finish()
    }
    frame = requestAnimationFrame(step)
  }, finish) })
  return { stop: finish }
}
