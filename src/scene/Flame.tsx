import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CustomBlending,
  Data3DTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import { TO_SCREEN } from './glsl'
import { world } from './world'

/** Random soft noise in a small 3D texture. Cheaper on phones than working it out in the shader. */
function makeNoise(size = 32) {
  const data = new Uint8Array(size ** 3 * 4)
  let seed = 1234567
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    data[i] = (seed >> 16) & 255
  }
  const t = new Data3DTexture(data, size, size, size)
  t.format = RGBAFormat
  t.minFilter = t.magFilter = LinearFilter
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping
  t.needsUpdate = true
  return t
}

const march = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform float uTime, uDay, uFlare;
uniform vec2 uBend;
in vec2 vUv;
out vec4 result;

vec4 n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return textureLod(uNoise, (i + f + .5) / 32., 0.); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main(){
  // The flame lives in a tall box: x and z from -1 to 1, y from 0 (wick) to 3 (tip).
  vec2 xy = vec2((vUv.x - .5) * 2.4, vUv.y * 3.6 - .16);
  float t = uTime;
  float jitter = ign(gl_FragCoord.xy + fract(t) * 7.);
  vec3 light = vec3(0.);
  float alpha = 0.;
  float breathe = .9 + .1 * n3(vec3(t * .9, 3.3, 7.7)).x + uFlare * .1;

  // Only walk through the part of the box where there can be flame.
  float tall = xy.y / (3. * breathe);
  float reachable = mix(.36, .94, smoothstep(0., .34, tall)) * (1. - .4 * smoothstep(.6, 1.05, tall));
  float off = xy.x - uBend.x * max(tall, 0.) * max(tall, 0.) * 1.25;
  float chord = reachable * reachable - off * off;
  float halfway = sqrt(max(chord, 0.));
  float dz = 2. * halfway / float(STEPS);
  float middle = uBend.y * max(tall, 0.) * max(tall, 0.) * .5;
  float up = clamp(tall, 0., 1.);

  // The whole body sways as one piece, more towards the tip, so nothing can break off into a ball.
  float loose = smoothstep(.1, .95, up);
  vec2 sway = (n3(vec3(xy.y * .62 - t * 1.5, 2.3, 5.1)).xz - .5) * .74 * loose + (n3(vec3(xy.y * 1.5 - t * 2.7, 8.3, 1.7)).xz - .5) * .24 * loose;
  // Teardrop: hugs the wick, full low belly, long tip that ends in a point.
  float x0 = clamp((tall + .035) / 1.035, 0., 1.);
  float body = 1.78 * pow(x0, .62) * pow(1. - x0, 1.45) * (1. + .1 * sin(up * 9. - t * 4.1));

  for (int i = 0; i < STEPS; i++) {
    if (chord <= 0. || tall < -.035 || tall > 1.) break;
    float z = middle - halfway + (float(i) + jitter) * dz;
    vec2 q = vec2(xy.x * (1. - z * .06) - uBend.x * up * up * 1.25, z - uBend.y * up * up * .5) - sway;
    // Fine ragged edge, stretched upwards like real fire.
    vec3 fine = n3(vec3(q.x * 3.4 + 9., xy.y * 1.15 - t * 2.9, q.y * 3.4)).xyz - .5;
    q += fine.xz * .2 * loose;
    float r = length(q) / (body + .004);

    // Three thin tongues climb out of the body, taper to a point and die. Each grows from inside the body.
    float tongue = 0.;
    for (int k = 0; k < 3; k++) {
      float life = fract(t * .36 + float(k) * .333);
      float from = .1 + life * .34;
      float s = (tall - from) / (.3 + .16 * life);
      if (s <= 0. || s >= 1.) continue;
      float turn = float(k) * 2.4 + floor(t * .36 + float(k) * .333) * 1.9;
      vec2 way = vec2(cos(turn), sin(turn) * .6) * (body * .74 + .2 * s * s);
      float thin = .23 * sin(3.1416 * life) * smoothstep(0., .4, s) * pow(1. - s, 1.1) * 1.05 + .001;
      float rt = length(q - way) / thin;
      r = min(r, rt);
      tongue = max(tongue, smoothstep(1., .3, rt));
    }
    if (r > 1.) continue;

    // Bright folds run upwards through the body.
    float fold = n3(vec3(q.x * 5.2, xy.y * .95 - t * 2.5, q.y * 5.2 + 3.)).y;
    float vein = n3(vec3(q.x * 9.5 + 4., xy.y * 1.5 - t * 3.4, q.y * 9.5)).x;
    float inner = smoothstep(.3, .78, fold * .7 + vein * .3);
    // Crisp near the wick, softer near the tip.
    float edge = smoothstep(1., mix(.8, .3, up), r);
    // The cool, see-through heart around the wick.
    float cool = exp(-pow(up / .085, 2.) - r * r * 2.2);
    float d = edge * (.3 + 1.9 * inner + .5 * tongue) * (1. - .86 * cool) * smoothstep(1., .8, tall) * max(smoothstep(.0, .05, body), tongue);

    float heat = clamp(1.04 - r * .5 - up * .7 + (inner - .45) * .6 - cool * .6, 0., 1.);
    vec3 night = mix(vec3(.42, .012, .02), vec3(1., .11, .012), smoothstep(.0, .34, heat));
    night = mix(night, vec3(1., .4, .05), smoothstep(.28, .6, heat));
    night = mix(night, vec3(1., .84, .42), smoothstep(.58, .98, heat));
    vec3 noon = mix(vec3(.5, .004, .02), vec3(.95, .08, .01), smoothstep(.0, .3, heat));
    noon = mix(noon, vec3(1., .3, .012), smoothstep(.26, .56, heat));
    noon = mix(noon, vec3(1., .74, .18), smoothstep(.54, .95, heat));
    vec3 c = mix(night, noon, uDay);

    float a = 1. - exp(-d * dz * 4.2);
    light += (1. - alpha) * a * c * mix(1.15 + heat * 1.05, 1.08, uDay);
    alpha += (1. - alpha) * a;
    if (alpha > .985) break;
  }
  // A small blue-violet root at the wick, as in a real oil flame.
  float root = exp(-pow(length((xy - vec2(0., .1)) * vec2(4.6, 4.6)), 2.));
  light += vec3(.10, .07, .42) * root * (1. - uDay) * 1.1;
  result = vec4(light, alpha);
}
`

const show = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uDay, uShow;
in vec2 vUv;
out vec4 result;
${TO_SCREEN}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  // Four soft samples hide the grain of the small picture.
  vec2 px = .8 / vec2(textureSize(uMap, 0));
  vec4 f = .25 * (texture(uMap, vUv + px) + texture(uMap, vUv - px) + texture(uMap, vUv + vec2(px.x, -px.y)) + texture(uMap, vUv + vec2(-px.x, px.y)));
  // Soft shoulder keeps the hot heart golden instead of flat white.
  vec3 c = f.rgb * (1. + f.rgb * .12) / (1. + f.rgb * .34);
  vec3 rgb = toScreen(c);
  float cover = mix(max(max(rgb.r, rgb.g), rgb.b) * .92, clamp(f.a * 1.12, 0., 1.), uDay);
  rgb = mix(rgb, toScreen(f.rgb / max(f.a, .001)) * cover, uDay);
  rgb += (ign(gl_FragCoord.xy) - .5) / 255.;
  result = vec4(rgb, cover) * uShow;
}
`

