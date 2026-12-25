import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from 'three'
import landField from '../assets/globe/land-field.webp'
import { laptops } from '../data/pictures'
import { projects } from '../data/site'
import { screen } from './Doors'
import { paintLight } from './glow'
import { HASH, TO_SCREEN } from './glsl'
import type { ReactNode } from 'react'
import { bodyFont, displayFont, Kit, paint, roundedRect } from './kit'
import { breathe, picture } from './pace'
import { DISTANCE, ease, mix, world } from './world'

type Place = [lat: number, lon: number]
interface Spot {
  p: Vector3
  size: number
}

/** Radius of the Earth, in the units of its stage. */
const R = 2
const INDIA: Place = [21, 79]
/** The plane rests on the sea beside India, where the label never hides it. */
const HARBOUR: Place = [4, 70]
/** Any part painted in exactly this colour is a window and lights up at night. */
const WINDOW = '#ffcf70'
const UP = new Vector3(0, 1, 0)
/** The label stands on its lower tip. */
const FOOT = new Vector2(0.5, 0.03)

const toPoint = ([lat, lon]: Place, r = 1) => {
  const a = MathUtils.degToRad(lat)
  const o = MathUtils.degToRad(lon)
  return new Vector3(Math.cos(a) * Math.sin(o) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(o) * r)
}

/* ---------- Where the visitor is, roughly ---------- */

const zones: Record<string, Place> = {
  'Asia/Dubai': [24.5, 55], 'Asia/Muscat': [21.5, 56.5], 'Asia/Qatar': [25, 51], 'Asia/Bahrain': [25, 50], 'Asia/Kuwait': [29, 47.5], 'Asia/Riyadh': [24, 45], 'Asia/Baghdad': [33, 43.5],
  'Asia/Tehran': [33, 53], 'Asia/Jerusalem': [31.5, 35], 'Asia/Amman': [31, 36.5], 'Asia/Beirut': [33.8, 36], 'Asia/Karachi': [28, 68], 'Asia/Dhaka': [24, 90], 'Asia/Colombo': [7.5, 80.7],
  'Asia/Kathmandu': [28, 84], 'Asia/Katmandu': [28, 84], 'Asia/Singapore': [3.5, 102.5], 'Asia/Kuala_Lumpur': [3.5, 102.5], 'Asia/Bangkok': [15.5, 101.5], 'Asia/Saigon': [12, 108], 'Asia/Ho_Chi_Minh': [12, 108],
  'Asia/Jakarta': [-7, 109], 'Asia/Manila': [15.5, 121], 'Asia/Hong_Kong': [23, 113], 'Asia/Shanghai': [31, 115], 'Asia/Taipei': [23.8, 121], 'Asia/Seoul': [36.5, 128], 'Asia/Tokyo': [36.2, 138.5],
  'Europe/London': [52.5, -1.5], 'Europe/Dublin': [53, -8], 'Europe/Moscow': [55.5, 38], 'Europe/Istanbul': [39, 33], 'Asia/Istanbul': [39, 33],
  'Africa/Johannesburg': [-28, 26], 'Africa/Lagos': [8, 6], 'Africa/Nairobi': [0, 37], 'Africa/Cairo': [27, 30], 'Africa/Accra': [7.5, -1.5], 'Africa/Casablanca': [32, -6], 'Africa/Addis_Ababa': [9, 39],
  'America/New_York': [41, -75.5], 'America/Detroit': [43, -84.5], 'America/Chicago': [40, -91], 'America/Denver': [39.5, -106], 'America/Phoenix': [34, -112], 'America/Los_Angeles': [37, -120],
  'America/Toronto': [45, -78], 'America/Vancouver': [51, -121], 'America/Edmonton': [54, -114], 'America/Winnipeg': [51, -98], 'America/Mexico_City': [20, -100], 'America/Bogota': [4.5, -74], 'America/Lima': [-10, -76],
  'America/Santiago': [-34, -71], 'America/Sao_Paulo': [-22, -48], 'America/Argentina/Buenos_Aires': [-35, -61], 'America/Buenos_Aires': [-35, -61], 'Australia/Perth': [-31, 117.5], 'Pacific/Auckland': [-38.5, 176],
}
/** Only where one point is a fair guess for the whole region. Anywhere else the plane flies its usual tour. */
const regions: Record<string, Place> = { Europe: [49, 9], Africa: [5, 22], Australia: [-32, 147] }

/** Only the browser's own clock setting is read, on the visitor's device. Nothing is asked for and nothing is sent. */
function visitorPlace(): Place | null {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  if (/Kolkata|Calcutta/.test(zone)) return null
  return zones[zone] ?? regions[zone.split('/')[0]] ?? null
}

const tour: Place[] = [[52.5, -1.5], [41, -75.5], [24.5, 55], [-32, 147], [3.5, 102.5], [-28, 26]]

/* ---------- Small things that stand on the land ---------- */

const PLOT = '#e6d3a6'

