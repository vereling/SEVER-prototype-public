import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const load = path => {
 const code=ts.transpileModule(readFileSync(new URL('../src/game/'+path, import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function('exports',code)(exports);return exports;
};
test('telemetry retains raw stalls, percentiles and bounded latest samples',()=>{
 const {PerformanceCapture}=load('performanceCapture.ts');const c=new PerformanceCapture();
 c.record(16,2);c.record(250,3);let s=c.snapshot();assert.equal(s.frameMs.worst,250);assert.equal(s.samples,2);
 c.reset();assert.equal(c.snapshot().frameMs.p95,null);
 for(let i=0;i<2000;i++)c.record(i+1,2);
 s=c.snapshot();assert.equal(s.samples,1800);assert.equal(s.frameMs.worst,2000);assert.equal(s.frameMs.median,1100);
 c.record(NaN,2);assert.equal(c.snapshot().samples,1800);
});
test('reference query is explicit and does not accept lookalikes',()=>{
 const {referencePerformance}=load('performanceCapture.ts');assert.equal(referencePerformance('?performance=reference'),true);assert.equal(referencePerformance('?performance=false'),false);assert.equal(referencePerformance(''),false);
});
test('crash snapshot storage skips only successfully persisted identical records',()=>{
 const old=globalThis.localStorage;let calls=0;let fail=false;
 globalThis.localStorage={setItem(){calls++;if(fail)throw Error('unavailable');}};
 try{const s=load('session.ts');s.mark(1,2,'playing');s.mark(1,2,'playing');assert.equal(calls,1);
 s.note('hammer');s.mark(1,2,'playing');assert.equal(calls,2);
 fail=true;s.mark(2,3,'playing');s.mark(2,3,'playing');assert.equal(calls,4);
 fail=false;s.mark(2,3,'playing');s.mark(2,3,'playing');assert.equal(calls,5);
 }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
});
test('focus keeps32 taps and computes foreground radius only inside occlusion branch',()=>{
 const source=readFileSync(new URL('../src/game/focusGlobePass.ts',import.meta.url),'utf8');
 assert.match(source,/i < 32/);assert.match(source,/if \(sampleZ < z - \.0000002\) \{[\s\S]*?float sampleRadius = radiusAt/);
});
test('engine diagnostics covers whole composer and restores renderer state',()=>{
 const source=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
 assert.match(source,/info.autoReset = false/);assert.match(source,/info.reset\(\)/);assert.match(source,/info.autoReset = autoReset/);
 assert.match(source,/this.referencePerformance \? 64 : 24/);assert.match(source,/sample\(activeFrameDt, visibleSample/);
});

test('every playing transition excludes its mixed menu interval',()=>{
 const source=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
 assert.equal((source.match(/this.screen = "playing";/g)||[]).length,3);
 assert.equal((source.match(/this.performanceGap = true;\s*this.screen = "playing";/g)||[]).length,3);
 assert.match(source,/latestFrameStateOnly: true/);
});
