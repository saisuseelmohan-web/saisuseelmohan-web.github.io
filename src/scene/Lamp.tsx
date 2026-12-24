import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, LatheGeometry, MeshStandardMaterial, Points, ShaderMaterial, TubeGeometry, Vector2, Vector3 } from 'three'
import { Flame } from './Flame'
import { Glow, paintLight, useGlow } from './glow'
import { TO_SCREEN } from './glsl'
import { Niche } from './Niche'
import { mix, world } from './world'

/** Half outline of a turned brass lamp: bowl, rim, beads, stem and foot. */
const outline: [number, number][] = [
  [0, -0.3], [0.2, -0.3], [0.52, -0.23], [0.78, -0.1], [0.93, 0.045], [0.985, 0.075], [1.03, 0.06], [1.045, 0.02], [1.02, -0.02],
  [0.97, -0.05], [0.93, -0.13], [0.83, -0.27], [0.66, -0.4], [0.45, -0.49], [0.27, -0.535], [0.2, -0.56],
  [0.235, -0.59], [0.27, -0.63], [0.235, -0.67], [0.16, -0.695], [0.13, -0.74], [0.115, -0.84], [0.13, -0.93],
  [0.2, -0.97], [0.29, -1.02], [0.33, -1.08], [0.29, -1.14], [0.2, -1.19], [0.135, -1.22], [0.12, -1.28], [0.125, -1.36], [0.17, -1.42],
  [0.25, -1.45], [0.265, -1.49], [0.23, -1.52], [0.2, -1.55], [0.23, -1.6], [0.32, -1.66], [0.44, -1.735], [0.55, -1.81], [0.6, -1.86], [0.585, -1.885],
  [0.64, -1.9], [0.7, -1.935], [0.715, -1.97], [0.69, -2.0], [0.74, -2.015], [0.78, -2.05], [0.76, -2.085], [0, -2.085],
]

function smoothOutline() {
  const points: Vector2[] = []
  for (let i = 0; i < outline.length - 1; i++) {
    const p0 = outline[Math.max(0, i - 1)]
    const p1 = outline[i]
    const p2 = outline[i + 1]
    const p3 = outline[Math.min(outline.length - 1, i + 2)]
    for (let s = 0; s < 3; s++) {
      const t = s / 3
      const at = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)
      points.push(new Vector2(Math.max(0, at(0)), at(1)))
    }
  }
  points.push(new Vector2(...outline[outline.length - 1]))
  // From the foot up, so the surface faces outwards.
  return points.reverse()
}