const models: Record<string, () => Kit> = {
  house: () =>
    new Kit().rod(0.62, 0.66, 0.05, 0, 0.02, 0, PLOT, undefined, 18).box(0.72, 0.5, 0.6, 0, 0.29, 0, '#fff1dc').add(() => new ConeGeometry(0.62, 0.4, 4), '#d8483a', 0, 0.74, 0, { ry: Math.PI / 4 })
      .box(0.16, 0.18, 0.62, -0.2, 0.32, 0, WINDOW).box(0.16, 0.18, 0.62, 0.2, 0.32, 0, WINDOW).box(0.74, 0.18, 0.18, 0, 0.32, 0, WINDOW).box(0.1, 0.26, 0.1, 0.2, 0.84, -0.12, '#8d3b2e'),
  clinic: () => {
    const k = new Kit().rod(0.86, 0.9, 0.05, 0, 0.02, 0, PLOT, undefined, 20).box(1.1, 0.84, 0.76, 0, 0.45, 0, '#ffffff').box(1.18, 0.07, 0.84, 0, 0.9, 0, '#c4122f').box(0.5, 0.05, 0.34, 0, 0.36, 0.5, '#c4122f')
    for (const x of [-0.36, 0, 0.36]) k.box(0.2, 0.16, 0.78, x, 0.66, 0, WINDOW)
    return k.box(0.26, 0.3, 0.78, 0, 0.18, 0, WINDOW).box(1.12, 0.16, 0.2, 0, 0.66, 0, WINDOW).box(0.3, 0.16, 0.3, -0.25, 1.0, -0.1, '#e8edf2')
  },
  shop: () => {
    const k = new Kit().rod(0.7, 0.74, 0.05, 0, 0.02, 0, PLOT, undefined, 18).box(0.9, 0.56, 0.62, 0, 0.31, 0, '#ffd27d').box(0.98, 0.08, 0.7, 0, 0.62, 0, '#1f7f8c').box(0.66, 0.28, 0.64, 0, 0.22, 0, WINDOW)
    for (let i = 0; i < 6; i++) k.box(0.15, 0.035, 0.3, -0.375 + i * 0.15, 0.46, 0.42, i % 2 ? '#ffffff' : '#e2452f', { rx: 0.5 })
    return k
  },
  flats: () => {
    const k = new Kit().rod(0.62, 0.66, 0.05, 0, 0.02, 0, PLOT, undefined, 18).box(0.7, 1.4, 0.62, 0, 0.72, 0, '#f3b98a').box(0.78, 0.06, 0.7, 0, 1.44, 0, '#8a4b3a')
    for (let y = 0; y < 4; y++) k.box(0.14, 0.16, 0.64, -0.18, 0.32 + y * 0.31, 0, WINDOW).box(0.14, 0.16, 0.64, 0.18, 0.32 + y * 0.31, 0, WINDOW).box(0.72, 0.16, 0.3, 0, 0.32 + y * 0.31, 0, WINDOW)
    return k
  },
  tower: () => {
    const k = new Kit().rod(0.56, 0.6, 0.05, 0, 0.02, 0, PLOT, undefined, 18).box(0.62, 1.5, 0.62, 0, 0.77, 0, '#6fa8c9').box(0.44, 0.7, 0.44, 0, 1.86, 0, '#86bcd8').rod(0.012, 0.04, 0.5, 0, 2.44, 0, '#ffffff', undefined, 6)
    for (let y = 0; y < 6; y++) k.box(0.64, 0.07, 0.64, 0, 0.3 + y * 0.22, 0, WINDOW)
    for (let y = 0; y < 3; y++) k.box(0.46, 0.06, 0.46, 0, 1.66 + y * 0.18, 0, WINDOW)
    return k
  },
  pine: () => new Kit().rod(0.05, 0.07, 0.2, 0, 0.1, 0, '#7a5134', undefined, 6).add(() => new ConeGeometry(0.3, 0.46, 8), '#2f8f5b', 0, 0.38, 0).add(() => new ConeGeometry(0.23, 0.4, 8), '#3aa268', 0, 0.62, 0),
  tree: () => new Kit().rod(0.05, 0.07, 0.3, 0, 0.14, 0, '#7a5134', undefined, 6).add(() => new IcosahedronGeometry(0.28, 1), '#5fb04c', 0, 0.48, 0).add(() => new IcosahedronGeometry(0.19, 1), '#79c25a', 0.17, 0.62, 0.05),
  palm: () => {
    const k = new Kit().rod(0.035, 0.06, 0.78, 0, 0.38, 0, '#a77b4c', { rz: 0.08 }, 6)
    for (let i = 0; i < 7; i++) k.add(() => new ConeGeometry(0.075, 0.46, 4), i % 2 ? '#4fae58' : '#3d9850', -0.03 + Math.cos(i * 0.9) * 0.2, 0.78, Math.sin(i * 0.9) * 0.2, { rz: -Math.cos(i * 0.9) * 1.85, rx: Math.sin(i * 0.9) * 1.85 }, [1, 1, 0.5])
    return k
  },
  mountain: () => new Kit().add(() => new ConeGeometry(0.8, 1.2, 7), '#8a7f8e', 0, 0.55, 0).add(() => new ConeGeometry(0.34, 0.5, 7), '#ffffff', 0, 0.92, 0).add(() => new ConeGeometry(0.52, 0.74, 6), '#9b8f9b', 0.56, 0.33, 0.2),
  windmill: () => {
    const k = new Kit().rod(0.18, 0.28, 0.9, 0, 0.45, 0, '#fff6e6', undefined, 10).add(() => new ConeGeometry(0.24, 0.24, 10), '#c4122f', 0, 1.0, 0).box(0.1, 0.12, 0.6, 0, 0.5, 0, WINDOW)
    for (let i = 0; i < 4; i++) {
      const a = 0.4 + (i * Math.PI) / 2
      k.box(0.1, 0.62, 0.02, Math.sin(a) * 0.33, 0.9 + Math.cos(a) * 0.33, 0.27, '#e8a33a', { rz: -a })
    }
    return k
  },
  lighthouse: () => {
    const k = new Kit().rod(0.36, 0.42, 0.08, 0, 0.03, 0, '#9aa3ad', undefined, 12)
    for (let i = 0; i < 5; i++) k.rod(0.2 - i * 0.02, 0.22 - i * 0.02, 0.24, 0, 0.18 + i * 0.24, 0, i % 2 ? '#ffffff' : '#d8312f', undefined, 12)
    return k.rod(0.11, 0.11, 0.18, 0, 1.38, 0, WINDOW, undefined, 10).add(() => new ConeGeometry(0.17, 0.16, 12), '#d8312f', 0, 1.55, 0)
  },
  boat: () => new Kit().box(0.6, 0.12, 0.24, 0, 0.05, 0, '#d8312f').box(0.44, 0.05, 0.2, 0, 0.13, 0, '#fff1dc').rod(0.014, 0.014, 0.74, 0, 0.48, 0, '#7a5134', undefined, 6).add(() => new ConeGeometry(0.27, 0.6, 3), '#ffffff', 0.05, 0.5, 0, {}, [1, 1, 0.12]),
  cloud: () => {
    const k = new Kit()
    for (const [r, x, y, z] of [[0.42, 0, 0, 0], [0.32, 0.44, -0.04, 0.05], [0.3, -0.42, -0.05, 0], [0.26, 0.12, 0.17, -0.05]]) k.add(() => new IcosahedronGeometry(r, 2), '#ffffff', x, y, z, {}, [1, 0.6, 0.8])
    return k
  },
}

