/**
 * Turns "baggy light-blue jeans with stars" into a garment spec.
 * No AI service: a tokeniser, a vocabulary with synonyms, and typo tolerance.
 */
import { DEFAULTS, makeSpec, slotOf, TYPES, type ItemSpec, type TypeId } from './catalog.ts';

type Attr = Exclude<keyof ItemSpec, 'type' | 'color' | 'accent'>;
export interface Understood { words: string; meaning: string }
export interface Description { spec: ItemSpec; understood: Understood[]; ignored: string[]; guessedType: boolean }

export const COLOURS: Record<string, string> = {
  black: '#2b2530', white: '#ffffff', cream: '#f7ecd6', ivory: '#fbf3e2', beige: '#dcc7a1', nude: '#e3bfa3', tan: '#c99b68', camel: '#b98d5e',
  brown: '#7a4a2e', chocolate: '#54301f', grey: '#a9a6b4', charcoal: '#54505e', silver: '#d9dbe6', gold: '#e3b04b',
  red: '#d0303f', burgundy: '#6d1f33', maroon: '#6d1f33', wine: '#6d1f33', cherry: '#b81d3c', pink: '#f27bb5', 'hot pink': '#ee3f9b', 'baby pink': '#fbbfd9', fuchsia: '#d9309a', magenta: '#cc2f8f',
  coral: '#f58270', peach: '#fbbf9b', orange: '#f0863c', rust: '#a8502b', yellow: '#f7d44c', mustard: '#cf9f2f', lime: '#b7d43a', green: '#4f9b58', olive: '#7c7a4e', khaki: '#a3986a', sage: '#a7b797', mint: '#a9e0c5', emerald: '#1f7d5b',
  teal: '#2b8a8a', turquoise: '#45c0c4', blue: '#4f8fd8', 'baby blue': '#a9d3f5', navy: '#29365f', 'royal blue': '#3355c0', indigo: '#46439a', purple: '#8b5fc0', lilac: '#c9aee8', lavender: '#c9bdec', violet: '#7a4fc0', plum: '#643257',
};
const COLOUR_SYNONYMS: Record<string, string> = { gray: 'grey', 'light blue': 'baby blue', 'sky blue': 'baby blue', 'powder blue': 'baby blue', 'light pink': 'baby pink', 'pale pink': 'baby pink', 'pastel pink': 'baby pink', 'neon pink': 'hot pink', 'bright pink': 'hot pink', 'off white': 'cream', golden: 'gold', 'dark blue': 'navy', 'navy blue': 'navy', aqua: 'turquoise', 'lime green': 'lime', 'olive green': 'olive', 'mint green': 'mint', 'army green': 'olive' };

