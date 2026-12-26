/** Contact sheets for eyeballing hair, highlights, poses and tricky layers. */
import { BODY_IDS, DEFAULT_AVATAR, FRINGE_IDS, HAIR_COLORS, HAIR_IDS, HIGHLIGHT_IDS, makeSpec as m, POSES, SKINS, type Avatar, type ItemSpec, type Pose } from '../shared/catalog.ts';
import { drawDoll, Sprite, type LookOptions } from '../shared/art/index.ts';
import { savePng } from './png.ts';

const doll = (o: Partial<Avatar>, items: ItemSpec[] = [], opts: LookOptions = {}) => drawDoll({ ...DEFAULT_AVATAR, ...o }, items, opts);
const grid = (list: Sprite[], cols: number, file: string, scale: number) => {
  const { w, h } = list[0]!;
  const s = new Sprite(cols * w, Math.ceil(list.length / cols) * h);
  list.forEach((d, i) => s.draw(d, (i % cols) * w, Math.floor(i / cols) * h));
  savePng(s, file, scale);
};
const tee = [m('tshirt', { color: '#7fc4f2' })];
grid(HAIR_IDS.map((hair, i) => doll({ hair, hairColor: HAIR_COLORS[[0, 1, 2, 4, 5, 6][i % 6]!]!, skin: SKINS[(i * 3) % 8]!, fringe: 'side' }, tee).crop(30, 0, 90, 142)), 9, '.data/hair.png', 2);
grid([...FRINGE_IDS.map((fringe) => doll({ fringe, hairColor: '#7d4a2c' }, tee)), ...FRINGE_IDS.map((fringe) => doll({ fringe, hair: 'bob', hairColor: '#e0b766' }, tee)),
  ...HIGHLIGHT_IDS.map((highlights) => doll({ highlights, streaks: '#e0b766', hairColor: '#4d2f24', hair: 'waves' }, tee)), doll({ highlights: 'chunky', streaks: '#f27bb5', hairColor: '#2a2024', fringe: 'middle' }, tee), doll({ highlights: 'balayage', streaks: '#c07f53', hairColor: '#2a2024', hair: 'curls' }, tee),
].map((s) => s.crop(35, 0, 80, 135)), 6, '.data/fringe.png', 3);
const outfits: [ItemSpec[], LookOptions][] = [
  [[m('jeans', { fit: 'regular' }), m('kneeboots', { platform: true }), m('tank')], {}], [[m('jeans', { fit: 'regular' }), m('kneeboots', { platform: true }), m('tank')], { bootsOver: true }],
  [[m('cargos'), m('cowboyboots'), m('cami')], {}], [[m('cargos'), m('cowboyboots'), m('cami')], { bootsOver: true }],
  [[m('leggings', { color: '#8b5fc0' }), m('fluffyboots'), m('tube')], {}], [[m('leggings', { color: '#8b5fc0' }), m('fluffyboots'), m('corset')], { bootsOver: true }],
  [[m('jeans', { fit: 'tight' }), m('kneesocks', { color: '#ff0000' }), m('halter'), m('sneakers')], {}], [[m('joggers'), m('kneesocks', { color: '#ff0000' }), m('sneakers')], {}],
];
grid([...outfits.map(([i, o]) => doll({ hair: 'pixie' }, i, o)), ...BODY_IDS.map((body) => doll({ body, hair: 'pixie' }))].map((s) => s.crop(30, 72, 90, 214)), 7, '.data/layers.png', 2);
grid(POSES.flatMap((pose: Pose, i) => [doll({ body: BODY_IDS[i]!, hair: 'curls' }, [m('jeans'), m('tank'), m('handbag')], { pose }), doll({ body: BODY_IDS[5 - i]!, hair: 'locs', skin: SKINS[6]! }, [m('jeans'), m('jacket', { trim: true }), m('tank'), m('crossbody')], { pose })]).map((s) => s.crop(13, 0, 124, 290)), 8, '.data/poses.png', 2);
import { drawScene, SCENE_IDS } from '../shared/art/scenes.ts';
grid(SCENE_IDS.map((id) => { const s = drawScene(id, 360, 300); s.draw(doll({ hair: 'boxbraids' }, [m('dress')], { pose: 'peace' }).crop(13, 0, 124, 290), 60, 8); s.draw(doll({ hair: 'bigcurls', fringe: 'wispy' }, [m('tube'), m('skirt')], { pose: 'wave' }).crop(13, 0, 124, 290), 150, 8); return s; }), 3, '.data/scenes.png', 1);
