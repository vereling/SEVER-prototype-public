import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";

/** Defer arena atmosphere and Buster bolts while the separate boss lighting layer is active.
 * Each deferred object is drawn once, against the combined arena/boss depth. */
export class ArenaLayerPass extends RenderPass {
  private boss: BossLayerPass;
  constructor(scene: THREE.Scene, camera: THREE.Camera, boss: BossLayerPass) {
    super(scene, camera);
    this.boss = boss;
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.boss.deferTranslucency();
    try { super.render(renderer, write, read, 0, false); }
    finally { this.boss.restoreTranslucency(); }
  }
}

/** Add the boss to scene color before DoF, preserving Grok's two lighting layers.
 * The existing arena depth occludes him. No blur, mask edge or second robot draw.
 */
export class BossLayerPass extends Pass {
  private root: THREE.Object3D | null = null;
  private members = new Set<THREE.Object3D>();
  private hidden: THREE.Object3D[] = [];
  private deferred = new Set<THREE.Object3D>();
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private copy = new THREE.ShaderMaterial({
    ...CopyShader,
    uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
    depthTest: false,
    depthWrite: false,
  });
  private quad = new FullScreenQuad(this.copy);
  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = false;
  }
  configure(root: THREE.Object3D | null) {
    if (root === this.root) return;
    this.root = root;
    this.members.clear();
    root?.traverse((o) => this.members.add(o));
  }
  deferTranslucency() {
    this.deferred.clear();
    if (!this.root?.visible) return;
    this.scene.traverseVisible(o => { if (o.userData.arenaMist || o.userData.deferUntilBossDepth) this.deferred.add(o); });
    for (const o of this.deferred) o.visible = false;
  }
  restoreTranslucency() {
    for (const o of this.deferred) o.visible = true;
  }
  override render(
    renderer: THREE.WebGLRenderer,
    _write: THREE.WebGLRenderTarget,
    read: THREE.WebGLRenderTarget,
  ) {
    const mask = this.camera.layers.mask,
      auto = renderer.autoClear,
      target = renderer.getRenderTarget();
    const background = this.scene.background;
    try {
      if (this.root?.visible) {
        this.scene.traverseVisible((o) => {
          if ((o as THREE.Mesh).material && !this.members.has(o)) this.hidden.push(o);
        });
        for (const o of this.hidden) o.visible = false;
        this.camera.layers.set(1);
        this.scene.background = null;
        renderer.autoClear = false;
        renderer.setRenderTarget(read);
        renderer.render(this.scene, this.camera);
        for (const o of this.hidden) o.visible = true;
        this.hidden.length = 0;
        // Deferred translucency uses the combined scene depth, so both the
        // arena and Mastermind can occlude a beam/mist fragment behind them.
        if (this.deferred.size) {
          this.scene.traverseVisible(o => {
            if ((o as THREE.Mesh).material && !this.deferred.has(o)) this.hidden.push(o);
          });
          for (const o of this.hidden) o.visible = false;
          this.camera.layers.mask = mask;
          renderer.render(this.scene, this.camera);
        }
      }
      // With reduced motion and DoF off, this may be the last enabled pass.
      if (this.renderToScreen) {
        this.copy.uniforms.tDiffuse.value = read.texture;
        renderer.setRenderTarget(null);
        this.quad.render(renderer);
      }
    } finally {
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0;
      this.camera.layers.mask = mask;
      this.scene.background = background;
      renderer.autoClear = auto;
      renderer.setRenderTarget(target);
    }
  }
  override dispose() {
    this.copy.dispose();
    this.quad.dispose();
  }
}
