/** The vocabulary of the game: every garment is a small spec, never an image. */
export const SLOTS = ['hat', 'eyewear', 'neck', 'outer', 'top', 'dress', 'belt', 'bottom', 'legwear', 'shoes', 'bag'] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_LABEL: Record<Slot, string> = {
  hat: 'Hats', eyewear: 'Shades', neck: 'Jewellery', outer: 'Jackets', top: 'Tops', dress: 'Dresses',
  belt: 'Belts', bottom: 'Bottoms', legwear: 'Socks & tights', shoes: 'Shoes', bag: 'Bags',
};

export const TYPES = {
  tshirt: ['top', 'T-shirt'], tank: ['top', 'Tank top'], cami: ['top', 'Cami'], tube: ['top', 'Tube top'],
  halter: ['top', 'Halter top'], corset: ['top', 'Corset'], shirt: ['top', 'Shirt'], polo: ['top', 'Polo shirt'],
  sweater: ['top', 'Jersey'], hoodie: ['top', 'Hoodie'], turtleneck: ['top', 'Polo neck'],
  jeans: ['bottom', 'Jeans'], trousers: ['bottom', 'Pants'], cargos: ['bottom', 'Cargo pants'],
  joggers: ['bottom', 'Track pants'], leggings: ['bottom', 'Leggings'], shorts: ['bottom', 'Shorts'],
  skirt: ['bottom', 'Skirt'],
  dress: ['dress', 'Dress'], jumpsuit: ['dress', 'Jumpsuit'], dungarees: ['dress', 'Dungarees'],
  jacket: ['outer', 'Jacket'], blazer: ['outer', 'Blazer'], cardigan: ['outer', 'Cardigan'],
  puffer: ['outer', 'Puffer jacket'], coat: ['outer', 'Coat'], ziphoodie: ['outer', 'Zip hoodie'],
  waistcoat: ['outer', 'Waistcoat'],
  sneakers: ['shoes', 'Sneakers'], hightops: ['shoes', 'High-tops'], ankleboots: ['shoes', 'Ankle boots'],
  kneeboots: ['shoes', 'Knee-high boots'], cowboyboots: ['shoes', 'Cowboy boots'], fluffyboots: ['shoes', 'Fluffy boots'],
  heels: ['shoes', 'Heels'], sandals: ['shoes', 'Sandals'], flats: ['shoes', 'Flats'], loafers: ['shoes', 'Loafers'],
  beanie: ['hat', 'Beanie'], cap: ['hat', 'Cap'], beret: ['hat', 'Beret'], buckethat: ['hat', 'Bucket hat'],
  cowboyhat: ['hat', 'Cowboy hat'], headband: ['hat', 'Headband'], bandana: ['hat', 'Bandana'], headscarf: ['hat', 'Headscarf'],
  sunglasses: ['eyewear', 'Sunglasses'], shieldshades: ['eyewear', 'Shield shades'], glasses: ['eyewear', 'Glasses'],
  necklace: ['neck', 'Necklace'], choker: ['neck', 'Choker'], pearls: ['neck', 'Pearls'], scarf: ['neck', 'Scarf'],
  belt: ['belt', 'Belt'], studbelt: ['belt', 'Studded belt'], chainbelt: ['belt', 'Chain belt'],
  socks: ['legwear', 'Socks'], kneesocks: ['legwear', 'Knee socks'], tights: ['legwear', 'Tights'],
  fishnets: ['legwear', 'Fishnets'], legwarmers: ['legwear', 'Leg warmers'],
  handbag: ['bag', 'Handbag'], shoulderbag: ['bag', 'Shoulder bag'], tote: ['bag', 'Tote bag'], crossbody: ['bag', 'Crossbody bag'],
} as const satisfies Record<string, readonly [Slot, string]>;
export type TypeId = keyof typeof TYPES;
export const TYPE_IDS = Object.keys(TYPES) as [TypeId, ...TypeId[]];
export const slotOf = (t: TypeId): Slot => TYPES[t][0];

export const PATTERNS = ['solid', 'stripes', 'pinstripe', 'plaid', 'gingham', 'polka', 'leopard', 'zebra', 'cow', 'camo', 'floral', 'hearts', 'stars', 'tiedye'] as const;
export const FINISHES = ['cotton', 'denim', 'leather', 'knit', 'satin', 'fluffy', 'glitter', 'sheer'] as const;
export const NECKLINES = ['crew', 'v', 'scoop', 'square', 'strap', 'halter', 'strapless', 'offshoulder', 'collar', 'high'] as const;
export const SLEEVES = ['none', 'short', 'puff', 'elbow', 'long', 'bell'] as const;
export const LENGTHS = ['mini', 'short', 'regular', 'long'] as const;
export const FITS = ['tight', 'regular', 'baggy', 'flare'] as const;
export const CUTS = ['aline', 'pleated', 'pencil', 'ruffle'] as const;
export const GRAPHICS = ['none', 'star', 'heart', 'butterfly', 'cherry', 'flower', 'skull', 'lightning', 'number'] as const;