/** Slow, sparse embers that rise and cool. Every position is worked out on the graphics card. */
function Embers({ count }: { count: number }) {
  const [geometry, material] = useMemo(() => {
    const seeds = new Float32Array(count * 4)
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('seed', new BufferAttribute(seeds, 4))
    const m = new ShaderMaterial({
      ...paintLight,
      uniforms: { uTime: { value: 0 }, uDay: { value: 0 }, uWind: { value: new Vector2() }, uSize: { value: 1 }, uFlare: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float uTime, uSize, uFlare, uDay; uniform vec2 uWind; varying float vLife; varying float vKind;
        void main(){
          float speed = .07 + seed.y * .1;
          float life = fract(uTime * speed + seed.x);
          float turn = seed.z * 6.283;
          vec3 p = vec3(cos(turn), 0., sin(turn)) * (.12 + seed.w * .42);
          p.y = .5 + life * (3.4 + seed.w * 2.4);
          float wide = life * life * (1. + seed.y * 1.5);
          p.x += sin(uTime * (.5 + seed.y) + turn * 3.) * .34 * wide + (seed.z - .5) * 2.2 * wide + uWind.x * life * 1.6;
          p.z += cos(uTime * (.4 + seed.w) + turn) * .5 * wide;
          vLife = life; vKind = seed.w;
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = uSize * (1. + uDay * .5) * (1.2 + seed.y * 2.6 + uFlare * 1.5) * (1. - life * .55) * (10. / -view.z);
        }`,
      fragmentShader: /* glsl */ `
        varying float vLife; varying float vKind; uniform float uDay; ${TO_SCREEN}
        void main(){
          float r = length(gl_PointCoord * 2. - 1.);
          float a = smoothstep(1., .1, r) * smoothstep(0., .08, vLife) * smoothstep(1., .45, vLife);
          vec3 night = mix(vec3(1., .62, .2), vec3(.8, .06, .02), smoothstep(.05, .8, vLife)) * 1.2;
          vec3 noon = mix(vec3(1., .72, .28), mix(vec3(1., .2, .005), vec3(.62, .008, .02), vKind), smoothstep(.3, .5, vLife));
          gl_FragColor = vec4(toScreen(mix(night, noon, uDay)) * a, a * mix(.25, mix(.3, .95, smoothstep(.3, .5, vLife)), uDay));
        }`,
    })
    return [g, m]
  }, [count])
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material])
  const points = useRef<Points>(null)
  useFrame((state) => {
    if (!points.current?.parent?.parent?.visible) return
    const u = material.uniforms
    u.uTime.value = world.time
    u.uDay.value = world.day
    u.uFlare.value = world.flare
    u.uWind.value.copy(world.wind)
    u.uSize.value = state.gl.getPixelRatio() * (world.full ? 1.5 : 1.15)
  })
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} renderOrder={7} />
}

const night = { brass: new Color('#e6ae4a') }
const noon = { brass: new Color('#dd9f3c') }

export function Lamp() {
  const root = useRef<Group>(null)
  const brass = useMemo(() => new MeshStandardMaterial({ color: night.brass, metalness: 1, roughness: 0.2 }), [])
  const oil = useMemo(() => new MeshStandardMaterial({ color: '#6b2a06', metalness: 0.2, roughness: 0.06, emissive: '#ff6a12', emissiveIntensity: 0.6 }), [])
  const body = useMemo(() => new LatheGeometry(smoothOutline(), world.full ? 96 : 56), [])
  // A twisted cotton wick: it lies in the oil and only its end stands up into the flame.
  const wick = useMemo(() => new TubeGeometry(new CatmullRomCurve3([new Vector3(0.62, -0.05, 0.42), new Vector3(0.34, -0.05, 0.3), new Vector3(0.1, -0.03, 0.12), new Vector3(0.01, 0.03, 0.03), new Vector3(0, 0.1, 0.02)]), 30, 0.05, 10), [])
  const halo = useGlow('#ff4d12', 0.4, 0, 2.6)
  const heart = useGlow('#ffb055', 0.5, 0, 3)
  const spot = useMemo(() => new Vector3(), [])

  useFrame(() => {
    if (!root.current?.parent?.visible) return
    const d = world.day
    const t = world.time
    const flicker = 0.88 + 0.08 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.06 * Math.sin(t * 2.7) + world.flare * 0.5
    brass.color.lerpColors(night.brass, noon.brass, d)
    brass.envMapIntensity = mix(0.9, 1.7, d)
    // Inside the niche the brass always mirrors the dark niche and its flame, so it keeps clear dark and bright bands by day.
    const niche = world.surroundings[0]
    if (brass.envMap !== niche) {
      brass.envMap = niche
      brass.needsUpdate = true
    }
    oil.emissiveIntensity = mix(1.1, 0.9, d) * flicker
    oil.envMapIntensity = mix(1, 0.3, d)
    halo.uniforms.uPower.value = mix(0.3, 0.2, d) * flicker
    halo.uniforms.uCover.value = d
    halo.uniforms.uColor.value.set(d > 0.5 ? '#ffc58f' : '#ff4312')
    heart.uniforms.uPower.value = mix(0.5, 0.3, d) * flicker
    world.key.power = mix(9, 6, d) * flicker
    root.current.getWorldPosition(spot)
    const s = root.current.parent.scale.x
    world.flame.set(spot.x + world.wind.x * 0.5 * s, spot.y + 1.2 * s, 0.3)
  })

  return (
    <group ref={root}>
      <Glow material={halo} size={[13, 12]} position={[0, 1.4, -1.6]} renderOrder={1} />
      <Niche />
      <mesh geometry={body} material={brass} rotation={[0.06, 0, 0]} />
      <mesh position={[0, -0.045, 0]} rotation={[-Math.PI / 2 + 0.06, 0, 0]} material={oil}>
        <circleGeometry args={[0.86, 48]} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <primitive object={wick} attach="geometry" />
        <meshBasicMaterial color="#d9a56b" />
      </mesh>
      <mesh position={[-0.004, 0.13, 0.02]} rotation={[0, 0, 0.12]}>
        <cylinderGeometry args={[0.026, 0.05, 0.09, 14]} />
        <meshBasicMaterial color="#3a1206" />
      </mesh>
      <Glow material={heart} size={[4.4, 3.6]} position={[0, 0.7, 0.35]} renderOrder={5} />
      <Flame />
      <Embers count={world.full ? 90 : 44} />
    </group>
  )
}
