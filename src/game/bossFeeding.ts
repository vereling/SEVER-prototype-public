import { Vector3, type Group, type Object3D } from "three";

export interface BossFood { root: Group; marker?: Object3D; enemyFood?: boolean; carrier?: number; consumeGlow?: number; vx: number; vz: number }
export interface Carrier { id: number; x: number; y: number; z: number; yaw: number; ready: boolean; grip?: Vector3 }
type Claim = { food: BossFood; held: boolean; deposit: number; stalled: number; distance: number; wind: number; hopped: boolean; hopUsed: boolean };
type Flight = { food: BossFood; age: number; time: number; gravity: number; x: number; y: number; z: number; vx: number; vy: number; vz: number };
export const TOSS = { range: 8, wind: 0.34, gravity: 26, follow: .28 };
/** +Z forward, -Y arm bones: negative shoulder X sends the hand forward. */
export function tossPose(u: number) {
  const k = Math.max(0, Math.min(1, u));
  const cock = Math.min(1,k/.45), whip = Math.max(0,(k-.45)/.55), back=cock*(1-whip);
  return {arm:-.65+2.1*back-whip,fore:-.75-.60*back+.60*whip,
    torso:.08-.40*back+.35*whip,forward:.55+whip*1.45-back*.95,
    up:1.15+back*1.7+whip*.45,hop:Math.sin(whip*Math.PI)*.42};
}
/** One owner per food item; released projectiles remain ordinary interceptable loot. */
export class BossFeeding {
  claims=new Map<number,Claim>();
  ignored=new Set<BossFood>();
  goals=new Map<number,Vector3>();
  flights: Flight[]=[];
  recovery=new Map<number,number>();
  private airborne=new Set<BossFood>();
  pending=0;
  isAirborne(food:BossFood){return this.airborne.has(food);}
  assigned(id:number){return this.claims.has(id);}
  reset() {
    for(const id of this.claims.keys())this.interrupt(id);
    for(const flight of this.flights)if(flight.food.root.parent)this.dropFlight(flight);
    this.flights=[];this.airborne.clear();this.ignored.clear();this.goals.clear();this.recovery.clear();this.pending=0;
  }
  cancel(food:BossFood) {
    for(const [id,c] of this.claims)if(c.food===food)this.interrupt(id);
    this.flights=this.flights.filter(f=>f.food!==food);this.airborne.delete(food);
    delete food.consumeGlow;delete food.carrier;
  }
  interrupt(id:number) {
    const claim=this.claims.get(id);if(!claim)return;
    if(claim.held&&claim.food.root.parent){claim.food.root.position.y=0;claim.food.root.scale.setScalar(1);if(claim.food.marker)claim.food.marker.visible=true;}
    delete claim.food.consumeGlow;delete claim.food.carrier;this.claims.delete(id);this.goals.delete(id);
  }
  private dropFlight(flight:Flight) {
    const food=flight.food;food.root.position.y=0;food.root.scale.setScalar(1);if(food.marker)food.marker.visible=true;food.vx=food.vz=0;
    delete food.consumeGlow;delete food.carrier;this.airborne.delete(food);
  }
  tick(dt:number,agents:Carrier[],food:BossFood[],mouth:Vector3,deposit:(food:BossFood)=>void,opening=mouth) {
    this.goals.clear();
    for(const [id,age] of this.recovery){const next=age+dt;if(next>=TOSS.follow||!agents.some(a=>a.id===id&&a.ready))this.recovery.delete(id);else this.recovery.set(id,next);}
    // Grafting, scrapping, expiry and scene removal all cancel the same flight.
    for(const flight of [...this.flights])if(!food.includes(flight.food)||!flight.food.root.parent)this.cancel(flight.food);
    const available=food.filter(f=>f.enemyFood&&f.root.parent&&!this.ignored.has(f)&&!this.airborne.has(f));
    for(const [id,c] of this.claims)if(!agents.some(a=>a.id===id&&a.ready)||!available.includes(c.food))this.interrupt(id);
    for(const a of agents) {
      if(!a.ready||this.recovery.has(a.id))continue;
      let claim=this.claims.get(a.id);
      if(!claim){
        const reserved=new Set([...this.claims.values()].map(c=>c.food));
        const nearest=available.filter(f=>!reserved.has(f)&&!this.airborne.has(f)).sort((l,r)=>Math.hypot(l.root.position.x-a.x,l.root.position.z-a.z)-Math.hypot(r.root.position.x-a.x,r.root.position.z-a.z))[0];
        if(!nearest)continue;
        claim={food:nearest,held:false,deposit:0,stalled:0,distance:Infinity,wind:0,hopped:false,hopUsed:false};this.claims.set(a.id,claim);
      }
      const target=claim.held?mouth:claim.food.root.position;
      const distance=Math.hypot(target.x-a.x,target.z-a.z);
      // Exactly one progress sample per tick. A stationary held item gets six seconds, not three.
      claim.stalled=distance<claim.distance-.001?0:claim.stalled+dt;claim.distance=distance;
      if(claim.stalled>6){this.ignored.add(claim.food);this.interrupt(a.id);continue;}
      if(!claim.held&&distance<1.6){claim.held=true;claim.food.carrier=a.id;if(claim.food.marker)claim.food.marker.visible=false;claim.distance=Infinity;claim.stalled=0;claim.wind=0;}
      if(!claim.held){this.goals.set(a.id,target.clone().setY(0));continue;}
      const mouthDistance=Math.hypot(mouth.x-a.x,mouth.z-a.z);
      if(a.grip)claim.food.root.position.copy(a.grip);
      else {const pose=tossPose(claim.wind/TOSS.wind);claim.food.root.position.set(a.x+Math.sin(a.yaw)*pose.forward,a.y+pose.up,a.z+Math.cos(a.yaw)*pose.forward);}
      claim.food.root.rotation.y=a.yaw;claim.food.vx=claim.food.vz=0;claim.food.root.scale.setScalar(1);
      if(mouthDistance>TOSS.range){claim.wind=0;claim.food.consumeGlow=0;this.goals.set(a.id,mouth.clone().setY(0));continue;}
      this.goals.set(a.id,new Vector3(a.x,0,a.z));
      const aim=Math.atan2(opening.x-a.x,opening.z-a.z);
      if(Math.cos(aim-a.yaw)<.985){claim.wind=0;continue;}
      claim.wind+=dt;claim.food.consumeGlow=Math.min(.35,claim.wind/TOSS.wind*.35);
      if(claim.wind>=TOSS.wind*.45)claim.hopped=true;
      if(claim.wind<TOSS.wind)continue;
      const start=claim.food.root.position.clone(),dx=opening.x-start.x,dy=opening.y-start.y,dz=opening.z-start.z;
      const time=Math.min(.55,Math.max(.28,Math.hypot(dx,dz)/16)),g=TOSS.gravity;
      this.airborne.add(claim.food);
      this.flights.push({food:claim.food,age:0,time,gravity:g,x:start.x,y:start.y,z:start.z,vx:dx/time,vy:(dy+.5*g*time*time)/time,vz:dz/time});
      delete claim.food.carrier;if(claim.food.marker)claim.food.marker.visible=true;this.claims.delete(a.id);this.goals.delete(a.id);this.recovery.set(a.id,0);
    }
    for(let i=this.flights.length-1;i>=0;i--){
      const flight=this.flights[i],cargo=flight.food;
      if(!food.includes(cargo)||!cargo.root.parent){this.cancel(cargo);continue;}
      flight.age+=dt;const t=Math.min(flight.age,flight.time),u=t/flight.time;
      cargo.root.position.set(flight.x+flight.vx*t,flight.y+flight.vy*t-.5*flight.gravity*t*t,flight.z+flight.vz*t);
      cargo.root.rotation.x+=9*dt;cargo.root.rotation.z+=6*dt;cargo.consumeGlow=Math.min(1,.35+u*.65);
      cargo.root.scale.setScalar(u>.82?Math.max(0,1-(u-.82)/.18):1);
      if(flight.age+1e-4<flight.time)continue;
      cargo.root.position.copy(opening);cargo.root.scale.setScalar(0);cargo.consumeGlow=1;
      this.flights.splice(i,1);this.airborne.delete(cargo);delete cargo.carrier;deposit(cargo);
    }
    this.pending=food.filter(f=>f.enemyFood&&f.root.parent&&!this.ignored.has(f)&&!this.airborne.has(f)).length+this.flights.length;
  }
}
