import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";

const { bossHull, titanChestPlate } = gameModule("bossHull.ts");
const { Mastermind } = gameModule("mastermind.ts");
const { buildBossArm } = gameModule("bossArmModel.ts");

test("machined shell is closed with outward-facing planes and beveled corners", () => {
  const geometry = bossHull([[0, 1, .5, .75], [.2, 1.2, .7, .75], [2, .6, .35, .45]]);
  geometry.computeBoundingBox();
  assert.ok(Math.abs(geometry.boundingBox.max.x - 1.2) < 1e-6);
  assert.ok(Math.abs(geometry.boundingBox.min.z + .75) < 1e-6);
  assert.equal(geometry.boundingBox.min.y, 0);
  assert.equal(geometry.boundingBox.max.y, 2);
  assert.equal(geometry.attributes.normal.count, 48 * 3);
  const mesh = new T.Mesh(geometry);
  const face = new T.Raycaster(new T.Vector3(0, 1, 3), new T.Vector3(0, 0, -1)).intersectObject(mesh)[0];
  assert.ok(face.face.normal.z > .95, "broad front plane has an outward normal");
  const top = new T.Raycaster(new T.Vector3(0, 3, 0), new T.Vector3(0, -1, 0)).intersectObject(mesh)[0];
  const bottom = new T.Raycaster(new T.Vector3(0, -1, 0), new T.Vector3(0, 1, 0)).intersectObject(mesh)[0];
  assert.ok(top.face.normal.y > .99 && bottom.face.normal.y < -.99, "both end faces close outward");
  geometry.dispose();
});

test("existing rig joints and furnace anchor remain fixed; shins and ankles are articulated", () => {
  const boss = new Mastermind(new T.Scene());
  try {
    assert.deepEqual(boss.head.position.toArray(), [0, 6.3, .45]);
    assert.deepEqual(boss.furnace.position.toArray(), [0, 2.4, 1.20]);
    assert.deepEqual(boss.furnace.geometry.parameters.width, 2.45);
    for (const [i, sign] of [-1, 1].entries()) {
      assert.deepEqual(boss.upperArms[i].position.toArray(), [sign * 2.85, 2.83, 0]);
      assert.equal(boss.forearms[i].position.y, -3.5);
      assert.equal(boss.fists[i].position.y, -3);
      assert.deepEqual(boss.eyes[i].position.toArray(), [sign * .66, .16, .70]);
      assert.equal(boss.knees[i].parent, boss.hips[i]);
      assert.deepEqual(boss.hips[i].position.toArray(), [sign * 1.07, 4.45, -.04]);
      const kneeAtRest=boss.knees[i].position.clone().add(boss.hips[i].position);
      assert.ok(kneeAtRest.distanceTo(new T.Vector3(sign * .98, 2.5, 0)) < 1e-9);
      assert.equal(boss.shins[i].parent,boss.knees[i]);
      assert.equal(boss.ankles[i].parent,boss.shins[i]);
      assert.equal(boss.ankles[i].position.y,-2.05);
      assert.ok(boss.ankles[i].children.some(mesh=>mesh.isMesh));
      assert.equal(boss.ankles[i].layers.mask,boss.body.layers.mask);
    }
  } finally { boss.dispose(); }
});

test("open furnace stays unobstructed across the aperture by torso planes", () => {
  const boss = new Mastermind(new T.Scene());
  try {
    boss.body.position.set(0,0,0);
    boss.body.quaternion.identity();
    boss.spine.quaternion.identity();
    boss.furnace.visible = true;
    boss.group.updateMatrixWorld(true);
    const descendants = boss.spine.children.filter(child => child.isMesh);
    for (const x of [-1.16, -.55, 0, .55, 1.16]) {
      for (const y of [2.03, 2.20, 2.40, 2.60, 2.77]) {
        const from = boss.spine.localToWorld(new T.Vector3(x, y, 4));
        const direction = boss.spine.localToWorld(new T.Vector3(x, y, 0)).sub(from).normalize();
        const ray = new T.Raycaster(from, direction);
        ray.layers.enable(1);
        assert.equal(ray.intersectObjects(descendants, false)[0]?.object, boss.furnace, `blocked at ${x},${y}`);
      }
    }
  } finally { boss.dispose(); }
});

test("Titan reference chest is stronger above and still has the same narrow lower arch", () => {
  const geometry=titanChestPlate();
  try {
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox;
    assert.ok(bounds.max.x>2.04 && bounds.max.x<2.14);
    const pos=geometry.attributes.position;
    let lowWidth=0;
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<2.4)lowWidth=Math.max(lowWidth,Math.abs(pos.getX(i)));
    assert.ok(lowWidth>1.8 && lowWidth<1.96);
    assert.ok(bounds.max.z<1.1);
    const mesh=new T.Mesh(geometry);
    const ray=(x,y)=>new T.Raycaster(new T.Vector3(x,y,2),new T.Vector3(0,0,-1)).intersectObject(mesh).length;
    assert.equal(ray(0,1.51),0,"do not fill the bottom arch");
    assert.equal(ray(.44,1.51),0,"keep negative space on each side of the abdomen");
    assert.ok(ray(1.10,1.51)>0,"armored arch flanks remain present");
    assert.ok(ray(0,2.38)>0,"retain full upper front plane");
  } finally {geometry.dispose();}
});


test("larger shoulders and sleeves are upper-hull only; working pivots and contact palm are unchanged",()=>{
 const m=new T.MeshStandardMaterial();
 for(const out of [-1,1]){
  const {upper,fore,hand}=buildBossArm(out,m,m,g=>g);
  const width=(mesh)=>{
   mesh.geometry.computeBoundingBox();
   return mesh.geometry.boundingBox.max.x-mesh.geometry.boundingBox.min.x;
  };
  assert.ok(width(upper.getObjectByName("Independent short shoulder cap"))>1.55);
  assert.ok(width(upper.getObjectByName("Separate upper arm sleeve"))>1.3);
  assert.equal(fore.position.y,-3.5);
  assert.equal(hand.position.y,-3);
  const palm=hand.getObjectByName("Broad beveled palm");
  palm.geometry.computeBoundingBox();
  assert.ok(Math.abs(palm.position.z+palm.geometry.boundingBox.max.z-.735)<1e-6);
  upper.traverse(o=>o.geometry?.dispose());
 }
 m.dispose();
});
