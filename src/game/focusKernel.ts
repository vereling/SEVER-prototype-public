/** Same 32 golden-angle samples, baked once on the CPU. In particular, Firefox
 * must not execute sqrt/sin/cos per tap per output pixel. No lower sample budget. */
export const FOCUS_TAPS = Object.freeze(
  Array.from({ length: 32 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 32),
      a = i * 2.39996323;
    return Object.freeze([Math.cos(a) * r, Math.sin(a) * r] as const);
  }),
);

export function bakeFocusKernel(source: string) {
  const begin = source.indexOf("        for (int i = 0; i < 32; ++i)");
  const end = source.indexOf("        gl_FragColor = vec4(sum / total", begin);
  if (begin < 0 || end < 0) throw new Error("Focus kernel layout changed");
  const taps = FOCUS_TAPS.map(
    ([x, y]) => `{
    vec2 uv = clamp(vUv + vec2(${x.toFixed(10)}, ${y.toFixed(10)}) * pixel * radius, vec2(0.), vec2(1.));
    float sampleZ = readDepth(uv);
    float weight = 1.;
    if (sampleZ < z - .0000002) {
      weight = smoothstep(0., max(radius, .001), radiusAt(uv, sampleZ));
    }
    sum += texture2D(colorMap, uv).rgb * weight; total += weight;
  }`,
  ).join("\n");
  return (source.slice(0, begin) + taps + "\n" + source.slice(end))
    .replace("uniform vec3 player;", "uniform vec3 player; uniform vec3 focusView;")
    .replace("return (cameraWorld * vec4(p.xyz / p.w, 1.)).xyz;", "return p.xyz / p.w;")
    .replace("length(worldAt(uv, z) - player)", "length(worldAt(uv, z) - focusView)");
}