export interface ItemSpec {
  type: TypeId;
  color: string;
  accent: string;
  pattern: (typeof PATTERNS)[number];
  finish: (typeof FINISHES)[number];
  neckline: (typeof NECKLINES)[number];
  sleeve: (typeof SLEEVES)[number];
  length: (typeof LENGTHS)[number];
  fit: (typeof FITS)[number];
  cut: (typeof CUTS)[number];
  graphic: (typeof GRAPHICS)[number];
  /** Lace, fur or contrast edging. */
  trim: boolean;
  platform: boolean;
}

const base: Omit<ItemSpec, 'type'> = {
  color: '#f27bb5', accent: '#ffffff', pattern: 'solid', finish: 'cotton', neckline: 'crew', sleeve: 'none',
  length: 'regular', fit: 'regular', cut: 'aline', graphic: 'none', trim: false, platform: false,
};

/** What each type looks like when the description leaves things out. */
export const DEFAULTS: Partial<Record<TypeId, Partial<ItemSpec>>> = {
  tshirt: { sleeve: 'short' }, tank: { neckline: 'scoop', color: '#ffffff', fit: 'tight' },
  cami: { neckline: 'strap', fit: 'tight', trim: true, finish: 'satin' }, tube: { neckline: 'strapless', fit: 'tight', length: 'short' },
  halter: { neckline: 'halter', fit: 'tight' }, corset: { neckline: 'strapless', fit: 'tight', finish: 'satin', color: '#2b2530' },
  shirt: { neckline: 'collar', sleeve: 'long', color: '#ffffff' }, polo: { neckline: 'collar', sleeve: 'short' },
  sweater: { sleeve: 'long', finish: 'knit' }, hoodie: { sleeve: 'long', fit: 'baggy', color: '#a9a6b4' },
  turtleneck: { neckline: 'high', sleeve: 'long', fit: 'tight', color: '#2b2530' },
  jeans: { finish: 'denim', color: '#4a6d9e', length: 'long' }, trousers: { color: '#2b2530', length: 'long' },
  cargos: { color: '#7c7a4e', fit: 'baggy', length: 'long' }, joggers: { fit: 'baggy', length: 'long' },
  leggings: { fit: 'tight', color: '#2b2530', length: 'long' }, shorts: { length: 'mini', finish: 'denim', color: '#7ea3cf' },
  skirt: { length: 'mini' },
  dress: { neckline: 'strap', length: 'short' }, jumpsuit: { neckline: 'v', length: 'long' },
  dungarees: { finish: 'denim', color: '#5b80b2', neckline: 'square', length: 'long' },
  jacket: { sleeve: 'long', neckline: 'collar', finish: 'denim', color: '#6d92c4' }, blazer: { sleeve: 'long', neckline: 'v', color: '#2b2530' },
  cardigan: { sleeve: 'long', neckline: 'v', finish: 'knit' }, puffer: { sleeve: 'long', neckline: 'high', fit: 'baggy', finish: 'satin' },
  coat: { sleeve: 'long', neckline: 'v', length: 'long', color: '#b98d5e' }, ziphoodie: { sleeve: 'long', neckline: 'crew' },
  waistcoat: { neckline: 'v', color: '#8a8794' },
  sneakers: { color: '#ffffff', accent: '#f27bb5' }, hightops: { color: '#2b2530' }, ankleboots: { color: '#2b2530', finish: 'leather' },
  kneeboots: { color: '#2b2530', finish: 'leather' }, cowboyboots: { color: '#a03a2e', finish: 'leather' },
  fluffyboots: { color: '#c99b68', trim: true }, heels: { finish: 'leather' }, sandals: { color: '#8a5a3a' },
  flats: { finish: 'satin' }, loafers: { color: '#2b2530', finish: 'leather' },
  beanie: { finish: 'knit' }, beret: { color: '#2b2530' }, cowboyhat: { color: '#c08a58' }, bandana: { pattern: 'polka' },
  headscarf: { finish: 'satin' }, sunglasses: { color: '#2b2530' }, shieldshades: { color: '#8b5fc0' }, glasses: { color: '#2b2530' },
  necklace: { color: '#f2c14e', graphic: 'heart' }, choker: { color: '#2b2530' }, pearls: { color: '#fff6ea' }, scarf: { finish: 'knit' },
  belt: { color: '#7a4a2e', accent: '#f2c14e', finish: 'leather' }, studbelt: { color: '#2b2530', accent: '#d9dbe6', finish: 'leather' },
  chainbelt: { color: '#d9dbe6' }, socks: { color: '#ffffff' }, kneesocks: { color: '#ffffff' }, tights: { color: '#2b2530', finish: 'sheer' },
  fishnets: { color: '#2b2530' }, legwarmers: { finish: 'knit' },
  handbag: { finish: 'leather' }, shoulderbag: { finish: 'leather', color: '#7a4a2e' }, tote: { color: '#efe3cc' }, crossbody: { finish: 'leather' },
};

