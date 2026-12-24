import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { ShaderMaterial, Vector2 } from 'three'
import { paintLight } from './glow'
import { HASH, TO_SCREEN } from './glsl'
import { world } from './world'

/**
 * A lamp niche in a wall, as in older homes here. One flat picture that works out the real depth of the niche for each
 * point: back wall, curved sides, sill, the light of the flame, daylight from the upper left and the shadow of the lamp.
 */
export function Niche() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        ...paintLight,
        uniforms: { uDay: { value: 0 }, uFlicker: { value: 1 }, uWind: { value: new Vector2() } },
        vertexShader: /* glsl */ `
          varying vec3 vP; varying vec3 vEye;
          void main(){ vP = position + vec3(0., .5, -1.4); vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz + vec3(0., .5, -1.4);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: /* glsl */ `
          varying vec3 vP; varying vec3 vEye; uniform float uDay, uFlicker; uniform vec2 uWind;
          ${HASH}${TO_SCREEN}
          const float R = 1.85, S = 1.0, Y0 = -2.13, F = .9, B = -1.35, LIP = .26, LW = 2.22, BAND = .25;
          float edge(vec2 p){ return p.y > S ? length(p - vec2(0., S)) - R : abs(p.x) - R; }

          vec3 shade(vec3 p, vec3 n, vec3 base){
            // Flame light, with the wide soft shadow of the bowl below it.
            vec3 L = vec3(uWind.x * .6, 1.25, .1);
            vec3 l = L - p; float d2 = dot(l, l);
            float fire = max(dot(n, l) / sqrt(d2), 0.) * 2.6 / (.7 + d2 * .62);
            if (p.y < -.05) { vec2 c = L.xz + (p.xz - L.xz) * (L.y / (L.y - p.y)); fire *= mix(.2, 1., smoothstep(.8, 1.5, length(c))); }
            // Daylight through the opening, and the shadow of the lamp in it.
            vec3 sun = normalize(vec3(-.5, .62, 1.05));
            vec3 q = p + sun * max(F - p.z, 0.) / sun.z;
            float lit = smoothstep(.3, -.3, edge(q.xy)) * max(dot(n, sun), 0.);
            if (p.z < .5) { vec2 k = (p + sun * (-p.z / sun.z)).xy;
              float lamp = min(length((k - vec2(0., -.22)) / vec2(1.05, .34)) - 1., length((k - vec2(0., -1.98)) / vec2(.76, .2)) - 1.);
              lamp = min(lamp, max(abs(k.x) - .19, abs(k.y + 1.2) - .9));
              lit *= mix(.55, 1., smoothstep(-.3, .55, lamp)); }
            vec3 night = base * (vec3(.035, .016, .02) + vec3(1., .44, .14) * fire * 1.5 * uFlicker);
            vec3 noon = base * (vec3(.38, .28, .27) + vec3(.62, .5, .38) * lit + vec3(1., .47, .15) * fire * 1.75 * uFlicker);
            return mix(night, noon, uDay);
          }

          void main(){
            vec3 rd = vP - vEye;
            vec3 pf = vEye + rd * (F - vEye.z) / rd.z;
            vec3 pl = vEye + rd * (F + LIP - vEye.z) / rd.z;
            vec3 fl = vEye + rd * (Y0 - vEye.y) / rd.y;
            float e = edge(pf.xy), px = fwidth(pf.y) * 1.2;
            vec3 c = vec3(0.); float a = 0.;
            vec3 clay = vec3(.60, .17, .075);
            bool sill = rd.y < 0. && fl.z > B && fl.z < F + LIP && (fl.z > F ? abs(fl.x) < LW : abs(fl.x) < R && e < 0.);
            if (pl.y < Y0 && pl.y > Y0 - .32) {
              // Front of the sill.
              a = smoothstep(LW, LW - px, abs(pl.x)) * smoothstep(Y0 - .32, Y0 - .32 + px, pl.y);
              float g = fbm2(pl.xy * vec2(3., 9.));
              c = mix(vec3(.10, .018, .014) + vec3(.16, .05, .01) * exp(-pl.x * pl.x * .5), vec3(.62, .27, .13), uDay) * (.8 + .35 * g);
              c *= mix(.55, 1., smoothstep(Y0 - .32, Y0 - .1, pl.y));
            } else if (sill) {
              float g = fbm2(fl.xz * vec2(4., 7.));
              c = shade(fl, vec3(0., 1., 0.), mix(clay, vec3(.78, .36, .17), .6) * (.78 + .4 * g));
              float foot = length(fl.xz - vec2(0., -.13));
              c *= (1. - .6 * exp(-max(foot - .72, 0.) * 3.2)) * (1. - .75 * exp(-max(foot - .74, 0.) * 16.));
              c *= mix(.45, 1., smoothstep(B, B + .6, fl.z)) * (fl.z < F ? mix(.55, 1., smoothstep(0., .4, R - abs(fl.x))) : 1.);
              c += mix(vec3(.5, .16, .03), vec3(.12, .05, .01), uDay) * exp(-dot(fl.xz * vec2(.5, .8), fl.xz * vec2(.5, .8))) * smoothstep(.75, 1.25, foot) * .5 * uFlicker;
              a = fl.z > F ? smoothstep(LW, LW - fwidth(fl.x) * 1.5, abs(fl.x)) : 1.;
            } else if (e < 0. && pf.y > Y0) {
              float tb = (B - F) / rd.z;
              float tw = abs(rd.x) < 1e-4 ? 1e5 : (sign(rd.x) * R - pf.x) / rd.x;
              vec3 n = vec3(-sign(rd.x), 0., 0.);
              if (pf.y + rd.y * tw > S) {
                vec2 o = pf.xy - vec2(0., S); float A = max(dot(rd.xy, rd.xy), 1e-7), H = dot(o, rd.xy), C = dot(o, o) - R * R;
                float K = sqrt(max(H * H - A * C, 0.)); tw = H > 0. ? -C / (H + K) : (K - H) / A;
                n = vec3(-normalize(o + rd.xy * tw), 0.);
              }
              vec3 p = pf + rd * min(tb, tw);
              if (tb < tw) n = vec3(0., 0., 1.);
              vec2 skin = tb < tw ? p.xy : vec2(p.z, p.y + p.x);
              float g = fbm2(skin * 1.7), fine = fbm2(skin * vec2(11., 13.));
              c = shade(p, n, clay * (.74 + .42 * g + .16 * fine));
              float corner = tb < tw ? smoothstep(0., .55, -edge(p.xy)) : smoothstep(B, B + .5, p.z);
              c *= mix(.5, 1., corner) * mix(.55, 1., smoothstep(0., .5, p.y - Y0));
              // The gold trim starts here with a soft step, so the arch line stays smooth.
              c = mix(c, mix(vec3(1., .42, .1), vec3(.86, .5, .12), uDay), smoothstep(-px, 0., e));
              a = 1.;
            } else if (e < BAND && pf.y > Y0) {
              // Painted border: crimson, with a row of rice-flour dots and a thin gold line.
              float along = pf.y > S ? atan(pf.x, pf.y - S) * (R + .13) : (pf.x > 0. ? 1. : -1.) * (1.5708 * (R + .13) + S - pf.y);
              float gap = .2828; vec2 dot2 = vec2((fract(along / gap + .5) - .5) * gap, e - .135);
              float g = fbm2(pf.xy * 6.);
              vec3 red = mix(vec3(.13, .008, .014), vec3(.45, .012, .035), uDay) * (.8 + .4 * g);
              red = mix(red, mix(vec3(.62, .3, .13), vec3(1., .86, .62), uDay), smoothstep(.05, .05 - px * 1.6, length(dot2)));
              float line = smoothstep(px, 0., e - .044);
              c = mix(red, mix(vec3(1., .42, .1), vec3(.86, .5, .12), uDay), line);
              a = smoothstep(BAND, BAND - px, e);
            }
            vec3 rgb = toScreen(c / (1. + c * .16)) + (hash12(gl_FragCoord.xy) - .5) / 200.;
            gl_FragColor = vec4(rgb * a, a);
          }`,
      }),
    [],
  )
  useFrame(() => {
    if (!world.near('hero')) return
    const t = world.time
    material.uniforms.uDay.value = world.day
    material.uniforms.uWind.value.copy(world.wind)
    material.uniforms.uFlicker.value = 0.94 + 0.05 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.04 * Math.sin(t * 2.7) + world.flare * 0.3
  })
  return (
    <mesh material={material} position={[0, 0.5, -1.4]} renderOrder={0}>
      <planeGeometry args={[7, 8]} />
    </mesh>
  )
}
