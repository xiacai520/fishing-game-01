// Tideledger — data tables: locations, species, gear, baits, quests, weather.
// Everything in this file is declarative; the engine reads it, the art
// module paints from it, and the shop/journal render straight off it.

export const RARITY = [
  { id: "common",    label: "Common",    color: "#b9c7c9", mult: 1 },
  { id: "uncommon",  label: "Uncommon",  color: "#7fd08a", mult: 2.2 },
  { id: "rare",      label: "Rare",      color: "#5fb2e8", mult: 5 },
  { id: "epic",      label: "Epic",      color: "#c792ea", mult: 12 },
  { id: "legendary", label: "Legendary", color: "#ffb84d", mult: 30 },
];

// A species: body plan (length/height ratio, fin style, pattern), palette,
// weight range in kg, base coin value per kg, fight profile
// (strength = how hard it pulls, stamina = how long it fights,
//  temper = how often it surges), and the hours it feeds best.
function sp(id, name, rarity, kg, value, fight, look, hours, note) {
  return { id, name, rarity, kg, value, fight, look, hours, note };
}

export const LOCATIONS = [
  {
    id: "mistmere",
    name: "Mistmere Pond",
    tagline: "Still water, patient fish, herons for company.",
    unlockLevel: 1,
    travelFee: 0,
    water: ["#2e6f73", "#173f46"],
    deep: "#0d2b31",
    skyDay: ["#bfe6f2", "#eaf7ee"],
    skyDusk: ["#f7b267", "#f4845f"],
    skyNight: ["#16263f", "#2c4a63"],
    hills: "#4d7c5f",
    hillsFar: "#7fae8d",
    shore: "#5d4a33",
    dock: "#7a5c3e",
    scenery: "pond",
    biteBase: 0.16,
    species: [
      sp("pale-dace", "Pale Dace", 0, [0.08, 0.5], 14, { str: 0.35, stam: 0.5, temper: 0.3 },
        { body: "#cfe3e2", belly: "#f4fbf7", fin: "#9fc4c2", pattern: "plain", len: 1.0, tall: 0.32 }, [5, 19],
        "The pond's welcome committee. Always first to the bait."),
      sp("reed-perch", "Reed Perch", 0, [0.2, 1.1], 18, { str: 0.55, stam: 0.7, temper: 0.5 },
        { body: "#8fb573", belly: "#eef3d8", fin: "#d98e4a", pattern: "bars", len: 1.05, tall: 0.42 }, [6, 20],
        "Stripes like sun through the reeds."),
      sp("mudcat", "Whisker Mudcat", 1, [0.6, 3.4], 22, { str: 0.9, stam: 1.2, temper: 0.35 },
        { body: "#5d6b63", belly: "#c9cfc0", fin: "#47534c", pattern: "mottle", len: 1.25, tall: 0.3, whiskers: true }, [17, 5],
        "All whisker and stubbornness. Feeds after dark."),
      sp("amber-carp", "Amber Carp", 1, [0.8, 4.6], 26, { str: 1.0, stam: 1.5, temper: 0.45 },
        { body: "#d9a441", belly: "#f7e3b0", fin: "#b57e2c", pattern: "scales", len: 1.15, tall: 0.4 }, [4, 10],
        "Dawn gilds it twice over."),
      sp("glass-eel", "Glass Eel", 2, [0.3, 1.4], 60, { str: 0.8, stam: 1.1, temper: 0.8 },
        { body: "#a8d8d2", belly: "#e6f7f2", fin: "#7fb8b0", pattern: "plain", len: 1.7, tall: 0.16 }, [19, 4],
        "You see the water bend before you see the eel."),
      sp("old-mistmere", "Old Mistmere", 4, [6, 14], 120, { str: 1.9, stam: 2.6, temper: 0.7 },
        { body: "#7d8f6a", belly: "#e8ecd2", fin: "#5c6e4c", pattern: "mottle", len: 1.3, tall: 0.44, whiskers: true }, [3, 6],
        "The pond's landlord. The herons pay it respect."),
    ],
  },
  {
    id: "brinewood",
    name: "Brinewood Coast",
    tagline: "Salt wind, gulls, and fish that fight the tide.",
    unlockLevel: 2,
    travelFee: 0,
    water: ["#2b7fa3", "#14486b"],
    deep: "#0b2f47",
    skyDay: ["#a8dcf5", "#e8f6fb"],
    skyDusk: ["#ffb37a", "#e76f51"],
    skyNight: ["#122238", "#274b6d"],
    hills: "#3f6d5a",
    hillsFar: "#6d9c84",
    shore: "#8a7355",
    dock: "#6e5138",
    scenery: "coast",
    biteBase: 0.14,
    species: [
      sp("sprat", "Silver Sprat", 0, [0.05, 0.35], 16, { str: 0.3, stam: 0.45, temper: 0.4 },
        { body: "#d7e6ea", belly: "#ffffff", fin: "#a9c3cc", pattern: "plain", len: 0.95, tall: 0.28 }, [5, 20],
        "A coin-flash of a fish, gone in a blink."),
      sp("shore-mackerel", "Shore Mackerel", 0, [0.25, 1.3], 24, { str: 0.7, stam: 0.8, temper: 0.65 },
        { body: "#4d8fa8", belly: "#eef6f8", fin: "#356b80", pattern: "waves", len: 1.2, tall: 0.3 }, [6, 18],
        "Painted with the sea's own handwriting."),
      sp("brine-bass", "Brine Bass", 1, [0.7, 4.2], 34, { str: 1.1, stam: 1.3, temper: 0.6 },
        { body: "#7d9b8a", belly: "#eef2e4", fin: "#5a7563", pattern: "bars", len: 1.1, tall: 0.4 }, [4, 9],
        "Hits like it owes the tide money."),
      sp("lantern-squidfish", "Lantern Squidfish", 2, [0.4, 1.8], 75, { str: 0.9, stam: 1.0, temper: 0.85 },
        { body: "#e8a2b8", belly: "#fbe9f0", fin: "#c4748f", pattern: "spots", len: 1.05, tall: 0.38, glow: "#ffd9ec" }, [18, 3],
        "Carries its own small moon."),
      sp("gale-runner", "Gale Runner", 3, [1.5, 6.5], 110, { str: 1.6, stam: 1.8, temper: 0.9 },
        { body: "#3a6ea8", belly: "#dceefb", fin: "#f2c14e", pattern: "waves", len: 1.35, tall: 0.34 }, [10, 16],
        "Only bites when the wind argues back."),
      sp("tidewyrm", "The Tidewyrm", 4, [8, 22], 160, { str: 2.3, stam: 3.0, temper: 0.8 },
        { body: "#2c5f6e", belly: "#cfe8dd", fin: "#1e4450", pattern: "scales", len: 1.55, tall: 0.36 }, [16, 20],
        "Sailors swear the current has a spine."),
    ],
  },
  {
    id: "ember",
    name: "Ember Reef",
    tagline: "Volcanic shallows where the water runs warm and bright.",
    unlockLevel: 4,
    travelFee: 25,
    water: ["#1f8a8c", "#0f4d5c"],
    deep: "#08333f",
    skyDay: ["#ffe3b3", "#fff4e0"],
    skyDusk: ["#ff9e6d", "#d95d5d"],
    skyNight: ["#1c2340", "#3a3f63"],
    hills: "#6b4a4a",
    hillsFar: "#9c6b5e",
    shore: "#4a3a36",
    dock: "#5e4632",
    scenery: "reef",
    biteBase: 0.12,
    species: [
      sp("ember-goby", "Ember Goby", 0, [0.06, 0.4], 30, { str: 0.4, stam: 0.5, temper: 0.5 },
        { body: "#e8834d", belly: "#ffe3c2", fin: "#c25e2e", pattern: "spots", len: 0.9, tall: 0.36 }, [6, 19],
        "A coal that learned to swim."),
      sp("coral-parrot", "Coral Parrotfish", 1, [0.4, 2.2], 48, { str: 0.8, stam: 1.0, temper: 0.55 },
        { body: "#3fbfae", belly: "#d9f7ee", fin: "#e86a92", pattern: "scales", len: 1.05, tall: 0.46 }, [7, 17],
        "Every colour the reef could spare."),
      sp("ash-ray", "Ash Ray", 2, [1.2, 5.5], 85, { str: 1.3, stam: 1.6, temper: 0.4 },
        { body: "#6e6a72", belly: "#e6e2ea", fin: "#4e4a54", pattern: "mottle", len: 1.3, tall: 0.18, flat: true }, [15, 22],
        "A shadow with wings, gliding the warm sand."),
      sp("magma-grouper", "Magma Grouper", 3, [2, 9], 140, { str: 1.8, stam: 2.2, temper: 0.6 },
        { body: "#a83e32", belly: "#f2c9a0", fin: "#7c2a20", pattern: "mottle", len: 1.1, tall: 0.48, glow: "#ff9e5e" }, [11, 15],
        "It glows where the rock still remembers fire."),
      sp("phoenix-koi", "Phoenix Koi", 3, [0.8, 3.2], 190, { str: 1.2, stam: 1.7, temper: 0.85 },
        { body: "#f6f0e6", belly: "#ffffff", fin: "#e8483f", pattern: "patches", len: 1.2, tall: 0.4 }, [5, 8],
        "White as ash, red as the flame after."),
      sp("cinderheart", "Cinderheart", 4, [10, 26], 240, { str: 2.6, stam: 3.4, temper: 0.85 },
        { body: "#4a2c2c", belly: "#e8a37c", fin: "#2e1c1c", pattern: "scales", len: 1.4, tall: 0.42, glow: "#ff7a3c" }, [12, 14],
        "The reef's furnace, with fins."),
    ],
  },
  {
    id: "moonfall",
    name: "Moonfall Lake",
    tagline: "A high lake that keeps the night a little longer.",
    unlockLevel: 6,
    travelFee: 60,
    water: ["#33548c", "#16294d"],
    deep: "#0c1a33",
    skyDay: ["#c3d9f2", "#eef4fb"],
    skyDusk: ["#c98bb8", "#7a5fa0"],
    skyNight: ["#0a1428", "#1e3358"],
    hills: "#33475e",
    hillsFar: "#5a738c",
    shore: "#3d4450",
    dock: "#55452f",
    scenery: "lake",
    biteBase: 0.11,
    species: [
      sp("moon-minnow", "Moon Minnow", 0, [0.05, 0.3], 36, { str: 0.35, stam: 0.45, temper: 0.45 },
        { body: "#dfe9f7", belly: "#ffffff", fin: "#aebfd9", pattern: "plain", len: 0.9, tall: 0.3, glow: "#dbeaff" }, [18, 6],
        "It only shows itself to moonlight."),
      sp("frost-trout", "Frost Trout", 1, [0.4, 2.6], 55, { str: 0.95, stam: 1.1, temper: 0.7 },
        { body: "#8fb8c9", belly: "#f2f8fa", fin: "#5d8a9e", pattern: "spots", len: 1.2, tall: 0.36 }, [5, 11],
        "Cold water, colder nerve."),
      sp("starling-char", "Starling Char", 2, [0.6, 3.4], 95, { str: 1.15, stam: 1.4, temper: 0.75 },
        { body: "#3a4a7a", belly: "#d9e2f7", fin: "#e88bb0", pattern: "spots", len: 1.15, tall: 0.38, glow: "#bcd2ff" }, [19, 2],
        "A piece of sky that fell in and stayed."),
      sp("aurora-pike", "Aurora Pike", 3, [1.8, 8], 170, { str: 1.9, stam: 2.0, temper: 0.9 },
        { body: "#3fae8a", belly: "#e2f7ec", fin: "#7a5fd0", pattern: "waves", len: 1.5, tall: 0.3, glow: "#9ff2d2" }, [21, 3],
        "Green fire, given teeth."),
      sp("comet-sturgeon", "Comet Sturgeon", 3, [4, 16], 220, { str: 2.2, stam: 2.8, temper: 0.55 },
        { body: "#5a6b8c", belly: "#dfe6f2", fin: "#3d4a63", pattern: "scales", len: 1.45, tall: 0.34 }, [0, 5],
        "Older than the lake's name for itself."),
      sp("lunar-leviathan", "Lunar Leviathan", 4, [14, 38], 340, { str: 3.0, stam: 3.8, temper: 0.9 },
        { body: "#2c3e6e", belly: "#cfdcf7", fin: "#1c2a4d", pattern: "mottle", len: 1.6, tall: 0.4, glow: "#cfe0ff" }, [23, 1],
        "When it rises, the moon looks smaller."),
    ],
  },
];

