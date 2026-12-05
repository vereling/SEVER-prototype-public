import * as THREE from "three";

type PhongMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>;
const MATERIAL_FIELDS = [
  "map",
  "bumpMap",
  "bumpScale",
  "envMap",
  "combine",
  "reflectivity",
  "refractionRatio",
  "shininess",
  "side",
  "flatShading",
  "fog",
  "toneMapped",
  "depthFunc",
  "precision",
  "dithering",
] as const;
type Batch = {
  sources: PhongMesh[];
  proxy: THREE.InstancedMesh | null;
  capacity: number;
  material: THREE.MeshPhongMaterial | null;
  emissive: THREE.InstancedBufferAttribute | null;
  normals: THREE.InstancedBufferAttribute | null;
  seen: boolean;
};

/** Render-only copies. Original nodes remain authoritative for poses, contacts,
 * heat, grafting and lifetime. No source geometry/material is modified or owned.
 * Only opaque, ordinary Phong meshes with compatible shader state are eligible.
 */
export class OpaqueBatcher {
  private batches = new Map<string, Batch>();
  private hidden: THREE.Object3D[] = [];
  private masks: number[] = [];
  private materialKeys = new WeakMap<THREE.MeshPhongMaterial, { values: unknown[]; key: number }>();
  private signatures = new Map<string, number>();
  private signature: unknown[] = [];
  private frustum = new THREE.Frustum();
  private projection = new THREE.Matrix4();
  private emissiveColor = new THREE.Color();
  private normal = new THREE.Matrix3();
  private scene: THREE.Scene;
  private active = false;
  private sceneAuto = true;
  private cameraAuto = true;
  private camera: THREE.Camera | null = null;
  readonly enabled: boolean;
  sourceCount = 0;
  batchCount = 0;

  constructor(scene: THREE.Scene, enabled = true) {
    this.scene = scene;
    this.enabled = enabled;
  }

  /** This allowlist deliberately falls back for custom materials, transparency,
   * mirrored transforms, skinning, morphs and callbacks. Such meshes
   * retain the exact original renderer, sorting and normal-matrix behavior. */
  private key(mesh: THREE.Mesh): string | null {
    const m = mesh.material as THREE.MeshPhongMaterial;
    const x = mesh as THREE.SkinnedMesh & THREE.InstancedMesh;
    if (
      !m?.isMeshPhongMaterial ||
      !m.visible ||
      m.transparent ||
      m.opacity !== 1 ||
      !m.depthWrite ||
      !m.depthTest ||
      !m.colorWrite ||
      m.alphaTest ||
      m.alphaHash ||
      m.alphaToCoverage ||
      m.premultipliedAlpha ||
      m.wireframe ||
      m.vertexColors ||
      m.blending !== THREE.NormalBlending ||
      m.polygonOffset ||
      m.stencilWrite ||
      m.clippingPlanes?.length ||
      m.normalMap ||
      m.displacementMap ||
      m.alphaMap ||
      m.emissiveMap ||
      m.specularMap ||
      m.lightMap ||
      m.aoMap ||
      x.isSkinnedMesh ||
      x.isInstancedMesh ||
      (mesh as THREE.BatchedMesh).isBatchedMesh ||
      mesh.morphTargetInfluences ||
      mesh.geometry.attributes.tangent ||
      mesh.geometry.attributes.color ||
      m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||
      mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
      mesh.onAfterRender !== THREE.Object3D.prototype.onAfterRender
    )
      return null;
    if (mesh.matrixWorld.determinant() <= 1e-12) return null;
    // Include every supported non-instance shading parameter. Colors/emissive
    // are streamed per instance, so independent heat and flashes stay independent.
    const values = this.signature;
    let i = 0;
    for (const field of MATERIAL_FIELDS) values[i++] = m[field];
    values[i++] = m.envMapRotation.x;
    values[i++] = m.envMapRotation.y;
    values[i++] = m.envMapRotation.z;
    values[i++] = m.envMapRotation.order;
    values[i++] = m.specular.r;
    values[i++] = m.specular.g;
    values[i++] = m.specular.b;
    let cached = this.materialKeys.get(m);
    let changed = !cached;
    if (cached)
      for (let j = 0; j < values.length; j++)
        if (values[j] !== cached.values[j]) {
          changed = true;
          break;
        }
    if (changed) {
      const signature = values
        .map((value) => ((value as THREE.Texture)?.isTexture ? (value as THREE.Texture).id : value))
        .join("|");
      let key = this.signatures.get(signature);
      if (key === undefined) {
        key = this.signatures.size;
        this.signatures.set(signature, key);
      }
      cached = { values: values.slice(), key };
      this.materialKeys.set(m, cached);
    }
    return `${mesh.geometry.id}|${mesh.layers.mask}|${mesh.renderOrder}|${cached!.key}`;
  }