export const makeSpec = (type: TypeId, over: Partial<ItemSpec> = {}): ItemSpec => ({ ...base, ...DEFAULTS[type], ...over, type });

/* ---------- Avatar ---------- */
export const BODY_IDS = ['slim', 'average', 'curvy', 'full', 'athletic', 'broad'] as const;
export const HAIR_GROUPS = {
  'Straight and wavy': ['long', 'waves', 'bob', 'ponytail', 'pigtails', 'buns', 'braids', 'pixie', 'short', 'buzz'],
  Curly: ['curls', 'bigcurls', 'curlybob', 'curlypony', 'curlyshort'],
  'Coily and afro': ['afro', 'roundfro', 'twa', 'afropuffs', 'highpuff', 'bantu'],
  'Braids, twists and locs': ['boxbraids', 'cornrows', 'twists', 'locs', 'shortlocs'],
} as const;
export const HAIR_IDS = ['long', 'waves', 'bob', 'ponytail', 'pigtails', 'buns', 'braids', 'pixie', 'short', 'buzz', 'curls', 'bigcurls', 'curlybob', 'curlypony', 'curlyshort', 'afro', 'roundfro', 'twa', 'afropuffs', 'highpuff', 'bantu', 'boxbraids', 'cornrows', 'twists', 'locs', 'shortlocs'] as const;
export const FRINGE_IDS = ['middle', 'side', 'curtain', 'full', 'wispy', 'none'] as const;
/** Coily hair, braids and locs are styled off the face. */
export const hasFringe = (h: (typeof HAIR_IDS)[number]) => h !== 'buzz' && !([...HAIR_GROUPS['Coily and afro'], ...HAIR_GROUPS['Braids, twists and locs']] as string[]).includes(h);
export const HIGHLIGHT_IDS = ['fine', 'balayage', 'tips', 'chunky'] as const;
export const POSES = ['stand', 'hip', 'wave', 'peace'] as const;
export type Pose = (typeof POSES)[number];
export const EYE_IDS = ['doe', 'almond', 'sleepy', 'round'] as const;
export const BROW_IDS = ['thin', 'soft', 'bold'] as const;

export interface Avatar {
  body: (typeof BODY_IDS)[number];
  skin: string;
  hair: (typeof HAIR_IDS)[number];
  fringe: (typeof FRINGE_IDS)[number];
  hairColor: string;
  /** Highlight colour, if any. */
  streaks: string | null;
  highlights: (typeof HIGHLIGHT_IDS)[number];
  eyes: (typeof EYE_IDS)[number];
  eyeColor: string;
  brows: (typeof BROW_IDS)[number];
  lips: string;
  shadow: string | null;
  lashes: boolean;
  blush: boolean;
  freckles: boolean;
  beautySpot: boolean;
}

export const SKINS = ['#fbe3d6', '#f6cfb5', '#eab894', '#d99c72', '#c07f53', '#a0633d', '#7c472b', '#553020'];
export const HAIR_COLORS = ['#2a2024', '#4d2f24', '#7d4a2c', '#a9713e', '#e0b766', '#f5e0a3', '#b8452b', '#8f1f3a', '#f27bb5', '#8b5fc0', '#4f8fd8', '#d9dbe6'];
export const EYE_COLORS = ['#4a2c1e', '#80522d', '#7f8a3c', '#3f8f5b', '#3f86c4', '#7d8fa3', '#8b5fc0'];
export const LIP_COLORS = ['#c9776c', '#e0708f', '#d0305a', '#8d3a3f', '#a86a4e', '#6b2a48'];
export const SHADOW_COLORS = ['#7fc4f2', '#f59ac6', '#b79ae8', '#8fd6a5', '#c99b68', '#7a7285'];

export const DEFAULT_AVATAR: Avatar = {
  body: 'average', skin: '#eab894', hair: 'long', fringe: 'side', hairColor: '#4d2f24', streaks: null, highlights: 'fine', eyes: 'doe',
  eyeColor: '#80522d', brows: 'soft', lips: '#e0708f', shadow: null, lashes: true, blush: true, freckles: false, beautySpot: false,
};
