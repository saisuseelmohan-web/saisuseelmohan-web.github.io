import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, HemisphereLight, Object3D, PointLight, Vector3 } from 'three'
import { projects, services } from '../data/site'
import { DOORS } from './Street'
import { STREET } from './street-plan'
import { ease, mix, step, world } from './world'

const sky = { night: new Color('#a07ab4'), noon: new Color('#fff6e6') }
const ground = { night: new Color('#3a1f2a'), noon: new Color('#e8bd90') }
const keyColor = { fire: new Color('#ff8f3c'), show: new Color('#ffd3a0'), card: new Color('#fff0dc') }
const sunlight = { night: new Color('#b08cc4'), noon: new Color('#ffe9c4') }

/** All lights live here and never switch off, only dim. A changing number of lights would cause a stutter. */
export function Lights() {
  const gl = useThree((s) => s.gl)
  const key = useRef<PointLight>(null)
  const doors = useRef<(PointLight | null)[]>([])
  const sun = useRef<DirectionalLight>(null)
  const dome = useRef<HemisphereLight>(null)
  const target = useMemo(() => new Object3D(), [])
  const memory = useMemo(() => ({ shadow: '', at: new Vector3() }), [])

  useFrame((_, delta) => {
    const { street, unit, height, boxes, day } = world
    const base = -(street.top + height / 2) * unit + STREET.y
    const inStreet = step(street.weight, 0.02, 0.5)
    DOORS.forEach(([x, y, z], i) => {
      const l = doors.current[i]
      if (!l) return
      l.position.set(x, y + base, z)
      l.intensity = world.lamps[i] * mix(3.6, 0.9, day) * inStreet
    })
    if (sun.current && dome.current) {
      sun.current.position.set(-7, 9 + base, 8)
      target.position.set(0.5, 1 + base, 0)
      sun.current.color.lerpColors(sunlight.night, sunlight.noon, day)
      sun.current.intensity = mix(0.3, 2.7, day) * mix(0.35, 1, inStreet)
      dome.current.color.lerpColors(sky.night, sky.noon, day)
      dome.current.groundColor.lerpColors(ground.night, ground.noon, day)
      dome.current.intensity = mix(0.3, 1.75, day) * mix(0.4, 1, inStreet)
      const stamp = `${base.toFixed(2)}`
      if (world.full && stamp !== memory.shadow) {
        memory.shadow = stamp
        gl.shadowMap.needsUpdate = true
      }
    }
    const k = key.current
    if (!k) return
    let power = 0
    let colour = keyColor.fire
    const centre = -(world.flat + height / 2) * unit
    if (world.near('hero', 0)) {
      const s = Math.min(boxes.hero.w / 4.6, boxes.hero.h / 5.8)
      memory.at.set(world.flame.x, world.flame.y - 0.3 * s, 0.6 * s)
      power = world.key.power * s * s
    } else if (world.near('card', 0)) {
      memory.at.set(boxes.card.x - 1.6, boxes.card.y + 1.7, 3.2)
      power = mix(13, 5, day)
      colour = keyColor.card
    } else {
      const open = projects.find((p) => world.near(p.id, -0.12)) ?? projects.find((p) => world.near(p.id, 0))
      if (open) {
        const b = boxes[open.id]
        const s = Math.min(b.w / 6.4, b.h / 5.4)
        memory.at.set(b.x, b.y + 0.5 * s, -0.25 * s)
        power = step(world.reach(open.id), 0.16, 0.36) * mix(11, 3, day) * s * s
      } else if (services.some((s) => world.near(`service-${s.id}`, 0))) {
        // A soft lamp from the upper left, so the enamel and brass shine.
        memory.at.set(-1.5, centre + 2.6, 5)
        power = mix(34, 10, day)
        colour = keyColor.show
      }
    }
    k.color.lerp(colour, 1 - Math.exp(-delta * 6))
    if (k.position.distanceTo(memory.at) > 1.2) {
      k.intensity = ease(k.intensity, 0, 20, delta)
      if (k.intensity < 0.05 || power === 0) k.position.copy(memory.at)
    } else {
      k.position.copy(memory.at)
      k.intensity = ease(k.intensity, power, 9, delta)
    }
  }, -1)

  return (
    <>
      <pointLight ref={key} color="#ff8f3c" intensity={0} distance={0} decay={2} />
      {DOORS.map(([x], i) => (
        <pointLight key={x} ref={(l) => void (doors.current[i] = l)} color="#ffa65e" intensity={0} distance={5.5} decay={1.6} />
      ))}
      <hemisphereLight ref={dome} intensity={0.4} />
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        castShadow={world.full}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={8}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={32}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
    </>
  )
}