  private allocate(batch: Batch, first: PhongMesh, count: number) {
    this.release(batch);
    const capacity = Math.max(16, 2 ** Math.ceil(Math.log2(count)));
    const geometry = first.geometry.clone();
    const material = first.material.clone();
    material.color.setRGB(1, 1, 1);
    material.emissive.setRGB(0, 0, 0);
    material.emissiveIntensity = 1;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 instanceEmissive; varying vec3 vInstanceEmissive; attribute mat3 instanceNormal;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvInstanceEmissive = instanceEmissive;",
        )
        // Three's default instanced normal shortcut cannot handle the shear
        // produced by rotating joints below a non-uniformly scaled torso.
        // Use the same inverse-transpose as the original individual mesh.
        .replace(
          "#include <defaultnormal_vertex>",
          `
          vec3 transformedNormal = normalMatrix * instanceNormal * objectNormal;
          #ifdef FLIP_SIDED
          transformedNormal = -transformedNormal;
          #endif
        `,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vInstanceEmissive;")
        .replace(
          "vec3 totalEmissiveRadiance = emissive;",
          "vec3 totalEmissiveRadiance = vInstanceEmissive;",
        );
    };
    material.customProgramCacheKey = () => "sever-opaque-instance-v2";
    const emissive = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geometry.setAttribute("instanceEmissive", emissive);
    const normals = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 9), 9).setUsage(
      THREE.DynamicDrawUsage,
    );
    geometry.setAttribute("instanceNormal", normals);
    const proxy = new THREE.InstancedMesh(geometry, material, capacity);
    proxy.name = "opaque-render-batch";
    proxy.userData.opaqueRenderBatch = true;
    proxy.layers.mask = first.layers.mask;
    proxy.renderOrder = first.renderOrder;
    proxy.frustumCulled = false; // Sources are culled individually before packing.
    proxy.matrixAutoUpdate = false;
    proxy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    proxy.setColorAt(0, material.color);
    proxy.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(proxy);
    proxy.updateMatrixWorld(true);
    batch.proxy = proxy;
    batch.capacity = capacity;
    batch.material = material;
    batch.emissive = emissive;
    batch.normals = normals;
  }

  begin(camera: THREE.Camera, pack = true) {
    if (!this.enabled || this.active) return;
    this.active = true;
    this.camera = camera;
    this.sceneAuto = this.scene.matrixWorldAutoUpdate;
    this.cameraAuto = camera.matrixWorldAutoUpdate;
    try {
      this.scene.updateMatrixWorld();
      if (!camera.parent) camera.updateMatrixWorld();
      // Composer passes only hide/tag nodes; they do not change any transform.
      this.scene.matrixWorldAutoUpdate = false;
      camera.matrixWorldAutoUpdate = false;
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.projection);
      for (const b of this.batches.values()) {
        b.sources.length = 0;
        b.seen = false;
        if (b.proxy) b.proxy.visible = false;
      }
      this.sourceCount = this.batchCount = 0;
      // Sparse scenes gain less from batching than packing costs. Keep the
      // once-per-composer matrix update, but use the original draws. Cached
      // buffers stay dormant until reused/pruned on the next populated frame.
      // Source arrays above are cleared so removed gameplay objects are not held.
      if (!pack) return;
      this.scene.traverseVisible((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || mesh.userData.opaqueRenderBatch || !mesh.layers.test(camera.layers))
          return;
        const key = this.key(mesh);
        if (key === null) return;
        let b = this.batches.get(key);
        if (!b) {
          b = {
            sources: [],
            proxy: null,
            capacity: 0,
            material: null,
            emissive: null,
            normals: null,
            seen: false,
          };
          this.batches.set(key, b);
        }
        b.seen = true;
        if (mesh.frustumCulled && !this.frustum.intersectsObject(mesh)) return;
        b.sources.push(mesh as PhongMesh);
      });
      for (const [key, b] of this.batches) {
        const n = b.sources.length;
        if (n < 2) {
          if (!b.seen) {
            this.release(b);
            this.batches.delete(key);
          }
          continue;
        }
        if (n > b.capacity) this.allocate(b, b.sources[0], n);
        const proxy = b.proxy!;
        proxy.count = n;
        proxy.visible = true;
        for (let i = 0; i < n; i++) {
          const s = b.sources[i],
            m = s.material;
          proxy.setMatrixAt(i, s.matrixWorld);
          proxy.setColorAt(i, m.color);
          this.normal.getNormalMatrix(s.matrixWorld).toArray(b.normals!.array, i * 9);
          this.emissiveColor
            .copy(m.emissive)
            .multiplyScalar(m.emissiveIntensity)
            .toArray(b.emissive!.array, i * 3);
          this.hidden.push(s);
          this.masks.push(s.layers.mask);
          s.layers.mask = 0;
        }
        proxy.instanceMatrix.needsUpdate = true;
        proxy.instanceColor!.needsUpdate = true;
        b.emissive!.needsUpdate = true;
        b.normals!.needsUpdate = true;
        this.sourceCount += n;
        this.batchCount++;
      }
    } catch (error) {
      this.end();
      throw error;
    }
  }

  end() {
    if (!this.active) return;
    for (let i = 0; i < this.hidden.length; i++) this.hidden[i].layers.mask = this.masks[i];
    this.hidden.length = this.masks.length = 0;
    for (const b of this.batches.values()) if (b.proxy) b.proxy.visible = false;
    this.scene.matrixWorldAutoUpdate = this.sceneAuto;
    if (this.camera) this.camera.matrixWorldAutoUpdate = this.cameraAuto;
    this.camera = null;
    this.active = false;
  }

  private release(b: Batch) {
    if (b.proxy) {
      b.proxy.removeFromParent();
      b.proxy.dispose();
      b.proxy.geometry.dispose();
      b.material!.dispose();
    }
    b.proxy = null;
    b.material = null;
    b.emissive = null;
    b.normals = null;
    b.capacity = 0;
  }
  dispose() {
    this.end();
    for (const b of this.batches.values()) this.release(b);
    this.batches.clear();
    this.signatures.clear();
    this.materialKeys = new WeakMap();
  }
}
