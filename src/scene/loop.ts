import { advance } from '@react-three/fiber'

/** How many frames the graphics chip may still be working on before we wait for it. */
const WAITING = 2

let context: WebGL2RenderingContext | null = null
let request = 0
let time = 0
let last = 0
let onError = (_: unknown) => {}
let onPace = (_: number) => {}

/** Frame times of the last second. Pauses and building work do not count. */
/** The still pictures are taken with ?plain, in a size that is far too heavy for moving. */
const studio = new URLSearchParams(location.search).has('plain')
const pace = { sum: 0, count: 0, good: 0, before: 0, capped: false, crawl: 0, poor: 0 }
const unfinished: WebGLSync[] = []

function draw(now: number) {
  const gl = context
  if (!gl) return
  try {
    measure(now - last)
    time += Math.min(Math.max(now - last, 0), 100) / 1000
    last = now
    advance(time)
  } catch (error) {
    // React cannot catch an error in a frame, so the page is told here.
    loop.close()
    onError(error)
    return
  }
  const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (done) unfinished.push(done)
  gl.flush()
}

/** Asks for a smaller picture when frames are slow, and a larger one after eight good seconds. */
function measure(gap: number) {
  if (gap <= 0) return
  // One long gap is only building work. Many in a row mean this device cannot draw the scene,
  // so the picture gets smaller first, and then the still pictures take over.
  if (gap > 250) {
    pace.crawl++
    if (pace.crawl === 3) onPace(0.6)
    if (pace.crawl >= 9 && !studio) throw new Error('This device is too slow for 3D.')
    return
  }
  pace.crawl = 0
  pace.sum += gap
  pace.count++
  if (pace.sum < 1000) return
  const frame = pace.sum / pace.count
  pace.sum = pace.count = 0
  // Fewer than ten pictures a second, for five seconds in a row, is worse than no movement at all.
  pace.poor = frame > 100 ? pace.poor + 1 : 0
  if (pace.poor >= 5 && !studio) throw new Error('This device is too slow for 3D.')
  if (frame > 24) {
    pace.good = 0
    // A smaller picture that is not faster means the screen itself is slow (power saving), so sharpness comes back.
    if (pace.before && frame > pace.before * 0.9) {
      if (!pace.capped) onPace(1.25)
      pace.capped = true
      return
    }
    if (pace.capped && frame < 40) return
    pace.before = frame
    onPace(0.8)
  } else {
    pace.before = 0
    pace.capped = false
    if (++pace.good >= 8) {
      pace.good = 0
      onPace(1.15)
    }
  }
}

function tick(now: number) {
  const gl = context
  if (!gl) return
  request = requestAnimationFrame(tick)
  while (unfinished.length && gl.getSyncParameter(unfinished[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(unfinished.shift()!)
  // On a slow phone, extra frames would only pile up and freeze the page. So this one is left out.
  if (unfinished.length < WAITING) draw(now)
}

/**
 * Draws the scene, but only when something 3D is on the screen, and never faster than the graphics chip can follow.
 * The built-in loop keeps sending frames to a slow chip until the whole page stops answering.
 */
export const loop = {
  open(gl: WebGL2RenderingContext, events: { onError: (error: unknown) => void; onPace: (change: number) => void }) {
    context = gl
    onError = events.onError
    onPace = events.onPace
  },
  start() {
    if (request || !context || document.hidden) return
    last = performance.now()
    pace.crawl = pace.poor = 0
    request = requestAnimationFrame(tick)
  },
  rest() {
    cancelAnimationFrame(request)
    request = 0
  },
  /** Draws at once. Needed after a size change, because that empties the canvas. */
  now() {
    draw(performance.now())
  },
  close() {
    this.rest()
    context = null
    unfinished.length = 0
  },
}
