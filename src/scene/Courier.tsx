import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DoubleSide, DynamicDrawUsage, BoxGeometry, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three'
import { shared } from '../scripts/motion'
import { projects, services } from '../data/site'
import { paperPlane } from './Globe'
import { STREET } from './street-plan'
import { DISTANCE, ease, step, world } from './world'

const DASHES = 20
const GAP = 0.3

interface Key {
  at: number
  to: Vector3
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** The paper plane's way through the page, worked out from where each chapter really is. */
function planRoute(): Key[] {
  const { street, height: H, unit, boxes } = world
  const T = street.top
  const E = T + street.travel
  const keys: Key[] = []
  const add = (at: number, to: Vector3) => keys.push({ at, to })
  const ground = (-H / 2) * unit + STREET.y
  const s = (x: number, y: number, z: number) => v(x, y + ground, z)
  const scrollAt = (name: string, reach: number) => -boxes[name].y / unit - (1 - reach) * H + E

  // Out of the clouds, together with the camera.
  add(0, s(-9.4, 3.2, 3))
  STREET.route.forEach(([p, x, y, z]) => add(T + p * street.travel, s(x, y, z)))
  add(E + H * 0.3, s(2, 0.4, 2))
  // It crosses above each clinic, from one side to the other.
  projects.forEach((p, i) => {
    const b = boxes[p.id]
    if (!b) return
    const side = i % 2 ? -1 : 1
    add(scrollAt(p.id, 0.1), v(b.x + side * b.w * 0.42, b.y + b.h * 0.5, 1))
    add(scrollAt(p.id, 0.5), v(b.x, b.y + b.h * 0.47, 1.2))
    add(scrollAt(p.id, 0.9), v(b.x - side * b.w * 0.42, b.y - b.h * 0.2, 1))
  })
  const first = boxes[`service-${services[0].id}`]
  const final = boxes[`service-${services[5].id}`]
  if (first && final) {
    // On phones it passes behind the small scenes.
    const deep = world.portrait ? -1.4 : 0.6
    add(scrollAt(`service-${services[0].id}`, 0.1), v(final.x, first.y + first.h * 0.8, deep))
    add(scrollAt(`service-${services[5].id}`, 0.9), v(first.x, final.y - final.h * 0.8, deep))
  }
  const c = boxes.card
  if (c) {
    add(scrollAt('card', -0.3), v(c.x + c.w * 0.4, c.y + c.h * 0.9, 0.6))
    add(scrollAt('card', 0.36), v(c.x, c.y + c.h * 0.42, 0.6))
  }
  return keys.sort((a, b) => a.at - b.at)
}

/** One folded letter that flies through the whole page and leaves a dashed line behind it. */
export function Courier() {
  const camera = useThree((s) => s.camera)
  const plane = useRef<Mesh>(null)
  const dashes = useRef<InstancedMesh>(null)
  const parts = useMemo(
    () => ({
      shape: paperPlane(),
      dash: new BoxGeometry(0.035, 0.012, 0.15),
      paper: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true }),
      line: new MeshBasicMaterial({ transparent: true, depthWrite: false }),
      night: new Color('#f8faff'),
      noon: new Color('#d42a48'),
      lineNight: new Color('#ffdf9c'),
      lineNoon: new Color('#a30d27'),
    }),
    [],
  )
  const m = useMemo(
    () => ({ keys: [] as Key[], stamp: '', goal: v(0, 0, 0), now: v(0, 0, 0), way: v(1, 0, 0.2), t: v(0, 0, 0), route: 0, power: 0, first: true, trail: [] as Vector3[], mark: new Object3D() }),
    [],
  )

  useEffect(
    () => () => {
      for (const p of [parts.shape, parts.dash, parts.paper, parts.line]) p.dispose()
    },
    [parts],
  )

  useFrame((_, delta) => {
    const body = plane.current
    const line = dashes.current
    if (!body || !line || !world.boxes.hero) return
    const dt = Math.min(delta, 0.05)
    const stamp = `${world.height}|${world.width}|${world.street.top}|${world.boxes.card?.y.toFixed(2)}`
    if (stamp !== m.stamp) {
      m.stamp = stamp
      m.keys = planRoute()
    }
    const { keys, goal, now, way, t } = m
    const y = world.scroll
    let i = 0
    while (i < keys.length - 2 && keys[i + 1].at < y) i++
    const [a, b] = [keys[i], keys[i + 1]]
    const f = MathUtils.clamp((y - a.at) / Math.max(1, b.at - a.at), 0, 1)
    goal.lerpVectors(a.to, b.to, f * f * (3 - 2 * f))

    // In "How it works" it follows the drawn route.
    m.route = ease(m.route, shared.routeOn ? 1 : 0, 6, dt)
    if (m.route > 0.001) goal.lerp(t.set((shared.routeX - world.width / 2) * world.unit, world.toY(shared.routeY), 0.1), m.route)
    goal.y += Math.sin(world.time * 1.3) * 0.05 * (1 - m.route)

    // A long jump on the page is not flown, the plane simply waits at the new place.
    if (m.first || now.distanceTo(goal) > 9) {
      now.copy(goal)
      m.trail.length = 0
      m.first = false
    }
    t.copy(now)
    now.set(ease(now.x, goal.x, 6, dt), ease(now.y, goal.y, 6, dt), ease(now.z, goal.z, 6, dt))
    t.subVectors(now, t)
    const moved = t.length()
    if (m.route > 0.5) {
      // On the drawn route it banks from side to side, so both wings can be seen.
      way.lerp(t.set(Math.sin(shared.route * 14) > 0 ? 0.9 : -0.9, -0.5, 0.25).normalize(), 1 - Math.exp(-4 * dt)).normalize()
    } else if (moved > 0.002) {
      // The nose never points steeply down: it glides.
      t.y *= 0.4
      t.z += 0.3 * moved
      if (t.lengthSq() > 1e-8) way.lerp(t.normalize(), 1 - Math.exp(-5 * dt)).normalize()
    }

    const H = world.height
    const inStreet = world.street.weight * step(world.street.progress, 0.03, 0.1) * (1 - step(world.street.progress, 0.84, 0.9))
    const about = step(world.reach('about'), 0.02, 0.12) * (1 - step(world.reach('card'), -0.3, -0.15))
    const arrived = step(world.reach('card'), 0.34, 0.44)
    // It fades near words, so it never makes one hard to read.
    const roomAt = (p: Vector3, reach: number) => {
      const closer = DISTANCE / (DISTANCE - p.z)
      return world.room(camera.position.x + (p.x - camera.position.x) * closer, camera.position.y + (p.y - camera.position.y) * closer, H * reach)
    }
    const room = roomAt(now, 0.08)
    const goalPower = (world.above ? 0 : 1) * (1 - about) * (1 - arrived) * (world.street.weight ? inStreet : Math.max(m.route, room))
    m.power = ease(m.power, goalPower, 9, dt)
    world.courier.copy(now)
    world.courierPower = m.power

    const seen = m.power > 0.01
    body.visible = line.visible = seen
    if (!seen) {
      m.trail.length = 0
      return
    }
    const size = (world.portrait ? 0.3 : 0.4) * (1 - 0.3 * m.route) * (1 - 0.3 * inStreet)
    body.position.copy(now)
    body.scale.setScalar(size)
    body.lookAt(t.copy(now).add(way))
    body.rotateZ(Math.sin(world.time * 0.9) * 0.12 - way.x * 0.25)
    parts.paper.opacity = m.power
    parts.paper.color.lerpColors(parts.night, parts.noon, world.day)

    if (!m.trail.length || m.trail[0].distanceTo(now) > GAP) {
      m.trail.unshift(now.clone())
      if (m.trail.length > DASHES + 1) m.trail.pop()
    }
    parts.line.color.lerpColors(parts.lineNight, parts.lineNoon, world.day)
    parts.line.opacity = m.power * 0.8 * (1 - m.route)
    line.count = Math.max(0, m.trail.length - 2)
    for (let k = 0; k < line.count; k++) {
      m.mark.position.copy(m.trail[k + 1])
      m.mark.lookAt(m.trail[k])
      m.mark.scale.setScalar((1 - k / DASHES) * Math.max(inStreet, roomAt(m.trail[k + 1], 0.04)))
      m.mark.updateMatrix()
      line.setMatrixAt(k, m.mark.matrix)
    }
    line.instanceMatrix.setUsage(DynamicDrawUsage)
    line.instanceMatrix.needsUpdate = true
  }, -1)

  return (
    <>
      <mesh ref={plane} geometry={parts.shape} material={parts.paper} renderOrder={12} frustumCulled={false} />
      <instancedMesh ref={dashes} args={[parts.dash, parts.line, DASHES]} renderOrder={11} frustumCulled={false} />
    </>
  )
}
