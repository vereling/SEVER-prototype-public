import assert from "node:assert/strict";
import { test } from "node:test";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const input = {useDown:true,useSide:"left"};
const {VIEW_ARM_SOCKET,VIEW_LEG_SOCKET}=gameModule("types.ts");
const {canGraft}=gameModule("carry.ts");
const Probe=engineMethods(["tickPickups"],{input,VIEW_ARM_SOCKET,VIEW_LEG_SOCKET,canGraft});
function pickup(slot, x, source="delta") {
  const root={parent:{},position:{x,z:0},rotation:{y:0}};
  return {slot,root,limb:{parent:root},marker:{scale:{setScalar(){}}},source,
    vx:0,vz:0,born:0,heat:0,hp:1,max:1};
}
function fixture(missing, swaps, picks) {
  input.useDown=true;input.useSide=swaps;
  const p={x:0,z:0,alive:true,limbs:{leftLeg:{attached:missing!=="left"},
    rightLeg:{attached:missing!=="right"},torso:{attached:true}}};
  const result=[];
  const g=Object.assign(new Probe(),{timer:{getElapsed:()=>0},player:p,
    pickups:[...picks],swapCool:0,swapHeldSide:null,pickupReach:()=>.8,paintHeat(){},bossMode:false,
    graftPickup(target,replace,player,side) {
      result.push({target,replace,side}); assert.equal(player,p);
      this.pickups.splice(this.pickups.indexOf(target),1);
    }
  });
  return {p,g,result};
}
for(const missing of ["left","right"])for(const button of ["left","right"]) {
 test(`missing ${missing} leg: ${button} swap fills vacancy without replacing the standing leg`,()=>{
  const leg=pickup("leg",.6),arm=pickup("arm",.1),fartherLeg=pickup("leg",1);
  const {g,result}=fixture(missing,button,[fartherLeg,arm,leg]);
  g.tickPickups(1/60);
  assert.deepEqual(result,[{target:leg,replace:false,side:missing}]);
  assert.equal(g.nearSwap,leg);
  g.tickPickups(1/60); assert.equal(result.length,1,"holding does not perform another swap");
 });
}
test("no nearby eligible leg, two legs, no torso and boss pickup preserve ordinary routing",()=>{
 for(const [missing,targets,expected] of [
  ["left",[pickup("arm",.2),pickup("leg",2)],{slot:"arm",side:VIEW_ARM_SOCKET.right}],
  [null,[pickup("leg",.2)],{slot:"leg",side:VIEW_LEG_SOCKET.right}],
  ["right",[Object.assign(pickup("leg",.2),{carrier:22}),pickup("arm",.3)],{slot:"arm",side:VIEW_ARM_SOCKET.right}],
 ]) {
  const {g,result}=fixture(missing,"right",targets);
  g.tickPickups(1/60);
  assert.equal(result[0].target.slot, expected.slot);
  assert.equal(result[0].replace,true);
  assert.equal(result[0].side,expected.side.startsWith("left")?"left":"right");
 }
 const {g,p,result}=fixture("left","left",[pickup("leg",.4)]);
 p.limbs.torso.attached=false;
 g.tickPickups(1/60);assert.equal(result[0].replace,true);
 const boss=fixture("left","left",[pickup("leg",.3)]);
 boss.g.bossMode=true;boss.g.bossEncounter={carried:true};
 boss.g.tickPickups(1/60);assert.deepEqual(boss.result,[]);
});
