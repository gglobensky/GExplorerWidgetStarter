// shared/library-ui/fly.ts
//
// Taking a box off the shelf (3.2.0, 2026-11-02; Guillaume: "as if it was taken and put into focus"): a copy of the box
// slides from where it stands to where the open case will be, growing to its size (3.2.1: no lift, 0.5 s; Guillaume),
// and back when the case is put away. The copy is drawn in
// the widget's surface (`host`, the gem-library-surface element: a containing block, its styles and skin apply), over
// everything, and removed when it lands; the real elements are hidden meanwhile (`hide`) so nothing shows twice.
// Nothing happens with "reduce motion" (the promise resolves at once).
// 4.1.0 (2026-12-04; GEM Shell's claude/libraries-conversion-design.md 2.C): a PULL AND TURN. Taking a box, the copy
// first comes out of the shelf toward you (in depth: perspective and translateZ, never upward), then turns from its
// shelf angle to face-on as it travels and grows to the open case; putting it away plays it backwards (it travels back
// turned, then slides into its slot). The shelf angle is the box's --glu-case-turn (deg; none: 0).
// 4.5.0: the shelf angle is the skin's turn of the box (case-box's rotate about y), as drawn now: taken, it starts from
// the angle it shows (face-on when pointed at: no jump); put away, it ends at the skin's angle.

export const FLY_MS = 500

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The rect of <el> without the translation an opening animation may still give it (the store page's 8px slide). */
export function settledRect(el: HTMLElement, animated?: HTMLElement | null): DOMRect {
  const r = el.getBoundingClientRect()
  if (!animated) return r
  try {
    const m = new DOMMatrix(getComputedStyle(animated).transform)
    return new DOMRect(r.x - m.m41, r.y - m.m42, r.width, r.height)
  } catch {
    return r
  }
}

/** 4.1.0: how far a box comes out of its shelf (px toward you) and turns while it's pulled (deg), and when (0-1). */
const PULL_PX = 70
const PULL_TURN = -9
const PULL_AT = 0.28

/** CHANGED (4.5.0): the box's angle about y as its skin draws it now (its computed `rotate`), in deg, or 0. */
export function turnOfRotate(rotate: string): number {
  const v = rotate.trim()
  // "y 14deg", or the axis written out ("0 1 0 14deg"); a turn in its plane or about x isn't a shelf angle
  const m = /^(?:y|0 1 0)\s+(-?\d+(?:\.\d+)?)deg$/.exec(v)
  return m ? Number(m[1]) : 0
}
function shelfTurn(el: HTMLElement): number {
  const box = el.closest<HTMLElement>('.glu-case-box') ?? el.querySelector<HTMLElement>('.glu-case-box') ?? el
  return turnOfRotate(getComputedStyle(box).rotate || 'none')
}
const depth = (z: number, turn: number) => `perspective(900px) translateZ(${z}px) rotateY(${turn}deg)`

export type FlyOptions = {
  /** How long it takes (ms; default FLY_MS). */
  ms?: number
  /** After it lands, the copy stays this long over its place (ms): what replaces it can fade in under it. */
  keepMs?: number
  /** 4.1.0: which end is the shelf: 'from' (taking it, the default) or 'to' (putting it away). */
  shelf?: 'from' | 'to'
  /** 4.1.0: the box on the shelf, whose angle the copy starts (or ends) at (default: <source>). */
  shelfBox?: HTMLElement | null
}

/**
 * Flies a copy of <source> (cloned as it looks now) from <from> to <to> (viewport rects) inside <host>. <hide>: the
 * elements kept hidden until it lands. Resolves when it has landed (or at once: reduced motion, no animation support).
 */
export function flyCopy(host: HTMLElement, source: HTMLElement, from: DOMRect, to: DOMRect, hide: Array<HTMLElement | null | undefined> = [], options: FlyOptions = {}): Promise<void> {
  if (reduced() || typeof source.animate !== 'function' || !from.width || !to.width) return Promise.resolve()
  const base = host.getBoundingClientRect()
  const copy = source.cloneNode(true) as HTMLElement
  copy.setAttribute('aria-hidden', 'true')
  copy.removeAttribute('id')
  copy.classList.add('glu-flying')
  Object.assign(copy.style, {
    position: 'absolute', zIndex: '60', margin: '0', left: '0', top: '0', width: `${from.width}px`, height: `${from.height}px`,
    transform: 'none', pointerEvents: 'none', boxSizing: 'border-box',
  })
  const at = (r: DOMRect) => ({ left: `${r.left - base.left}px`, top: `${r.top - base.top}px`, width: `${r.width}px`, height: `${r.height}px` })
  const hidden = hide.filter((el): el is HTMLElement => !!el)
  const before = hidden.map(el => el.style.visibility)
  for (const el of hidden) el.style.visibility = 'hidden'
  host.appendChild(copy)
  // 4.1.0: pulled out of the shelf toward you (turning a little as it comes), then it travels, turning face-on and
  // growing, to the open case (3.2.0: slid and grew in one move); putting it away is the same, backwards
  const turn = shelfTurn(options.shelfBox ?? source)
  const travel = 'cubic-bezier(.45,0,.2,1)'
  const taking = (options.shelf ?? 'from') === 'from'
  const frames: Keyframe[] = taking
    ? [
        { ...at(from), transform: depth(0, turn), boxShadow: '0 6px 10px #0008', offset: 0, easing: 'ease-out' },
        { ...at(from), transform: depth(PULL_PX, turn + PULL_TURN), boxShadow: '0 16px 24px #0009', offset: PULL_AT, easing: travel },
        { ...at(to), transform: depth(0, 0), boxShadow: '0 28px 50px #000b', offset: 1 },
      ]
    : [
        { ...at(from), transform: depth(0, 0), boxShadow: '0 28px 50px #000b', offset: 0, easing: travel },
        { ...at(to), transform: depth(PULL_PX, turn + PULL_TURN), boxShadow: '0 16px 24px #0009', offset: 1 - PULL_AT, easing: 'ease-in' },
        { ...at(to), transform: depth(0, turn), boxShadow: '0 6px 10px #0008', offset: 1 },
      ]
  copy.style.transformOrigin = 'center center'
  const animation = copy.animate(frames, { duration: options.ms ?? FLY_MS, easing: 'linear', fill: 'forwards' })
  return new Promise(resolve => {
    const done = () => {
      hidden.forEach((el, i) => { el.style.visibility = before[i] })
      if (options.keepMs) setTimeout(() => copy.remove(), options.keepMs)
      else copy.remove()
      resolve()
    }
    animation.onfinish = done
    animation.oncancel = done
  })
}
