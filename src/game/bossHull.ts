import * as THREE from "three";

/**
 * Industrial shell with flat front/back faces, beveled plan-view corners, and machined
 * changes in thickness. A row is [height, half-width, front depth, rear depth].
 * All build coordinates are local to the authored articulation, not gameplay hitboxes.
 */
export type BossHullRow = readonly [height: number, halfWidth: number, front: number, rear: number];

export function bossHull(rows: readonly BossHullRow[], chamfer=.22) {
  const positions:number[]=[], uv:number[]=[], index:number[]=[];
  const append=(x:number,y:number,z:number,u:number,v:number)=>{positions.push(x,y,z);uv.push(u,v);};
  for(let j=0;j<rows.length;j++){
    const [y,w,f,b]=rows[j]!;
    const c=Math.min(w,f,b)*chamfer;
    const perimeter=[[-w+c,f],[w-c,f],[w,f-c],[w,-b+c],[w-c,-b],[-w+c,-b],[-w,-b+c],[-w,f-c]];
    for(let i=0;i<8;i++){
      const [x,z]=perimeter[i]!;
      append(x,y,z,i/8,j/(rows.length-1));
      if(j+1<rows.length){
        const a=j*8+i, b=j*8+(i+1)%8;
        index.push(a,b,a+8,b,b+8,a+8);
      }
    }
  }
  for(const top of [false,true]){
    const y=rows[top?rows.length-1:0]![0],start=top?(rows.length-1)*8:0,center=positions.length/3;
    append(0,y,0,.5,.5);
    for(let i=0;i<8;i++){
      const a=start+i,b=start+(i+1)%8;
      if(top)index.push(center,a,b);else index.push(center,b,a);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  // Deliberately leave machined face planes flat, softening their edges with the
  // authored chamfers and shallow two-row lips rather than rounded organic lofts.
  const flat=g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** The two rounded shoulder silhouettes belong to the arms, not to this slab.
 * The re-entrant lower contour is actual missing geometry (no painted arch);
 * a separate, narrower abdominal module passes into its negative space.
 */
const ARCH_CHEST_XY = [
  [-1.65, 3.56], [1.65, 3.56], [1.97, 3.31], [2.02, 2.94], [1.83, 2.37],
  [1.76, 1.68], [1.46, 1.34], [.91, 1.16], [.77, 1.31], [.63, 1.77],
  [.43, 1.97], [-.43, 1.97], [-.63, 1.77], [-.77, 1.31], [-.91, 1.16],
  [-1.46, 1.34], [-1.76, 1.68], [-1.83, 2.37], [-2.02, 2.94], [-1.97, 3.31],
] as const;

export function titanChestPlate() {
  const shape=new THREE.Shape();
  for(const [i,[x,y]] of ARCH_CHEST_XY.entries()) {
    if(i===0)shape.moveTo(x,y); else shape.lineTo(x,y);
  }
  shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{
    depth:.48, steps:1, bevelEnabled:true, bevelSize:.07, bevelThickness:.075, bevelSegments:2, curveSegments:1,
  });
  geo.translate(0,0,.38);
  // Keep the broad front surface planar. The separate upper collar bib
  // supplies the break in angle; warping triangulated caps creates false creases.
  return geo;
}