/** Places that should look like themselves. Tombs and temples are left out on purpose. */
const known: [kind: string, size: number, places: Place[]][] = [
  ['mountain', 0.2, [[30, 82], [33, 77], [29, 88], [46.5, 9.5], [44, -110], [51, -117], [39.5, -107], [-13, -73], [-24, -67], [-36, -70.5], [43, 78], [62, -148], [-3, 36.5], [32, -5], [62, 60], [-43.8, 170.5]]],
  ['clinic', 0.15, [[16.9, 79.6], [48, 4], [41.5, -83], [-31, 148]]],
  ['tower', 0.125, [[41.5, -76], [40.5, -89], [24, 54], [31, 119], [23.5, 113.5], [36.3, 139.2], [51.6, -0.8], [19.5, 75.5], [4, 102], [43.6, -79.6]]],
  ['windmill', 0.15, [[52, 6.5], [56, 9.3], [40, -4], [47, -100]]],
  ['lighthouse', 0.14, [[58, -5], [38.5, -8], [44.5, -69.5], [-34, 20], [43, 143], [11.5, 78]]],
  ['palm', 0.17, [[10, 77], [14, 76], [7.3, 80.7], [13, 101], [-6, 107], [25, -81], [-9, -38], [18, -71], [-19, 47], [8, -11], [-5, 39], [21, 40], [15, 122], [26, 51]]],
]

/** Always the same "random" numbers, so every visitor and every still picture gets the same Earth. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ---------- Shaders. Day and night are two looks of the same world. ---------- */

const LIGHT = /* glsl */ `const vec3 SUN = vec3(.56, .56, .61);
  vec3 light(vec3 base, vec3 n, float day){
    float k = dot(n, SUN) * .5 + .5; k *= k;
    float rim = pow(1. - clamp(n.z, 0., 1.), 3.);
    vec3 noon = base * (vec3(.36, .46, .60) + vec3(1.02, .88, .66) * k) + vec3(.62, .66, .60) * rim * (.12 + k * .62);
    vec3 night = base * (vec3(.085, .095, .22) + vec3(.40, .46, .88) * k * .62) + vec3(.30, .40, 1.) * rim * (.12 + k * .95);
    return mix(night, noon, day);
  }`

