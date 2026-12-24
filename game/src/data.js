// Lantern Vale world data: the map, its regions, landmarks, people and tasks.
// Coordinates are world pixels. The vale is 5200 x 3800, crossed by one road.

export const WORLD = { w: 5200, h: 3800 };
export const START = { x: 1180, y: 2050 };

// Seven regions, each a soft ellipse of its own ground colour.
export const REGIONS = [
  { id: 'pinewood', name: 'Pinewood', x: 950, y: 760, rx: 1050, ry: 760, ground: '#4d7a4e', tint: '#3c6540' },
  { id: 'meadow', name: 'Meadowbrook', x: 1500, y: 2050, rx: 1150, ry: 820, ground: '#79a86b', tint: '#67975a' },
  { id: 'harbor', name: 'Ember Harbor', x: 760, y: 3250, rx: 980, ry: 640, ground: '#c9b083', tint: '#b89a6c' },
  { id: 'shrine', name: 'Sky Lantern Shrine', x: 2650, y: 620, rx: 900, ry: 560, ground: '#8fae7d', tint: '#7b9c6a' },
  { id: 'lake', name: 'Crystal Lake', x: 3150, y: 1750, rx: 950, ry: 760, ground: '#7fae72', tint: '#6d9c61' },
  { id: 'marsh', name: 'Mistmarsh', x: 2350, y: 3150, rx: 1050, ry: 640, ground: '#5f7d5e', tint: '#4e6b50' },
  { id: 'desert', name: 'Sunspire Desert', x: 4250, y: 2850, rx: 1100, ry: 820, ground: '#dfc084', tint: '#cfa96e' },
  { id: 'frost', name: 'Frostpeak', x: 4450, y: 720, rx: 950, ry: 720, ground: '#cfd8dc', tint: '#b7c6cc' },
];

// The road every traveller follows: harbor -> village -> shrine -> lake -> desert.
export const ROAD = [
  [760, 3180], [980, 2720], [1180, 2280], [1330, 1980], [1620, 1620],
  [2050, 1180], [2450, 820], [2650, 700], [2950, 1050], [3180, 1520],
  [3300, 1980], [3120, 2480], [2750, 2920], [3300, 3050], [3900, 2920],
  [4250, 2780], [4520, 2350], [4480, 1750], [4400, 1180], [4420, 820],
];

// A spur road into the pinewood, where the shards fell.
export const PINE_ROAD = [[1330, 1980], [1150, 1500], [980, 1080], [900, 760]];

export const LAKE = { x: 3300, y: 1820, rx: 520, ry: 340 };
export const SEA_Y = 3520; // the sea laps the southern shore

export const LANDMARKS = [
  { id: 'lighthouse', name: 'Ember Lighthouse', x: 520, y: 3260, kind: 'lighthouse' },
  { id: 'dock', name: 'Harbor Dock', x: 880, y: 3380, kind: 'dock' },
  { id: 'windmill', name: 'Meadowbrook Windmill', x: 1620, y: 1780, kind: 'windmill' },
  { id: 'village', name: 'Meadowbrook Village', x: 1300, y: 2050, kind: 'village' },
  { id: 'shrine', name: 'Great Lantern', x: 2650, y: 560, kind: 'great-lantern' },
  { id: 'gate', name: 'Shrine Gate', x: 2650, y: 860, kind: 'gate' },
  { id: 'bridge', name: 'Crystal Bridge', x: 3300, y: 2160, kind: 'bridge' },
  { id: 'arch', name: 'Sunspire Arch', x: 4350, y: 2620, kind: 'arch' },
  { id: 'observatory', name: 'Sunspire Observatory', x: 4620, y: 2980, kind: 'observatory' },
  { id: 'peak', name: 'Frostpeak Summit', x: 4480, y: 560, kind: 'peak' },
  { id: 'falls', name: 'Mistmarsh Falls', x: 2050, y: 3050, kind: 'falls' },
  { id: 'stones', name: 'Pinewood Stones', x: 900, y: 700, kind: 'stones' },
];

// Houses of Meadowbrook and the harbor, drawn as little roofed cottages.
export const HOUSES = [
  { x: 1210, y: 1920, roof: '#b5523c', w: 92 }, { x: 1405, y: 1905, roof: '#7a5ba6', w: 84 },
  { x: 1140, y: 2130, roof: '#3f7d8c', w: 88 }, { x: 1470, y: 2145, roof: '#c07a2e', w: 96 },
  { x: 1300, y: 2240, roof: '#8c4a5e', w: 80 }, { x: 1560, y: 2010, roof: '#4e7a4e', w: 78 },
  { x: 700, y: 3120, roof: '#b5523c', w: 86 }, { x: 930, y: 3080, roof: '#3f7d8c', w: 80 },
  { x: 820, y: 3240, roof: '#c07a2e', w: 74 }, { x: 3150, y: 1400, roof: '#7a5ba6', w: 78 },
  { x: 4520, y: 2880, roof: '#a65a2e', w: 82 },
];

