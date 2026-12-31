import { useState } from 'react';
import { CEM, MATS, addedMat, isMgr, kindOf, matUsed, rateOf, useStore } from '../lib/state.js';
import { removeMaterial, setRate } from '../lib/actions.js';
import { Btn, Cell, Check, Help, Sure, Table } from '../components.jsx';
import MatForm from './Material.jsx';

const LOADS = ['Full Trolley', 'Half Trolley', 'Full Loader', 'Half Loader'], ALL = [...LOADS, 'Bag', 'Piece'];
export default function Rates() {
  useStore(); const [all, setAll] = useState(false), [add, setAdd] = useState(false), of = k => MATS.filter(m => kindOf(m) === k);
  const groups = [['Cement', CEM, ['Bag']], ['Blocks', of('Piece'), ['Piece']], ['Rait, crush, mitti', of('load'), LOADS]];
  return <>{add ? <div className="panel mb"><h2>New material</h2><MatForm done={() => setAdd(false)} /></div> : <Btn className="mb" onClick={() => setAdd(true)}>+ New material</Btn>}
    {groups.map(([g, mats, own]) => { const cols = ALL.filter(c => all || own.includes(c) || mats.some(m => rateOf(m, c)));   // a rate that was written is never hidden
      return <div className="panel mb" key={g}><h2>{g}</h2><Table stack={cols.length > 1} head={['Material', ...cols.map(c => '>' + (c === 'Bag' ? 'Rs per bag' : c === 'Piece' ? 'Rs per piece' : c))]}>{mats.map(m => <tr key={m}><td><b>{m}</b>{!isMgr() && addedMat(m) && !matUsed(m) && <> <Sure className="btn ghost sm red" ask="Tap again to delete" onSure={() => removeMaterial(m)}>Delete</Sure></>}</td>{cols.map(c => <td key={c} className="r"><Cell value={rateOf(m, c)} placeholder="–" aria-label={m + ' ' + c} onSave={v => setRate(m, c, v)} /></td>)}</tr>)}</Table></div>; })}
    <Check on={all} set={setAll}>Show every kind of load for every material</Check>
    <Help>Type a new rate and press Enter; it is saved by itself. New orders take their rate from here, and you can change it on any order. Half n half takes half of each material's full trolley or full loader rate. A material you added can be deleted only while nothing has been written with it.</Help></>;
}
