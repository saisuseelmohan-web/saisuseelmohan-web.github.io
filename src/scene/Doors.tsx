import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three'
import { laptops, phones } from '../data/pictures'
import type { Project } from '../data/site'
import { Glow, makeGlow, paintLight } from './glow'
import { HASH, TO_SCREEN } from './glsl'
import { Kit, paint, roundedRect, weather } from './kit'
import { breathe, picture } from './pace'
import { Stage } from './Stage'
import { mix, step, world } from './world'

const W = 2.5
const H = 4.15
const FLOOR = -2.15
const BRASS = '#e0a445'

/** Left half of an arched opening. Its hinge is at x = 0. */
function archLeaf(w: number, h: number) {
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(w, 0)
  s.lineTo(w, h)
  s.absarc(w, h - w, w, Math.PI / 2, Math.PI, false)
  s.lineTo(0, 0)
  return s
}

function archFrame(w: number, h: number, t: number) {
  const r = w / 2
  const s = new Shape()
  s.moveTo(-r - t, 0)
  s.lineTo(r + t, 0)
  s.lineTo(r + t, h - r)
  s.absarc(0, h - r, r + t, 0, Math.PI, false)
  s.lineTo(-r - t, 0)
  const hole = new Path()
  hole.moveTo(-r, 0)
  hole.lineTo(-r, h - r)
  hole.absarc(0, h - r, r, Math.PI, 0, true)
  hole.lineTo(r, 0)
  s.holes.push(hole)
  return s
}

function ring(k: Kit, x: number, y: number, z: number) {
  k.add(new TorusGeometry(0.12, 0.022, 10, 28), BRASS, x, y - 0.1, z + 0.03)
  k.add(new SphereGeometry(0.05, 14, 10), BRASS, x, y, z + 0.03)
}

