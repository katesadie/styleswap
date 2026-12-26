import { useState } from 'react';
import { POSES, type ItemSpec, type Pose } from '../shared/catalog.ts';
import type { Item } from '../shared/schemas.ts';
import type { Game } from './App.tsx';
import { Doll } from './ui.tsx';

export const POSE_LABEL: Record<Pose, string> = { stand: 'Standing', hip: 'Hand on hip', wave: 'Wave', peace: 'Peace sign' };
export interface ChosenLook { itemIds: string[]; tucked: boolean; bootsOver: boolean; pose: Pose }
interface Option { key: string; name: string; items: Item[]; tucked: boolean; bootsOver: boolean }

/** Pick what you're wearing now or a saved look, then strike a pose. */
export function useLook(game: Game) {
  const now: Option = { key: 'now', name: 'Wearing now', items: game.worn, tucked: game.tucked, bootsOver: game.bootsOver };
  const options = [now, ...game.state.outfits.map((o) => ({ ...o, key: o.id }))].filter((o) => o.items.length);
  const [key, setKey] = useState(options[0]?.key ?? 'now');
  const [pose, setPose] = useState<Pose>('hip');
  const chosen = options.find((o) => o.key === key) ?? options[0];
  const look: ChosenLook | null = chosen ? { itemIds: chosen.items.map((i) => i.id), tucked: chosen.tucked, bootsOver: chosen.bootsOver, pose } : null;
  const avatar = game.state.me.avatar;
  const specs = (o: Option): ItemSpec[] => o.items.map((i) => i.spec);
  const picker = chosen ? (
    <div className="look-picker">
      <div className="stage big-doll"><Doll avatar={avatar} items={specs(chosen)} opts={{ ...chosen, pose }} label="You in this look" /></div>
      <div>
        <fieldset><legend>Your look</legend><div className="pics looks">{options.map((o) => <button type="button" key={o.key} aria-pressed={o.key === chosen.key} onClick={() => setKey(o.key)}><Doll avatar={avatar} items={specs(o)} opts={o} label="" /><span>{o.name}</span></button>)}</div></fieldset>
        <fieldset><legend>Pose</legend><div className="tabs">{POSES.map((p) => <button type="button" key={p} aria-pressed={p === pose} onClick={() => setPose(p)}>{POSE_LABEL[p]}</button>)}</div></fieldset>
      </div>
    </div>
  ) : <p className="hint">Your doll isn’t wearing anything yet. <button type="button" className="link" onClick={() => game.go('dress')}>Get dressed first</button></p>;
  return { look, picker };
}
