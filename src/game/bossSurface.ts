import * as T from "three";

/** Static triangle grid in each mesh's own space. Pose changes only update the
 * inverse matrix; there are no extra meshes, render passes or dependencies. */
class MeshSurface {
  private cells=new Map<number,number[]>();
  private bounds:T.Box3;
  private size=new T.Vector3();
  private ray=new T.Ray();
  private a=new T.Vector3();private b=new T.Vector3();private c=new T.Vector3();private hit=new T.Vector3();
  private seen=new Set<number>();
  private geometry:T.BufferGeometry;
  constructor(geometry:T.BufferGeometry){
    this.geometry=geometry;
    geometry.computeBoundingBox();this.bounds=geometry.boundingBox!.clone();this.bounds.getSize(this.size);
    const p=geometry.attributes.position,index=geometry.index,count=index?index.count:p.count;
    for(let face=0;face<count;face+=3){
      this.vertex(face,this.a);this.vertex(face+1,this.b);this.vertex(face+2,this.c);
      const lo=this.a.clone().min(this.b).min(this.c),hi=this.a.clone().max(this.b).max(this.c);
      const x0=this.cell(lo.x,0),x1=this.cell(hi.x,0),y0=this.cell(lo.y,1),y1=this.cell(hi.y,1),z0=this.cell(lo.z,2),z1=this.cell(hi.z,2);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
        const key=x+12*y+144*z,values=this.cells.get(key)??[];values.push(face);this.cells.set(key,values);
      }
    }
  }
  private vertex(index:number,out:T.Vector3){const p=this.geometry.attributes.position,i=this.geometry.index?.getX(index)??index;return out.fromBufferAttribute(p,i);}
  private cell(value:number,axis:number){return T.MathUtils.clamp(Math.floor((value-this.bounds.min.getComponent(axis))/Math.max(.0001,this.size.getComponent(axis))*12),0,11);}
  trace(from:T.Vector3,to:T.Vector3){
    const length=from.distanceTo(to);if(length<.00001)return null;
    this.ray.origin.copy(from);this.ray.direction.copy(to).sub(from).multiplyScalar(1/length);
    const span=new T.Box3().setFromPoints([from,to]);if(!span.intersectsBox(this.bounds))return null;
    this.seen.clear();
    for(let x=this.cell(span.min.x,0);x<=this.cell(span.max.x,0);x++)for(let y=this.cell(span.min.y,1);y<=this.cell(span.max.y,1);y++)for(let z=this.cell(span.min.z,2);z<=this.cell(span.max.z,2);z++){
      for(const face of this.cells.get(x+12*y+144*z)??[]){
        if(this.seen.has(face))continue;this.seen.add(face);
        this.vertex(face,this.a);this.vertex(face+1,this.b);this.vertex(face+2,this.c);
        if(this.ray.intersectTriangle(this.a,this.b,this.c,false,this.hit)&&this.hit.distanceTo(from)<=length+.00001)return this.hit.clone();
      }
    }
    return null;
  }
}

type Sample={mesh:T.Mesh;local:T.Vector3;previous:T.Vector3};
export class BossSurfaceContact {
  private targets:T.Mesh[]=[];
  private surfaces=new Map<T.BufferGeometry,MeshSurface>();
  private samples:Sample[]=[];
  private weapon:T.Object3D|null=null;
  constructor(root:T.Object3D,arms:T.Object3D[]){
    root.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      for(let parent:T.Object3D|null=o;parent;parent=parent.parent)if(arms.includes(parent))return;
      const materials=Array.isArray(o.material)?o.material:[o.material];
      if(materials.every(m=>m.depthWrite))this.targets.push(o);
    });
    this.targets.sort((a,b)=>a.geometry.attributes.position.count-b.geometry.attributes.position.count);
  }
  reset(){this.weapon=null;this.samples=[];}
  private visible(mesh:T.Object3D){for(let o:T.Object3D|null=mesh;o;o=o.parent)if(!o.visible)return false;return true;}
  private sampleWeapon(weapon:T.Object3D){
    this.weapon=weapon;this.samples=[];
    const directions=[new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,-1,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)];
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])directions.push(new T.Vector3(x,y,z));
    weapon.traverse(o=>{
      if(!(o instanceof T.Mesh)||o.userData.noBossCollision)return;
      const p=o.geometry.attributes.position,vertex=new T.Vector3(),chosen=new Set<number>();
      for(const direction of directions){let best=-Infinity,id=0;for(let n=0;n<p.count;n++){vertex.fromBufferAttribute(p,n);const dot=vertex.dot(direction);if(dot>best){best=dot;id=n;}}chosen.add(id);}
      for(const id of chosen){const local=new T.Vector3().fromBufferAttribute(p,id);this.samples.push({mesh:o,local,previous:local.clone().applyMatrix4(o.matrixWorld)});}
    });
  }
  /** Sweeps real surface points between fixed poses, plus the filled bone axes.
   * A body triangle must be crossed; aim/proximity never awards damage. */
  advance(weapon:T.Object3D|null,active:boolean,bones:T.Vector3[]){
    if(!weapon){this.reset();return null;}
    if(this.weapon!==weapon)this.sampleWeapon(weapon);
    if(!active){for(const s of this.samples)s.previous.copy(s.local).applyMatrix4(s.mesh.matrixWorld);return null;}
    const segments=this.samples.map(s=>[s.previous.clone(),s.local.clone().applyMatrix4(s.mesh.matrixWorld)]);
    for(let i=1;i<bones.length;i++)segments.push([bones[i-1],bones[i]]);
    const sweep=new T.Box3();for(const [a,b] of segments)sweep.expandByPoint(a).expandByPoint(b);
    let contact:T.Vector3|null=null;
    for(const mesh of this.targets){
      if(!this.visible(mesh))continue;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();const box=mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);if(!box.intersectsBox(sweep))continue;
      let surface=this.surfaces.get(mesh.geometry);if(!surface){surface=new MeshSurface(mesh.geometry);this.surfaces.set(mesh.geometry,surface);}
      const inverse=mesh.matrixWorld.clone().invert();
      for(const [a,b] of segments){const hit=surface.trace(a.clone().applyMatrix4(inverse),b.clone().applyMatrix4(inverse));if(hit){contact=hit.applyMatrix4(mesh.matrixWorld);break;}}
      if(contact)break;
    }
    for(const s of this.samples)s.previous.copy(s.local).applyMatrix4(s.mesh.matrixWorld);
    return contact;
  }
}
