import { ShaderChunk } from "three";

/** Preserve the light bank and its output. Reject only provably zero contributions
 * before normalization/attenuation/specular work. Installed before shader warm-up.
 * No per-frame shader variants, light removal or material callbacks. */
export function installLightRejection() {
  const source = ShaderChunk.lights_fragment_begin;
  if (source.includes("SEVER_ZERO_LIGHT")) return;
  const begin = source.indexOf("#if ( NUM_POINT_LIGHTS > 0 )");
  const end = source.indexOf("#if ( NUM_SPOT_LIGHTS > 0 )", begin);
  if (begin < 0 || end < 0) throw new Error("Unsupported point-light shader layout");
  const block = source.slice(begin, end);
  for (const token of [
    "PointLight pointLight;",
    "getPointLightInfo( pointLight, geometryPosition, directLight );",
    "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );",
  ])
    if (block.split(token).length !== 2) throw new Error("Unsupported point-light shader layout");
  const guarded = block
    .replace("PointLight pointLight;", "PointLight pointLight;\nvec3 severDelta;")
    .replace(
      "getPointLightInfo( pointLight, geometryPosition, directLight );",
      `// SEVER_ZERO_LIGHT: bounded point attenuation is exactly zero outside range.
    #ifndef SEVER_REFERENCE_LIGHTING
    severDelta = pointLight.position - geometryPosition;
    if ( any( notEqual( pointLight.color, vec3( 0.0 ) ) ) &&
      ( pointLight.distance <= 0.0 || dot( severDelta, severDelta ) < pointLight.distance * pointLight.distance ) ) {
    #endif
      getPointLightInfo( pointLight, geometryPosition, directLight );`,
    )
    .replace(
      "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );",
      "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n    #ifndef SEVER_REFERENCE_LIGHTING\n    }\n    #endif",
    );
  if (guarded === block) throw new Error("Point-light shader guard was not installed");
  ShaderChunk.lights_fragment_begin = source.slice(0, begin) + guarded + source.slice(end);
  const pointPatched = ShaderChunk.lights_fragment_begin;
  const spotBegin = pointPatched.indexOf("#if ( NUM_SPOT_LIGHTS > 0 )");
  const spotEnd = pointPatched.indexOf("#if ( NUM_DIR_LIGHTS > 0 )", spotBegin);
  const spotBlock = pointPatched.slice(spotBegin, spotEnd);
  const spotInfo = "getSpotLightInfo( spotLight, geometryPosition, directLight );";
  const direct =
    "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
  if (
    spotEnd < 0 ||
    ["SpotLight spotLight;", spotInfo, direct].some((token) => spotBlock.split(token).length !== 2)
  ) {
    ShaderChunk.lights_fragment_begin = source;
    throw new Error("Unsupported spot-light shader layout");
  }
  const spots = spotBlock
    .replace("SpotLight spotLight;", "SpotLight spotLight;\nvec3 severSpotDelta;")
    .replace(
      spotInfo,
      `#ifndef SEVER_REFERENCE_LIGHTING
    severSpotDelta = spotLight.position - geometryPosition;
    if (any(notEqual(spotLight.color,vec3(0.0))) &&
      (spotLight.distance <= 0.0 || dot(severSpotDelta,severSpotDelta) < spotLight.distance * spotLight.distance)) {
    #endif
    ${spotInfo}
    #ifndef SEVER_REFERENCE_LIGHTING
    // The original cone attenuation is zero outside the spotlight cone.
    if (directLight.visible) {
    #endif`,
    )
    .replace(
      direct,
      `${direct}
    #ifndef SEVER_REFERENCE_LIGHTING
    } }
    #endif`,
    );
  ShaderChunk.lights_fragment_begin =
    pointPatched.slice(0, spotBegin) + spots + pointPatched.slice(spotEnd);
}
