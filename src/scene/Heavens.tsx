import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector3, Vector4, ConstantAlphaFactor, type Mesh } from 'three'
import { HASH, TO_SCREEN } from './glsl'
import { paintLight } from './glow'
import { EXIT, STREET } from './street-plan'
import { step, world } from './world'

/** Fills the whole screen, wherever the camera is. */
const SCREEN = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

/** The far plane: sky, haze and stars. The light always comes from the upper right. */
const makeSky = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uDay: { value: 0 }, uTime: { value: 0 }, uSize: { value: new Vector2(1, 1) }, uDive: { value: 0 } },
    vertexShader: SCREEN,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uDay, uTime, uDive; uniform vec2 uSize; ${HASH}${TO_SCREEN}
      void main(){
        float wide = uSize.x / uSize.y; vec2 p = vec2((vUv.x - .5) * wide, vUv.y);
        vec3 night = mix(vec3(.030, .046, .150), vec3(.0050, .0085, .034), smoothstep(.12, .92, p.y));
        vec3 noon = mix(vec3(.74, .89, .985), vec3(.27, .57, .90), smoothstep(.15, 1.08, p.y));
        float far = length(p - vec2(.5 * wide - .05, 1.04));
        night += vec3(.115, .165, .46) * exp(-far * 2.1);
        noon += vec3(.55, .36, .10) * exp(-far * 2.4);
        // Thin clouds far away, stretched along the horizon.
        float thin = smoothstep(.46, .78, fbm2(vec2(p.x * 1.5 + uTime * .006, p.y * 6.5))) * smoothstep(.80, .42, p.y);
        night += vec3(.020, .030, .085) * thin; noon = mix(noon, vec3(1.), thin * .55);
        vec2 q = p * 34. * (1. - uDive * .2); vec2 cell = floor(q); vec2 off = vec2(hash12(cell), hash12(cell + 9.)) * .7 + .15;
        float star = smoothstep(.07, .0, length(fract(q) - off)) * step(.80, hash12(cell + 4.)) * smoothstep(.40, .75, p.y) * (.55 + .45 * sin(uTime * 1.1 + hash12(cell) * 40.));
        night += vec3(.80, .87, 1.) * star;
        vec3 c = toScreen(mix(night, noon, uDay)) + (hash12(gl_FragCoord.xy) - .5) / 180.;
        gl_FragColor = vec4(c, 1.);
      }`,
  })

/** The close plane: a sea of clouds at the bottom edge, which the camera later dives through. */
const makeClouds = () =>
  new ShaderMaterial({
    ...paintLight,
    depthTest: false,
    uniforms: { uDay: { value: 0 }, uTime: { value: 0 }, uSize: { value: new Vector2(1, 1) }, uBank: { value: 0 }, uTall: { value: 0 }, uTop: { value: 0.3 }, uCover: { value: 0 }, uRush: { value: 0 }, uNight: { value: new Color('#0b1028') }, uNoon: { value: new Color('#e6f3fd') } },
    vertexShader: SCREEN,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uDay, uTime, uBank, uTall, uTop, uCover, uRush; uniform vec2 uSize; uniform vec3 uNight, uNoon; ${HASH}${TO_SCREEN}
      void main(){
        float wide = uSize.x / uSize.y, y = vUv.y; vec2 p = vec2((vUv.x - .5) * wide, y);
        vec3 page = mix(uNight, uNoon, uDay);
        vec4 sum = vec4(0.);
        if (uBank > .001) {
          vec2 q = p * vec2(2.3, 3.3) + vec2(uTime * .014, 0.);
          float n = fbm2(q), towards = fbm2(q + vec2(.16, .20));
          float top = uTop + (n - .5) * mix(.40, .30, uTall) + p.x * mix(.05, .10, uTall) - (1. - uBank) * .75;
          float a = smoothstep(top + .035, top - .10, y);
          float lit = clamp((n - towards) * 3.4 + .30 + smoothstep(top - .22, top, y) * .55, 0., 1.);
          vec3 night = mix(vec3(.010, .015, .055), vec3(.115, .160, .42), lit * lit);
          vec3 noon = mix(vec3(.60, .79, .94), vec3(1.), smoothstep(.0, .62, lit));
          // Deep in the clouds it becomes the colour of the page, so the words stand on a calm place.
          vec3 c = mix(mix(night, noon, uDay), page, smoothstep(top - .02, top - .30, y) * .96);
          sum = vec4(c * a, a);
        }
        if (uCover > .001) {
          // Two layers rush outwards at different speeds. Each one is lit from the upper right.
          vec2 q = vec2(p.x, y - .5);
          vec2 q1 = q / (.13 + uRush * .34) + vec2(11., 3.), q2 = q / (.30 + uRush * .62) + vec2(4., uTime * .03);
          float near = fbm2(q1), mid = fbm2(q2 * 1.4);
          float m = near * .5 + mid * .5, low = 1. - uCover * 1.25;
          float a = smoothstep(low, low + .36, m + uCover * .18);
          float lit = clamp((near - fbm2(q1 + vec2(.20, .24))) * 1.5 + (mid - fbm2(q2 * 1.4 + vec2(.20, .24))) * 1.9 + .36 + (m - .5) * .5, 0., 1.);
          vec3 night = mix(vec3(.0075, .011, .040), vec3(.085, .122, .36), lit * lit);
          vec3 noon = mix(vec3(.46, .69, .90), vec3(1.), smoothstep(.02, .60, lit));
          sum = vec4(mix(night, noon, uDay) * a, a) + sum * (1. - a);
        }
        if (sum.a < .003) discard;
        vec3 c = toScreen(sum.rgb / sum.a) + (hash12(gl_FragCoord.xy) - .5) / 200.;
        gl_FragColor = vec4(c * sum.a, sum.a);
      }`,
  })

