import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const path = new URL("../src/game/overlay.tsx",import.meta.url);
const file=ts.createSourceFile("overlay.tsx",readFileSync(path,"utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const functions=file.statements.filter(s=>ts.isFunctionDeclaration(s)&&["NowPlaying","VersionMark"].includes(s.name?.text));
assert.equal(functions.length,2);
const compiled=ts.transpileModule(functions.map(s=>s.getText(file)).join("\n"),{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
const component = track => new Function("React","cn","useSyncExternalStore","gameAudio","noRunTrack","VERSION",
  compiled+"\nreturn VersionMark;")({createElement},(...names)=>names.join(" "),()=>track,{},()=>null,"0.69.205d");

test("the same right-hand stack puts Now Playing immediately above the version on desktop and touch",()=>{
  for(const touch of [false,true]){
    const html=renderToStaticMarkup(createElement(component("SEVER LOOP 4"),{touch,playing:true,showTrack:true}));
    assert.match(html,/^<div class="[^"]*right-4[^"]*flex-col items-end/);
    assert.ok(html.includes(touch?"bottom-52":"bottom-3"));
    assert.match(html,/<\/span>SEVER LOOP 4<\/p><p[^>]*>v0\.69\.205d<\/p><\/div>$/);
    assert.doesNotMatch(html,/left-4/);
  }
});

test("the right corner still shows only the version with no active track",()=>{
  const html=renderToStaticMarkup(createElement(component(null),{touch:false,playing:true,showTrack:true}));
  assert.doesNotMatch(html,/Now playing:/);
  assert.match(html,/v0\.69\.205d/);
});
