import { MATS, rateOf, useStore } from '../lib/state.js';
import { setRate } from '../lib/actions.js';
import { Cell, Table } from '../components.jsx';

const COLS = ['Half Trolley', 'Full Trolley', 'Half Loader', 'Full Loader', 'Bag', 'Piece'];
export default function Rates() {
  useStore();
  return <div className="panel"><h2>Rate list</h2><Table head={['Material', ...COLS.map(c => '>' + c)]}>{MATS.map(m => <tr key={m}><td><b>{m}</b></td>{COLS.map(c => <td key={c} className="r"><Cell value={rateOf(m, c)} placeholder="–" aria-label={m + ' ' + c} onSave={v => setRate(m, c, v)} /></td>)}</tr>)}</Table>
    <p className="note">Rates from your rate list. Cement rate changes day to day, so update it here when it changes. New orders take their rate from here, and you can change it on any order. Half trolley and half loader are half the full rate. Half n half takes half of each material's full trolley or full loader rate. You can change any rate on an order.</p></div>;
}
