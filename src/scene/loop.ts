import { advance } from '@react-three/fiber'

/** How many frames the graphics chip may still be working on before we wait for it. */
const WAITING = 2

let context: WebGL2RenderingContext | null = null
let request = 0
let time = 0
let last = 0
const unfinished: WebGLSync[] = []

function draw(now: number) {
  const gl = context
  if (!gl) return
  time += Math.min(Math.max(now - last, 0), 100) / 1000
  last = now
  advance(time)
  const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (done) unfinished.push(done)
  gl.flush()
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
  open(gl: WebGL2RenderingContext) {
    context = gl
  },
  start() {
    if (request || !context || document.hidden) return
    last = performance.now()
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