/** Three different doors, one for each clinic. */
async function makeDoor(kind: number) {
  const frame = new Kit()
  const frameMetal = new Kit()
  const leaf = new Kit()
  const leafMetal = new Kit()
  const half = W / 2

  if (kind === 0) {
    // Painted double door under a round arch.
    frame.slab(archFrame(W, H, 0.2), 0.34, 0, FLOOR, -0.2, '#f4f8f4', undefined, 0.02)
    frame.slab(archFrame(W + 0.4, H + 0.2, 0.07), 0.24, 0, FLOOR, -0.14, '#1f6f78', undefined, 0.01)
    frame.box(W + 1.1, 0.14, 0.9, 0, FLOOR - 0.07, 0.1, '#c9d6d8')
    leaf.slab(archLeaf(half - 0.01, H - 0.02), 0.08, 0, 0, -0.04, '#1f6f78', undefined, 0.01)
    // Both faces are carved, because the open leaf shows its inner side.
    for (const z of [0.04, -0.07]) {
      leaf.slab(archLeaf(half - 0.36, 1.35), 0.03, 0.18, H - 1.72, z, '#2f8e96', undefined, 0.025)
      for (const [y, h] of [[0.62, 0.86], [1.62, 0.8]] as const) leaf.slab(roundedRect(half - 0.36, h, 0.05), 0.03, half / 2, y, z, '#2f8e96', undefined, 0.025)
    }
    for (const z of [0.05, -0.11]) ring(leafMetal, half - 0.13, 2.02, z)
    for (const z of [0.055, -0.055]) leafMetal.box(half - 0.1, 0.16, 0.012, half / 2, 0.13, z, BRASS)
  } else if (kind === 1) {
    // Old teak door with brass studs.
    const wood = '#7a3f1c'
    frame.box(0.3, H + 0.24, 0.36, -half - 0.15, FLOOR + H / 2 + 0.1, 0, '#5b2a12').box(0.3, H + 0.24, 0.36, half + 0.15, FLOOR + H / 2 + 0.1, 0, '#5b2a12')
    frame.box(W + 0.95, 0.4, 0.42, 0, FLOOR + H + 0.2, 0, '#5b2a12').box(W + 1.15, 0.09, 0.5, 0, FLOOR + H + 0.44, 0, '#7a3f1c')
    frame.box(W + 0.62, 0.16, 0.62, 0, FLOOR - 0.03, 0.08, '#d9d2c2')
    for (let i = 0; i < 9; i++) {
      frameMetal.add(new SphereGeometry(0.045, 12, 8), BRASS, -half - 0.15, FLOOR + 0.35 + i * 0.45, 0.18)
      frameMetal.add(new SphereGeometry(0.045, 12, 8), BRASS, half + 0.15, FLOOR + 0.35 + i * 0.45, 0.18)
    }
    leaf.box(half - 0.01, H - 0.02, 0.09, half / 2, H / 2, 0, wood)
    for (const z of [0.045, -0.075]) for (let i = 0; i < 4; i++) leaf.slab(roundedRect(half - 0.28, 0.76, 0.03), 0.03, half / 2, 0.55 + i * 1.01, z, '#8f4f26', undefined, 0.025)
    for (const z of [0.055, -0.055]) for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) leafMetal.add(new SphereGeometry(0.036, 10, 7), BRASS, 0.13 + c * 0.33, 0.075 + r * 1.01 - (r === 0 ? 0 : 0.03), z)
    for (const z of [0.05, -0.11]) ring(leafMetal, half - 0.14, 2.08, z)
  } else {
    // Wide glass doors that slide open.
    frame.box(0.12, H, 0.3, -half - 0.06, FLOOR + H / 2, 0, '#33405f').box(0.12, H, 0.3, half + 0.06, FLOOR + H / 2, 0, '#33405f')
    frame.box(W + 1.5, 0.3, 0.4, 0, FLOOR + H + 0.13, 0.02, '#2c5fa8').box(W + 1.5, 0.12, 0.8, 0, FLOOR - 0.06, 0.12, '#c9d6e4')
    frameMetal.box(W + 1.5, 0.03, 0.42, 0, FLOOR + H - 0.03, 0.02, BRASS)
    const t = 0.09
    leaf.box(t, H, 0.07, t / 2, H / 2, 0, '#33405f').box(t, H, 0.07, half - t / 2, H / 2, 0, '#33405f')
    leaf.box(half, t, 0.07, half / 2, t / 2, 0, '#33405f').box(half, t, 0.07, half / 2, H - t / 2, 0, '#33405f')
    for (let i = 0; i < 5; i++) leaf.box(half - 0.2, 0.05, 0.012, half / 2, 1.72 + i * 0.11, 0.03, '#fff0dc')
    leafMetal.rod(0.026, 0.026, 1.1, half - 0.17, 2, 0.1, BRASS)
  }
  if (kind === 0) frameMetal.add(new SphereGeometry(0.09, 16, 12), BRASS, 0, FLOOR + H + 0.32, 0.1)
  return { frame: await frame.build(), frameMetal: await frameMetal.build(), leaf: await leaf.build(), leafMetal: await leafMetal.build() }
}

/** A flat rounded screen whose picture always fills it from the top. Loaded pictures start at the top left. */
export function screen(w: number, h: number, r: number, picture: { width: number; height: number }) {
  const g = new ShapeGeometry(roundedRect(w, h, r), 12)
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  const seen = Math.min(1, h / w / (picture.height / picture.width))
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / w + 0.5
    uv[i * 2 + 1] = (0.5 - p.getY(i) / h) * seen
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  return g
}

const LID = { w: 3.62, h: 2.36 }