const ground = (field: Texture) =>
  new ShaderMaterial({
    uniforms: { uField: { value: field }, uDay: { value: 0 }, uTime: { value: 0 }, uHome: { value: toPoint(INDIA) }, uPing: { value: new Vector4(0, 1, 0, 9) } },
    vertexShader: /* glsl */ `varying vec3 vAt; varying vec3 vN; void main(){ vAt = position; vN = normalize(normalMatrix * normalize(position)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt; varying vec3 vN; uniform sampler2D uField; uniform float uDay, uTime; uniform vec3 uHome; uniform vec4 uPing;
      ${HASH}${TO_SCREEN}${LIGHT}
      float field(vec3 p){ return texture2D(uField, vec2(atan(p.x, p.z) / 6.2831853 + .5, .5 - asin(clamp(p.y, -1., 1.)) / 3.14159265)).r; }
      float ripple(vec3 p, vec3 at, float age){ float d = acos(clamp(dot(p, at), -1., 1.)); return smoothstep(.016, .0, abs(d - age * .16)) * smoothstep(1., .25, age) * step(age, 1.); }
      void main(){
        vec3 p = normalize(vAt); float f = field(p); float soft = clamp(fwidth(f), .004, .05);
        float land = smoothstep(.5 - soft, .5 + soft, f);
        vec3 q = p * 5.; float n = fbm2(q.xy + q.z * 1.7), fine = fbm2(q.zx * 4.3 + q.y * 5.1); float lat = abs(p.y);
        // Raised edge: the side that faces the light is bright, the other side is dark.
        vec3 east = normalize(cross(vec3(0., 1., 0.), p)); vec3 north = cross(p, east);
        float edge = (field(normalize(p - east * .012 + north * .012)) - f) * 9. * smoothstep(.72, .5, f);
        vec3 grass = mix(vec3(.12, .40, .13), vec3(.33, .58, .16), n);
        float dry = smoothstep(.12, .24, lat) * smoothstep(.62, .40, lat) * smoothstep(.46, .66, n + .10 * fine);
        vec3 soil = mix(grass, vec3(.80, .58, .27), dry); soil = mix(soil, vec3(.09, .30, .13), smoothstep(.58, .75, lat));
        soil = mix(soil, vec3(.88, .94, .98), smoothstep(.86, .93, lat + (n - .5) * .10)); soil *= .88 + .24 * fine;
        soil = mix(vec3(.93, .78, .48), soil, smoothstep(.505, .54, f));
        soil *= 1. - clamp(edge, -.35, .5);
        // Water: clear steps towards the shore, and a thin line of foam that breathes.
        vec3 sea = mix(vec3(.012, .16, .38), vec3(.02, .25, .47), n);
        sea = mix(sea, vec3(.03, .42, .58), smoothstep(.20, .23, f)); sea = mix(sea, vec3(.12, .62, .68), smoothstep(.375, .395, f));
        sea = mix(sea, vec3(.80, .90, .96) * (.92 + .12 * fine), smoothstep(.955, .975, p.y + (n - .5) * .05));
        sea += smoothstep(.012, .0, abs(f - .465 - .012 * sin(uTime * 1.1 + n * 12.))) * .34 * smoothstep(.95, .90, p.y);
        vec3 c = light(mix(sea, soil, land), normalize(vN), uDay);
        vec3 h = normalize(SUN + vec3(0., 0., 1.)); float wave = fbm2(q.xy * 7. + uTime * .16) - .5;
        float shine = pow(max(dot(normalize(vN + vec3(wave, wave * .6, 0.) * .13), h), 0.), 70.) * (1. - land);
        c += shine * mix(vec3(.42, .52, 1.), vec3(1., .95, .82), uDay) * mix(.85, .4, uDay);
        // Town lights at night.
        vec2 grid = vec2(atan(p.x, p.z) * 34. * sqrt(max(1. - p.y * p.y, 0.)), asin(clamp(p.y, -1., 1.)) * 34.); vec2 id = floor(grid);
        vec2 s = fract(grid) - .5 - (vec2(hash12(id), hash12(id + 9.)) - .5) * .6;
        c += vec3(1., .62, .22) * smoothstep(.13, .02, length(s)) * step(.62, hash12(id + 3.)) * land * smoothstep(.85, .7, lat) * smoothstep(.52, .56, f) * (1. - uDay) * .95;
        // Rings around India, and around the place where the plane has landed.
        float age = fract(uTime * .42); float ring = ripple(p, uHome, age) + ripple(p, uHome, fract(age + .5)) + ripple(p, uPing.xyz, uPing.w);
        c = mix(c, mix(vec3(1., .78, .30), vec3(.80, .03, .07), uDay), clamp(ring, 0., 1.) * .9);
        gl_FragColor = vec4(toScreen(c) + (hash12(gl_FragCoord.xy) - .5) / 255., 1.);
      }`,
  })

