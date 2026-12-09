export type World = "garden" | "town" | "shrine";
export type Surface = "stone" | "lotus" | "lantern" | "wood" | "roof" | "jade" | "phase" | "bounce";

export const worlds = [
  { id: "garden", name: "Moon Garden", subtitle: "Across the stillwater", detail: "Stone, lotus and lantern paths across a moonlit pond.", color: "#a9ebcb" },
  { id: "town", name: "Lantern Town", subtitle: "Above the rooftops", detail: "Time your jumps between roof ridges and drifting lifts.", color: "#ffd195" },
  { id: "shrine", name: "Celestial Shrine", subtitle: "Beyond the cloudline", detail: "Read the light of fading stones and leap from spring seals.", color: "#d4baff" },
] as const;

export type Step = readonly [
  distance: number, bearing: number, radius: number, height: number, surface: Surface,
  options?: { light?: true; move?: number; drift?: number; open?: number },
];

export type Level = { id: number; world: World; name: string; steps: readonly Step[] };
const light = { light: true } as const;
const drift = { move: 22, drift: 9, light: true } as const;
const swing = { move: 30, drift: -15 } as const;
const veil = { open: 178, light: true } as const;
const blink = { open: 164 } as const;

export const tutorial: Level = { id: 0, world: "garden", name: "First light", steps: [
  [167, 17, 60, 2, "lotus", light], [185, 81, 57, 3, "stone"], [207, 26, 55, 12, "lantern", light],
] };

