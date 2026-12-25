import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Glow, makeGlow, paintLight } from './glow'
import { HASH, TO_SCREEN } from './glsl'
import { Kit, displayFont, paint, weather } from './kit'
import { breathe } from './pace'
import { STREET } from './street-plan'
import { mix, step, world } from './world'

const C = STREET.clinic
const S = STREET.shop
const H = STREET.hotel

/* ---------- Windows with rooms behind them ---------- */

interface Pane {
  x: number
  y: number
  z: number
  w: number
  h: number
  /** 0 clinic, 1 shop, 2 hotel */
  place: number
  /** When this window lights up, 0 first and 1 last. */
  order: number
  /** 0 curtains, 1 reception, 2 shelves, 3 glass door */
  kind: number
}

const panes: Pane[] = []
const pane = (place: number, x: number, y: number, w: number, h: number, order: number, kind: number, z = 0.02) => panes.push({ place, x, y, z, w, h, order, kind })

// Clinic: glass door, wide waiting-room window, two rooms upstairs.
pane(0, C + 0.62, 0.72, 0.92, 1.16, 0, 3, 0.03)
pane(0, C - 0.66, 0.86, 1.24, 0.82, 0.12, 1)
pane(0, C - 0.78, 2.2, 0.72, 0.66, 0.6, 0)
pane(0, C + 0.62, 2.12, 0.62, 0.86, 0.4, 0)
// Shop: one wide opening behind the shutter.
pane(1, S, 0.82, 1.96, 1.3, 0, 2, -0.2)
// Hotel: entrance and four floors.
pane(2, H, 0.62, 1.36, 0.96, 0, 3, 0.03)
pane(2, H - 1.42, 0.7, 0.94, 0.66, 0.06, 1)
pane(2, H + 1.42, 0.7, 0.94, 0.66, 0.1, 1)
for (let floor = 0; floor < 3; floor++) for (let i = 0; i < 5; i++) pane(2, H - 1.6 + i * 0.8, 1.86 + floor * 0.86, 0.5, 0.48, 0.24 + floor * 0.22 + ((i * 7 + floor * 3) % 5) * 0.03, 0)

function paneGeometry() {
  const all = panes.map((p, i) => {
    const g = new PlaneGeometry(p.w, p.h)
    g.translate(p.x, p.y, p.z)
    const n = g.attributes.position.count
    const info = new Float32Array(n * 4)
    const size = new Float32Array(n * 2)
    for (let k = 0; k < n; k++) {
      info.set([p.place, p.order, p.kind, i * 1.37 + 0.5], k * 4)
      size.set([p.w, p.h], k * 2)
    }
    g.setAttribute('info', new BufferAttribute(info, 4))
    g.setAttribute('size', new BufferAttribute(size, 2))
    return g
  })
  return mergeGeometries(all, false)
}

