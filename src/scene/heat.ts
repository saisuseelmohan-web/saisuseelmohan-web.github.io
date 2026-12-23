import { Color, MeshStandardMaterial } from 'three'
import { HASH } from './glsl'

export interface HeatUniforms {
  /** 1 is white hot, 0 is cold metal. */
  uHeat: { value: number }
  /** How much of the object exists: 0 nothing, 1 all of it. */
  uForm: { value: number }
}

export const heatUniforms = (): HeatUniforms => ({ uHeat: { value: 0 }, uForm: { value: 1 } })

/** Adds "forged from fire" to a normal metal: it glows when hot, and appears with a burning edge. */
export function forge(material: MeshStandardMaterial, uniforms: HeatUniforms, grain = 2.2) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMade; uniform float uHeat, uForm; ${HASH}`)
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float grainy = fbm2(vMade.xy * ${grain.toFixed(2)} + vMade.z * 1.7);
        float made = uForm * 1.35 - .15 - grainy;
        if (made < 0.) discard;
        float edge = smoothstep(.13, 0., made) * step(uForm, .999);
        float hot = clamp(uHeat * 1.5 - grainy * .75, 0., 1.);
        diffuseColor.rgb *= 1. - .8 * smoothstep(0., .5, hot);
        totalEmissiveRadiance += mix(vec3(.55, .015, .004), vec3(1.9, .5, .06), hot) * smoothstep(0., .5, hot) * 1.25;
        totalEmissiveRadiance += vec3(3., .85, .12) * edge;`,
      )
  }
  material.customProgramCacheKey = () => `forge${grain}`
  return material
}

export const metal = {
  brassNight: new Color('#e2a548'),
  brassNoon: new Color('#d08c26'),
}
