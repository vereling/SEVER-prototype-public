/**
 * Cel bands retired. inkPhong stays for the unused Ink toggle.
 * Emissive and lamp color stay intact.
 */
import * as THREE from "three";

export const comicToon = { value: 1 };

export function setComic(on: boolean) {
  comicToon.value = on ? 1 : 0;
}

export function inkPhong(mat: THREE.MeshPhongMaterial) {
  mat.userData.uToon = comicToon;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer);
    shader.uniforms.uToon = comicToon;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "uniform float uToon;\n#include <common>")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         if (uToon > 0.5) {
           vec3 diff = reflectedLight.directDiffuse;
           float lum = max(dot(diff, vec3(0.299, 0.587, 0.114)), 0.0);
           vec3 chroma = lum > 0.0008 ? diff / lum : vec3(1.0);
           float bands = 4.0;
           float q = floor(lum * bands + 0.16) / bands;
           if (lum > 0.0008) q = max(q, 0.14);
           reflectedLight.directDiffuse = chroma * q;
           float spec = max(dot(reflectedLight.directSpecular, vec3(0.299, 0.587, 0.114)), 0.0);
           float sq = spec > 0.28 ? 1.0 : spec > 0.08 ? 0.5 : 0.0;
           if (spec > 0.0008) reflectedLight.directSpecular *= sq / spec;
         }`,
      );
  };
  mat.customProgramCacheKey = () => "ink-phong-v2";
  return mat;
}

export function posterPhong(mat: THREE.MeshPhongMaterial) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         {
           vec3 spec = reflectedLight.directSpecular;
           float lum = max(dot(spec, vec3(0.299, 0.587, 0.114)), 0.0);
           float q = floor(lum * 5.0 + 0.22) / 5.0;
           if (lum > 0.0008) reflectedLight.directSpecular = spec * (q / lum);
         }`,
      )
      .replace(
        "#include <envmap_fragment>",
        `
#ifdef USE_ENVMAP
  #ifdef ENV_WORLDPOS
    vec3 cameraToFrag;
    if ( isOrthographic ) {
      cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
    } else {
      cameraToFrag = normalize( vWorldPosition - cameraPosition );
    }
    vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
    vec3 reflectVec = reflect( cameraToFrag, worldNormal );
    reflectVec = normalize( floor( reflectVec * 8.0 + 0.5 ) / 8.0 );
    #ifdef ENVMAP_TYPE_CUBE
      vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
      #ifdef ENVMAP_BLENDING_MULTIPLY
        outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
      #elif defined( ENVMAP_BLENDING_MIX )
        outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
      #elif defined( ENVMAP_BLENDING_ADD )
        outgoingLight += envColor.xyz * specularStrength * reflectivity;
      #endif
    #endif
  #endif
#endif
`,
      );
  };
  mat.customProgramCacheKey = () => "poster-phong-v2";
  return mat;
}
