import type Rapier from "@dimforge/rapier3d-compat";
import type { Collider, ColliderDesc, RigidBody, World, EventQueue } from "@dimforge/rapier3d-compat";
import { Matrix4, Vector3, type Group, type Mesh } from "three";
import { FLOOR_PART_CAP } from "./floorPartPhysics.ts";

type R = typeof Rapier;
export type RigidPart = {root:Group;limb:Group;slot:"arm"|"leg"|"torso"|"head";carrier?:number;vx:number;vz:number};
export type RigidMover = {id:number;alive:boolean;x:number;y:number;z:number;vx:number;vz:number;rig:{radius:number}};
type Cargo = {isAirborne(part: RigidPart): boolean};
type Terrain = {radius:number;obstacles:readonly {x:number;z:number;r:number}[]};
type PartBody = {body:RigidBody;shape:Collider;vx:number;vz:number;asleep:boolean;lastKick:number};
type Proxy = {body:RigidBody;shape:Collider;actor:RigidMover;epoch:number;x:number;y:number;z:number;bump:number;dx:number;dz:number};
const PART=1,TERRAIN=2,ROBOT=4, WALLS=28, MAX_SPEED=5.4, GRATE=.035;
const mask=(own:number, other:number)=>(own<<16)|other;
const MASS={arm:6,leg:8,torso:14,head:4};

/** Conservative convex hull of the visible mesh bounds in pickup-local space.
 * Computed once, not during collision or render; exhaust does not collide. */
function hullPoints(part:RigidPart) {
  part.root.updateWorldMatrix(true,true);
  const inverse=new Matrix4().copy(part.root.matrixWorld).invert(), matrix=new Matrix4(), v=new Vector3(), points:number[]=[];
  part.limb.traverseVisible(obj=>{
    const m=obj as Mesh;
    if(!m.isMesh||typeof m.userData.baseY==="number")return;
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    const box=m.geometry.boundingBox;if(!box||box.isEmpty())return;
    matrix.multiplyMatrices(inverse,m.matrixWorld);
    for(let i=0;i<8;i++){
      v.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).applyMatrix4(matrix);
      points.push(v.x,v.y,v.z);
    }
  });
  return new Float32Array(points);
}

/** A bounded 60 Hz world for loot. Rapier owns contacts, torque and sleeping;
 * kinematic robot proxies exchange load without replacing the combat motors. */