const things = () =>
  new ShaderMaterial({
    uniforms: { uDay: { value: 0 }, uGrow: { value: 0 }, uTap: { value: new Vector4(0, 1, 0, 9) } },
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float glow; attribute float seed; varying vec3 vC; varying vec3 vN; varying float vGlow; uniform float uGrow; uniform vec4 uTap;
      void main(){
        // They pop up one after the other, and hop when the Earth is tapped.
        vec3 up = normalize(instanceMatrix[3].xyz); float b = clamp(uGrow * 1.7 - seed * .7, 0., 1.) - 1.;
        float size = max(1. + 2.7 * b * b * b + 1.7 * b * b, 0.);
        float w = uTap.w - acos(clamp(dot(up, uTap.xyz), -1., 1.)) * .55; float hop = w > 0. ? exp(-w * 4.2) * sin(w * 16.) * .6 : 0.;
        vec3 p = position * size; p.y *= 1. + hop; p.xz *= 1. - hop * .22;
        vC = color; vGlow = glow * step(.18, fract(seed * 7.7)); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying vec3 vN; varying float vGlow; uniform float uDay; ${TO_SCREEN}${LIGHT}
      void main(){
        vec3 base = mix(vC, mix(vec3(.05, .07, .16), vec3(.16, .33, .46), uDay), step(.5, vGlow));
        vec3 c = light(base, normalize(vN), uDay) + vec3(1.25, .74, .27) * vGlow * (1. - uDay);
        gl_FragColor = vec4(toScreen(c), 1.);
      }`,
  })

const air = () =>
  new ShaderMaterial({
    ...paintLight,
    side: BackSide,
    uniforms: { uDay: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; uniform float uDay; ${HASH}${TO_SCREEN}
      void main(){
        float a = pow(smoothstep(0., .62, clamp(-vN.z, 0., 1.)), 2.6);
        a *= mix(.45, 1., smoothstep(-.8, .9, dot(vN.xy, vec2(-.67, .74)))) * mix(.80, .72, uDay);
        vec3 c = mix(vec3(.20, .34, 1.), vec3(.42, .78, 1.), uDay);
        gl_FragColor = vec4(toScreen(c) * a + (hash12(gl_FragCoord.xy) - .5) / 255. * step(.01, a), a * mix(.35, .8, uDay));
      }`,
  })

const starry = () =>
  new ShaderMaterial({
    ...paintLight,
    uniforms: { uDay: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec2 seed; varying vec2 vSeed; uniform float uSize; void main(){ vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize * (1.6 + seed.y * seed.y * 5.); }`,
    fragmentShader: /* glsl */ `varying vec2 vSeed; uniform float uDay, uTime;
      void main(){ float r = length(gl_PointCoord * 2. - 1.); float a = smoothstep(1., .1, r) * (.62 + .38 * sin(uTime * (.6 + vSeed.x * 1.6) + vSeed.x * 40.)) * (1. - uDay);
        gl_FragColor = vec4(mix(vec3(.75, .84, 1.), vec3(1., .88, .66), step(.7, vSeed.x)) * a, 0.); }`,
  })

const dashes = () =>
  new ShaderMaterial({
    ...paintLight,
    uniforms: { uDay: { value: 0 }, uTo: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `varying float vT; void main(){ vT = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `varying float vT; uniform float uDay, uTo, uFade; ${TO_SCREEN}
      void main(){ float a = smoothstep(.30, .22, abs(fract(vT * 30.) - .5)) * step(vT, uTo) * uFade; vec3 c = mix(vec3(1., .74, .28), vec3(.72, .02, .06), uDay); gl_FragColor = vec4(toScreen(c) * a, a); }`,
  })

/** A folded paper plane. Its nose points along +z. Every fold has its own shade of paper. */
export function paperPlane() {
  const nose = [0, 0, 1]
  const keel = [0, -0.3, -0.62]
  const [l, r, lm, rm] = [[-0.62, 0.1, -0.7], [0.62, 0.1, -0.7], [-0.09, 0.02, -0.72], [0.09, 0.02, -0.72]]
  const faces: [number[], number[], number[], number][] = [[nose, l, lm, 1], [nose, rm, r, 0.9], [nose, lm, keel, 0.62], [nose, keel, rm, 0.52]]
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(faces.flatMap(([a, b, c]) => [...a, ...b, ...c])), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(faces.flatMap((f) => [0, 1, 2].flatMap(() => [f[3], f[3] * 0.985, f[3] * 0.95]))), 3))
  return g
}

/** Chooses a place for every small thing. Two things never stand on the same spot. */
async function settle(landAt: (lat: number, lon: number) => number, roll: () => number) {
  const spots: Record<string, Spot[]> = {}
  const taken: { p: Vector3; r: number }[] = [{ p: toPoint(INDIA), r: 0.07 }]
  const put = (kind: string, place: Place, size: number, always = false) => {
    const p = toPoint(place)
    const r = size * 0.3
    if (!always && taken.some((t) => t.p.distanceTo(p) < t.r + r)) return false
    taken.push({ p, r })
    ;(spots[kind] ??= []).push({ p, size: size * (0.88 + roll() * 0.24) })
    return true
  }
  /** Tries random places until `count` things have found room. */
  const scatter = async (count: number, tries: number, place: (at: Place) => boolean) => {
    for (let i = 0, done = 0; i < tries && done < count; i++) {
      if (i % 200 === 0) await breathe()
      if (place([MathUtils.radToDeg(Math.asin(roll() * 1.72 - 0.82)), roll() * 360 - 180])) done++
    }
  }
  for (const [kind, size, places] of known) for (const place of places) put(kind, place, size, kind === 'mountain')
  const town = ['house', 'house', 'shop', 'flats', 'clinic', 'house', 'shop', 'tower']
  const [towns, woods, boats] = world.full ? [150, 230, 16] : [105, 140, 11]
  await scatter(towns, 5000, (at) => at[0] < 62 && landAt(...at) > 0.56 && put(town[Math.floor(roll() * town.length)], at, 0.115))
  await scatter(woods, 6000, (at) => {
    if (at[0] > 68 || landAt(...at) < 0.54) return false
    const away = Math.abs(at[0])
    const dice = roll()
    return put(away < 22 ? (dice < 0.45 ? 'palm' : 'tree') : away > 46 || dice < 0.4 ? 'pine' : 'tree', at, 0.13)
  })
  await scatter(boats, 2000, (at) => Math.abs(at[0]) < 55 && landAt(...at) < 0.12 && put('boat', at, 0.15))
  return spots
}

/** Many copies of one model, drawn in a single step. */
async function crowd(kind: string, list: Spot[], height: number, material: ShaderMaterial, roll: () => number) {
  const g = await models[kind]().build()
  const lit = (await new Kit().box(1, 1, 1, 0, 0, 0, WINDOW).build()).attributes.color
  const c = g.attributes.color
  const glow = new Float32Array(c.count)
  for (let i = 0; i < glow.length; i++) glow[i] = Math.abs(c.getX(i) - lit.getX(0)) + Math.abs(c.getY(i) - lit.getY(0)) + Math.abs(c.getZ(i) - lit.getZ(0)) < 0.002 ? 1 : 0
  g.setAttribute('glow', new BufferAttribute(glow, 1))
  g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(list.map(() => roll())), 1))
  const mesh = new InstancedMesh(g, material, list.length)
  const m = new Matrix4()
  const stand = new Quaternion()
  const turn = new Quaternion()
  list.forEach(({ p, size }, i) => {
    stand.setFromUnitVectors(UP, p).multiply(turn.setFromAxisAngle(UP, roll() * 6.28))
    mesh.setMatrixAt(i, m.compose(p.clone().multiplyScalar(height), stand, new Vector3(size, size, size)))
  })
  mesh.frustumCulled = false
  return mesh
}

