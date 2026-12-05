import assert from "node:assert/strict";
import {test} from "node:test";
import {decodeDualSenseBluetoothInput, mergeDualSenseInput, DualSenseEffects} from "../src/game/dualsense.ts";

const view = (bytes) => new DataView(Uint8Array.from(bytes).buffer);
const neutral = () => decodeDualSenseBluetoothInput(1,view([128,128,128,128,8,0,0,0,0]));
const compact = () => view([255,0,128,128,0x21,0x24,0,180,0]);

test("compact and full Bluetooth packets expose the same standard buttons and sticks", ()=>{
  const full = new Uint8Array(77);
  full.set([1,255,0,128,128,180,0,0,0x21,0x24,0]);
  const c=decodeDualSenseBluetoothInput(1,compact());
  assert.deepEqual(c,decodeDualSenseBluetoothInput(0x31,new DataView(full.buffer)));
  assert.deepEqual(c.axes,[1,-1,0,0]);
  assert.deepEqual(c.buttons.map((b,i)=>b.pressed?i:-1).filter(i=>i>=0),[0,6,9,12,15]);
  assert.equal(c.buttons[6].value,180/255);
  for(const [id,length] of [[2,9],[1,8],[1,63],[0x31,76],[0x31,78]]) {
    assert.equal(decodeDualSenseBluetoothInput(id,new DataView(new ArrayBuffer(length))),undefined);
  }
});

test("fallback replaces an idle native DualSense but does not duplicate a live one or remove Xbox", ()=>{
  const raw=decodeDualSenseBluetoothInput(1,compact());
  const idle={...neutral(),index:0,id:"DualSense Wireless Controller"};
  const active={...raw,index:0,id:idle.id};
  const xbox={...neutral(),index:1,id:"Xbox Wireless Controller"};
  const list=[idle,xbox];
  assert.deepEqual(mergeDualSenseInput(undefined,raw),[raw]);
  assert.deepEqual(mergeDualSenseInput(list,undefined),list);
  assert.deepEqual(mergeDualSenseInput([active,xbox],raw),[active,xbox]);
  const chosen=mergeDualSenseInput(list,raw);
  assert.equal(chosen.length,2);assert.deepEqual(chosen[0].axes,raw.axes);assert.equal(chosen[1],xbox);
});

test("HID receives input with no native gamepad even when trigger output fails; disconnect expires and clears state", async ()=>{
  const device = Object.assign(new EventTarget(),{
    vendorId:0x054c,productId:0x0ce6,opened:false,
    collections:[{outputReports:[{reportId:0x31}]}],
    async open(){this.opened=true}, async close(){this.opened=false}, async sendReport(){throw new Error("no output")},
  });
  const hid = Object.assign(new EventTarget(), {requestDevice:async()=>[device]});
  const state=new DualSenseEffects(()=>hid);
  await state.connect();
  assert.equal(state.getSnapshot(),"ready");assert.equal(state.hasTriggerOutput(),false);
  device.dispatchEvent(Object.assign(new Event("inputreport"),{device,reportId:1,data:compact()}));
  assert.equal(state.hasDirectInput(),true);assert.equal(state.getDirectInput().buttons[0].pressed,true);
  assert.equal(state.getDirectInput(performance.now()+300),undefined);
  state.clearInput();assert.equal(state.getDirectInput(),undefined);
  device.dispatchEvent(Object.assign(new Event("inputreport"),{device,reportId:1,data:compact()}));
  await state.disconnect();
  assert.equal(state.getDirectInput(),undefined); assert.equal(state.hasDirectInput(),false);
});