export const levels: readonly Level[] = [
  { id: 1, world: "garden", name: "Quiet Water", steps: [[163,18,63,0,"stone",light],[182,72,59,4,"lotus"],[203,23,55,12,"lantern",light]] },
  { id: 2, world: "garden", name: "Lily Crossing", steps: [[175,79,58,2,"lotus"],[212,19,55,12,"stone",light],[161,38,59,1,"lotus"],[221,88,56,16,"lantern",light]] },
  { id: 3, world: "garden", name: "Soft Ripples", steps: [[221,16,56,0,"stone",light],[154,76,49,10,"lotus"],[236,32,55,4,"stone",light],[196,87,51,23,"lantern"]] },
  { id: 4, world: "garden", name: "Lantern Bend", steps: [[195,88,54,14,"lantern"],[228,28,49,4,"lotus",light],[214,14,60,24,"stone"],[172,82,55,12,"lantern",light]] },
  { id: 5, world: "garden", name: "Reflected Moon", steps: [[228,34,52,4,"lotus",light],[190,84,47,16,"stone"],[244,21,59,28,"lantern"],[173,74,49,4,"lotus",light],[205,33,54,13,"stone"]] },
  { id: 6, world: "garden", name: "Stillwater Steps", steps: [[198,78,51,13,"stone"],[251,13,56,34,"stone",light],[178,25,46,9,"lotus"],[241,84,54,31,"lantern",light],[216,23,51,12,"stone"]] },
  { id: 7, world: "garden", name: "Firefly Walk", steps: [[185,13,46,6,"lotus",light],[226,85,55,21,"lantern",light],[204,79,48,7,"lotus"],[252,15,52,26,"stone",light],[211,77,49,19,"lantern"]] },
  { id: 8, world: "garden", name: "Garden Gate", steps: [[219,21,49,18,"stone"],[178,85,45,2,"lotus",light],[257,85,54,24,"lantern"],[196,22,46,14,"stone",light],[246,29,52,30,"lantern",light]] },
  { id: 9, world: "town", name: "Paper Lights", steps: [[187,18,54,13,"wood"],[226,78,56,30,"wood",drift],[171,28,53,12,"roof"],[220,82,55,25,"roof",light]] },
  { id: 10, world: "town", name: "Rooftop Lane", steps: [[220,81,50,26,"roof"],[178,19,58,5,"wood",swing],[232,69,47,33,"roof",light],[210,15,54,17,"wood"]] },
  { id: 11, world: "town", name: "Silk Market", steps: [[192,22,48,12,"roof",light],[246,82,52,38,"roof"],[179,86,53,11,"wood",drift],[232,23,47,31,"roof",light],[185,75,51,20,"wood"]] },
  { id: 12, world: "town", name: "Bell Tower", steps: [[231,85,53,29,"wood",swing],[160,26,48,44,"roof"],[244,19,51,14,"wood",light],[217,74,46,39,"roof"],[212,23,52,25,"wood",drift]] },
  { id: 13, world: "town", name: "Amber Lifts", steps: [[202,26,53,14,"wood",drift],[235,83,47,31,"roof"],[213,19,55,12,"wood",swing],[250,78,46,39,"roof",light],[175,37,49,18,"roof"]] },
  { id: 14, world: "town", name: "Crosswind Alley", steps: [[251,83,51,16,"wood",light],[179,82,48,44,"roof"],[225,17,51,29,"wood",drift],[236,22,47,12,"roof"],[197,80,51,33,"wood",swing]] },
  { id: 15, world: "town", name: "Last Lantern", steps: [[184,18,44,25,"roof"],[250,78,52,40,"wood",swing],[204,33,45,17,"roof",light],[227,81,51,35,"wood",drift],[242,24,45,12,"roof"],[184,80,52,33,"wood"]] },
  { id: 16, world: "town", name: "Midnight Roofs", steps: [[229,81,48,22,"roof",light],[199,18,51,39,"wood",drift],[243,28,47,14,"roof"],[188,86,47,34,"roof",swing],[259,82,51,18,"wood",light],[211,24,52,42,"roof"]] },
  { id: 17, world: "shrine", name: "Violet Threshold", steps: [[191,19,53,14,"jade"],[214,85,57,25,"phase",veil],[182,26,48,41,"bounce"],[233,80,54,26,"jade",light]] },
  { id: 18, world: "shrine", name: "Spring Seal", steps: [[224,83,49,23,"bounce",light],[248,18,50,41,"jade"],[191,72,55,16,"phase",blink],[241,27,49,36,"jade",light]] },
  { id: 19, world: "shrine", name: "Veiled Bridge", steps: [[199,20,51,20,"phase",veil],[234,81,45,40,"jade"],[182,77,49,15,"phase",blink],[256,19,52,33,"bounce"],[212,85,48,24,"jade",light]] },
  { id: 20, world: "shrine", name: "Cloud Ladder", steps: [[227,81,48,24,"jade",drift],[172,27,45,48,"bounce"],[254,18,51,37,"phase",veil],[229,85,45,18,"jade"],[213,25,49,43,"jade",swing]] },
  { id: 21, world: "shrine", name: "Astral Tide", steps: [[239,22,47,20,"phase",blink],[186,82,49,34,"bounce"],[244,79,46,19,"jade",swing],[196,18,44,41,"phase",veil],[246,84,48,30,"jade",light]] },
  { id: 22, world: "shrine", name: "Crescent Relay", steps: [[199,84,46,42,"bounce"],[255,20,47,25,"jade",drift],[185,18,46,48,"phase",veil],[240,78,45,21,"jade"],[220,24,49,38,"phase",blink],[207,82,50,19,"bounce",light]] },
  { id: 23, world: "shrine", name: "Palace of Echoes", steps: [[241,19,47,19,"jade",swing],[182,81,44,44,"phase",veil],[243,76,48,28,"bounce"],[216,17,44,46,"jade",light],[250,81,48,17,"phase",blink],[202,24,46,36,"jade",drift]] },
  { id: 24, world: "shrine", name: "A Place Among Stars", steps: [[215,81,47,33,"jade",drift],[239,22,45,22,"phase",veil],[183,21,44,45,"bounce",light],[260,86,49,30,"jade",swing],[203,77,45,18,"phase",blink],[249,23,54,46,"jade",light]] },
];