/** The label on the pin: India, with the real time there. A picture of the page (`?plain`) shows the name alone. */
function indiaLabel() {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 200
  const c = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
  const plain = new URLSearchParams(location.search).has('plain')
  let shown = ''
  const draw = () => {
    const time = plain ? ' ' : clock.format(new Date())
    if (time === shown) return
    shown = time
    const { width: w, height: h } = canvas
    c.clearRect(0, 0, w, h)
    c.textBaseline = 'middle'
    c.textAlign = 'left'
    const name = `600 92px ${displayFont()}`
    const small = `400 76px ${bodyFont()}`
    c.font = name
    const first = c.measureText('India').width
    c.font = small
    const second = plain ? -30 : c.measureText(time).width
    const wide = first + second + 30 + 92
    const left = (w - wide) / 2
    c.fillStyle = '#f8faff'
    c.beginPath()
    c.roundRect(left, 8, wide, h - 52, 28)
    c.fill()
    c.beginPath()
    c.moveTo(w / 2 - 28, h - 46)
    c.lineTo(w / 2, h - 6)
    c.lineTo(w / 2 + 28, h - 46)
    c.fill()
    const y = (h - 44) / 2 + 8
    c.fillStyle = '#14203f'
    c.font = name
    c.fillText('India', left + 46, y)
    if (!plain) {
      c.fillStyle = '#46557f'
      c.font = small
      c.fillText(time, left + 46 + first + 30, y + 3)
    }
    map.needsUpdate = true
  }
  draw()
  return { map, draw }
}

/** Everything the Earth needs, made in small slices. */
export async function buildGlobe() {
  const field = await picture(landField.src)
  field.wrapS = RepeatWrapping
  field.generateMipmaps = false
  field.minFilter = field.magFilter = LinearFilter
  const image = field.image as ImageBitmap
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.drawImage(image, 0, 0)
  const pixels = pen.getImageData(0, 0, image.width, image.height).data
  /** Over 0.5 is land. */
  const landAt = (lat: number, lon: number) => {
    const x = Math.floor((((lon + 540) % 360) / 360) * image.width) % image.width
    const y = MathUtils.clamp(Math.floor(((90 - lat) / 180) * image.height), 0, image.height - 1)
    return pixels[(y * image.width + x) * 4] / 255
  }
  await breathe()

  const earth = new SphereGeometry(R, world.full ? 224 : 144, world.full ? 112 : 72)
  const at = earth.attributes.position
  const v = new Vector3()
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize()
    const f = landAt(MathUtils.radToDeg(Math.asin(MathUtils.clamp(v.y, -1, 1))), MathUtils.radToDeg(Math.atan2(v.x, v.z)))
    v.multiplyScalar(R + 0.035 * MathUtils.smoothstep(f, 0.48, 0.56))
    at.setXYZ(i, v.x, v.y, v.z)
  }

  const roll = random(7)
  const spots = await settle(landAt, roll)
  const solid = things()
  const sky = things()
  const crowds: InstancedMesh[] = []
  for (const [kind, list] of Object.entries(spots)) crowds.push(await crowd(kind, list, kind === 'boat' ? R + 0.004 : R + 0.03, solid, roll))
  // No clouds between 4 south and 44 north, so India and its label are never covered.
  const cloudSpots = Array.from({ length: world.full ? 17 : 12 }, (_, i) => ({ p: toPoint([i % 3 ? MathUtils.lerp(-50, -4, roll()) : MathUtils.lerp(44, 62, roll()), i * 137.5 + roll() * 20]), size: 0.24 + roll() * 0.18 }))
  const clouds = await crowd('cloud', cloudSpots, R + 0.42, sky, roll)

  const count = 240
  const starAt = new Float32Array(count * 3)
  const starSeed = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    starAt.set([(roll() - 0.5) * 9.5, (roll() - 0.5) * 8.5, -3 - roll() * 1.5], i * 3)
    starSeed.set([roll(), roll()], i * 2)
  }
  const stars = new BufferGeometry()
  stars.setAttribute('position', new BufferAttribute(starAt, 3))
  stars.setAttribute('seed', new BufferAttribute(starSeed, 2))

  const label = indiaLabel()
  return {
    earth, crowds, clouds, stars, solid, sky, label,
    ground: ground(field),
    air: air(),
    starry: starry(),
    dashes: dashes(),
    paper: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }),
    plane: paperPlane(),
    pin: new SpriteMaterial({ map: label.map, toneMapped: false, transparent: true }),
  }
}

