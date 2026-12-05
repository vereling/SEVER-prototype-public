import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { FOCUS_DEFAULTS, type FocusGlobeSettings } from "./focusGlobe.ts";
import { bakeFocusKernel } from "./focusKernel.ts";

/** One scene blur, with a depth-tested boss tag. No separately pasted boss image. */
export class FocusGlobePass extends Pass {
  readonly depth = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  readonly bossDepth = this.depth.clone();
  private depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    blending: THREE.NoBlending,
  });
  readonly material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      colorMap: { value: null },
      depthMap: { value: this.depth.texture },
      bossMap: { value: this.bossDepth.texture },
      inverseProjection: { value: new THREE.Matrix4() },
      cameraWorld: { value: new THREE.Matrix4() },
      player: { value: new THREE.Vector3() },
      focusView: { value: new THREE.Vector3() },
      resolution: { value: new THREE.Vector2(1, 1) },
      size: { value: FOCUS_DEFAULTS.size },
      softness: { value: FOCUS_DEFAULTS.softness },
      blur: { value: FOCUS_DEFAULTS.blur },
      bossActive: { value: false },
    },
    vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D colorMap, depthMap, bossMap;
      uniform mat4 inverseProjection, cameraWorld;
      uniform vec3 player;
      uniform vec2 resolution;
      uniform float size, softness, blur;
      uniform bool bossActive;
      #include <packing>
      float readDepth(vec2 uv) {
        vec4 d=texture2D(depthMap,uv);
        return unpackRGBAToDepth(d);
      }
      vec3 worldAt(vec2 uv, float z) {
        vec4 p = inverseProjection * vec4(uv * 2. - 1., z * 2. - 1., 1.);
        return (cameraWorld * vec4(p.xyz / p.w, 1.)).xyz;
      }
      float radiusAt(vec2 uv, float z) {
        float d = length(worldAt(uv, z) - player);
        float t = max(0., d - size) / softness;
        float r = blur * (1. - exp(-3. * t * t * t));
        if (bossActive) {
          float b = unpackRGBAToDepth(texture2D(bossMap, uv));
          // Compare the same packed depths: an occluded boss cannot tag the player.
          if (b < .999999 && abs(b - z) < .0000002) r = max(r, max(6., blur * .75));
        }
        return r;
      }
      void main() {
        float z = readDepth(vUv);
        float radius = radiusAt(vUv, z);
        vec4 center = texture2D(colorMap, vUv);
        if (radius == 0.) { gl_FragColor = center; return; }
        vec3 sum = center.rgb; float total = 1.;
        vec2 pixel = vec2(resolution.y / resolution.x, 1.) / 1080.;
        // Fixed budget, stable pattern. Continuous radius avoids focus rings/pop.
        for (int i = 0; i < 32; ++i) {
          float r = sqrt((float(i) + .5) / 32.);
          float a = float(i) * 2.39996323;
          vec2 uv = clamp(vUv + vec2(cos(a), sin(a)) * pixel * radius * r, vec2(0.), vec2(1.));
          float sampleZ = readDepth(uv);
          // Only protect a SHARP foreground occluder. Blurry silhouettes blend freely.
          float weight = 1.;
          if (sampleZ < z - .0000002) {
            // World reconstruction / boss sampling is only needed for an occluder.
            float sampleRadius = radiusAt(uv, sampleZ);
            weight = smoothstep(0., max(radius, .001), sampleRadius);
          }
          sum += texture2D(colorMap, uv).rgb * weight; total += weight;
        }
        gl_FragColor = vec4(sum / total, center.a);
      }
    `,
  });
  private quad = new FullScreenQuad(this.material);
  private optimizedMaterial = new THREE.ShaderMaterial({
    uniforms: this.material.uniforms,
    vertexShader: this.material.vertexShader,
    fragmentShader: bakeFocusKernel(this.material.fragmentShader),
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private hidden: THREE.Object3D[] = [];
  private clearColor = new THREE.Color();
  private bossRoot: THREE.Object3D | null = null;
  private bossLayers: [THREE.Object3D, number][] = [];
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  readonly reference: boolean;
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, reference = false) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.reference = reference;
  }
  configure(s: FocusGlobeSettings, player: THREE.Vector3, bossRoot: THREE.Object3D | null) {
    const u = this.material.uniforms;
    u.size.value = s.size;
    u.softness.value = s.softness;
    u.blur.value = s.blur;
    u.player.value.copy(player);
    u.bossActive.value = !!bossRoot;
    this.bossRoot = bossRoot;
  }
  override setSize(w: number, h: number) {
    this.depth.setSize(w, h);
    this.bossDepth.setSize(w, h);
    this.material.uniforms.resolution.value.set(w, h);
  }
  override render(
    renderer: THREE.WebGLRenderer,
    write: THREE.WebGLRenderTarget,
    read: THREE.WebGLRenderTarget,
  ) {
    const { scene, camera } = this;
    const target = renderer.getRenderTarget(),
      auto = renderer.autoClear,
      alpha = renderer.getClearAlpha();
    const override = scene.overrideMaterial,
      background = scene.background,
      mask = camera.layers.mask;
    renderer.getClearColor(this.clearColor);
    try {
      // Glows and smoke must not replace solid scene depth with a card. A
      // depth-tagged emissive core is real geometry, not a glow billboard.
      scene.traverseVisible((o) => {
        const material = (o as THREE.Mesh).material;
        if (
          material && !o.userData.focusDepth &&
          (Array.isArray(material) ? material.every((m) => !m.depthWrite) : !material.depthWrite)
        )
          this.hidden.push(o);
      });
      for (const o of this.hidden) o.visible = false;
      scene.background = null;
      scene.overrideMaterial = this.depthMaterial;
      renderer.autoClear = false;
      renderer.setClearColor(0xffffff, 1);
      if (this.material.uniforms.bossActive.value) {
        // Layer 1 is shared by ALL robots and skate lamps. It is not a boss tag.
        // Borrow layer 2 for this depth draw only; restore every original mask.
        this.bossRoot!.traverse((o) => {
          // Arms can be reparented outside body after a sever. Tag the complete
          // boss root, preserving the travelling eye beam's natural scene focus.
          if (o.userData.bossBeam) return;
          this.bossLayers.push([o, o.layers.mask]);
          o.layers.enable(2);
        });
        camera.layers.set(2);
        renderer.setRenderTarget(this.bossDepth);
        renderer.clear();
        renderer.render(scene, camera);
        for (const [o, layers] of this.bossLayers) o.layers.mask = layers;
        this.bossLayers.length = 0;
      }
      camera.layers.mask = mask;
      camera.layers.enable(1);
      renderer.setRenderTarget(this.depth);
      renderer.clear();
      renderer.render(scene, camera);
      const u = this.material.uniforms;
      u.inverseProjection.value.copy(camera.projectionMatrixInverse);
      u.cameraWorld.value.copy(camera.matrixWorld);
      u.focusView.value.copy(u.player.value).applyMatrix4(camera.matrixWorldInverse);
      u.colorMap.value = read.texture;
      const output = this.renderToScreen ? null : write;
      renderer.setRenderTarget(output);
      this.quad.material = this.reference ? this.material : this.optimizedMaterial;
      this.quad.render(renderer);
    } finally {
      for (const [o, layers] of this.bossLayers) o.layers.mask = layers;
      this.bossLayers.length = 0;
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0;
      scene.overrideMaterial = override;
      scene.background = background;
      camera.layers.mask = mask;
      renderer.setClearColor(this.clearColor, alpha);
      renderer.autoClear = auto;
      renderer.setRenderTarget(target);
    }
  }
  override dispose() {
    this.depth.dispose();
    this.bossDepth.dispose();
    this.depthMaterial.dispose();
    this.material.dispose();
    this.optimizedMaterial.dispose();
    this.quad.dispose();
  }
}