export class RigidFloorLoot {
  private readonly world:World;
  private readonly events:EventQueue;
  private readonly items=new Map<RigidPart,PartBody>();
  private readonly shapes=new Map<number,RigidPart>();
  private readonly proxies=new Map<number,Proxy>();
  private readonly proxyShapes=new Map<number,Proxy>();
  private readonly hulls=new WeakMap<RigidPart,Float32Array>();
  private epoch=0;
  constructor(private readonly r:R,terrain:Terrain){
    const world=this.world=new r.World({x:0,y:-23,z:0});
    this.events=new r.EventQueue(true);
    const add=(d:ColliderDesc)=>world.createCollider(d.setFriction(.82).setRestitution(.06).setCollisionGroups(mask(TERRAIN,PART)));
    add(r.ColliderDesc.cuboid(terrain.radius+2,.25,terrain.radius+2).setTranslation(0,GRATE-.25,0));
    for(const o of terrain.obstacles)add(r.ColliderDesc.cylinder(1.25,o.r).setTranslation(o.x,1.25,o.z));
    for(let i=0;i<WALLS;i++){
      const a=i*Math.PI*2/WALLS, rr=terrain.radius+.23;
      add(r.ColliderDesc.cuboid(.3,1.2,Math.tan(Math.PI/WALLS)*rr+.07)
        .setTranslation(rr*Math.cos(a),1.2,rr*Math.sin(a))
        .setRotation({x:0,y:-Math.sin(a*.5),z:0,w:Math.cos(a*.5)}));
    }
  }
  has(part:RigidPart){return this.items.has(part);}
  count(){return this.items.size;}
  isSleeping(part:RigidPart){return this.items.get(part)?.body.isSleeping()??false;}
  remove(part:RigidPart){
    const b=this.items.get(part);if(!b)return;
    this.shapes.delete(b.shape.handle);this.world.removeRigidBody(b.body);this.items.delete(part);
  }
  private removeProxy(id:number,p:Proxy){
    this.proxyShapes.delete(p.shape.handle);this.world.removeRigidBody(p.body);this.proxies.delete(id);
  }
  private register(part:RigidPart){
    let points=this.hulls.get(part);
    if(!points){points=hullPoints(part);this.hulls.set(part,points);}
    const desc=points.length>=12?this.r.ColliderDesc.convexHull(points):null;
    if(!desc)return;
    const p=part.root.position;
    const body=this.world.createRigidBody(this.r.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
      .setRotation(part.root.quaternion).setCcdEnabled(true).setLinearDamping(2.6).setAngularDamping(2.2).setCanSleep(true));
    const shape=this.world.createCollider(desc.setMass(MASS[part.slot]).setFriction(.84).setRestitution(.09)
      .setCollisionGroups(mask(PART,PART|TERRAIN|ROBOT)),body);
    if(part.vx||part.vz)body.setLinvel({x:part.vx,y:0,z:part.vz},true);
    this.items.set(part,{body,shape,vx:part.vx,vz:part.vz,asleep:false,lastKick:-99});this.shapes.set(shape.handle,part);
  }
  private syncProxy(u:RigidMover|undefined){
    if(!u?.alive||!u.rig)return;
    const {x,z}=u,y=u.y+.41;
    let p=this.proxies.get(u.id);
    if(!p){
      const body=this.world.createRigidBody(this.r.RigidBodyDesc.kinematicPositionBased().setTranslation(x,y,z));
      const shape=this.world.createCollider(this.r.ColliderDesc.cylinder(.34,Math.max(.18,u.rig.radius*.92))
        .setCollisionGroups(mask(ROBOT,PART)).setFriction(.38).setRestitution(.02)
        .setActiveEvents(this.r.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(9),body);
      p={body,shape,actor:u,epoch:this.epoch,x,y,z,bump:0,dx:0,dz:0};
      this.proxies.set(u.id,p);this.proxyShapes.set(shape.handle,p);
    }
    p.actor=u;p.epoch=this.epoch;p.bump=0;
    if((x-p.x)**2+(y-p.y)**2+(z-p.z)**2>2.25)p.body.setTranslation({x,y,z},true);
    if(x!==p.x||y!==p.y||z!==p.z)p.body.setNextKinematicTranslation({x,y,z});
    p.x=x;p.y=y;p.z=z;
  }
  step(dt:number,parts:readonly RigidPart[],player:RigidMover|undefined,enemies:readonly RigidMover[],cargo?:Cargo){
    this.epoch++;
    for(const [p] of this.items)if(!p.root.parent||p.carrier!==undefined||cargo?.isAirborne(p))this.remove(p);
    for(const p of parts){
      if(this.items.size>=FLOOR_PART_CAP)break;
      if(!this.items.has(p)&&p.root.parent&&p.carrier===undefined&&!cargo?.isAirborne(p)&&
        p.root.position.y===0&&p.root.rotation.x===0&&p.root.rotation.z===0)this.register(p);
    }
    if(!this.items.size){for(const [id,p] of this.proxies)this.removeProxy(id,p);return;}
    this.syncProxy(player);
    for(const e of enemies)this.syncProxy(e);
    for(const [id,p] of this.proxies)if(p.epoch!==this.epoch)this.removeProxy(id,p);
    for(const [p,b] of this.items){
      const dx=p.vx-b.vx,dz=p.vz-b.vz;
      if(Math.abs(dx)+Math.abs(dz)>.04){
        const v=b.body.linvel();
        b.body.setLinvel({x:v.x+dx,y:v.y+.12,z:v.z+dz},true);
        b.body.applyTorqueImpulse({x:dz*.48,y:0,z:-dx*.48},true);
      }
    }
    this.world.timestep=dt;this.world.step(this.events);
    this.events.drainContactForceEvents(event=>{
      const a=event.collider1(),b=event.collider2(),p=this.proxyShapes.get(a)??this.proxyShapes.get(b);
      if(!p)return;
      const item=this.shapes.get(a)??this.shapes.get(b);if(!item)return;
      const force=event.totalForce(),xy=Math.hypot(force.x,force.z);
      const bump=Math.min(.75,xy*dt*.095);
      if(xy<5||bump<=p.bump)return;
      const dx=p.actor.x-item.root.position.x,dz=p.actor.z-item.root.position.z,len=Math.hypot(dx,dz);
      if(len>1e-5){
        p.bump=bump;p.dx=dx/len;p.dz=dz/len;
        const approach=-(p.actor.vx*p.dx+p.actor.vz*p.dz);
        const entry=this.items.get(item), body=entry?.body;
        // The robot's upper boot edge clips the part above its center. Add
        // a bounded off-center moment to the contact; the solver determines
        // whether the part rocks, rolls, or tips against neighboring geometry.
        if(entry && body && approach>1.5 && this.epoch-entry.lastKick>=9){
          const spin=body.angvel();
          if(Math.hypot(spin.x,spin.z)<6){
            entry.lastKick=this.epoch;
            const kick=body.mass()*Math.min(1.25, approach*.23);
            body.applyImpulse({x:0,y:body.mass()*Math.min(3.3,approach*.58),z:0},true);
            body.applyTorqueImpulse({x:-p.dz*kick,y:0,z:p.dx*kick},true);
          }
        }
      }
    });
    for(const p of this.proxies.values())if(p.bump>0){
      p.actor.vx+=p.dx*p.bump;p.actor.vz+=p.dz*p.bump;
      p.actor.x+=p.dx*p.bump*.04;p.actor.z+=p.dz*p.bump*.04;
    }
    for(const [p,b] of this.items){
      const asleep=b.body.isSleeping();
      if(asleep&&b.asleep)continue;
      const at=b.body.translation(),q=b.body.rotation(),v=b.body.linvel(),speed=Math.hypot(v.x,v.z);
      if(speed>MAX_SPEED){v.x*=MAX_SPEED/speed;v.z*=MAX_SPEED/speed;b.body.setLinvel(v,true);}
      p.root.position.set(at.x,at.y,at.z);p.root.quaternion.set(q.x,q.y,q.z,q.w);
      p.vx=b.vx=asleep?0:v.x;p.vz=b.vz=asleep?0:v.z;b.asleep=asleep;
    }
  }
  dispose(){this.events.free();this.world.free();this.items.clear();this.shapes.clear();this.proxies.clear();this.proxyShapes.clear();}
}
let ready:Promise<R>|undefined;
export async function prepareRigidFloorLoot(terrain:Terrain){
  ready??=import("@dimforge/rapier3d-compat").then(async module=>{const r=module.default;await r.init();return r;});
  return new RigidFloorLoot(await ready,terrain);
}