export const RODS = [
  { id: "twig",    name: "Willow Twig Rod",   price: 0,    tension: 1.0,  reel: 1.0,  cast: 0.8,  blurb: "Bent willow, honest string." },
  { id: "reed",    name: "Reed & Brass Rod",  price: 180,  tension: 1.25, reel: 1.15, cast: 0.95, blurb: "A proper reel and a forgiving tip." },
  { id: "carbon",  name: "Carbon Pike Rod",   price: 650,  tension: 1.55, reel: 1.35, cast: 1.1,  blurb: "Feather-light, stubborn as oak." },
  { id: "tideglass", name: "Tideglass Rod",   price: 1800, tension: 1.95, reel: 1.6,  cast: 1.3,  blurb: "Blown from sea-glass and patience." },
];

export const BAITS = [
  { id: "crumb",  name: "Bread Crumb",   price: 2,  bite: 1.0,  rare: 0.0,  blurb: "The classics never starve." },
  { id: "worm",   name: "Garden Worm",   price: 6,  bite: 1.35, rare: 0.04, blurb: "Wriggles with conviction." },
  { id: "glow",   name: "Glow Shrimp",   price: 16, bite: 1.7,  rare: 0.12, blurb: "A tiny lantern, to a fish." },
  { id: "royal",  name: "Royal Moth",    price: 40, bite: 2.1,  rare: 0.25, blurb: "Rare fish write home about it." },
];

