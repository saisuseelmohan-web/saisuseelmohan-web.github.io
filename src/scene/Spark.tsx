import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, MathUtils, ShaderMaterial, Vector3 } from 'three'
import { shared } from '../scripts/motion'
import { services } from '../data/site'
import { paintLight } from './glow'
import { TO_SCREEN } from './glsl'
import { DISTANCE, ease, step, world } from './world'
import { STREET } from './street-plan'

const COUNT = 7 // one leading spark and six embers
const LINKS = 26

interface Key {
  at: number
  to: Vector3
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** The spark's way through the page, worked out from where each chapter really is. */
function planRoute(): Key[] {
  const { street, height: H, unit, boxes } = world
  const T = street.top
  const E = T + street.travel
  const keys: Key[] = []
  const add = (at: number, to: Vector3) => keys.push({ at, to })
  const f = world.flame
  const ground = -(T + H / 2) * unit + STREET.y
  const s = (x: number, y: number, z: number) => v(x, y + ground, z)
  const scrollAt = (name: string, reach: number) => -boxes[name].y / unit - (1 - reach) * H + street.travel

  add(0, v(f.x, f.y, f.z))
  add(H * 0.08, v(f.x, f.y + 0.5, 0.5))
  add(H * 0.38, v(f.x - 1.1, f.y - 0.6, 1.2))
  add(T - H * 0.16, s(-7.4, 3.5, 2.2))
  STREET.route.forEach(([p, x, y, z]) => add(T + p * street.travel, s(x, y, z)))
  add(E + H * 0.3, s(2, -0.6, 1.4))
  ;['hamini', 'pankaj', 'sri'].forEach((name, i) => {
    const b = boxes[name]
    if (!b) return
    const side = i % 2 ? -1 : 1
    const scale = Math.min(b.w / 6.4, b.h / 5.4)
    add(scrollAt(name, 0.02), v(b.x + side * b.w * 0.3, b.y + b.h * 0.7, 0.6))
    const at = (reach: number, x: number, y: number, z: number) => add(scrollAt(name, reach), v(b.x + x * scale, b.y + y * scale, z * scale))
    // It touches the gap between the two leaves, the door opens, then each door sends it off on its own way.
    at(0.13, 0, -0.1, 0.5)
    at(0.26, 0, 0.3, 0.3)
    if (i === 0) {
      at(0.4, 0, 2.5, 0.8)
      at(0.54, side * 1.9, 1.7, 0.9)
      at(0.78, side * 2.5, 0.2, 1.2)
    } else if (i === 1) {
      at(0.4, side * -1.9, 1.1, 0.9)
      at(0.54, side * -2.1, -0.6, 1.4)
      at(0.78, side * 0.4, -2.3, 2.6)
    } else {
      at(0.4, side * 1.7, 0.6, 1.2)
      at(0.54, side * 1.9, -0.5, 1.9)
      at(0.78, side * 2.4, -1.6, 2)
    }
  })
  const first = boxes[`service-${services[0].id}`]
  const final = boxes[`service-${services[5].id}`]
  if (first && final) {
    const x = (first.x + final.x) / 2
    add(scrollAt(`service-${services[0].id}`, 0.06), v(x, first.y + first.h * 0.9, 0.6))
    add(scrollAt(`service-${services[0].id}`, 0.3), v(x, first.y + first.h * 0.15, 0.7))
    add(scrollAt(`service-${services[5].id}`, 0.4), v(x, final.y, 0.7))
    add(scrollAt(`service-${services[5].id}`, 0.95), v(x, final.y - final.h, 0.6))
  }
  const p = boxes.portrait
  if (p) {
    // Once around the arch of the photo.
    const arc: [number, number, number][] = [[0.16, -0.66, -0.5], [0.28, -0.66, 0.2], [0.4, 0, 0.64], [0.52, 0.62, 0.3], [0.68, 0.66, -0.5]]
    arc.forEach(([reach, x, y]) => add(scrollAt('portrait', reach), v(p.x + x * p.w, p.y + y * p.h, 0.05)))
  }
  if (boxes.card) {
    const c = boxes.card
    add(scrollAt('card', -0.45), v(c.x + c.w * 0.2, c.y + c.h * 1.6, 0.6))
    add(scrollAt('card', 0.12), v(c.x, c.y + c.h * 0.5, 0.8))
    add(scrollAt('card', 0.36), v(c.x, c.y, 0.45))
  }
  return keys.sort((a, b) => a.at - b.at)
}

/** Seven glowing comets share one ribbon and one set of points. */
export function Sparks() {
  const camera = useThree((s) => s.camera)
  const parts = useMemo(() => {
    const ribbon = new BufferGeometry()
    const n = COUNT * LINKS * 2
    const position = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)
    const fade = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)
    const index: number[] = []
    for (let c = 0; c < COUNT; c++)
      for (let i = 0; i < LINKS - 1; i++) {
        const a = (c * LINKS + i) * 2
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    ribbon.setAttribute('position', position)
    ribbon.setAttribute('fade', fade)
    ribbon.setIndex(index)

    const heads = new BufferGeometry()
    const headPosition = new BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(DynamicDrawUsage)
    const headPower = new BufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(DynamicDrawUsage)
    heads.setAttribute('position', headPosition)
    heads.setAttribute('power', headPower)

    const uniforms = { uDay: { value: 0 }, uSize: { value: 1 }, uTime: { value: 0 } }
    const tail = new ShaderMaterial({
      ...paintLight,
      side: 2,
      uniforms,
      vertexShader: /* glsl */ `attribute vec3 fade; varying vec3 vFade; void main(){ vFade = fade; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vFade; uniform float uDay; ${TO_SCREEN}
        void main(){
          float across = 1. - vFade.y * vFade.y;
          float a = pow(vFade.x, 1.7) * across * across * vFade.z;
          vec3 night = mix(vec3(.7, .03, .02), vec3(1., .6, .2), vFade.x * vFade.x) * 1.15;
          vec3 noon = mix(vec3(.5, .01, .03), vec3(.95, .2, .01), vFade.x);
          gl_FragColor = vec4(toScreen(mix(night, noon, uDay)) * a, a * mix(.1, .92, uDay));
        }`,
    })
    const head = new ShaderMaterial({
      ...paintLight,
      uniforms,
      vertexShader: /* glsl */ `
        attribute vec2 power; uniform float uSize; varying float vPower; varying float vLead;
        void main(){ vPower = power.x; vLead = power.y; vec4 view = viewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * view; gl_PointSize = uSize * mix(62., 150., power.y) * (10. / -view.z); }`,
      fragmentShader: /* glsl */ `
        varying float vPower; varying float vLead; uniform float uDay, uTime; ${TO_SCREEN}
        void main(){
          vec2 p = gl_PointCoord * 2. - 1.; float r = length(p);
          float twinkle = .9 + .1 * sin(uTime * 13. + vLead * 4.);
          float core = smoothstep(.13, .05, r);
          float halo = pow(max(1. - r, 0.), 3.2) * .62 * twinkle;
          float rays = pow(max(1. - r, 0.), 2.) * (exp(-abs(p.x) * 46.) + exp(-abs(p.y) * 46.)) * .5 * vLead;
          vec3 night = vec3(1., .93, .74) * core + vec3(1., .36, .07) * halo + vec3(1., .6, .25) * rays;
          float aNight = clamp(core + halo * .15, 0., 1.);
          vec3 noon = mix(vec3(.93, .2, .01), vec3(1., .72, .2), core);
          float aNoon = clamp(core + halo * 1.1 + rays, 0., 1.);
          vec3 rgb = mix(toScreen(night), toScreen(noon) * aNoon, uDay);
          gl_FragColor = vec4(rgb, mix(aNight, aNoon, uDay)) * vPower;
        }`,
    })
    const trail = Array.from({ length: COUNT }, () => Array.from({ length: LINKS }, () => v(0, 0, 0)))
    const now = Array.from({ length: COUNT }, () => v(0, 0, 0))
    const power = new Float32Array(COUNT)
    return { ribbon, heads, tail, head, uniforms, trail, now, power, position, fade, headPosition, headPower }
  }, [])
  const memory = useMemo(() => ({ keys: [] as Key[], stamp: '', goal: v(0, 0, 0), t1: v(0, 0, 0), t2: v(0, 0, 0), t3: v(0, 0, 0), fuse: 0, first: true }), [])