/** The way out of the street: the two leaves of the glass door slide apart, then only the page is left. */
const makeDoorway = () =>
  new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    // The room behind the door is solid at first and then makes way for the page.
    blendSrcAlpha: ConstantAlphaFactor,
    blendAlpha: 1,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    premultipliedAlpha: true,
    uniforms: { uOpen: { value: 0 }, uDoor: { value: new Vector4(0, 0, 0.2, 0.3) }, uRoom: { value: 1 }, uSize: { value: new Vector2(1, 1) }, uDay: { value: 0 } },
    vertexShader: SCREEN,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uOpen, uDay, uRoom; uniform vec2 uSize; uniform vec4 uDoor;
      // A bright reception room in simple perspective: floor tiles, walls, a window, a desk with a screen.
      float box(vec2 p, vec2 at, vec2 size){ vec2 q = abs(p - at) - size; return smoothstep(.006, -.006, max(q.x, q.y)); }
      vec3 room(vec2 r){
        const float B = .5; float m = max(abs(r.x), abs(r.y)); vec3 c;
        if (m < B) {
          c = mix(vec3(.93, .84, .70), vec3(.99, .93, .82), r.y + .5);
          c = mix(c, vec3(.36, .24, .18), box(r, vec2(-.2, .13), vec2(.17, .17)));
          c = mix(c, vec3(.62, .84, .97) + r.y * .25, box(r, vec2(-.2, .13), vec2(.15, .15)));
          c = mix(c, vec3(.36, .24, .18), box(r, vec2(-.2, .13), vec2(.008, .15)));
          c = mix(c, vec3(.13, .31, .58), box(r, vec2(.24, .17), vec2(.13, .09)));
          c = mix(c, vec3(.96), box(r, vec2(.24, .17), vec2(.11, .07)));
          c = mix(c, vec3(.71, .10, .18), box(r, vec2(.24, .17), vec2(.05, .012)));
        } else if (abs(r.y) >= abs(r.x)) {
          vec2 f = vec2(r.x / m, 1. / m);
          if (r.y < 0.) { vec2 t = fract(f * vec2(3., 4.)); float line = min(min(t.x, 1. - t.x), min(t.y, 1. - t.y)); c = mix(vec3(.70, .58, .46), vec3(.88, .78, .65), smoothstep(.01, .05, line)); c *= .82 + .3 * m; }
          else { c = vec3(.98, .95, .89); c = mix(c, vec3(1.), box(f, vec2(0., 1.5), vec2(.34, .12))); }
        } else c = mix(vec3(.83, .72, .58), vec3(.93, .84, .71), (m - B) / (1. - B)) * (r.x > 0. ? 1. : .94);
        // The desk stands in front of the back wall.
        c = mix(c, vec3(.45, .29, .19), box(r, vec2(.2, -.42), vec2(.27, .13)));
        c = mix(c, vec3(.60, .40, .26), box(r, vec2(.2, -.28), vec2(.30, .018)));
        c = mix(c, vec3(.10, .15, .32), box(r, vec2(.24, -.17), vec2(.085, .075)));
        c = mix(c, vec3(.42, .72, .95), box(r, vec2(.24, -.165), vec2(.074, .06)));
        c = mix(c, vec3(.16, .45, .28), box(r, vec2(-.36, -.40), vec2(.035, .10)) );
        c = mix(c, vec3(.75, .33, .22), box(r, vec2(-.36, -.52), vec2(.05, .05)));
        return c;
      }
      void main(){
        float wide = uSize.x / uSize.y; vec2 p = vec2((vUv.x - .5) * wide, vUv.y - .5);
        float slide = smoothstep(.0, .62, uOpen), grow = smoothstep(.62, 1., uOpen);
        vec2 middle = mix(uDoor.xy, vec2(0.), grow), leaf = mix(uDoor.zw * vec2(slide, 1.), vec2(wide, 1.) * .53, grow);
        vec2 q = abs(p - middle) - leaf;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
        float hole = smoothstep(.002, -.002, d) * step(.002, uOpen);
        // The two leaves are clear glass in a wooden frame. The room can be seen through them while they slide.
        vec2 dp = p - uDoor.xy, dq = abs(dp) - uDoor.zw;
        float pane = smoothstep(.0, .05, uOpen) * (1. - grow) * step(max(dq.x, dq.y), 0.) * (1. - hole);
        vec3 grade = mix(vec3(.94, .86, .76), vec3(1.), uDay);
        vec3 leafs = mix(pow(room(dp / uDoor.zw), vec3(1.15)) * grade, mix(vec3(.16, .23, .40), vec3(.76, .89, .96), uDay), .34);
        leafs += .10 * smoothstep(.10, .0, abs(fract((dp.x / uDoor.z + dp.y / uDoor.w * .4) * .7) - .5));
        float at = abs(dp.x) - uDoor.z * slide, w = uDoor.z * .07;
        vec3 wood = mix(vec3(.17, .09, .07), vec3(.34, .19, .13), uDay);
        leafs = mix(leafs, wood, max(step(at, w), step(-uDoor.w * .06, dq.y)));
        leafs = mix(leafs, vec3(.86, .68, .36), step(w * 1.7, at) * step(at, w * 2.4) * step(abs(dp.y), uDoor.w * .16));
        float light = exp(-max(d, 0.) * mix(16., 5., uOpen)) * smoothstep(.0, .10, uOpen) * smoothstep(1., .75, uOpen);
        vec3 inside = pow(room((p - middle) / max(mix(uDoor.zw, leaf, grow), vec2(.001))), vec3(1.15)) * mix(vec3(.94, .86, .76), vec3(1.), uDay);
        gl_FragColor = vec4(mix(vec3(1., .86, .62), vec3(1., .98, .93), uDay) * light * mix(.75, .4, uDay) * (1. - hole) * (1. - pane) + inside * hole * uRoom + leafs * pane, max(hole, pane));
      }`,
  })

export const buildHeavens = () => ({ sky: makeSky(), clouds: makeClouds(), doorway: makeDoorway() })

export function Heavens({ parts }: { parts: ReturnType<typeof buildHeavens> }) {
  const sky = useRef<Mesh>(null)
  const clouds = useRef<Mesh>(null)
  const doorway = useRef<Mesh>(null)
  const size = useMemo(() => new Vector2(), [])
  const low = useMemo(() => new Vector3(), [])
  const high = useMemo(() => new Vector3(), [])

  useFrame(({ camera }) => {
    if (!sky.current || !clouds.current || !doorway.current) return
    const { dive, street, day, time, above } = world
    const ready = world.ready.has('hero')
    const inStreet = street.weight > 0
    const rise = step(dive.progress, 0.68, 0.965)
    const part = inStreet ? 1 - step(street.progress, 0.005, 0.1) : 0
    const cover = above ? rise : part
    size.set(world.width, world.height)
    for (const s of [parts.sky, parts.clouds, parts.doorway]) {
      s.uniforms.uSize.value.copy(size)
      s.uniforms.uDay.value = day
    }
    sky.current.visible = ready && above
    parts.sky.uniforms.uTime.value = parts.clouds.uniforms.uTime.value = time
    parts.sky.uniforms.uDive.value = dive.progress
    clouds.current.visible = ready && (above || cover > 0.001)
    parts.clouds.uniforms.uBank.value = above ? 1 - step(dive.progress, 0.16, 0.6) : 0
    parts.clouds.uniforms.uTall.value = world.portrait ? 1 : 0
    // In portrait the clouds begin where the headline begins.
    parts.clouds.uniforms.uTop.value = world.portrait ? 1.03 - world.say / world.height : 0.3
    parts.clouds.uniforms.uCover.value = cover
    parts.clouds.uniforms.uRush.value = above ? rise : 1 + (1 - part) * 1.6
    const open = inStreet ? step(street.progress, 0.935, 0.997) : 0
    doorway.current.visible = open > 0.001
    parts.doorway.uniforms.uOpen.value = open
    parts.doorway.uniforms.uRoom.value = parts.doorway.blendAlpha = 1 - step(open, 0.72, 0.97)
    if (open > 0.001) {
      // The opening is exactly the glass of the real door, seen from where the camera is now.
      const [x, y, z, w, h] = world.portrait ? EXIT.tall : EXIT.wide
      const ground = (-world.height / 2) * world.unit + STREET.y
      camera.updateMatrixWorld()
      low.set(x - w / 2, ground + y - h / 2, z).project(camera)
      high.set(x + w / 2, ground + y + h / 2, z).project(camera)
      const wide = world.width / world.height / 4
      parts.doorway.uniforms.uDoor.value.set((low.x + high.x) * wide, (low.y + high.y) / 4, (high.x - low.x) * wide, (high.y - low.y) / 4)
    }
  }, -1)

  return (
    <>
      <mesh ref={sky} material={parts.sky} renderOrder={-40} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh ref={clouds} material={parts.clouds} renderOrder={40} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh ref={doorway} material={parts.doorway} renderOrder={50} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  )
}
