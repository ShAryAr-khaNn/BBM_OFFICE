import { useState } from 'react';
import { CEM, MATS, rateOf, useStore } from '../lib/state.js';
import { setRate } from '../lib/actions.js';
import { Cell, Check, Help, Table } from '../components.jsx';

const LOADS = ['Full Trolley', 'Half Trolley', 'Full Loader', 'Half Loader'], ALL = [...LOADS, 'Bag', 'Piece'], block = m => m.startsWith('Block');
const GROUPS = [['Cement', CEM, ['Bag']], ['Blocks', MATS.filter(block), ['Piece']], ['Rait, crush, mitti', MATS.filter(m => !CEM.includes(m) && !block(m)), LOADS]];
export default function Rates() {
  useStore(); const [all, setAll] = useState(false);
  return <>{GROUPS.map(([g, mats, own]) => { const cols = ALL.filter(c => all || own.includes(c) || mats.some(m => rateOf(m, c)));   // a rate that was written is never hidden
    return <div className="panel mb" key={g}><h2>{g}</h2><Table stack={cols.length > 1} head={['Material', ...cols.map(c => '>' + (c === 'Bag' ? 'Rs per bag' : c === 'Piece' ? 'Rs per piece' : c))]}>{mats.map(m => <tr key={m}><td><b>{m}</b></td>{cols.map(c => <td key={c} className="r"><Cell value={rateOf(m, c)} placeholder="–" aria-label={m + ' ' + c} onSave={v => setRate(m, c, v)} /></td>)}</tr>)}</Table></div>; })}
    <Check on={all} set={setAll}>Show every kind of load for every material</Check>
    <Help>Type a new rate and press Enter; it is saved by itself. New orders take their rate from here, and you can change it on any order. Half n half takes half of each material's full trolley or full loader rate.</Help></>;
}
