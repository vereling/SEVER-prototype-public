import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {gameModule} from "./game-test-support.mjs";
const {buildBossHead}=gameModule("bossHeadModel.ts");

test("R-pods are 75% size around the original mirrored mounts without opening seams",()=>{
  const head=new T.Group();
  const material=new T.MeshStandardMaterial();
  buildBossHead(head,{black:material,rubber:material,armor:material,plateSteel:material},(g,m,p,scale)=>{
    const part=new T.Mesh(g,m);part.position.set(...p);if(scale)part.scale.set(...scale);return part;
  });
  head.updateMatrixWorld(true);
  const bounds=m=>new T.Box3().setFromObject(m,true);
  const casting=head.children.find(m=>m.name.includes("cranial casting"));
  const b=bounds(casting);
  assert.ok(Math.abs(b.min.x+b.max.x)<1e-7);
  for(const stem of ["industrial R-pod socket","wide flat R-pod bezel","flat recessed R-pod disc","R-pod service inset"]){
    const [l,r]=head.children.filter(m=>m.name.includes(stem)).map(bounds);
    assert.ok(Math.abs(l.min.x+r.max.x)<1e-6 && Math.abs(l.max.x+r.min.x)<1e-6);
    assert.ok(Math.abs(l.min.y-r.min.y)<1e-6 && Math.abs(l.max.z-r.max.z)<1e-6);
  }
  const [seat,bezel,disc,inset]=head.children.slice(-4).map(bounds);
  assert.ok(seat.min.x<b.max.x && seat.max.x>bezel.min.x,"the elongated socket never leaves a floating pod");
  assert.ok(disc.min.x<=bezel.max.x+.001 && inset.min.x<=disc.max.x+.001,"outer cap stack remains continuous");
  assert.ok(Math.abs(inset.max.x-(1.08+.75*(1.742-1.08)))<1e-6,"exactly 75% of the 195d lateral reach from the stock mount");
  assert.ok(Math.abs(bezel.getSize(new T.Vector3()).y-1.532*.75)<1e-6,"bezel silhouette scales in height as well");
  assert.ok(Math.abs(disc.getSize(new T.Vector3()).z-1.312*.75)<1e-6,"outer face scales in depth as well");
  for(const m of head.children.filter(m=>m.name.includes("R-pod"))){
    assert.deepEqual(m.scale.toArray(),[.75,.75,.75]);
  }
  assert.deepEqual(casting.scale.toArray(),[1,1,1],"no skull scaling");
  for(const m of head.children)m.geometry.dispose();
  material.dispose();
});