const TYPE_WORDS: Record<TypeId, string> = {
  tshirt: 'tshirt|t shirt|tee|tee shirt|baby tee|graphic tee|top|shirt sleeve|jersey top', tank: 'tank|tank top|vest|vest top|singlet|wifebeater|sleeveless top', cami: 'cami|camisole|spaghetti top|strappy top|slip top',
  tube: 'tube top|boob tube|bandeau|strapless top', halter: 'halter|halter top|halterneck|halter neck', corset: 'corset|bustier|corset top', shirt: 'shirt|blouse|button up|button down|flannel|flannel shirt|button up shirt',
  polo: 'polo|polo shirt|golf shirt|golfer|rugby shirt', sweater: 'sweater|jumper|jersey|pullover|knit jumper|sweatshirt|crewneck', hoodie: 'hoodie|hoody|hooded sweatshirt', turtleneck: 'turtleneck|turtle neck|polo neck|poloneck|roll neck',
  jeans: 'jeans|jean|denims|denim pants', trousers: 'trousers|pants|slacks|chinos|suit pants|linen pants|dress pants', cargos: 'cargos|cargo|cargo pants|combat pants|parachute pants', joggers: 'joggers|track pants|trackpants|tracksuit pants|tracksuit bottoms|sweatpants|jogging pants|sweats',
  leggings: 'leggings|legging|tights pants|yoga pants|gym tights', shorts: 'shorts|short pants|hot pants|jorts|denim shorts|cargo shorts|bermudas', skirt: 'skirt|miniskirt|mini skirt|maxi skirt|midi skirt|skort|denim skirt|tennis skirt',
  dress: 'dress|sundress|gown|frock|minidress|mini dress|maxi dress|slip dress|bodycon dress|sun dress', jumpsuit: 'jumpsuit|playsuit|romper|catsuit|onesie', dungarees: 'dungarees|overalls|dungaree|pinafore',
  jacket: 'jacket|denim jacket|jean jacket|leather jacket|biker jacket|bomber|bomber jacket|fur jacket|windbreaker', blazer: 'blazer|suit jacket', cardigan: 'cardigan|cardi|shrug|bolero|kimono', puffer: 'puffer|puffer jacket|puffa|quilted jacket|padded jacket',
  coat: 'coat|trench|trench coat|overcoat|fur coat|raincoat|afghan coat', ziphoodie: 'zip hoodie|zip up|zip up hoodie|zip-up|tracksuit top|track jacket|tracksuit jacket', waistcoat: 'waistcoat|gilet|body warmer|suit vest|sweater vest',
  sneakers: 'sneakers|sneaker|trainers|takkies|tekkies|tackies|running shoes|shoes|skate shoes|plimsolls', hightops: 'high tops|hightops|high top|high top sneakers|canvas high tops', ankleboots: 'boots|boot|ankle boots|combat boots|chelsea boots|army boots|lace up boots',
  kneeboots: 'knee high boots|knee boots|knee length boots|go go boots|gogo boots|long boots|thigh high boots', cowboyboots: 'cowboy boots|cowgirl boots|western boots', fluffyboots: 'fluffy boots|fur boots|sheepskin boots|snow boots|slipper boots',
  heels: 'heels|heel|high heels|stilettos|pumps|platforms|kitten heels|court shoes', sandals: 'sandals|sandal|slides|flip flops|slops|plakkies|slip slops', flats: 'flats|ballet flats|ballet pumps|ballerinas|pumps flat|mary janes', loafers: 'loafers|loafer|school shoes|brogues|moccasins',
  beanie: 'beanie|knit hat|woolly hat', cap: 'cap|baseball cap|trucker cap|trucker hat|trucker', beret: 'beret|baker boy hat|newsboy cap', buckethat: 'bucket hat|sun hat|sunhat|hat|sporty', cowboyhat: 'cowboy hat|cowgirl hat|western hat',
  headband: 'headband|alice band|hairband|hair band', bandana: 'bandana|bandanna|kerchief', headscarf: 'headscarf|head scarf|hijab|doek|head wrap|headwrap',
  sunglasses: 'sunglasses|sunnies|shades|sun glasses', shieldshades: 'shield sunglasses|shield shades|visor sunglasses|visor shades|wraparound sunglasses|rimless sunglasses', glasses: 'glasses|spectacles|specs|reading glasses',
  necklace: 'necklace|pendant|chain|locket', choker: 'choker', pearls: 'pearls|pearl necklace|beads|beaded necklace', scarf: 'scarf|shawl', belt: 'belt|waist belt', studbelt: 'studded belt|stud belt|grommet belt', chainbelt: 'chain belt|belly chain|waist chain',
  socks: 'socks|sock|ankle socks', kneesocks: 'knee socks|knee high socks|long socks|thigh high socks', tights: 'tights|stockings|pantyhose|hose', fishnets: 'fishnets|fishnet|fishnet tights|fishnet stockings', legwarmers: 'leg warmers|legwarmers',
  handbag: 'handbag|bag|purse|hand bag|clutch|mini bag', shoulderbag: 'shoulder bag|baguette bag|baguette|saddle bag|sling', tote: 'tote|tote bag|shopper|canvas bag|book bag', crossbody: 'crossbody|cross body|crossbody bag|cross body bag|messenger bag|satchel|sling bag',
};