export const NPCS = [
  {
    id: 'mira', name: 'Mira the Lantern-Keeper', x: 1330, y: 2010, color: '#e0a63e', hat: '#7a4d16',
    lines: [
      'You came! The Great Lantern went dark three nights ago, and its shards scattered over the vale.',
      'Five fell in the Pinewood, north of here. Gather them, and the road will open itself to you.',
      'Take my sail-cart by the windmill road if your feet tire — press F beside it. Roads are fastest.',
    ],
  },
  {
    id: 'tomas', name: 'Tomas the Ferryman', x: 900, y: 3330, color: '#3f7d8c', hat: '#274b55',
    lines: [
      'Ember Harbor, friend. The lighthouse still burns, even if the Great Lantern does not.',
      'Marsh sprites have grown bold since the dark came. Keep your sword arm loose.',
    ],
  },
  {
    id: 'wren', name: 'Wren of the Pinewood', x: 960, y: 880, color: '#4e7a4e', hat: '#2e4a2e',
    lines: [
      'Shards glint between the pines. Wolves guard the deep wood — sprint, or fight.',
      'Herbs grow by the lake and marsh. Press H and they will mend you.',
    ],
  },
  {
    id: 'sable', name: 'Sable the Shrine Acolyte', x: 2580, y: 760, color: '#8c4a5e', hat: '#55293a',
    lines: [
      'Three braziers ring the shrine path. Light them all and the gate will remember the way.',
      'Then the marsh, then the desert sunstone. The Lantern wakes only for a whole road walked.',
    ],
  },
  {
    id: 'orlo', name: 'Orlo the Star-Reader', x: 4580, y: 2910, color: '#7a5ba6', hat: '#46335f',
    lines: [
      'The Sunspire Arch holds a sunstone the observatory lost. Bring its light north, traveller.',
      'Scorpions nest in the dunes. Their sting is slow, but it is honest.',
    ],
  },
  {
    id: 'pip', name: 'Pip the Map-Seller', x: 1440, y: 2080, color: '#b5523c', hat: '#6e2f20',
    lines: [
      'Press M and the whole vale unrolls. Gold star: your task. Dots: places worth the walk.',
      'Chests hide off the road — behind falls, under arches, on the summit. Detours pay.',
    ],
  },
];

// The six-task road. `target` is where the gold star sits on the map.
export const QUESTS = [
  { id: 'meet-mira', title: 'Speak with Mira in Meadowbrook', hint: 'Follow the road to the village windmill.',
    target: [1330, 2010], need: 1 },
  { id: 'shards', title: 'Gather 5 lantern shards in the Pinewood', hint: 'North on the spur road; shards glint gold.',
    target: [900, 760], need: 5 },
  { id: 'braziers', title: 'Light the 3 shrine braziers', hint: 'East, then north to the Sky Lantern Shrine gate.',
    target: [2650, 860], need: 3 },
  { id: 'sprites', title: 'Drive off 4 Mistmarsh sprites', hint: 'South to the marsh. Click or Space to swing.',
    target: [2350, 3150], need: 4 },
  { id: 'sunstone', title: 'Claim the sunstone at Sunspire Arch', hint: 'Far east across the desert road.',
    target: [4350, 2620], need: 1 },
  { id: 'great-lantern', title: 'Wake the Great Lantern', hint: 'Return north to the shrine summit and press E.',
    target: [2650, 560], need: 1 },
];

export const BRAZIERS = [
  { x: 2380, y: 940 }, { x: 2650, y: 860 }, { x: 2920, y: 940 },
];

// Fallen shards: five quest shards in the pinewood, the rest are detour treasure.
export const SHARDS = [
  [820, 640], [1010, 560], [760, 900], [1080, 820], [900, 700],
  [620, 3300], [1700, 1650], [2650, 420], [3300, 1500], [2150, 3250],
  [4350, 2500], [4480, 470], [3600, 2400], [1250, 2600], [2900, 1250],
  [4700, 1500], [480, 1200], [3900, 3300],
];

export const CHESTS = [
  { x: 2020, y: 2980, loot: 'coins' }, { x: 4420, y: 2700, loot: 'coins' },
  { x: 4520, y: 640, loot: 'gem' }, { x: 560, y: 3180, loot: 'herbs' },
  { x: 3350, y: 2050, loot: 'coins' }, { x: 880, y: 620, loot: 'gem' },
];

export const SIGNPOSTS = [
  { x: 1200, y: 2200, text: 'Meadowbrook north. Ember Harbor south. Pinewood spur: shards and wolves.' },
  { x: 2500, y: 900, text: 'Sky Lantern Shrine. Light the braziers; mind the acolyte, she bites.' },
  { x: 3250, y: 2250, text: 'Crystal Bridge. Mistmarsh west, Sunspire Desert east. Herbs by the water.' },
  { x: 4400, y: 1250, text: 'Frostpeak. The summit chest is real. So is the cold.' },
];

export const CART_HOME = { x: 1500, y: 1960 };
