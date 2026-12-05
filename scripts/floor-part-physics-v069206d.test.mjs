import assert from "node:assert/strict";
import test from "node:test";
import { performance } from "node:perf_hooks";
import { gameModule } from "./game-test-support.mjs";
const {FloorPartPhysics,FLOOR_PART_CAP,floorDrag} = gameModule("floorPartPhysics.ts");
const piece = (x,z,slot="arm") => ({root:{parent:{},position:{x,y:0,z}},slot,vx:0,vz:0});
const robot = (x,z,vx=8,vz=0) => ({alive:true,x,y:0,z,vx,vz,rig:{radius:.48}});

test("a grounded robot nudges nearby parts with bounded force, not far or carried parts",()=>{
  const sim=new FloorPartPhysics();
  const touch=piece(.85,.12), far=piece(9,4), carried=piece(.7,.1), tossed=piece(.7,-.1);
  carried.carrier=6;
  const mover=robot(0,0,25);
  sim.step([touch,far,carried,tossed],mover,[],{isAirborne:p=>p===tossed});
  assert.ok(mover.vx<25 && mover.x<0,"the part pushes back against the robot");
  assert.ok(touch.root.position.x>.85,"the part and robot separate");
  assert.ok(touch.vx>1 && Math.hypot(touch.vx,touch.vz)<=2.800001);
  assert.ok(Math.abs(touch.turn)>0);
  assert.deepEqual([far.vx,carried.vx,tossed.vx],[0,0,0]);
  touch.vx=touch.vz=0;
  sim.step([touch],{...robot(0,0),y:1},[]);
  assert.equal(touch.vx,0,"jumping past does not push floor loot");
});

test("a shove transfers between neighboring pieces and friction kills their motion",()=>{
  const sim=new FloorPartPhysics(), a=piece(1,0), b=piece(1.65,0), c=piece(-9,0);
  a.vx=2.8;
  sim.step([a,b,c],undefined,[]);
  assert.ok(a.vx<2.8 && a.vx>0);
  assert.ok(b.vx>0 && b.vx<a.vx+.2);
  assert.equal(c.vx,0);
  assert.ok(a.root.position.x<1 && b.root.position.x>1.65);
  let distance=0;
  const dt=1/60;
  for(let i=0;i<60;i++){
    a.vx*=floorDrag(dt);
    distance+=a.vx*dt;
  }
  assert.ok(distance<.25 && a.vx<.065);
});

test("sleeping piles do no pair checks; 20 parts and 10 robots use local buckets",t=>{
  const sim=new FloorPartPhysics();
  const parts=Array.from({length:FLOOR_PART_CAP},(_,i)=>piece((i%5-2)*4.2,(Math.floor(i/5)-1.5)*4.2));
  sim.step(parts,undefined,[]);
  assert.equal(sim.checks,0);
  const enemies=parts.slice(0,10).map(p=>robot(p.root.position.x-.87,p.root.position.z));
  let maxChecks=0, n=0;
  const start=performance.now();
  for(let i=0;i<12000;i++){
    for(let j=0;j<10;j++){const at=parts[j].root.position;Object.assign(enemies[j],{x:at.x-.87,z:at.z,vx:8,vz:0});}
    sim.step(parts,undefined,enemies);
    maxChecks=Math.max(maxChecks,sim.checks);
    n+=sim.checks;
  }
  const elapsed=performance.now()-start;
  assert.ok(maxChecks<90,`local query checks: ${maxChecks}`);
  assert.ok(parts.slice(0,10).every(p=>p.vx>0));
  assert.ok(parts.slice(10).every(p=>p.vx===0));
  t.diagnostic(`20 parts, 10 movers, 12,000 fixed steps: ${elapsed.toFixed(1)} ms total; ${maxChecks} max local checks; ${(n/12000).toFixed(1)} mean checks`);
});

test("dense 20-part pile settles and remains bounded with ten nearby robots",t=>{
  const sim=new FloorPartPhysics();
  const parts=Array.from({length:FLOOR_PART_CAP},(_,i)=>piece(.65*(i%5),.65*Math.floor(i/5)));
  const enemies=Array.from({length:10},(_,i)=>robot(-.8+.9*(i%5),.65*Math.floor(i/5),8,1));
  let maxSpeed=0, peak=0;
  const start=performance.now();
  for(let n=0;n<6000;n++){
    for(let j=0;j<10;j++)Object.assign(enemies[j],{x:-.8+.9*(j%5),z:.65*Math.floor(j/5),vx:8,vz:1});
    sim.step(parts,undefined,enemies);
    peak=Math.max(peak,sim.checks);
    for(const p of parts){
      maxSpeed=Math.max(maxSpeed,Math.hypot(p.vx,p.vz));
      p.vx*=floorDrag(1/60);p.vz*=floorDrag(1/60);
      p.root.position.x+=p.vx/60;p.root.position.z+=p.vz/60;
    }
    if(n%60===59)for(let i=0;i<parts.length;i++){
      parts[i].root.position.x=.65*(i%5);
      parts[i].root.position.z=.65*Math.floor(i/5);
    }
  }
  const elapsed=performance.now()-start;
  assert.ok(maxSpeed>1 && maxSpeed<=2.800001);
  for(let n=0;n<90;n++)for(const p of parts){
    p.vx*=floorDrag(1/60); p.vz*=floorDrag(1/60);
  }
  sim.step(parts,undefined,[]);
  assert.equal(sim.checks,0);
  t.diagnostic(`dense pile, 6,000 steps with damping and motion: ${elapsed.toFixed(1)} ms total, ${peak} peak local candidates`);
});