/** phrase -> [attribute, value, label]. */
const DETAIL_WORDS: [string, Attr, string | boolean][] = [
  ['striped|stripes|stripe|stripy|breton', 'pattern', 'stripes'], ['pinstripe|pinstriped|pin stripe', 'pattern', 'pinstripe'], ['plaid|tartan|checked|flannel|check', 'pattern', 'plaid'], ['gingham|checkered|chequered|checkerboard', 'pattern', 'gingham'],
  ['polka dot|polka dots|polkadot|polka|dots|dotty|spotty|spotted', 'pattern', 'polka'], ['leopard|leopard print|cheetah|cheetah print|animal print', 'pattern', 'leopard'], ['zebra|zebra print|tiger|tiger print', 'pattern', 'zebra'], ['cow|cow print|cowhide', 'pattern', 'cow'],
  ['camo|camouflage|army print', 'pattern', 'camo'], ['floral|flowery|flowers|floral print|flower print|hibiscus', 'pattern', 'floral'], ['hearts|heart print', 'pattern', 'hearts'], ['stars|star print|starry', 'pattern', 'stars'], ['tie dye|tie dyed|tiedye|tie-dye', 'pattern', 'tiedye'],
  ['denim|jean', 'finish', 'denim'], ['leather|pleather|faux leather|patent|vinyl|suede', 'finish', 'leather'], ['knit|knitted|wool|woollen|woolly|ribbed|cable knit|crochet|crocheted', 'finish', 'knit'], ['satin|silk|silky|velvet|shiny|velour|metallic', 'finish', 'satin'],
  ['fluffy|fur|furry|faux fur|fuzzy|fleece|shearling', 'finish', 'fluffy'], ['glitter|glittery|sparkly|sequin|sequins|sequinned|rhinestone|rhinestones|sparkle', 'finish', 'glitter'], ['sheer|mesh|see through|chiffon', 'finish', 'sheer'], ['cotton|linen', 'finish', 'cotton'],
  ['v neck|vneck|v-neck|plunging', 'neckline', 'v'], ['crew neck|round neck', 'neckline', 'crew'], ['scoop neck|scoop', 'neckline', 'scoop'], ['square neck', 'neckline', 'square'], ['strappy|spaghetti strap|spaghetti straps|spaghetti|thin straps', 'neckline', 'strap'],
  ['halter|halterneck|halter neck', 'neckline', 'halter'], ['strapless', 'neckline', 'strapless'], ['off the shoulder|off shoulder|bardot|off-the-shoulder', 'neckline', 'offshoulder'], ['collared|collar', 'neckline', 'collar'], ['high neck|mock neck', 'neckline', 'high'],
  ['sleeveless|no sleeves', 'sleeve', 'none'], ['short sleeve|short sleeves|short sleeved|cap sleeve|cap sleeves', 'sleeve', 'short'], ['puff sleeve|puff sleeves|puffy sleeves|puffed sleeves|puff sleeved', 'sleeve', 'puff'], ['three quarter sleeve|three quarter sleeves|elbow sleeve|elbow sleeves|3/4 sleeve', 'sleeve', 'elbow'],
  ['long sleeve|long sleeves|long sleeved|longsleeve', 'sleeve', 'long'], ['bell sleeve|bell sleeves|flared sleeves|flowy sleeves', 'sleeve', 'bell'],
  ['cropped|crop|mini|micro', 'length', 'mini'], ['short', 'length', 'short'], ['midi|knee length|capri|capris|three quarter', 'length', 'regular'], ['long|maxi|full length|floor length|ankle length|longline|oversized long', 'length', 'long'],
  ['tight|fitted|skinny|slim|bodycon|slim fit|skin tight', 'fit', 'tight'], ['regular fit|straight|straight leg|classic', 'fit', 'regular'], ['baggy|oversized|loose|wide leg|slouchy|relaxed|big|wide|boyfriend', 'fit', 'baggy'], ['flared|flare|flares|bootcut|boot cut|bell bottom|bell bottoms', 'fit', 'flare'],
  ['pleated|pleats', 'cut', 'pleated'], ['pencil|bodycon', 'cut', 'pencil'], ['ruffle|ruffled|ruffles|frilly|tiered|rara|ra ra', 'cut', 'ruffle'], ['a line|skater|circle|flowy', 'cut', 'aline'],
  ['star', 'graphic', 'star'], ['heart', 'graphic', 'heart'], ['butterfly|butterflies', 'graphic', 'butterfly'], ['cherry print|cherries', 'graphic', 'cherry'], ['flower|daisy|rose', 'graphic', 'flower'], ['skull|skulls', 'graphic', 'skull'], ['lightning|lightning bolt|bolt', 'graphic', 'lightning'], ['number|varsity|football|sporty|soccer', 'graphic', 'number'],
  ['lace|lacy|lace trim|trim|trimmed|fur trim|fur trimmed|fur collar|ringer', 'trim', true], ['platform|platforms|chunky|flatform', 'platform', true],
];
const LABEL: Partial<Record<Attr, string>> = { neckline: 'neck', sleeve: 'sleeves', length: 'length', fit: 'fit', cut: 'cut', graphic: 'picture', platform: 'platform sole', trim: 'trim' };
/** Words that mean different lengths depending on the garment. */
const FILLER = new Set('a an and the with of my some pair in on it its is has have that this are to from for i got own like really very kind style coloured colored color colour print printed pattern patterned design detail details fabric material them their at also but which little nice cute pretty favourite old new y2k vintage'.split(' '));

