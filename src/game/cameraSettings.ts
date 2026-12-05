import { VIEW_PITCH_MIN, VIEW_PITCH_LIMIT } from "./cameraLook.ts";

export const CAMERA_DEFAULTS = {
  height: 1, distance: 115, shoulder: 0.76, pitch: -7.63,
  aimDistance: 1.55, fov: 55, follow: 4.2, turn: 12.5, lookSpeed: 1, stickLook: 1, impact: true,
};
export type CameraSettings = typeof CAMERA_DEFAULTS;
export type CameraNumber = Exclude<keyof CameraSettings, "impact">;
export const CAMERA_CONTROLS: { key: CameraNumber; label: string; hint: string; min: number; max: number; step: number; unit: string }[] = [
  {key:"height",label:"Height offset",hint:"Raise or lower the camera. Collision safety stays on.",min:-1,max:6,step:.05,unit:"m"},
  {key:"distance",label:"Distance behind player",hint:"Higher pulls the camera farther back.",min:60,max:500,step:5,unit:"%"},
  {key:"shoulder",label:"Shoulder offset",hint:"Zero centers the camera; negative switches shoulders.",min:-3,max:3,step:.01,unit:"m"},
  {key:"pitch",label:"Viewing angle",hint:"Negative looks up; positive looks down. Sets the starting view.",min:VIEW_PITCH_MIN * 180 / Math.PI,max:VIEW_PITCH_LIMIT * 180 / Math.PI,step:.01,unit:"°"},
  {key:"aimDistance",label:"Look-ahead distance",hint:"How far ahead of the player the view lines up horizontally.",min:.25,max:8,step:.05,unit:"m"},
  {key:"fov",label:"Field of view",hint:"Lower zooms in; higher shows more of the arena.",min:30,max:100,step:1,unit:"°"},
  {key:"follow",label:"Follow response",hint:"Lower floats behind movement; higher follows quickly.",min:1,max:25,step:.1,unit:""},
  {key:"turn",label:"View response",hint:"Lower eases turns; higher responds quickly to looking.",min:1,max:25,step:.1,unit:""},
];
export const LOOK_SPEED = { min: 0.25, max: 3, step: 0.05 } as const;
export const LOOK_CONTROLS: { key: "lookSpeed" | "stickLook"; label: string; hint: string }[] = [
  { key: "lookSpeed", label: "Mouse look speed", hint: "How fast the view turns with the mouse." },
  { key: "stickLook", label: "Controller look speed", hint: "How fast the view turns with the right stick." },
];
export const CAMERA_STORAGE = "sever-camera-default-v2";
export function normalizeCamera(value: unknown): CameraSettings {
  const source = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const result = {...CAMERA_DEFAULTS};
  for (const {key,min,max} of CAMERA_CONTROLS) {
    const n = source[key];
    if (typeof n === "number" && Number.isFinite(n)) result[key] = Math.min(max,Math.max(min,n));
  }
  if (typeof source.impact === "boolean") result.impact = source.impact;
  const look = source.lookSpeed;
  if (typeof look === "number" && Number.isFinite(look)) {
    result.lookSpeed = Math.min(LOOK_SPEED.max, Math.max(LOOK_SPEED.min, look));
  }
  const stick = source.stickLook;
  if (typeof stick === "number" && Number.isFinite(stick)) {
    result.stickLook = Math.min(LOOK_SPEED.max, Math.max(LOOK_SPEED.min, stick));
  } else result.stickLook = result.lookSpeed;
  return result;
}
export function loadCamera(): CameraSettings {
  try { return normalizeCamera(JSON.parse(localStorage.getItem(CAMERA_STORAGE) || "null")); }
  catch { return {...CAMERA_DEFAULTS}; }
}
export function saveCamera(value: CameraSettings): boolean {
  try { localStorage.setItem(CAMERA_STORAGE,JSON.stringify(normalizeCamera(value))); return true; }
  catch { return false; }
}