async function machines() {
  const base = new Kit()
  base.slab(roundedRect(LID.w, 2.36, 0.13), 0.075, 0, 0, 0, '#8d95a6', { rx: -Math.PI / 2 }, 0.018)
  base.slab(roundedRect(1.15, 0.7, 0.05), 0.004, 0, 0.096, 0.72, '#7b8292', { rx: -Math.PI / 2 })
  base.box(0.6, 0.02, 0.05, 0, 0.09, 1.185, '#5a6070')
  base.box(LID.w - 0.24, 0.016, 0.014, 0, 0.088, 1.196, '#ffffff')
  for (const x of [-1, 1]) base.box(0.014, 0.016, 2.1, x * (LID.w / 2 + 0.012), 0.088, 0, '#ffffff').box(0.16, 0.012, 0.03, x * (LID.w / 2 + 0.014), 0.04, -0.7, '#2b2122')
  const lid = new Kit()
  lid.slab(roundedRect(LID.w, LID.h, 0.12), 0.05, 0, LID.h / 2, -0.055, '#8d95a6', undefined, 0.014)
  lid.box(LID.w - 0.22, 0.014, 0.02, 0, LID.h + 0.01, 0.0, '#ffffff')
  for (const x of [-1, 1]) lid.box(0.014, LID.h - 0.22, 0.02, x * (LID.w / 2 + 0.01), LID.h / 2, 0.0, '#ffffff')
  const bezel = new ShapeGeometry(roundedRect(LID.w - 0.03, LID.h - 0.03, 0.11), 10)
  bezel.translate(0, LID.h / 2, 0.0125)
  const phone = new Kit()
  phone.slab(roundedRect(0.98, 2.04, 0.15), 0.07, 0, 0, -0.05, '#8d95a6', undefined, 0.02)
  phone.box(0.012, 0.2, 0.04, 0.515, 0.35, -0.01, '#6a7080')
  // A small stand holds the phone up: a lip in front and a leg behind.
  phone.box(0.62, 0.06, 0.24, 0, -1.03, 0.03, '#5a6070').box(0.36, 1.25, 0.03, 0, -0.5, -0.33, '#5a6070', { rx: 0.42 })
  const face = new ShapeGeometry(roundedRect(0.99, 2.05, 0.15), 12)
  face.translate(0, 0, 0.0425)
  return { base: await base.build(), lid: await lid.build(), bezel, phone: await phone.build(), face }
}

/** Clear glass with slanted reflections. */
const pane = () =>
  paint(256, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    c.fillStyle = 'rgba(226,240,244,.34)'
    c.fillRect(0, 0, w, h)
    for (const [x, wide, a] of [[-60, 70, 0.5], [40, 26, 0.38], [150, 90, 0.3]]) {
      c.fillStyle = `rgba(255,255,255,${a})`
      c.beginPath()
      c.moveTo(x, h); c.lineTo(x + wide, h); c.lineTo(x + wide + 190, 0); c.lineTo(x + 190, 0)
      c.fill()
    }
  })

const keys = () =>
  paint(512, 200, (c, w, h) => {
    c.fillStyle = '#7b8292'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#2b2122'
    const rows = 5
    for (let r = 0; r < rows; r++) {
      const count = r === rows - 1 ? 9 : 14
      let x = 4
      for (let i = 0; i < count; i++) {
        const long = r === rows - 1 && i === 4
        const kw = r === rows - 1 ? (long ? 176 : 38) : (w - 8) / count - 4
        c.beginPath()
        c.roundRect(x, 4 + r * (h / rows), kw, h / rows - 6, 5)
        c.fill()
        if (!long) {
          c.fillStyle = '#d8cfcb'
          c.font = '600 15px sans-serif'
          c.fillText('1234567890-=<QWERTYUIOP[]\\\\ASDFGHJKL;^+#@ZXCVBNM,./^^^^'[r * 14 + i] ?? '', x + 7, 21 + r * (h / rows))
          c.fillStyle = '#2b2122'
        }
        x += kw + 4
      }
    }
  })

