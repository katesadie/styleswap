import { useSyncExternalStore } from 'react';
import { radio, STATIONS } from './radio.ts';

const useRadio = () => useSyncExternalStore(radio.subscribe, radio.get);

export function Boombox() {
  const { on, station, volume } = useRadio();
  const s = STATIONS[station]!;
  return (
    <section className={'boombox' + (on ? ' playing' : '')} aria-label="Radio">
      <div className="handle" />
      <div className="speaker" />
      <div className="deck">
        <div className="lcd"><strong>{s.name}</strong><span>{on ? `♪ ${s.style}` : 'Off'}</span></div>
        <div className="deck-keys">
          <button type="button" aria-label="Previous station" onClick={() => radio.tune(-1)}>◀◀</button>
          <button type="button" className="play" aria-label={on ? 'Turn radio off' : 'Turn radio on'} onClick={radio.toggle}>{on ? '■' : '▶'}</button>
          <button type="button" aria-label="Next station" onClick={() => radio.tune(1)}>▶▶</button>
        </div>
        <input type="range" min="0" max="1" step="0.05" value={volume} aria-label="Volume" onChange={(e) => radio.volume(Number(e.target.value))} />
      </div>
      <div className="speaker" />
    </section>
  );
}
/** Always within reach, whichever screen you're on. */
export function RadioButton() {
  const { on, station } = useRadio();
  return <button type="button" className="task radio-button" aria-pressed={on} title={on ? STATIONS[station]!.name : 'Radio'} onClick={radio.toggle}>{on ? '■' : '▶'} Radio</button>;
}