type Entry = { kind: 'type'; type: TypeId } | { kind: 'detail'; attr: Attr; value: string | boolean } | { kind: 'colour'; hex: string; name: string };
const LEXICON = new Map<string, Entry[]>();
const put = (phrase: string, e: Entry) => { const k = clean(phrase).join(' '); LEXICON.set(k, [...(LEXICON.get(k) ?? []), e]); };
function clean(text: string) { return text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9/]+/g, ' ').trim().split(' ').filter(Boolean); }
for (const [type, words] of Object.entries(TYPE_WORDS)) for (const w of words.split('|')) put(w, { kind: 'type', type: type as TypeId });
for (const [words, attr, value] of DETAIL_WORDS) for (const w of words.split('|')) put(w, { kind: 'detail', attr, value });
for (const [name, hex] of Object.entries(COLOURS)) put(name, { kind: 'colour', hex, name });
for (const [w, name] of Object.entries(COLOUR_SYNONYMS)) put(w, { kind: 'colour', hex: COLOURS[name]!, name });
const SINGLE_WORDS = [...LEXICON.keys()].filter((k) => !k.includes(' ') && k.length >= 4);

/** One edit (or a swapped pair of letters) apart. */
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

function shade(hex: string, dir: 'light' | 'dark') {
  const t = dir === 'light' ? 255 : 0, k = dir === 'light' ? 0.42 : 0.38;
  return '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join('');
}