/** The room behind each door, worked out in real depth: floor, walls, ceiling with a light panel, and what belongs there. */
const roomShader = {
  vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; varying vec3 vEye;
    void main(){ vUv = uv; vec3 up = vec3(0., ${((H + 0.13) / 2).toFixed(3)}, 0.); vP = position + up; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz + up; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vP; varying vec3 vEye; uniform float uDay, uOpen, uArch, uKind; ${TO_SCREEN}${HASH}
    float box(vec2 p, vec2 a, vec2 b){ vec2 s = smoothstep(a - .012, a + .012, p) * smoothstep(b + .012, b - .012, p); return s.x * s.y; }
    void main(){
      vec2 o = vec2((vUv.x - .5) * ${(W + 0.26).toFixed(2)}, vUv.y * ${(H + 0.13).toFixed(2)});
      float r = ${(W / 2 + 0.13).toFixed(3)};
      if (uArch > .5 && o.y > ${(H - W / 2).toFixed(3)} && length(o - vec2(0., ${(H - W / 2).toFixed(3)})) > r) discard;
      vec3 rd = normalize(vP - vEye); vec3 lo = vec3(-2.2, 0., -3.4), hi = vec3(2.2, 4.7, .1);
      vec3 far = mix(lo, hi, step(0., rd)); vec3 k = (far - vP) / (abs(rd) + 1e-5) * sign(rd + 1e-6);
      float t1 = min(k.x, min(k.y, k.z)); vec3 p = vP + rd * t1;
      vec3 lamp = vec3(uKind < .5 ? .0 : uKind < 1.5 ? -.25 : .3, 3.25, -1.9);
      vec3 col = uKind < .5 ? vec3(.80, .93, .92) : uKind < 1.5 ? vec3(.99, .92, .76) : vec3(.84, .91, .99); float dark = 1.;
      if (t1 == k.z) {
        vec2 q = p.xy;
        if (uKind < .5) { // waiting room: two framed pictures and a sofa
          col = mix(col, vec3(.40, .14, .07), max(box(q, vec2(-1.32, 2.2), vec2(-.42, 3.2)), box(q, vec2(.46, 2.36), vec2(1.2, 3.06))));
          col = mix(col, vec3(1., .93, .8), max(box(q, vec2(-1.25, 2.27), vec2(-.49, 3.13)), box(q, vec2(.53, 2.43), vec2(1.13, 2.99))));
          col = mix(col, vec3(.98, .78, .36), smoothstep(.27, .25, length(q - vec2(-.87, 2.78))) * .8); col = mix(col, vec3(.28, .58, .48), box(q, vec2(-1.25, 2.27), vec2(-.49, 2.5)) * .7);
          col = mix(col, vec3(.40, .66, .84), box(q, vec2(.53, 2.43), vec2(1.13, 2.66)) * .8);
          col = mix(col, vec3(.16, .42, .50), box(q, vec2(-1.5, .3), vec2(1.3, 1.5)));
        } else if (uKind < 1.5) { // shelves with rows of small bottles
          float in1 = box(q, vec2(-1.7, .9), vec2(1.7, 3.72)); vec2 g = vec2((q.x + 1.7) * 6.2, (q.y - .9) / .47); vec2 f = fract(g), id = floor(g);
          float hgt = .5 + .2 * hash12(id); float bottle = max(step(abs(f.x - .5), .3) * step(f.y, hgt), step(abs(f.x - .5), .15) * step(f.y, hgt + .16)) * step(.1, f.y) * step(hash12(id + 7.), .9);
          vec3 shelf = vec3(.42, .17, .07); vec3 glass = mix(vec3(.62, .25, .07), vec3(1., .86, .6), step(.55, hash12(id + 2.))); glass = mix(glass, vec3(1., .95, .85), step(.22, f.y) * step(f.y, .42) * .8);
          vec3 inner = mix(vec3(.78, .46, .22), glass * (1.1 - 2. * (f.x - .5) * (f.x - .5) * 2.), bottle); inner = mix(inner, shelf, step(f.y, .1));
          col = mix(col, inner, in1); col = mix(col, shelf, box(q, vec2(-1.8, .8), vec2(1.8, 3.82)) - in1);
        } else { // exercise room: wall bars, a round clock and a treatment bed
          float rack = box(q, vec2(-1.5, .3), vec2(-.1, 3.5)); float bar = smoothstep(.055, .035, abs(fract(q.y / .27) - .5) * .27) * rack;
          col = mix(col, col * .8, rack); col = mix(col, vec3(.62, .30, .12), max(bar, rack - box(q, vec2(-1.42, .3), vec2(-.18, 3.5))));
          float cl = length(q - vec2(.95, 2.95)); col = mix(col, vec3(.35, .12, .08), smoothstep(.36, .34, cl)); col = mix(col, vec3(1., .96, .88), smoothstep(.31, .29, cl));
          col = mix(col, vec3(.3, .1, .08), max(box(q, vec2(.935, 2.95), vec2(.965, 3.17)), box(q, vec2(.95, 2.935), vec2(1.1, 2.965))));
          col = mix(col, vec3(.18, .40, .72), box(q, vec2(.2, .8), vec2(2., 1.3)));
        }
        dark *= mix(.62, 1., smoothstep(0., .5, min(min(q.x + 2.2, 2.2 - q.x), min(4.7 - q.y, q.y + .15))));
      } else if (t1 == k.y) {
        vec2 tile = abs(fract(p.xz * 1.2) - .5); col = p.y < 1. ? vec3(.68, .72, .74) * (1. - .22 * smoothstep(.47, .5, max(tile.x, tile.y))) : mix(vec3(.93, .95, .95), vec3(2.2, 2.15, 2.), box(p.xz, vec2(-.9, -2.6), vec2(.9, -1.4)));
      } else col *= .82;
      float d2 = dot(p - lamp, p - lamp);
      float light = .30 + 2.3 / (1.3 + d2 * .9);
      vec3 night = col * mix(vec3(.62, .66, .80), vec3(1.08, 1.02, .90), clamp(light - .5, 0., 1.)) * light * .92 * dark;
      vec3 noon = col * (vec3(.58, .60, .62) + vec3(.50, .48, .44) * light) * mix(.7, 1., dark);
      vec3 c = mix(night, noon, uDay);
      c *= mix(.1, 1., uOpen);
      gl_FragColor = vec4(toScreen(min(c, 1.25)) + (hash12(gl_FragCoord.xy) - .5) / 255., 1.);
    }`,
}

const spillShader = {
  vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    varying vec3 vP; uniform float uDay, uOpen; ${TO_SCREEN}${HASH}
    void main(){
      float d = max(vP.z, 0.);
      float wide = ${(W / 2).toFixed(2)} * uOpen + d * .5;
      float a = smoothstep(wide * 1.25 + .05, wide * .5, abs(vP.x)) * exp(-d * .62) * uOpen * smoothstep(-.3, .0, vP.z);
      a *= .75 + .25 * vnoise(vP.xz * vec2(3., 6.));
      vec3 c = mix(vec3(1., .86, .62), vec3(1., .97, .88), uDay);
      a *= mix(.75, .62, uDay) * smoothstep(4.0, 1.6, d) * smoothstep(4.4, 3., abs(vP.x));
      float shade = uDay * .28 * exp(-pow(length(vP.xz * vec2(.42, 1.)), 2.));
      vec4 lit = vec4(toScreen(c) * a, a * uDay * .85 + shade * (1. - a));
      // Floor tiles, so nothing hangs in the air.
      float px = fwidth(vP.x) * 1.2, pz = fwidth(vP.z) * 1.2;
      vec2 co = max(vec2(abs(vP.x) - (3.1 - .5), vP.z - (3.55 - .5)), 0.);
      float af = smoothstep(.5, .5 - max(px, pz), length(co)) * step(-.27, vP.z);
      float rim = max(smoothstep(3.0 - px, 3.0, abs(vP.x)), smoothstep(3.4 - pz, 3.4, vP.z));
      lit *= af;
      vec2 tile = abs(fract(vP.xz * vec2(1.1, 1.1) + vec2(.5, .1)) - .5);
      float joint = smoothstep(.485, .5, max(tile.x, tile.y)) * .3;
      vec3 stone = mix(vec3(.035, .05, .11), vec3(.66, .72, .76), uDay) * (.8 + .4 * vnoise(vP.xz * vec2(2.3, 3.1))) * (1. - joint);
      stone = mix(stone, mix(vec3(.05, .075, .17), vec3(.36, .47, .60), uDay), rim);
      stone *= 1. - .45 * exp(-max(vP.z + .25, 0.) * 3.);
      gl_FragColor = vec4(lit.rgb + toScreen(stone) * af * (1. - lit.a), lit.a + af * (1. - lit.a));
    }`,
}

/** The piece of wall around each door: plaster, a darker skirting and the light that comes out of the door. */
const wallShader = {
  vertexShader: spillShader.vertexShader,
  fragmentShader: /* glsl */ `
    varying vec3 vP; uniform float uDay, uOpen; uniform vec3 uTint; ${TO_SCREEN}${HASH}
    void main(){
      vec2 p = vP.xy;
      float px = fwidth(p.x) * 1.2;
      vec2 co = max(abs(p) - vec2(2.98 - .42, 2.78 - .42), 0.); if (p.y < 0.) co.y = 0.;
      float a = smoothstep(.42, .42 - px, length(co)) * step(${FLOOR.toFixed(2)}, p.y);
      float cap = smoothstep(2.62 - px, 2.62, p.y);
      vec2 out2 = max(abs(p - vec2(0., -.1)) - vec2(${(W / 2).toFixed(2)}, 2.), 0.);
      float glow = exp(-length(out2) * 1.15) * uOpen;
      float g = vnoise(p * 2.1) * .6 + vnoise(p * 9.) * .25 + vnoise(p * 31.) * .15;
      vec3 night = uTint * vec3(.10, .13, .24) * (.7 + .6 * g) + uTint * vec3(.34, .30, .23) * glow * (.75 + .5 * g);
      vec3 noon = uTint * (.84 + .26 * g) * mix(.86, 1.06, smoothstep(3., -3., p.x - p.y)) + vec3(.05) * glow;
      float skirt = smoothstep(.02, .0, p.y - (${FLOOR.toFixed(2)} + .42));
      night = mix(night, uTint * uTint * vec3(.05, .07, .15) * (.8 + .4 * g) + uTint * uTint * .1 * glow, skirt);
      noon = mix(noon, uTint * uTint * uTint * vec3(.45, .5, .6) * (.85 + .3 * g), skirt);
      night = mix(night, uTint * vec3(.14, .18, .32) + .12 * glow, cap);
      noon = mix(noon, uTint * uTint * .62, cap) * (1. - .28 * smoothstep(.34, 0., 2.62 - p.y) * (1. - cap));
      // Soft dark line where the wall meets the floor.
      float foot = 1. - .5 * exp(-(p.y - (${FLOOR.toFixed(2)})) * 7.);
      gl_FragColor = vec4(toScreen(mix(night, noon, uDay) * foot) * a, a);
    }`,
}

let sharedParts: ReturnType<typeof makeShared> | undefined

/** Everything one door needs, made in small slices. */
export async function buildDoor(project: Project, index: number) {
  const shared = await (sharedParts ??= makeShared())
  const door = await makeDoor(index)
  const load = async (src: string) => {
    const t = await picture(src)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return new MeshBasicMaterial({ map: t, toneMapped: false })
  }
  const wide = laptops[project.id]
  const tall = phones[project.id]
  const tint = [[0.50, 0.80, 0.80], [0.95, 0.80, 0.50], [0.56, 0.74, 0.95]][index]
  const uniforms = { uDay: { value: 0 }, uOpen: { value: 0 }, uArch: { value: index === 0 ? 1 : 0 }, uTint: { value: tint }, uKind: { value: index } }
  const [wideScreen, tallScreen] = await Promise.all([load(wide.src), load(tall.src)])
  await breathe()
  return {
    shared,
    door,
    wide: wideScreen,
    tall: tallScreen,
    wideShape: screen(LID.w - 0.16, LID.h - 0.19, 0.05, wide),
    tallShape: screen(0.91, 1.97, 0.115, tall),
    room: new ShaderMaterial({ ...roomShader, uniforms }),
    spill: new ShaderMaterial({ ...paintLight, ...spillShader, uniforms }),
    wall: new ShaderMaterial({ ...paintLight, ...wallShader, uniforms }),
    halo: makeGlow('#ffe6bd', 0, 0, 2.2),
    shadeA: makeGlow('#0a1230', 0, 1, 1.35),
    shadeB: makeGlow('#0a1230', 0, 1, 1.35),
    uniforms,
  }
}

export function Door({ project, index, parts }: { project: Project; index: number; parts: Awaited<ReturnType<typeof buildDoor>> }) {
  const left = useRef<Group>(null)
  const right = useRef<Group>(null)
  const gear = useRef<Group>(null)
  const lid = useRef<Group>(null)
  const phone = useRef<Group>(null)
  const shadeA = useRef<Mesh>(null)
  const shadeB = useRef<Mesh>(null)
  const side = index % 2 ? -1 : 1

  useFrame(() => {
    if (!gear.current || !left.current || !right.current || !lid.current || !phone.current || !world.near(project.id)) return
    const r = world.reach(project.id)
    const d = world.day
    const open = step(r, 0.13, 0.32)
    const out = step(r, 0.25, 0.47)
    if (index === 2) {
      left.current.position.x = -W / 2 - open * (W / 2 - 0.12)
      right.current.position.x = W / 2 + open * (W / 2 - 0.12)
    } else {
      // The leaves move a little outwards on their hinges, so they never cut into the frame.
      left.current.position.x = -W / 2 - open * 0.1
      right.current.position.x = W / 2 + open * 0.1
      left.current.rotation.y = -open * 2.8
      right.current.rotation.y = open * 2.8
    }
    parts.uniforms.uOpen.value = open
    parts.uniforms.uDay.value = d
    parts.halo.uniforms.uPower.value = open * mix(0.16, 0, d)

    // Aluminium: a little brighter at night. The screen shines on the keys.
    const { shell, keyboard } = parts.shared
    shell.color.setRGB(mix(0.9, 1, d), mix(0.95, 1, d), mix(1.1, 1, d))
    shell.emissive.setRGB(0.045 * (1 - d), 0.05 * (1 - d), 0.066 * (1 - d))
    shell.metalness = mix(0.4, 0.3, d)
    shell.envMapIntensity = mix(1.1, 0.8, d)
    keyboard.emissiveIntensity = mix(0.3, 0.04, d)
    if (index === 2) parts.shared.glass.color.setRGB(mix(0.45, 1, d), mix(0.55, 1, d), mix(0.8, 1, d))

    const g = gear.current
    const s = mix(0.3, world.portrait ? 0.7 : 0.8, out)
    g.visible = out > 0.002
    g.scale.setScalar(s)
    // It comes out of the door in the air and settles on the floor.
    g.position.set(-side * (world.portrait ? 0.62 : 0.55) * out, mix(-0.75, FLOOR + 0.045, out), mix(-0.4, world.portrait ? 1.35 : 2.05, out))
    g.rotation.set(0, side * mix(0.9, 0.07, out) + world.pointer.x * 0.06, 0)
    lid.current.rotation.x = mix(1.45, -0.14, step(r, 0.29, 0.48))
    const p = phone.current
    const late = step(r, 0.3, 0.52)
    p.visible = late > 0.002
    const big = world.portrait ? 1.16 : 0.84
    p.scale.setScalar(mix(0.3, big, late))
    p.position.set(side * mix(0, world.portrait ? 1.5 : 2.2, late), mix(-0.4, FLOOR + 0.045 + 1.045 * big, late), mix(0, world.portrait ? 2.5 : 2.75, late))
    shadeA.current?.position.set(g.position.x, FLOOR + 0.03, g.position.z)
    shadeB.current?.position.set(p.position.x, FLOOR + 0.04, p.position.z - 0.02)
    parts.shadeA.uniforms.uPower.value = out * mix(1.6, 1.15, d)
    parts.shadeB.uniforms.uPower.value = late * mix(1.6, 1.1, d)
    p.rotation.set(-0.16 * late, -side * mix(1.4, 0.2, late) + world.pointer.x * 0.08, 0)
  })

  const { shared } = parts
  const { solid, brass, dark, shell, glass, machine, keyboard } = shared
  const leaf = (
    <group>
      <mesh geometry={parts.door.leaf} material={solid} />
      <mesh geometry={parts.door.leafMetal} material={brass} />
      {index === 2 && (
        <mesh material={glass} position={[W / 4, H / 2, 0]}>
          <planeGeometry args={[W / 2 - 0.1, H - 0.1]} />
        </mesh>
      )}
    </group>
  )
  return (
    <Stage name={project.id} size={[6.9, 6.1]} tall={[4.9, 5.75]} shift={[0, -0.12]} tallShift={[0, 0.2]}>
      {/* Everything leans a little towards the viewer, so the floor can be seen. */}
      <group rotation={[0.13, 0, 0]}>
      <Glow material={parts.halo} size={[9.5, 8.5]} position={[0, 0, -1]} renderOrder={1} />
      <mesh material={parts.wall} position={[0, 0, -0.27]} renderOrder={1}>
        <planeGeometry args={[7, 6.4]} />
      </mesh>
      <mesh material={parts.room} position={[0, FLOOR + H / 2 + 0.065, -0.24]}>
        <planeGeometry args={[W + 0.26, H + 0.13]} />
      </mesh>
      <mesh material={parts.spill} position={[0, FLOOR + 0.02, 0.2]} geometry={shared.floor} renderOrder={2} />
      <Glow ref={shadeA} material={parts.shadeA} size={[5.2, 3.7]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3} />
      <Glow ref={shadeB} material={parts.shadeB} size={[1.5, 1.1]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3} />
      <mesh geometry={parts.door.frame} material={solid} />
      <mesh geometry={parts.door.frameMetal} material={brass} />
      <group ref={left} position={[-W / 2, FLOOR, index === 2 ? -0.1 : 0]}>
        {leaf}
      </group>
      <group ref={right} position={[W / 2, FLOOR, index === 2 ? -0.1 : 0]}>
        <group scale={[-1, 1, 1]}>{leaf}</group>
      </group>
      <group ref={gear} visible={false}>
        <mesh geometry={machine.base} material={shell} />
        <mesh material={keyboard} position={[0, 0.097, -0.42]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.2, 1.2]} />
        </mesh>
        <group ref={lid} position={[0, 0.1, -1.17]}>
          <mesh geometry={machine.lid} material={shell} />
          <mesh geometry={machine.bezel} material={dark} />
          <mesh geometry={parts.wideShape} material={parts.wide} position={[0, LID.h / 2 + 0.025, 0.018]} />
        </group>
      </group>
      <group ref={phone} visible={false}>
        <mesh geometry={machine.phone} material={shell} />
        <mesh geometry={machine.face} material={dark} />
        <mesh geometry={parts.tallShape} material={parts.tall} position={[0, 0, 0.048]} />
      </group>
      </group>
    </Stage>
  )
}

async function makeShared() {
  const board = keys()
  const floor = new PlaneGeometry(9, 4.6)
  floor.rotateX(-Math.PI / 2)
  floor.translate(0, 0, 1.9)
  return {
    floor,
    machine: await machines(),
    solid: weather(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: DoubleSide }), 'wood'),
    brass: new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 1 }),
    shell: new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3, envMapIntensity: 0.8 }),
    dark: new MeshStandardMaterial({ color: '#0c0708', roughness: 0.25, metalness: 0.2 }),
    glass: new MeshBasicMaterial({ map: pane(), transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }),
    keyboard: new MeshStandardMaterial({ map: board, emissiveMap: board, emissive: '#a9bcff', emissiveIntensity: 0, roughness: 0.7, metalness: 0.1 }),
  }
}