const vertex = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

/** The off-screen half of the flame, so it can be prepared before the first drawing. */
export const backstage: { current: { scene: Scene; camera: OrthographicCamera; target: WebGLRenderTarget } | null } = { current: null }

/** The living flame. Drawn small, off screen, then shown on one soft plane. Height: 3.6 units. */
export function Flame() {
  const gl = useThree((s) => s.gl)
  const mesh = useRef<Mesh>(null)
  const parts = useMemo(() => {
    const [w, h] = world.full ? [288, 432] : [184, 276]
    const target = new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false })
    const marcher = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: vertex,
      fragmentShader: march,
      defines: { STEPS: world.full ? 28 : 19 },
      uniforms: {
        uNoise: { value: makeNoise() },
        uTime: { value: 0 },
        uDay: { value: 0 },
        uFlare: { value: 0 },
        uBend: { value: new Vector2() },
      },
      depthTest: false,
      depthWrite: false,
    })
    const scene = new Scene()
    scene.add(new Mesh(new PlaneGeometry(2, 2), marcher))
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const shower = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: vertex,
      fragmentShader: show,
      uniforms: { uMap: { value: target.texture }, uDay: { value: 0 }, uShow: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      premultipliedAlpha: true,
    })
    backstage.current = { scene, camera, target }
    return { target, marcher, scene, camera, shower, small: false }
  }, [])

  useEffect(
    () => () => {
      parts.target.dispose()
      parts.marcher.uniforms.uNoise.value.dispose()
      parts.marcher.dispose()
      parts.shower.dispose()
    },
    [parts],
  )

  useFrame(() => {
    if (!mesh.current || !world.near('hero', 0.1)) return
    // On a slow computer the flame is drawn smaller first. It is soft, so nobody notices.
    const small = world.slow > 0
    if (small !== parts.small) {
      parts.small = small
      parts.target.setSize(small ? 132 : parts.target.width, small ? 198 : parts.target.height)
    }
    const u = parts.marcher.uniforms
    u.uTime.value = world.time
    // The niche behind it is dark enough for real fire, so by day only a little paint is needed.
    u.uDay.value = world.day * 0.12
    u.uFlare.value = world.flare
    u.uBend.value.copy(world.wind)
    parts.shower.uniforms.uDay.value = world.day * 0.12
    const before = gl.getRenderTarget()
    gl.setRenderTarget(parts.target)
    gl.render(parts.scene, parts.camera)
    gl.setRenderTarget(before)
  }, -1)

  return (
    <mesh ref={mesh} position={[0, 1.64, 0]} material={parts.shower} renderOrder={6}>
      <planeGeometry args={[2.4, 3.6]} />
    </mesh>
  )
}
