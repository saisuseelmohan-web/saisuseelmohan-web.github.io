import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { shared } from '../scripts/motion'
import { currentTheme } from '../scripts/theme'
import { loop } from './loop'
import { STREET, type Pose } from './street-plan'
import { DISTANCE, ease, world } from './world'

/** Smooth path through the camera stops (Catmull-Rom, with uneven spacing handled). */
function follow(poses: Pose[], p: number, position: Vector3, look: Vector3) {
  let i = 0
  while (i < poses.length - 2 && poses[i + 1][0] < p) i++
  const a = poses[i]
  const b = poses[i + 1]
  const before = poses[Math.max(0, i - 1)]
  const after = poses[Math.min(poses.length - 1, i + 2)]
  const span = b[0] - a[0]
  const t = MathUtils.clamp((p - a[0]) / span, 0, 1)
  const t2 = t * t
  const t3 = t2 * t
  const at = (k: number) => {
    const m0 = i === 0 ? 0 : ((b[k] - before[k]) / (b[0] - before[0])) * span
    const m1 = i === poses.length - 2 ? 0 : ((after[k] - a[k]) / (after[0] - a[0])) * span
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1
  }
  position.set(at(1), at(2), at(3))
  look.set(at(4), at(5), at(6))
}

/** Reads the page, moves the camera, and stops all drawing when no 3D is on the screen. */
export function Director() {
  const { scene, camera } = useThree()
  const size = useThree((s) => s.size)
  const ratio = useThree((s) => s.viewport.dpr)
  const m = useMemo(
    () => ({ position: new Vector3(), look: new Vector3(), flat: new Vector3(), flatLook: new Vector3(), progress: 0, last: new Vector3(), idle: 0, started: false }),
    [],
  )

  useEffect(() => {
    const cam = camera as PerspectiveCamera
    let timer = 0
    const measure = () => {
      world.measure()
      cam.updateProjectionMatrix()
      wake()
    }
    const wake = () => {
      m.idle = 0
      if (world.live) loop.start()
    }
    const later = () => {
      clearTimeout(timer)
      timer = window.setTimeout(measure, 120)
    }
    const theme = () => {
      world.dayGoal = currentTheme() === 'light' ? 1 : 0
      wake()
    }
    const visible = () => (document.hidden ? loop.rest() : wake())
    const point = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') m.last.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0)
    }
    measure()
    theme()
    world.day = world.dayGoal
    const watcher = new ResizeObserver(later)
    watcher.observe(document.body)
    addEventListener('resize', later)
    addEventListener('scroll', wake, { passive: true })
    addEventListener('themechange', theme)
    addEventListener('pointermove', point, { passive: true })
    document.addEventListener('visibilitychange', visible)
    return () => {
      watcher.disconnect()
      removeEventListener('resize', later)
      removeEventListener('scroll', wake)
      removeEventListener('themechange', theme)
      removeEventListener('pointermove', point)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [camera, m])

  // A new size or sharpness empties the canvas, so the picture is drawn again before anyone can see a gap.
  useLayoutEffect(() => {
    if (world.live) loop.now()
  }, [size, ratio])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    world.time += dt
    world.read()
    world.day = Math.abs(world.dayGoal - world.day) < 0.002 ? world.dayGoal : ease(world.day, world.dayGoal, 9, dt)

    const side = world.dayGoal
    scene.environment = world.surroundings[side] ?? world.surroundings[1 - side]
    scene.environmentIntensity = world.dayGoal ? 0.95 : 0.8

    // Pointer: a gentle look around, and wind for the flame.
    const px = world.pointer.x
    const py = world.pointer.y
    world.pointer.set(ease(px, m.last.x, 5, dt), ease(py, m.last.y, 5, dt))
    const breeze = Math.sin(world.time * 0.6) * 0.07 + Math.sin(world.time * 1.37) * 0.04
    world.wind.set(ease(world.wind.x, MathUtils.clamp((world.pointer.x - px) * 26, -1, 1) * 0.9 + breeze, 4, dt), ease(world.wind.y, MathUtils.clamp((world.pointer.y - py) * 20, -1, 1) * 0.6, 4, dt))
    world.flare = ease(world.flare, 0, 2.4, dt)

    // The street follows the scroll a little late, which feels like a real camera.
    const s = world.street
    m.progress = m.started ? ease(m.progress, s.progress, 9, dt) : s.progress
    s.progress = m.progress
    m.started = true

    const centre = -(world.flat + world.height / 2) * world.unit
    m.flat.set(world.pointer.x * 0.16, centre + world.pointer.y * 0.1, DISTANCE)
    m.flatLook.set(0, centre, 0)
    if (s.weight > 0.0005) {
      follow(world.portrait ? STREET.tall : STREET.wide, s.progress, m.position, m.look)
      const ground = -(s.top + world.height / 2) * world.unit + STREET.y
      m.position.y += ground
      m.look.y += ground
      m.position.x += world.pointer.x * 0.22
      m.position.y += world.pointer.y * 0.12
      m.flat.lerp(m.position, s.weight)
      m.flatLook.lerp(m.look, s.weight)
    }
    camera.position.copy(m.flat)
    camera.lookAt(m.flatLook)

    // Rest when nothing 3D is on the screen.
    const busy = s.weight > 0.0005 || shared.fuseOn || world.sparkPower > 0.01 || world.day !== world.dayGoal || Object.keys(world.boxes).some((n) => !['about', 'portrait', 'street'].includes(n) && world.near(n, 0.02))
    m.idle = busy ? 0 : m.idle + dt
    if (m.idle > 0.6) loop.rest()
  }, -4)

  return null
}
