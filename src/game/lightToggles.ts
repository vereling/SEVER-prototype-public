export const LIGHT_SWITCHES = [
  { id: "furnace", label: "Furnace" },
  { id: "furnaceFill", label: "Furnace fill" },
  { id: "rake", label: "Rake" },
  { id: "rim", label: "Rim" },
  { id: "hemi", label: "Hemisphere" },
  { id: "stage", label: "Stage key" },
  { id: "fillL", label: "Fill L" },
  { id: "fillR", label: "Fill R" },
  { id: "coldA", label: "Cold A" },
  { id: "coldB", label: "Cold B" },
  { id: "coldC", label: "Cold C" },
  { id: "skate", label: "Skate" },
  { id: "edge", label: "Edge" },
  { id: "buster", label: "Buster" },
  { id: "combat", label: "Heat & impacts" },
  { id: "boss", label: "Mastermind" },
] as const;

export type LightId = (typeof LIGHT_SWITCHES)[number]["id"];

export type LightFlags = Record<LightId, boolean>;

const OFF_BY_DEFAULT: readonly LightId[] = [];

export function defaultLightFlags(): LightFlags {
  const flags = {} as LightFlags;
  for (const row of LIGHT_SWITCHES) flags[row.id] = !OFF_BY_DEFAULT.includes(row.id);
  return flags;
}

let live: LightFlags = defaultLightFlags();

export function lightOn(id: LightId) {
  return live[id] !== false;
}

export function setLightFlags(flags: LightFlags) {
  live = { ...flags };
}

export function tagLight(object: { userData: Record<string, unknown> }, id: LightId) {
  object.userData.lightId = id;
}
