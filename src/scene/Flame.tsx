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
  float breathe = .93 + .09 * n3(vec3(t * .9, 3.3, 7.7)).x + uFlare * .16;

  // Only walk through the part of the box where there can be flame.
  float tall = xy.y / (3. * breathe);
  float reachable = mix(.4, .98, smoothstep(0., .38, tall)) * (1. - .42 * smoothstep(.68, 1.1, tall));
  float off = xy.x - uBend.x * max(tall, 0.) * max(tall, 0.) * 1.25;
  float chord = reachable * reachable - off * off;
  float halfway = sqrt(max(chord, 0.));
  float dz = 2. * halfway / float(STEPS);
  float middle = uBend.y * max(tall, 0.) * max(tall, 0.) * .5;

  for (int i = 0; i < STEPS; i++) {
    if (chord <= 0. || tall < -.04 || tall > 1.12) break;
    float z = middle - halfway + (float(i) + jitter) * dz;
    vec3 p = vec3(xy.x * (1. - z * .06), xy.y, z);
    float h = p.y / (3. * breathe);
    float up = max(h, 0.);

    // The pointer's wind bends the flame more at the tip than at the wick.
    p.x -= uBend.x * up * up * 1.25;
    p.z -= uBend.y * up * up * .5;

    // Two layers of rising turbulence, calm near the wick.
    vec3 slow = n3(vec3(p.x * 1.25, p.y * .72 - t * 1.05, p.z * 1.25 + 4.)).xyz - .5;
    vec3 quick = n3(vec3(p.x * 2.7 + 9., p.y * 1.5 - t * 2.1, p.z * 2.7)).xyz - .5;
    float loose = smoothstep(.02, .62, up);
    p.xz += slow.xz * 1.05 * loose + quick.xz * .42 * loose;
    float lift = up + (slow.y * .34 + quick.y * .16) * loose;

    // Teardrop outline: narrow wick, full belly, long thin tip.
    float belly = smoothstep(-.05, .2, lift) * pow(max(1. - lift, 0.), .82);
    float radius = .66 * belly * (1. + .2 * sin(lift * 7. - t * 2.3)) + .012;
    float r = length(p.xz) / radius;
    if (r > 1.35) continue;

    // Thin folded sheets, like silk. They look bright where a fold is seen edge-on.
    vec2 q = p.xz / radius;
    vec2 q1 = rot(up * 2.9 + t * .32) * q;
    vec2 q2 = rot(-up * 2.1 - t * .24 + 1.9) * q;
    float s1 = abs(q1.x + .42 * sin(q1.y * 2.5 + up * 5. - t * 1.7) + slow.y * .7);
    float s2 = abs(q2.x + .38 * sin(q2.y * 2.9 - up * 4. - t * 1.3) - .22 + quick.y * .6);
    float skin = abs(r - .84);
    float sheets = exp(-s1 * 9.5) + .8 * exp(-s2 * 11.) + .5 * exp(-skin * 9.);
    float veil = .14 * exp(-r * r * 1.5);
    float mask = smoothstep(1.3, .72, r) * smoothstep(-.03, .06, h) * smoothstep(1.04, .72, lift);
    float d = (sheets + veil) * mask;

    // Heat: pale gold low in the heart, ember in the body, crimson at the rim and the tip.
    float heat = clamp(1.22 - r * .62 - lift * .74 + sheets * .1, 0., 1.);
    vec3 night = mix(vec3(.42, .012, .02), vec3(1., .11, .012), smoothstep(.0, .36, heat));
    night = mix(night, vec3(1., .42, .055), smoothstep(.3, .66, heat));
    night = mix(night, vec3(1., .8, .36), smoothstep(.62, 1., heat));
    // By day the same flame is painted: crimson rim, orange body, golden folds and heart.
    float paintHeat = clamp(1.22 - r * .82 - lift * .62 + (sheets - .55) * .5, 0., 1.);
    vec3 noon = mix(vec3(.36, .002, .022), vec3(.74, .022, .012), smoothstep(.0, .3, paintHeat));
    noon = mix(noon, vec3(1., .19, .006), smoothstep(.24, .56, paintHeat));
    noon = mix(noon, vec3(1., .58, .07), smoothstep(.54, .95, paintHeat));
    vec3 c = mix(night, noon, uDay);

    float a = 1. - exp(-d * dz * mix(4.6, 9.5, uDay));
    light += (1. - alpha) * a * c * mix(1.55 + heat * 1.5, 1.08, uDay);
    alpha += (1. - alpha) * a;
    if (alpha > .985) break;
  }
  // A small blue-violet root at the wick, as in a real oil flame.
  float root = exp(-pow(length((xy - vec2(0., .1)) * vec2(3.4, 5.)), 2.));
  light += vec3(.10, .07, .42) * root * (1. - uDay) * .7;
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
    const [w, h] = world.full ? [256, 384] : [168, 252]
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