  useEffect(
    () => () => {
      parts.ribbon.dispose()
      parts.heads.dispose()
      parts.tail.dispose()
      parts.head.dispose()
    },
    [parts],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const { goal, t1, t2, t3 } = memory
    const stamp = `${world.height}|${world.width}|${world.street.top}|${world.boxes.card?.y.toFixed(2)}|${world.flame.y.toFixed(1)}`
    if (stamp !== memory.stamp) {
      memory.stamp = stamp
      memory.keys = planRoute()
    }
    const keys = memory.keys
    const y = world.scroll
    let i = 0
    while (i < keys.length - 2 && keys[i + 1].at < y) i++
    const a = keys[i]
    const b = keys[i + 1]
    const f = MathUtils.clamp((y - a.at) / Math.max(1, b.at - a.at), 0, 1)
    goal.lerpVectors(a.to, b.to, f * f * (3 - 2 * f))

    // While the fuse burns, the spark is the burning end of the fuse.
    memory.fuse = ease(memory.fuse, shared.fuseOn ? 1 : 0, 7, dt)
    if (memory.fuse > 0.001) {
      t1.set((shared.fuseX - world.width / 2) * world.unit, world.toY(shared.fuseY), 0.05)
      goal.lerp(t1, memory.fuse)
    }
    const drift = 0.05 * (1 - memory.fuse)
    goal.x += Math.sin(world.time * 1.7) * drift
    goal.y += Math.sin(world.time * 2.3) * drift

    // Power: asleep inside the flame, awake on the way, resting beside the photo, gone into the card.
    const H = world.height
    const leave = step(y, H * 0.05, H * 0.16)
    const rest = 1 - step(world.reach('about'), 0.6, 0.69) * (1 - step(world.reach('card'), 0.02, 0.14))
    const intoCard = step(world.reach('card'), 0.3, 0.42)
    const split = step(world.reach(`service-${services[world.portrait ? 4 : 1].id}`), 0.14, 0.26)
    const joined = step(world.reach(`service-${services[5].id}`), 0.86, 0.99)
    const lead = leave * rest * (1 - intoCard) * (1 - split * (1 - joined))

    // Sparks fly behind the page. Near words they dim, so they never make a word hard to read.
    const spread = world.height * (world.portrait ? 0.045 : 0.07)
    const inOpen = Math.max(memory.fuse, step(world.street.weight, 0.1, 0.4))
    const clear = (p: Vector3, reach: number) => {
      if (inOpen > 0.999) return 1
      const closer = DISTANCE / (DISTANCE - p.z)
      const room = world.room(camera.position.x + (p.x - camera.position.x) * closer, camera.position.y + (p.y - camera.position.y) * closer, reach)
      return Math.max(inOpen, room)
    }

    parts.now.forEach((at, c) => {
      let power = 0
      if (c === 0) {
        t1.copy(goal)
        power = lead
      } else {
        const name = `service-${services[c - 1].id}`
        const box = world.boxes[name]
        const here = world.reach(name)
        const go = step(here, 0.06, 0.17)
        const back = step(here, 0.86, 0.99)
        const turn = world.time * 2.1 + (c * Math.PI) / 3
        const near = 0.16 + 0.05 * Math.sin(world.time * 1.3 + c)
        t1.copy(goal).add(t2.set(Math.cos(turn) * near, Math.sin(turn * 1.2) * near, Math.sin(turn) * near))
        if (box) t1.lerp(t3.set(box.x, box.y, 0.35), go * (1 - back))
        const swarm = step(world.reach(`service-${services[0].id}`), 0, 0.06)
        const arrived = go * (1 - back) * step(0.4 - at.distanceTo(t3), 0, 0.3)
        power = swarm * (1 - arrived) * (1 - intoCard) * (memory.fuse > 0.5 ? 0.35 : 0.8) * leave * rest
      }
      const far = memory.first || at.distanceTo(t1) > 9
      if (far) {
        at.copy(t1)
        parts.trail[c].forEach((p) => p.copy(t1))
      }
      const speed = c === 0 ? 7.5 : 4.2 + (c % 3) * 0.9
      at.set(ease(at.x, t1.x, speed, dt), ease(at.y, t1.y, speed, dt), ease(at.z, t1.z, speed, dt))
      parts.power[c] = ease(parts.power[c], power, 8, dt)

      // Each link follows the one before it, so the tail bends like a ribbon.
      const links = parts.trail[c]
      links[0].copy(at)
      const pull = 1 - Math.exp(-dt * 34)
      for (let k = 1; k < LINKS; k++) links[k].lerp(links[k - 1], pull)
      const width = (c === 0 ? 0.075 : 0.042) * (world.portrait ? 0.72 : 1)
      for (let k = 0; k < LINKS; k++) {
        const p = links[k]
        const q = links[Math.min(LINKS - 1, k + 1)]
        const o = links[Math.max(0, k - 1)]
        t2.subVectors(o, q)
        t3.subVectors(camera.position, p).cross(t2)
        const size = t3.length()
        const life = 1 - k / (LINKS - 1)
        t3.multiplyScalar(size > 1e-6 ? (width * (0.25 + life * 0.75)) / size : 0)
        const at2 = (c * LINKS + k) * 2
        const glow = parts.power[c] > 0.004 ? parts.power[c] * clear(p, spread * 0.4) : 0
        parts.position.setXYZ(at2, p.x + t3.x, p.y + t3.y, p.z + t3.z)
        parts.position.setXYZ(at2 + 1, p.x - t3.x, p.y - t3.y, p.z - t3.z)
        const thin = c > 0 ? glow * (1 - 0.8 * memory.fuse) : glow
        parts.fade.setXYZ(at2, life, 1, thin)
        parts.fade.setXYZ(at2 + 1, life, -1, thin)
      }
      parts.headPosition.setXYZ(c, at.x, at.y, at.z)
      parts.headPower.setXY(c, parts.power[c] > 0.004 ? parts.power[c] * clear(at, c === 0 ? spread : spread * 0.7) : 0, c === 0 ? 1 : 0)
    })
    memory.first = false
    parts.position.needsUpdate = parts.fade.needsUpdate = parts.headPosition.needsUpdate = parts.headPower.needsUpdate = true
    parts.uniforms.uDay.value = world.day
    parts.uniforms.uTime.value = world.time
    parts.uniforms.uSize.value = (state.gl.getPixelRatio() * world.height) / 900
    world.spark.copy(parts.now[0])
    world.sparkPower = parts.power[0]
  }, -1)

  return (
    <>
      <mesh geometry={parts.ribbon} material={parts.tail} frustumCulled={false} renderOrder={20} />
      <points geometry={parts.heads} material={parts.head} frustumCulled={false} renderOrder={21} />
    </>
  )
}