export const LURES = [
  { id: "spoon",  name: "Copper Spoon",   price: 120,  bite: 1.1,  rare: 0.03, blurb: "Flashes like a dropped coin." },
  { id: "minnow", name: "Glass Minnow",   price: 420,  bite: 1.2,  rare: 0.08, blurb: "Fools even the fish that know." },
  { id: "comet",  name: "Comet Spinner",  price: 1100, bite: 1.35, rare: 0.16, blurb: "It hums a note fish can't ignore." },
];

export const WEATHERS = [
  { id: "clear",  label: "Clear",  bite: 1.0,  rare: 0.0,  blurb: "Glass water, honest light." },
  { id: "breeze", label: "Breeze", bite: 1.15, rare: 0.02, blurb: "A ripple to hide your line in." },
  { id: "rain",   label: "Rain",   bite: 1.35, rare: 0.05, blurb: "Fish rise to meet the weather." },
  { id: "fog",    label: "Fog",    bite: 0.9,  rare: 0.1,  blurb: "The rare ones feel unwatched." },
];

// Daily goals: three are drawn each in-game day from this pool.
export const QUEST_POOL = [
  { id: "catch5",   label: "Land 5 fish today",            target: 5,   metric: "caught",  reward: 60 },
  { id: "catch10",  label: "Land 10 fish today",           target: 10,  metric: "caught",  reward: 140 },
  { id: "rare2",    label: "Catch 2 rare-or-better fish",  target: 2,   metric: "rare",    reward: 160 },
  { id: "species4", label: "Catch 4 different species",    target: 4,   metric: "species", reward: 120 },
  { id: "earn300",  label: "Earn 300 coins from sales",    target: 300, metric: "earned",  reward: 110 },
  { id: "big3",     label: "Land a fish over 3 kg",        target: 3,   metric: "biggest", reward: 130 },
  { id: "streak4",  label: "Reach a 4-catch streak",       target: 4,   metric: "streak",  reward: 100 },
  { id: "perfect2", label: "Hook 2 fish on a perfect bite", target: 2,  metric: "perfect", reward: 150 },
];

export const XP_FOR_LEVEL = (level) => 80 + (level - 1) * 70;

export function speciesById(id) {
  for (const loc of LOCATIONS) {
    const found = loc.species.find((s) => s.id === id);
    if (found) return { species: found, location: loc };
  }
  return null;
}