/** One flight from one place to the next, rising in the middle like a real one. */
function flight(from: Vector3, to: Vector3) {
  const angle = from.angleTo(to)
  const axis = new Vector3().crossVectors(from, to)
  if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0)
  axis.normalize()
  const rise = 0.17 + 0.25 * Math.min(1, angle / 1.6)
  const at = (t: number, out = new Vector3()) => out.copy(from).applyAxisAngle(axis, angle * t).multiplyScalar(R + 0.2 + rise * Math.sin(Math.PI * t))
  const line = new CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => at(i / 32)))
  return { at, time: 4.2 + angle * 2.4, tube: new TubeGeometry(line, 80, 0.013, 5) }
}

/** The angle brought into the range from -180 to 180 degrees. */
const wrap = (a: number) => MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI

const ground0 = toPoint(INDIA, R)

/** The turn that brings India to the middle of the view. */
const INDIA_FRONT = -MathUtils.degToRad(INDIA[1])

export function Globe({ parts }: { parts: Awaited<ReturnType<typeof buildGlobe>> }) {
  const root = useRef<Group>(null)
  const spin = useRef<Group>(null)
  const clouds = useRef<Group>(null)
  const plane = useRef<Group>(null)
  const trail = useRef<Mesh>(null)
  const pin = useRef<Sprite>(null)
  const home = useMemo(() => toPoint(INDIA, R + 0.34), [])

  const m = useMemo(() => {
    const start = toPoint(HARBOUR)
    const mine = visitorPlace()
    const stops = (mine ? [mine, ...tour.filter((t) => toPoint(t).distanceTo(toPoint(mine)) > 0.4)] : tour).map((t) => toPoint(t))
    return {
      start, stops, leg: 0, clock: 0, path: flight(start, stops[0]), landed: false, born: 0,
      yaw: INDIA_FRONT, turn: 0, speed: 0, tilt: 0, rest: 9,
      drag: null as null | { id: number; x: number; y: number; far: number },
      tap: 9, ping: 9, tapAt: new Vector3(0, 1, 0), pingAt: stops[0].clone(),
      at: new Vector3(), ahead: new Vector3(), side: new Vector3(), up: new Vector3(), basis: new Matrix4(), turned: new Quaternion(),
    }
  }, [])

  // Drag to spin, tap to make the buildings hop. Scrolling the page with a finger still works.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-stage="hero"]')
    if (!el) return
    const down = (e: PointerEvent) => {
      if (!e.button) m.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }
    }
    const move = (e: PointerEvent) => {
      const d = m.drag
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      d.far += Math.abs(dx) + Math.abs(dy)
      if (d.far > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
      d.x = e.clientX
      d.y = e.clientY
      m.turn += dx * 0.0075
      m.speed = dx * 0.45
      m.tilt = MathUtils.clamp(m.tilt + dy * 0.004, -0.5, 0.5)
      m.rest = 0
    }
    const up = (e: PointerEvent) => {
      const d = m.drag
      m.drag = null
      if (!d || d.id !== e.pointerId || d.far > 8 || e.type === 'pointercancel' || !spin.current || !root.current) return
      // Where on the Earth was it touched?
      const scale = root.current.getWorldScale(m.side).x
      root.current.getWorldPosition(m.side)
      const x = ((e.clientX - world.width / 2) * world.unit - m.side.x) / scale
      const y = (-e.clientY * world.unit - m.side.y) / scale
      const depth = R * R - x * x - y * y
      if (depth < 0) return
      m.tapAt.set(x, y, Math.sqrt(depth)).applyQuaternion(spin.current.getWorldQuaternion(m.turned).invert()).normalize()
      m.tap = 0
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [m])

  useFrame((state, delta) => {
    const stage = root.current?.parent
    if (!stage?.visible || !root.current || !spin.current || !plane.current || !trail.current || !clouds.current || !pin.current) return
    const dt = Math.min(delta, 0.05)
    const d = world.day
    m.born = Math.min(1, m.born + dt / 1.9)
    m.clock += dt
    m.tap += dt
    m.ping += dt * 0.7
    m.rest += dt

    // The plane: out from India, a short stop, and home again. Then on to the next place.
    const stop = (leg: number) => m.stops[Math.floor(leg / 2) % m.stops.length]
    if (m.clock > m.path.time + 3.1) {
      m.path.tube.dispose()
      const out = m.leg % 2 === 0
      m.path = out ? flight(stop(m.leg), m.start) : flight(m.start, stop(m.leg + 1))
      trail.current.geometry = m.path.tube
      m.leg++
      m.clock = 0
      m.landed = false
    }
    const t = MathUtils.clamp((m.clock - 0.9) / m.path.time, 0, 1)
    if (t === 1 && !m.landed) {
      m.landed = true
      if (m.leg % 2 === 0) {
        m.pingAt.copy(stop(m.leg))
        m.ping = 0
      }
    }
    const eased = t * t * (3 - 2 * t)
    m.path.at(eased, m.at)
    m.path.at(Math.max(0, eased - 0.005), m.side)
    m.path.at(Math.max(0, eased - 0.005) + 0.01, m.ahead).sub(m.side).normalize()
    m.up.copy(m.at).normalize()
    m.side.crossVectors(m.up, m.ahead).normalize()
    m.up.crossVectors(m.ahead, m.side)
    plane.current.position.copy(m.at)
    plane.current.quaternion.setFromRotationMatrix(m.basis.makeBasis(m.side, m.up, m.ahead))
    plane.current.rotateZ(Math.sin(world.time * 1.6) * 0.16)
    plane.current.scale.setScalar(0.3 * MathUtils.smoothstep(m.born, 0.5, 1))

    // The Earth turns with the plane, and the visitor can turn it at any time.
    // It leans towards the plane, but India always stays near the middle.
    const lean = MathUtils.clamp(wrap(-Math.atan2(m.at.x, m.at.z) - INDIA_FRONT), -0.34, 0.34)
    // Beside the words the Earth is seen a little from its left, so it is turned back by that angle.
    const seenFrom = Math.atan2(root.current.getWorldPosition(m.side).x, DISTANCE)
    m.yaw += wrap(INDIA_FRONT + lean - seenFrom - m.yaw) * (1 - Math.exp(-dt * 0.85))
    if (!m.drag) {
      m.speed = ease(m.speed, 0, 2.2, dt)
      m.turn += m.speed * dt
      if (m.rest > 3.5) {
        m.turn = ease(wrap(m.turn), 0, 0.9, dt)
        m.tilt = ease(m.tilt, 0, 0.9, dt)
      }
    }
    const arrive = 1 - (1 - m.born) ** 3
    // On the way down India stops in front of the camera.
    const still = MathUtils.smoothstep(world.dive.progress, 0, 0.35)
    const yaw = m.yaw + m.turn + world.pointer.x * 0.1 - (1 - arrive) * 0.7
    spin.current.rotation.set(0.36 + (m.tilt - world.pointer.y * 0.06) * (1 - still), yaw + wrap(INDIA_FRONT - seenFrom - yaw) * still, 0)
    root.current.scale.setScalar(mix(0.86, 1, arrive))
    clouds.current.rotation.y = world.time * 0.022

    const g = parts.ground.uniforms
    g.uTime.value = world.time
    g.uPing.value.set(m.pingAt.x, m.pingAt.y, m.pingAt.z, m.ping)
    for (const s of [parts.ground, parts.solid, parts.sky, parts.air, parts.starry, parts.dashes]) s.uniforms.uDay.value = d
    parts.solid.uniforms.uGrow.value = parts.sky.uniforms.uGrow.value = m.born
    parts.solid.uniforms.uTap.value.set(m.tapAt.x, m.tapAt.y, m.tapAt.z, m.tap)
    parts.starry.uniforms.uTime.value = world.time
    parts.starry.uniforms.uSize.value = state.gl.getPixelRatio()
    parts.dashes.uniforms.uTo.value = eased
    parts.dashes.uniforms.uFade.value = 1 - MathUtils.smoothstep(m.clock, m.path.time + 1.8, m.path.time + 3)
    parts.label.draw()
    const label = arrive * (world.portrait ? 1.3 : 0.95)
    parts.pin.opacity = 1 - MathUtils.smoothstep(world.dive.progress, 0.44, 0.58)
    pin.current.visible = parts.pin.opacity > 0.01
    pin.current.scale.set(1.25 * label, 0.3125 * label, 1)

    // The camera dives to this place.
    spin.current.updateWorldMatrix(true, false)
    world.india.copy(ground0).applyMatrix4(spin.current.matrixWorld)
    root.current.getWorldPosition(m.side)
    world.outwards.subVectors(world.india, m.side).normalize()
  })

  return (
    <group ref={root}>
      <points geometry={parts.stars} material={parts.starry} frustumCulled={false} renderOrder={-2} />
      <mesh material={parts.air} renderOrder={-1}>
        <sphereGeometry args={[R * 1.17, 64, 48]} />
      </mesh>
      <group ref={spin}>
        <mesh geometry={parts.earth} material={parts.ground} />
        {parts.crowds.map((c) => (
          <primitive key={c.uuid} object={c} />
        ))}
        <group ref={clouds}>
          <primitive object={parts.clouds} />
        </group>
        <mesh ref={trail} geometry={m.path.tube} material={parts.dashes} renderOrder={3} />
        <group ref={plane}>
          <mesh geometry={parts.plane} material={parts.paper} />
        </group>
        <sprite ref={pin} material={parts.pin} position={home} center={FOOT} renderOrder={4} />
      </group>
    </group>
  )
}

/** Puts the Earth in the first screen: large, on the right on a laptop and at the top on a phone. */
export function EarthPlace({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    g.visible = world.ready.has('hero') && world.above
    const w = world.width * world.unit
    const h = world.height * world.unit
    let across = Math.min(h * 0.75, w * 0.5)
    // Its top stays below the menu.
    let down = Math.max(h * 0.42, 86 * world.unit + across * 0.53)
    if (world.portrait) {
      // Between the menu and the headline. On short phones it may reach a little behind the headline.
      const menu = 60 * world.unit
      const say = world.say * world.unit
      across = Math.max(w * 0.62, Math.min(w * 0.94, say + h * 0.09 - menu))
      down = menu + across / 2 + Math.max(0, say - menu - across) / 2
    }
    g.position.set(w * (world.portrait ? 0.03 : 0.24), -down, 0)
    g.scale.setScalar(across / (R * 2))
  }, -3)
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  )
}