export function describe(text: string): Description {
  const words = clean(text);
  const hits: { at: number; words: string; entries: Entry[]; mod?: 'light' | 'dark' }[] = [];
  const ignored: string[] = [];
  for (let i = 0; i < words.length;) {
    let used = 0;
    for (let n = Math.min(4, words.length - i); n > 0 && !used; n--) {
      const phrase = words.slice(i, i + n).join(' ');
      const e = LEXICON.get(phrase);
      if (e) { hits.push({ at: i, words: phrase, entries: e }); used = n; }
    }
    if (!used) {
      const w = words[i]!;
      const next = words[i + 1] ? LEXICON.get(words[i + 1]!) : undefined;
      const mod = /^(light|pale|pastel|baby)$/.test(w) ? 'light' : /^(dark|deep)$/.test(w) ? 'dark' : null;
      const colour = next?.find((e) => e.kind === 'colour');
      if (mod && next) { hits.push({ at: i, words: `${w} ${words[i + 1]}`, entries: colour ? [colour] : next, mod }); used = 2; }
      else if (FILLER.has(w)) used = 1;
      else {
        const guess = w.length >= 4 ? SINGLE_WORDS.find((k) => near(w, k)) : undefined;
        if (guess) hits.push({ at: i, words: w, entries: LEXICON.get(guess)! }); else ignored.push(w);
        used = 1;
      }
    }
    i += used;
  }

  // English puts the thing last ("denim jacket"), unless "with" starts a detail.
  const withAt = words.findIndex((w) => w === 'with' || w === 'has');
  const typed = hits.filter((h) => h.entries.some((e) => e.kind === 'type'));
  const main = typed.filter((h) => withAt < 0 || h.at < withAt).at(-1) ?? typed.at(0);
  const typeOf = (h: typeof main) => (h?.entries.find((e) => e.kind === 'type') as { type: TypeId } | undefined)?.type;
  let type = typeOf(main) ?? null;
  const has = (w: RegExp) => w.test(words.join(' '));
  if (!type && has(/\b(flares|bootcut)\b/)) type = 'jeans';
  if (type === 'jacket' && has(/\bpuff(er|a)\b/)) type = 'puffer';
  // A colour can split a name: "knee high white boots".
  if (type === 'ankleboots' && has(/\b(knee|thigh)\b/)) type = 'kneeboots';
  if (type === 'ankleboots' && has(/\b(cowboy|cowgirl|western)\b/)) type = 'cowboyboots';
  if (type === 'ankleboots' && has(/\b(fluffy|fur|furry|sheepskin)\b/)) type = 'fluffyboots';
  if (type === 'socks' && has(/\b(knee|thigh)\b/)) type = 'kneesocks';
  const guessedType = !type;
  const spec = makeSpec(type ?? 'tshirt');
  const understood: Understood[] = [];
  if (main && type) understood.push({ words: main.words, meaning: TYPES[type][1] });
  const slot = slotOf(spec.type);

  // Garment nouns that also say something about fabric or length.
  const noun = main?.words ?? '';
  const implied: [RegExp, Partial<ItemSpec>][] = [
    [/leather|biker/, { finish: 'leather', color: '#2b2530' }], [/\bfur\b|afghan/, { finish: 'fluffy' }], [/^denim|^jean jacket|jorts/, { finish: 'denim' }], [/^mini|baby tee/, { length: 'mini' }],
    [/maxi|gown/, { length: 'long' }], [/midi/, { length: 'regular' }], [/tennis/, { cut: 'pleated', color: '#ffffff' }], [/bodycon/, { cut: 'pencil', fit: 'tight' }], [/flannel/, { pattern: 'plaid', color: '#b8303a', accent: '#f2c14e' }],
    [/bomber|windbreaker/, { finish: 'satin' }], [/playsuit|romper/, { length: 'mini' }], [/chinos/, { color: '#c9b48a' }], [/platforms/, { platform: true }], [/baby tee/, { fit: 'tight' }], [/slip dress/, { finish: 'satin', trim: true }], [/silver|gold/, {}],
    [/sweater vest/, { finish: 'knit' }], [/track jacket|tracksuit/, { trim: false }],
  ];
  for (const [re, over] of implied) if (re.test(noun)) Object.assign(spec, over);

  let colours = hits.flatMap((h) => { const c = h.entries.find((e) => e.kind === 'colour'); return c?.kind === 'colour' ? [{ hex: h.mod ? shade(c.hex, h.mod) : c.hex, name: h.words, at: h.at }] : []; });
  const patternHit = hits.find((h) => h.entries.some((e) => e.kind === 'detail' && e.attr === 'pattern'));
  const explicit = new Set<Attr>();
  for (const h of hits) {
    if (h === main) { if (h.words !== 'flannel shirt' && h.words !== 'flannel') continue; }
    for (const e of h.entries) {
      if (e.kind !== 'detail') continue;
      const { attr, value } = e;
      if (attr === 'length' && explicit.has('length')) continue;
      if (attr === 'cut' && slot !== 'bottom' && slot !== 'dress') continue;
      if (attr === 'neckline' && !['top', 'dress'].includes(slot)) continue;
      if (attr === 'sleeve' && !['top', 'dress', 'outer'].includes(slot)) continue;
      if (attr === 'platform' && slot !== 'shoes') continue;
      if (attr === 'graphic' && h.words === 'sporty') continue;
      if (h.entries.length > 1 && attr === 'fit' && value === 'tight' && slot === 'bottom' && spec.type === 'skirt') continue;
      // "fur collar" and "lace trim" are edges, not the whole fabric.
      Object.assign(spec, { [attr]: value });
      explicit.add(attr);
      understood.push({ words: h.words, meaning: typeof value === 'boolean' ? LABEL[attr]! : LABEL[attr] ? `${NICE[value] ?? value} ${LABEL[attr]}` : NICE[value] ?? value });
    }
  }
  // "denim" already says blue unless a colour is given.
  if (spec.finish === 'denim' && !colours.length && DEFAULTS[spec.type]?.finish !== 'denim') spec.color = '#5b80b2';
  if (spec.finish === 'denim' && colours[0] && COLOURS['baby blue'] === colours[0].hex) colours[0].hex = '#9fc0e2';
  if (spec.finish === 'denim' && colours[0]?.hex === COLOURS.blue) colours[0].hex = '#5b80b2';
  const lightDenim = hits.find((h) => h.mod && !h.entries.some((e) => e.kind === 'colour'));
  if (lightDenim) spec.color = shade(spec.color, lightDenim.mod!);

  // "with pink stars": a colour after "with" belongs to the detail.
  if (withAt >= 0 && colours.length === 1 && colours[0]!.at > withAt && (spec.graphic !== 'none' || patternHit || spec.trim)) {
    spec.accent = colours[0]!.hex; understood.push({ words: colours[0]!.name, meaning: `${colours[0]!.name} details` }); colours = [];
  }
  if (colours[0]) { spec.color = colours[0].hex; understood.push({ words: colours[0].name, meaning: `${colours[0].name}` }); }
  else if (spec.pattern !== 'solid') Object.assign(spec, PATTERN_COLOURS[spec.pattern], spec.accent !== '#ffffff' ? { accent: spec.accent } : {});
  if (colours[1]) { spec.accent = colours[1].hex; understood.push({ words: colours[1].name, meaning: `${colours[1].name} details` }); }
  // Keep prints and pictures visible.
  if (!colours[1] && close(spec.color, spec.accent)) {
    const dark = lum(spec.color) > 0.6;
    spec.accent = dark ? (spec.graphic !== 'none' || spec.pattern === 'hearts' || spec.pattern === 'polka' || spec.pattern === 'floral' ? '#ee3f9b' : '#2b2530') : '#ffffff';
  }
  return { spec, understood, ignored, guessedType };
}

const PATTERN_COLOURS: Partial<Record<ItemSpec['pattern'], Partial<ItemSpec>>> = {
  leopard: { color: '#d9a566' }, zebra: { color: '#ffffff', accent: '#2b2530' }, cow: { color: '#ffffff', accent: '#2b2530' }, camo: { color: '#7c7a4e' },
  plaid: { color: '#b8303a', accent: '#f2c14e' }, tiedye: { color: '#8fd6a5', accent: '#f59ac6' }, stripes: { color: '#ffffff', accent: '#29365f' }, pinstripe: { color: '#54505e', accent: '#d9dbe6' }, gingham: { color: '#ffffff', accent: '#f27bb5' },
};
const NICE: Record<string, string> = { v: 'V', polka: 'polka dots', leopard: 'leopard print', zebra: 'zebra print', cow: 'cow print', tiedye: 'tie-dye', offshoulder: 'off-the-shoulder', strap: 'strappy', none: 'no', mini: 'short', short: 'short', regular: 'medium', aline: 'A-line' };
const lum = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 255;
const close = (a: string, b: string) => [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 90;
export { lum };