function roomMaterial(mirror: boolean) {
  return new ShaderMaterial({
    ...(mirror ? { ...paintLight, transparent: false, depthTest: false } : {}),
    side: mirror ? DoubleSide : 0,
    uniforms: { uLamps: { value: new Vector3() }, uDay: { value: 0 }, uShutter: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 info; attribute vec2 size; varying vec4 vInfo; varying vec2 vSize; varying vec2 vUv; varying vec3 vRay; varying vec3 vWorld; varying float vHigh;
      void main(){ vHigh = position.y; vInfo = info; vSize = size; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec4 vInfo; varying vec2 vSize; varying vec2 vUv; varying vec3 vRay; varying vec3 vWorld; varying float vHigh;
      uniform vec3 uLamps; uniform float uDay, uShutter;
      ${HASH}${TO_SCREEN}
      float box(vec2 p, vec2 a, vec2 b){ vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
      void main(){
        float place = vInfo.x, kind = vInfo.z, id = floor(vInfo.w * 10.);
        float power = place < .5 ? uLamps.x : place < 1.5 ? uLamps.y : uLamps.z;
        float lit = smoothstep(vInfo.y * .8, vInfo.y * .8 + .2, power);
        // A tube light stutters once before it stays on.
        lit *= 1. - .55 * step(.35, lit) * step(lit, .55);
        ${
          mirror
            ? /* glsl */ `
        // Wet road: only the light is mirrored, long, soft and broken by the surface.
        float wob = (vnoise(vec2(vWorld.x * 7., vWorld.y * 1.6)) - .5) * .2;
        vec2 e = smoothstep(vec2(0.), vec2(.34, .12), vUv + vec2(wob, 0.)) * smoothstep(vec2(0.), vec2(.34, .5), 1. - vUv - vec2(wob, 0.));
        // Only the lights near the ground reach the road, and they fade before it ends.
        float down = exp(-max(vHigh - .3, 0.) * 1.25) * smoothstep(2.9, 1.7, vHigh);
        float a = e.x * e.y * down * lit * (1. - uDay) * .95 * (.55 + .45 * vnoise(vec2(vWorld.x * 2.2, vWorld.y * 9.)));
        gl_FragColor = vec4(toScreen(vec3(1., .78, .5) * .7) * a, 0.);`
            : /* glsl */ `
        vec3 rd = normalize(vRay); rd.z = min(rd.z, -.02);
        // Never exactly level: at eye height the sign flipped and left a dark line across the glass.
        rd.x = rd.x < 0. ? min(rd.x, -1e-4) : max(rd.x, 1e-4); rd.y = rd.y < 0. ? min(rd.y, -1e-4) : max(rd.y, 1e-4);
        float depth = kind > 1.5 && kind < 2.5 ? .9 : 1.1;
        vec3 ro = vec3((vUv - .5) * vSize, 0.);
        vec3 half3 = vec3(vSize * .5, depth);
        float tx = (sign(rd.x) * half3.x - ro.x) / rd.x;
        float ty = (sign(rd.y) * half3.y - ro.y) / rd.y;
        float tz = -depth / rd.z;
        float t = min(tx, min(ty, tz));
        vec3 at = ro + rd * t;
        vec2 wall = at.xy / vSize + .5;
        float back = step(tz, min(tx, ty));
        vec3 lampAt = vec3(0., half3.y * .92, -depth * .5);
        float glow = 1. / (1. + 2.6 * dot(at - lampAt, at - lampAt));
        vec3 paintC = mix(vec3(.98, .90, .74), vec3(.86, .93, .96), hash11(id));
        paintC *= at.y < -half3.y + .02 ? .45 : 1.;
        // Things in the room, drawn on the back wall.
        if (back > .5) {
          if (kind > 1.5 && kind < 2.5) { // shop shelves with goods
            vec2 g = vec2(wall.x * 11., wall.y * 4.6);
            float shelf = step(.88, fract(g.y));
            vec2 q = vec2(abs(fract(g.x) - .5), fract(g.y)); float kindOf = hash12(floor(g) + 3.), tall = .42 + .34 * hash12(floor(g) + 9.);
            float jar = max(step(q.x, .36) * step(q.y, tall * .8), step(q.x, .27) * step(q.y, tall));
            float bottle = max(step(q.x, .2) * step(q.y, tall * .7), step(q.x, .08) * step(q.y, tall + .06));
            float packet = step(q.x, .4 - .05 * step(fract(q.y * 14.), .5) * step(tall * .88, q.y)) * step(q.y, tall);
            float goods = kindOf < .36 ? jar : kindOf < .66 ? bottle : kindOf < .95 ? packet : 0.;
            float label = step(tall * .22, q.y) * step(q.y, tall * .52);
            float lid = kindOf < .36 ? step(tall * .8, q.y) : 0.;
            vec3 gc = mix(vec3(.75, .1, .05), vec3(1., .72, .2), hash12(floor(g) + 5.)); gc = mix(gc, vec3(.9, .85, .7), step(.7, hash12(floor(g) + 21.)));
            gc = mix(gc, vec3(1., .93, .78), label * .75); gc = mix(gc, vec3(.45, .05, .06), lid); gc *= 1.08 - 2.6 * q.x * q.x; paintC = mix(paintC * .62, gc, goods * .95); paintC *= 1. - shelf * .55;
          } else if (kind > .5 && kind < 1.5) { // reception: picture and a high desk
            paintC = mix(paintC, vec3(.3, .14, .08), box(wall, vec2(.60, .48), vec2(.84, .88)));
            paintC = mix(paintC, vec3(1.1, 1., .85), box(wall, vec2(.62, .51), vec2(.82, .85)));
            float row = floor((wall.y - .53) / .06), wide = .012 + .012 * row;
            paintC = mix(paintC, vec3(.5, .05, .06), box(wall, vec2(.72 - wide, .53), vec2(.72 + wide, .83)) * step(.45, fract((wall.y - .53) / .06)));
            paintC = mix(paintC, vec3(.42, .2, .1), box(wall, vec2(.1, .0), vec2(.52, .4)));
            paintC = mix(paintC, vec3(1., .92, .75), box(wall, vec2(.1, .36), vec2(.52, .42)));
          } else if (kind > 2.5) { // corridor with a lit far door
            paintC = mix(paintC, vec3(1.3, 1.1, .8), box(wall, vec2(.32, .0), vec2(.68, .74)));
          } else { paintC = mix(paintC, vec3(.8, .35, .2), box(wall, vec2(.3, .45), vec2(.55, .75)) * step(.5, hash11(id + 2.))); }
        }
        vec3 room = paintC * (.16 + glow * 1.5);
        room += vec3(1., .8, .5) * smoothstep(.12, .0, length((at - lampAt) * vec3(.5, 1.6, .7))) * 1.4;
        if (kind < .5) { // curtains
          float side = min(vUv.x, 1. - vUv.x); float open = .1 + .22 * hash11(id + 7.);
          float cloth = smoothstep(open + .02, open, side + .015 * sin(vUv.y * 9. + id));
          vec3 cc = mix(vec3(.55, .78, .86), vec3(.93, .72, .50), hash11(id + 4.)) * (.5 + .22 * sin(vUv.x * 95.));
          room = mix(room, cc * (.35 + glow), cloth * .92);
        }
        // Glass by itself: dusk at night, pale sky by day.
        float edge = pow(1. - abs(rd.z), 3.);
        vec3 duskGlass = mix(vec3(.012, .02, .055), vec3(.05, .08, .17), vUv.y) * (.8 + .4 * hash11(id));
        vec3 dayGlass = mix(vec3(.30, .48, .62), vec3(.72, .88, .96), smoothstep(.1, .95, vUv.y + (vUv.x - .5) * .35));
        vec3 glass = mix(duskGlass, dayGlass, uDay);
        float sky = mix(.06 + edge * .3, .42 + edge * .4, uDay);
        vec3 on = mix(room * 1.28, room * 1.4, uDay);
        vec3 c = mix(mix(glass, on, lit), glass, sky * mix(1., mix(.75, .22, uDay), lit));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`
        }
      }`,
  })
}

/* ---------- Buildings and street furniture ---------- */

const INK = '#23508f'

async function buildings() {
  const k = new Kit()

  // Clinic: two floors, sun shades, a small balcony and a water tank, as on many homes here.
  k.box(3.1, 3.0, 1.9, C, 1.5, -0.97, '#eaf6f1')
  k.box(3.18, 0.24, 1.95, C, 0.12, -0.97, '#2f7f7b')
  k.box(3.3, 0.09, 2.1, C, 3.03, -0.95, '#f3d9b8')
  k.box(3.3, 0.22, 0.07, C, 3.16, 0.06, '#eaf6f1')
  k.box(3.3, 0.05, 0.12, C, 3.29, 0.06, INK)
  k.box(1.5, 0.07, 0.34, C - 0.66, 1.4, 0.15, INK)
  k.box(1.24, 0.07, 0.42, C + 0.62, 1.42, 0.2, INK)
  k.box(0.94, 0.06, 0.26, C - 0.78, 2.6, 0.12, INK)
  k.box(1.14, 0.07, 0.5, C + 0.62, 1.64, 0.25, '#f3d9b8')
  for (let i = 0; i < 10; i++) k.rod(0.012, 0.012, 0.34, C + 0.1 + i * 0.115, 1.85, 0.47, INK, undefined, 5)
  k.box(1.14, 0.035, 0.035, C + 0.62, 2.02, 0.47, INK)
  k.box(1.3, 0.1, 0.5, C + 0.62, 0.05, 0.3, '#e8c9a4').box(1.1, 0.1, 0.3, C + 0.62, 0.13, 0.2, '#f3d9b8')
  frame(k, C + 0.62, 0.72, 0.92, 1.16, '#5b2a1c', 2)
  frame(k, C - 0.66, 0.86, 1.24, 0.82, '#5b2a1c', 3)
  frame(k, C - 0.78, 2.2, 0.72, 0.66, '#5b2a1c', 2)
  frame(k, C + 0.62, 2.12, 0.62, 0.86, '#5b2a1c', 2)
  k.rod(0.34, 0.34, 0.5, C - 0.85, 3.42, -1.1, '#38332f').rod(0.18, 0.33, 0.12, C - 0.85, 3.73, -1.1, '#38332f')
  // Corner bands, a string course, a rain pipe, the stair room and an air conditioner.
  for (const x of [-1.46, 1.46]) k.box(0.17, 2.74, 0.04, C + x, 1.6, -0.01, '#a9d8cc')
  k.box(3.14, 0.06, 0.05, C, 1.53, 0.0, '#a9d8cc')
  k.rod(0.026, 0.026, 2.9, C + 1.3, 1.56, 0.03, '#8c5a3f', undefined, 8)
  k.box(1.1, 0.62, 0.9, C + 0.7, 3.38, -1.3, '#d3ece4').box(1.22, 0.06, 1.02, C + 0.7, 3.71, -1.3, '#e6c39b').box(0.36, 0.5, 0.02, C + 0.55, 3.32, -0.84, '#6b3a24')
  k.box(0.42, 0.28, 0.2, C - 0.04, 2.66, 0.09, '#f7efe2').rod(0.1, 0.1, 0.02, C - 0.09, 2.66, 0.195, '#8d8078', { rx: Math.PI / 2 }, 20).box(0.05, 0.2, 0.012, C + 0.1, 2.66, 0.195, '#b7aa9e')
  planter(k, C - 1.25, 0.32)
  planter(k, C - 0.1, 0.32)

  // Shop: one floor, striped awning, rolling shutter box, boxes outside.
  k.box(2.7, 2.16, 1.8, S, 1.08, -1.13, '#f2bd7e')
  k.box(0.36, 2.16, 0.26, S - 1.17, 1.08, -0.1, '#f2bd7e').box(0.36, 2.16, 0.26, S + 1.17, 1.08, -0.1, '#f2bd7e')
  k.box(2.7, 0.7, 0.26, S, 1.84, -0.1, '#f2bd7e')
  k.box(2.86, 0.1, 2.1, S, 2.2, -1.0, '#c9803d')
  k.box(2.86, 0.34, 0.08, S, 2.4, 0.0, '#f2bd7e').box(2.86, 0.05, 0.12, S, 2.58, 0.0, '#a8442a')
  k.box(2.5, 0.14, 0.5, S, 0.07, 0.14, '#d8a878')
  for (let i = 0; i < 9; i++) {
    const w = 2.3 / 9
    k.box(w, 0.035, 0.78, S - 1.15 + w * (i + 0.5), 1.45, 0.36, i % 2 ? '#fff3df' : '#b01028', { rx: 0.42 })
    k.box(w, 0.13, 0.02, S - 1.15 + w * (i + 0.5), 1.235, 0.715, i % 2 ? '#fff3df' : '#b01028')
  }
  // Strips of small packets hang beside the opening, as in every corner shop here.
  ;[-0.93, -0.8, 0.8, 0.93].forEach((x, s) => {
    for (let i = 0; i < 6; i++) k.box(0.1, 0.095, 0.012, S + x, 1.32 - i * 0.107, 0.05 + (s % 2) * 0.02, ['#c81d2e', '#f3b62b', '#2f7a4a', '#e8641b', '#f6efe0', '#1f5a86'][(i + s * 2) % 6], { rz: ((i * 7 + s) % 3) * 0.04 - 0.04 })
  })
  for (const x of [-1.27, 1.27]) k.box(0.1, 2.0, 0.03, S + x, 1.14, 0.04, '#e3a45c')
  k.box(2.72, 0.05, 0.05, S, 1.56, 0.04, '#e3a45c')
  k.add(() => new ConeGeometry(0.17, 0.16, 20), '#d5dde0', S + 0.9, 2.72, -0.8, { rx: 0.9 })
  crate(k, S - 0.86, 0.36, '#d9641e')
  crate(k, S - 0.42, 0.4, '#c22a1c')
  crate(k, S + 0.82, 0.36, '#e0a92c')

  // Hotel: four floors, a wide canopy, clean bands.
  k.box(4.5, 4.36, 2.4, H, 2.18, -1.22, '#f6cfc4')
  k.box(4.58, 0.2, 2.42, H, 0.1, -1.2, '#6b4a86')
  for (let i = 0; i < 4; i++) k.box(4.62, 0.09, 2.5, H, 1.32 + i * 0.86, -1.2, i === 3 ? INK : '#eec9a0')
  k.box(0.13, 3.2, 0.14, H - 2.24, 2.7, 0.03, INK).box(0.13, 3.2, 0.14, H + 2.24, 2.7, 0.03, INK)
  k.box(4.7, 0.12, 2.6, H, 4.42, -1.2, '#eec9a0').box(4.7, 0.2, 0.07, H, 4.56, 0.06, '#fff4ea')
  // On the roof: stair room, two tanks and a railing.
  k.box(1.5, 0.7, 1.1, H - 0.9, 4.86, -1.4, '#f6dfc0').box(1.62, 0.07, 1.22, H - 0.9, 5.24, -1.4, INK)
  k.rod(0.3, 0.3, 0.46, H + 0.8, 4.76, -1.2, '#38332f').rod(0.16, 0.29, 0.1, H + 0.8, 5.04, -1.2, '#38332f').rod(0.3, 0.3, 0.46, H + 1.5, 4.76, -1.2, '#38332f').rod(0.16, 0.29, 0.1, H + 1.5, 5.04, -1.2, '#38332f')
  for (const x of [-1.2, -0.4, 0.4, 1.2]) k.box(0.09, 2.7, 0.05, H + x, 2.72, -0.005, '#f3d3ac')
  k.box(2.1, 0.13, 1.0, H, 1.27, 0.5, INK)
  k.rod(0.05, 0.05, 1.22, H - 0.92, 0.61, 0.88, '#f3d9b8').rod(0.05, 0.05, 1.22, H + 0.92, 0.61, 0.88, '#f3d9b8')
  k.box(2.2, 0.1, 0.9, H, 0.05, 0.5, '#e8c9a4')
  frame(k, H, 0.62, 1.36, 0.96, '#5b2a1c', 4)
  frame(k, H - 1.42, 0.7, 0.94, 0.66, '#5b2a1c', 2)
  frame(k, H + 1.42, 0.7, 0.94, 0.66, '#5b2a1c', 2)
  for (const p of panes) if (p.place === 2 && p.kind === 0) {
    frame(k, p.x, p.y, p.w, p.h, '#8c5a3f', 2)
    k.box(0.62, 0.045, 0.18, p.x, p.y + 0.3, 0.09, '#eec9a0')
  }
  planter(k, H - 1.95, 0.42)
  planter(k, H + 1.95, 0.42)

  // Pavement, kerb, lamp posts, palms and a small tree.
  k.box(30, 0.07, 1.5, 0.6, -0.012, 0.18, '#b9bfcb')
  for (let i = 0; i < 38; i++) k.box(0.74, 0.12, 0.13, -14 + i * 0.78, 0.0, 0.98, i % 2 ? '#f4f4f0' : '#59606f')
  for (const x of lampPosts) {
    k.rod(0.035, 0.055, 2.5, x, 1.25, 1.12, '#2b3550').rod(0.09, 0.11, 0.14, x, 0.1, 1.12, '#2b3550')
    k.box(0.5, 0.04, 0.04, x + 0.22, 2.48, 1.12, '#2b3550').rod(0.05, 0.14, 0.12, x + 0.44, 2.42, 1.12, '#2b3550')
  }
  palm(k, -1.92, -0.62, 3.6, 0.2)
  palm(k, -7.1, -0.9, 4.3, -0.3)
  palm(k, 8.2, -0.7, 4.6, 0.32)
  tree(k, 1.98, -0.75, 1.0)
  tree(k, -9.2, -0.6, 1.2)
  auto(k, 2.05, 0.74)
  return k.build()
}

const lampPosts = [-6.75, -2.2, 2.62, 7.9]

function frame(k: Kit, x: number, y: number, w: number, h: number, color: string, bays: number) {
  const t = 0.045
  k.box(w + t * 2, t, 0.07, x, y + h / 2 + t / 2, 0.05, color).box(w + t * 2, t, 0.09, x, y - h / 2 - t / 2, 0.06, color)
  k.box(t, h, 0.07, x - w / 2 - t / 2, y, 0.05, color).box(t, h, 0.07, x + w / 2 + t / 2, y, 0.05, color)
  for (let i = 1; i < bays; i++) k.box(0.028, h, 0.04, x - w / 2 + (w / bays) * i, y, 0.045, color)
}

function planter(k: Kit, x: number, z: number) {
  k.rod(0.13, 0.09, 0.2, x, 0.12, z, '#a8442a')
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    k.add(() => new ConeGeometry(0.035, 0.34, 4), i % 2 ? '#3f8f4c' : '#6bb05a', x + Math.cos(a) * 0.07, 0.36, z + Math.sin(a) * 0.07, { rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 })
  }
}

function crate(k: Kit, x: number, z: number, fruit: string) {
  k.box(0.38, 0.2, 0.3, x, 0.24, z, '#a8713f')
  for (let i = 0; i < 8; i++) k.add(() => new IcosahedronGeometry(0.062, 1), fruit, x - 0.135 + (i % 4) * 0.09, 0.355, z - 0.06 + Math.floor(i / 4) * 0.12)
}

function palm(k: Kit, x: number, z: number, height: number, lean: number) {
  const path = new CatmullRomCurve3([new Vector3(x, 0, z), new Vector3(x + lean * 0.25, height * 0.45, z), new Vector3(x + lean, height, z)])
  k.add(() => new TubeGeometry(path, 14, 0.07, 7), '#8a6244')
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.3
    const long = 1.25 + (i % 3) * 0.18
    const seg = 9
    const point = (t: number, side: number) => {
      const out = long * t
      const drop = 0.28 * Math.sin(t * 2.2) - 0.95 * t * t
      const w = side * 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.06 + 0.06)) * (0.75 + 0.25 * (Math.round(t * seg) % 2))
      return [Math.cos(a) * out - Math.sin(a) * w, drop - Math.abs(w) * 0.55, Math.sin(a) * out + Math.cos(a) * w]
    }
    const frond = () => {
      const positions: number[] = []
      for (let s = 0; s < seg; s++)
        for (const side of [-1, 1]) {
          const [a0, a1, b0, b1] = [point(s / seg, 0), point((s + 1) / seg, 0), point(s / seg, side), point((s + 1) / seg, side)]
          positions.push(...a0, ...b0, ...a1, ...b0, ...b1, ...a1)
        }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
      g.computeVertexNormals()
      return g
    }
    k.add(frond, i % 2 ? '#4f9a4d' : '#38803f', x + lean, height, z)
  }
  for (let i = 0; i < 4; i++) k.add(() => new SphereGeometry(0.075, 8, 6), '#8f5a2a', x + lean + Math.cos(i * 1.7) * 0.12, height - 0.1, z + Math.sin(i * 1.7) * 0.12)
}

function tree(k: Kit, x: number, z: number, s: number) {
  k.rod(0.05 * s, 0.09 * s, 1.2 * s, x, 0.6 * s, z, '#6e4a35')
  const blobs = [[0, 1.55, 0, 0.55], [0.36, 1.36, 0.08, 0.38], [-0.36, 1.4, 0.05, 0.4], [0.12, 1.86, 0.02, 0.36], [-0.14, 1.2, 0.18, 0.32], [0.3, 1.66, 0.2, 0.28], [-0.32, 1.7, 0.12, 0.27], [0.2, 1.2, 0.26, 0.25], [-0.5, 1.22, -0.05, 0.24], [0.54, 1.18, 0, 0.22]]
  blobs.forEach(([bx, by, bz, r], i) => k.add(() => new IcosahedronGeometry(r * s, 5), i % 2 ? '#4c9e55' : '#37874a', x + bx * s, by * s, z + bz * s))
}

/** A parked auto-rickshaw, built from a few simple shapes. */
function auto(k: Kit, x: number, z: number) {
  const side = new Shape()
  side.moveTo(-0.52, 0.2); side.lineTo(0.3, 0.2); side.quadraticCurveTo(0.52, 0.22, 0.52, 0.44); side.lineTo(0.42, 0.52)
  side.lineTo(0.1, 0.46); side.lineTo(0.06, 0.34); side.lineTo(-0.06, 0.34); side.lineTo(-0.1, 0.52); side.lineTo(-0.52, 0.52)
  k.slab(side, 0.5, x, 0, z - 0.25, '#e0a92c', undefined, 0.02)
  const roof = new Shape()
  roof.moveTo(-0.54, 0.5); roof.lineTo(-0.5, 0.92); roof.quadraticCurveTo(-0.44, 1.04, -0.26, 1.04); roof.lineTo(0.2, 1.02); roof.quadraticCurveTo(0.32, 1, 0.4, 0.54)
  roof.lineTo(0.35, 0.54); roof.lineTo(0.22, 0.92); roof.lineTo(-0.2, 0.94); roof.lineTo(-0.2, 0.52)
  k.slab(roof, 0.5, x, 0, z - 0.25, '#3b2a26', undefined, 0.015)
  k.add(new TorusGeometry(0.1, 0.045, 8, 18), '#241a18', x - 0.3, 0.14, z + 0.24).add(new TorusGeometry(0.1, 0.045, 8, 18), '#241a18', x - 0.3, 0.14, z - 0.24).add(new TorusGeometry(0.1, 0.045, 8, 18), '#241a18', x + 0.36, 0.14, z)
  k.add(() => new SphereGeometry(0.055, 12, 10), '#fff3df', x + 0.5, 0.42, z)
}

/* ---------- Soft shadows in corners, under ledges and around windows, painted on thin planes ---------- */

function shadeGeometry() {
  const all: PlaneGeometry[] = []
  const soft = (x: number, y: number, z: number, w: number, h: number, pad: number, power: number, flat = false) => {
    const g = new PlaneGeometry(w + pad * 2, h + pad * 2)
    if (flat) g.rotateX(-Math.PI / 2)
    g.translate(x, y, z)
    const n = g.attributes.position.count
    const size = new Float32Array(n * 4)
    for (let k = 0; k < n; k++) size.set([w / 2, h / 2, pad, power], k * 4)
    g.setAttribute('size', new BufferAttribute(size, 4))
    all.push(g)
  }
  const front = [0.0, 0.036, 0.0]
  for (const p of panes) if (p.kind !== 2) soft(p.x + 0.03, p.y - 0.05, front[p.place], p.w + 0.12, p.h + 0.12, p.place === 2 && p.kind === 0 ? 0.13 : 0.17, 0.62)
  // Clinic: under the roof, the sun shades, the balcony and at the foot of the wall.
  soft(C, 2.92, 0.0, 2.5, 0.08, 0.3, 0.6)
  soft(C - 0.66, 1.3, 0.0, 1.36, 0.08, 0.16, 0.6)
  soft(C + 0.62, 1.48, 0.0, 1.0, 0.16, 0.2, 0.7)
  soft(C - 0.62, 1.66, 0.0, 1.32, 0.4, 0.16, 0.6)
  soft(C, 0.2, 0.012, 2.6, 0.08, 0.26, 0.55)
  soft(C + 0.62, 0.36, 0.035, 0.8, 0.02, 0.2, 0.5)
  // Shop
  soft(S, 2.08, 0.036, 2.2, 0.06, 0.22, 0.65)
  soft(S + 0.02, 1.88, 0.036, 1.5, 0.4, 0.15, 0.55)
  soft(S, 1.42, 0.036, 2.2, 0.1, 0.16, 0.6)
  // Hotel: under every band and under the canopy.
  for (let i = 0; i < 4; i++) soft(H, 1.24 + i * 0.86, 0.0, 4.1, 0.03, 0.19, 0.5)
  soft(H, 4.3, 0.0, 4.0, 0.06, 0.24, 0.6)
  soft(H, 1.1, 0.0, 1.9, 0.12, 0.26, 0.75)
  soft(H, 0.2, 0.012, 4.0, 0.06, 0.24, 0.5)
  // On the ground: under the rickshaw, the pots, the crates, the trees and along the buildings.
  soft(2.05, 0.034, 0.74, 0.86, 0.34, 0.2, 0.8, true)
  for (const x of [C - 1.25, C - 0.1, H - 1.95, H + 1.95]) soft(x + 0.04, 0.034, 0.36, 0.1, 0.1, 0.16, 0.7, true)
  for (const x of [S - 0.86, S - 0.42, S + 0.82]) soft(x + 0.03, 0.146, 0.38, 0.3, 0.2, 0.1, 0.7, true)
  for (const x of [C, H]) soft(x, 0.032, 0.1, x === C ? 2.8 : 4.2, 0.1, 0.3, 0.6, true)
  soft(1.98, 0.034, -0.4, 0.2, 0.1, 0.4, 0.5, true)
  return mergeGeometries(all, false)
}

function shadeMaterial() {
  return new ShaderMaterial({
    ...paintLight,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    uniforms: { uDay: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec4 size; varying vec4 vSize; varying vec2 vAt;
      void main(){ vSize = size; vAt = (uv - .5) * 2. * (size.xy + size.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `varying vec4 vSize; varying vec2 vAt; uniform float uDay;
      void main(){
        float d = length(max(abs(vAt) - vSize.xy, 0.)) / vSize.z;
        float a = pow(max(1. - d, 0.), 1.7) * vSize.w * mix(.8, .72, uDay);
        gl_FragColor = vec4(mix(vec3(.02, .004, .01), vec3(.10, .13, .25), uDay) * a, a);
      }`,
  })
}

/** Three hazy rows of roofs far behind: homes with parapets and water tanks. */
function townMaterial() {
  return new ShaderMaterial({
    ...paintLight, transparent: false,
    uniforms: { uDay: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; varying vec2 vUv; void main(){ vUv = uv; vP = vec2(position.x, position.y + 3.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec2 vUv; uniform float uDay; ${HASH}${TO_SCREEN}
      float below(float edge, float y, float px){ return smoothstep(edge + px, edge - px, y); }
      float span(float x, float a, float b, float px){ return smoothstep(a - px, a + px, x) * smoothstep(b + px, b - px, x); }
      void main(){
        float px = fwidth(vP.x) * .75; vec3 c = vec3(0.); float a = 0.;
        for (int i = 0; i < 3; i++) {
          float f = float(i), wide = 1.55 - f * .12, x = vP.x + f * 7.3, cell = floor(x / wide), u = fract(x / wide) * wide;
          float h1 = hash12(vec2(cell, f * 3. + 1.)), h2 = hash12(vec2(cell, f * 3. + 2.));
          float top = 2.75 - f * .62 + h1 * 1.05;
          float s = below(top, vP.y, px);
          // parapet posts, stair room, tank on legs
          s = max(s, below(top + .1, vP.y, px) * max(span(u, 0., .09, px), span(u, wide - .09, wide, px)));
          if (h2 > .35) s = max(s, below(top + .42, vP.y, px) * span(u, wide * .16, wide * .16 + .5, px));
          if (h2 < .6) s = max(s, below(top + .52, vP.y, px) * step(top + .14, vP.y) * span(u, wide * .62, wide * .62 + .32, px));
          if (h2 < .6) s = max(s, below(top + .16, vP.y, px) * max(span(u, wide * .62 + .02, wide * .62 + .06, px), span(u, wide * .62 + .26, wide * .62 + .3, px)));
          vec3 night = mix(vec3(.055, .075, .19), vec3(.018, .028, .085), f * .5);
          vec3 noon = mix(vec3(.62, .77, .90), vec3(.42, .60, .78), f * .5);
          float mist = smoothstep(top + .3, .2, vP.y);
          vec3 col = mix(night, mix(noon, vec3(.80, .91, .98), mist * (.55 - f * .12)), uDay);
          vec2 win = vec2(fract(u / .36), fract((top - vP.y) / .46)); vec2 wid = vec2(floor(u / .36) + cell * 9., floor((top - vP.y) / .46));
          float hole = step(.3, win.x) * step(win.x, .7) * step(.34, win.y) * step(win.y, .74) * step(0., top - vP.y) * step(.09, u) * step(u, wide - .09);
          col = mix(col, mix(night * .6, col * .86, uDay), hole * .8);
          col += vec3(1., .76, .42) * hole * step(.8, hash12(wid + f * 5.)) * (1. - uDay) * (.34 + .2 * f);
          c = mix(c, col, s); a = max(a, s);
        }
        a *= smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x);
        gl_FragColor = vec4(toScreen(c) * a, a);
      }`,
  })
}

function sign(text: string, w: number, h: number) {
  return paint(1024, Math.round((1024 * h) / w), (c, W, HH) => {
    c.fillStyle = '#f8faff'
    c.fillRect(0, 0, W, HH)
    c.fillStyle = '#1d437c'
    let size = HH * 0.92
    c.font = `600 ${size}px ${displayFont()}`
    size *= Math.min(1, (W * 0.86) / c.measureText(text).width)
    c.font = `600 ${size}px ${displayFont()}`
    c.textAlign = 'center'
    const box = c.measureText(text)
    c.fillText(text, W / 2, HH / 2 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  })
}

const signs = [
  { text: 'Clinic', w: 1.3, h: 0.38, x: C - 0.66, y: 1.68, z: 0.1 },
  { text: 'Shop', w: 1.5, h: 0.4, x: S, y: 1.92, z: 0.09 },
  { text: 'Hotel', w: 1.95, h: 0.44, x: H, y: 1.56, z: 1.02 },
]

export const DOORS: [number, number, number][] = [[C + 0.3, 0.95, 1.05], [S, 1.0, 1.0], [H, 0.95, 1.35]]

/** Everything the street needs, made in small slices. */
export async function buildStreet() {
  const body = weather(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 'plaster')
  const rooms = roomMaterial(false)
  const wet = roomMaterial(true)
  const shade = shadeMaterial()
  const town = townMaterial()
  const plates: MeshBasicMaterial[] = []
  for (const s of signs) {
    await breathe()
    plates.push(new MeshBasicMaterial({ map: sign(s.text, s.w, s.h), color: '#555' }))
  }
  const road = new ShaderMaterial({
    ...paintLight,
    transparent: false,
    depthWrite: false,
    uniforms: { uDay: { value: 0 }, uLamps: { value: new Vector3() } },
    vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; uniform float uDay; uniform vec3 uLamps; ${HASH}${TO_SCREEN}
      float door(vec2 p, float x, float w){ // light that falls out of an open door and spreads
        float d = max(p.y - .1, 0.); float spread = w + d * .62;
        return exp(-pow(abs(p.x - x) / spread, 2.6)) * exp(-d * .55); }
      void main(){
        vec2 p = vP.xz; // x along the street, z towards the viewer
        float grain = fbm2(p * vec2(5., 9.)), wide = fbm2(p * .7 + 3.);
        float wet = smoothstep(.42, .62, wide);
        vec3 night = mix(vec3(.022, .028, .060), vec3(.012, .017, .042), wet) * (.7 + grain * .6);
        vec3 noon = mix(vec3(.47, .52, .60), vec3(.41, .46, .55), wide) * (.86 + grain * .22);
        float pool = door(p, ${(C + 0.3).toFixed(2)}, .8) * uLamps.x + door(p, ${S.toFixed(2)}, 1.) * uLamps.y + door(p, ${H.toFixed(2)}, 1.15) * uLamps.z;
        for (int i = 0; i < 4; i++) { float x = i == 0 ? -6.31 : i == 1 ? -1.76 : i == 2 ? 3.06 : 8.34;
          float on = i == 0 ? uLamps.x : i == 1 ? max(uLamps.x, uLamps.y) * .9 : uLamps.z; pool += .42 * on * exp(-dot((p - vec2(x, 1.3)) * vec2(.95, 1.15), (p - vec2(x, 1.3)) * vec2(.95, 1.15))); }
        night += vec3(1., .70, .38) * .62 * pool * (.10 + .22 * grain + .10 * wet);
        noon += vec3(.05, .045, .03) * pool;
        vec3 c = toScreen(mix(night, noon, uDay));
        float fade = smoothstep(7.6, 2.6, p.y) * smoothstep(15., 9.5, abs(p.x - .5)) * smoothstep(-7., -5., p.y);
        c += (hash12(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(c, 1.) * fade;
      }`,
  })
  const sky = new ShaderMaterial({
    ...paintLight,
    transparent: false,
    uniforms: { uDay: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uDay, uTime; ${HASH}${TO_SCREEN}
      void main(){
        float y = vUv.y;
        float haze = exp(-pow(max(y - .3, 0.) / .19, 1.25));
        vec3 night = mix(vec3(.006, .012, .048), vec3(.075, .105, .27), haze);
        vec3 noon = mix(vec3(.32, .63, .93), vec3(.82, .93, .99), haze);
        float a = smoothstep(1., .55, y) * smoothstep(.0, .5, vUv.x) * smoothstep(1., .5, vUv.x);
        a = mix(a * .95, a * .85, uDay);
        // Stars at night, slow clouds by day.
        vec2 q = vec2(vUv.x * 52., y * 13.); vec2 cell = floor(q * 1.6); vec2 off = vec2(hash12(cell), hash12(cell + 9.)) * .7 + .15;
        float star = smoothstep(.075, .0, length(fract(q * 1.6) - off)) * step(.72, hash12(cell + 4.)) * smoothstep(.42, .62, y) * (.5 + .5 * sin(uTime * 1.4 + hash12(cell) * 40.));
        night += vec3(.85, .9, 1.) * star;
        float cloud = smoothstep(.5, .72, fbm2(vec2(q.x * .22 + uTime * .02, q.y * .62))) * smoothstep(.38, .55, y) * smoothstep(.98, .8, y);
        noon = mix(noon, vec3(1.), cloud * .85);
        vec3 c = toScreen(mix(night, noon, uDay)) + (hash12(gl_FragCoord.xy) - .5) / 200.;
        gl_FragColor = vec4(c * a, a);
      }`,
  })
  const bulbs = new MeshBasicMaterial({ color: '#fff0d0' })
  const halos = [0, 1, 2].map(() => makeGlow('#ffd9a0', 0, 0, 2.2))
  const posts = lampPosts.map(() => makeGlow('#ffe2b0', 0, 0, 2.6))
  const slats = paint(16, 256, (c, w, h) => {
    for (let y = 0; y < h; y += 16) {
      const g = c.createLinearGradient(0, y, 0, y + 16)
      g.addColorStop(0, '#d8cfc6'); g.addColorStop(0.7, '#a89c92'); g.addColorStop(1, '#5e534c')
      c.fillStyle = g
      c.fillRect(0, y, w, 16)
    }
  })
  return {
    body, shade, skyline: town, rooms, wet, plates, road, sky, bulbs, halos, posts,
    shutter: new MeshLambertMaterial({ map: slats }),
    town: await buildings(), shades: shadeGeometry(), glass: paneGeometry(),
  }
}

export function Street({ parts: m }: { parts: Awaited<ReturnType<typeof buildStreet>> }) {
  const root = useRef<Group>(null)
  const shutter = useRef<Mesh>(null)
  const gl = useThree((s) => s.gl)

  useFrame(() => {
    const g = root.current
    if (!g) return
    const { street, unit, height } = world
    const seen = g.visible
    g.visible = street.weight > 0 && world.ready.has('street')
    // The shadows are worked out once, when the street comes into view.
    if (g.visible && !seen) gl.shadowMap.needsUpdate = true
    g.position.set(0, (-height / 2) * unit + STREET.y, 0)
    if (!g.visible) return
    const p = street.progress
    const d = world.day
    world.lamps[0] = step(p, 0.05, 0.12)
    world.lamps[1] = step(p, 0.29, 0.36)
    world.lamps[2] = step(p, 0.51, 0.6)
    const [a, b, c] = world.lamps
    ;[m.rooms, m.wet, m.road].forEach((s) => {
      s.uniforms.uLamps.value.set(a, b, c)
      s.uniforms.uDay.value = d
    })
    m.sky.uniforms.uDay.value = d
    m.sky.uniforms.uTime.value = world.time
    m.skyline.uniforms.uDay.value = d
    m.shade.uniforms.uDay.value = d
    m.plates.forEach((s, i) => s.color.setScalar(mix(mix(0.03, 1.12, world.lamps[i]), 1, d)))
    m.halos.forEach((s, i) => {
      s.uniforms.uPower.value = world.lamps[i] * mix(0.16, 0, d)
      s.uniforms.uCover.value = d * 0.6
    })
    const near = [a, Math.max(a, b), c, c]
    m.posts.forEach((s, i) => (s.uniforms.uPower.value = near[i] * mix(0.8, 0, d)))
    m.bulbs.color.setRGB(1, 0.93, 0.78).multiplyScalar(mix(0.35 + Math.max(a, c) * 0.9, 1, d))
    if (shutter.current) {
      const open = step(p, 0.29, 0.39)
      shutter.current.scale.y = Math.max(0.04, 1 - open)
      shutter.current.position.y = 1.47 - 0.65 * shutter.current.scale.y
    }
  }, -2)

  const mirrored = (
    <group scale={[1, -1, 1]}>
      <mesh geometry={m.glass} material={m.wet} renderOrder={-6} />
    </group>
  )

  return (
    <group ref={root} visible={false}>
      <mesh material={m.sky} position={[0, 3.9, -9]} renderOrder={-10}>
        <planeGeometry args={[52, 13]} />
      </mesh>
      <mesh material={m.skyline} position={[0, 2.6, -8]} renderOrder={-8}>
        <planeGeometry args={[50, 6]} />
      </mesh>
      <mesh material={m.road} renderOrder={-7} position={[0, -0.05, 0]}>
        <primitive object={flatRoad} attach="geometry" />
      </mesh>
      {mirrored}
      <mesh geometry={m.town} material={m.body} castShadow={world.full} receiveShadow={world.full} />
      <mesh geometry={m.glass} material={m.rooms} />
      <mesh geometry={m.shades} material={m.shade} renderOrder={1} />
      <mesh ref={shutter} material={m.shutter} position={[S, 0.82, -0.14]}>
        <planeGeometry args={[1.98, 1.3]} />
      </mesh>
      {signs.map((s, i) => (
        <group key={s.text} position={[s.x, s.y, s.z]}>
          <mesh material={m.plates[i]} position={[0, 0, 0.036]}>
            <planeGeometry args={[s.w, s.h]} />
          </mesh>
          <mesh>
            <boxGeometry args={[s.w + 0.07, s.h + 0.07, 0.07]} />
            <meshLambertMaterial color={INK} />
          </mesh>
        </group>
      ))}
      {lampPosts.map((x, i) => (
        <group key={x} position={[x + 0.44, 2.33, 1.12]}>
          <mesh material={m.bulbs}>
            <sphereGeometry args={[0.075, 14, 10]} />
          </mesh>
          <Glow material={m.posts[i]} size={[1.9, 1.9]} position={[0, 0, 0.1]} renderOrder={9} />
        </group>
      ))}
      {DOORS.map(([x, y, z], i) => (
        <group key={x} position={[x, y, z]}>
          <Glow material={m.halos[i]} size={i === 2 ? [7.4, 7] : [5.4, 4.6]} position={[0, i === 2 ? 1 : 0.2, 0]} renderOrder={8} />
        </group>
      ))}
    </group>
  )
}

const flatRoad = (() => {
  const g = new PlaneGeometry(34, 16, 1, 1)
  g.rotateX(-Math.PI / 2)
  g.translate(0.5, 0, 1)
  return g
})()
