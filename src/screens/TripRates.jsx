import { FILLMATS, LAB, MATS, S, useStore, working } from '../lib/state.js';
import { copyRates, setIn, setMatRate } from '../lib/actions.js';
import { Cell, Choice, Help, Sure, Table, useKept } from '../components.jsx';

// What each worker gets for a trip, material by material.
export default function TripRates() {
  useStore(); const [who, setWho] = useKept('raterow', ''), act = LAB.filter(working), l = act.find(x => x.n === who) || act[0];
  if (!l) return <div className="empty">No labour added. Add labour on the Labour page first.</div>;
  const bucket = l.job === 'Bucket', usual = S.tripRate[l.n] || '', others = l.job === 'Driver' ? act.filter(x => x.job === 'Driver' && x !== l).map(x => x.n) : [];
  return <div className="panel"><Choice label="Choose labour" id="lr-who" v={l.n} set={setWho} list={act.map(x => x.n)} />
    {l.job === 'Own loader' ? <p className="lead mt"><b>{l.n} has no trip rate.</b> He gets all the karaya written on the orders he delivers. His total for the week is on the Weekly trips page.</p> : <>
      <Table key={l.n} className="mt" head={['Material', `>${l.n}, Rs ${bucket ? 'per trolley filled' : 'per trip'}`]}>
        <tr><td><b>Usual rate</b><br /><small>for any material left empty below</small></td><td className="r"><Cell value={usual} placeholder="Not set" aria-label={'Usual rate for ' + l.n} onSave={v => setIn('tripRate', l.n, v)} /></td></tr>
        {(bucket ? FILLMATS : MATS).map(m => <tr key={m}><td><b>{m}</b></td><td className="r"><Cell value={S.tripRate[l.n + '|' + m] ?? ''} placeholder={String(usual || 'Not set')} aria-label={m + ' rate for ' + l.n} onSave={v => setMatRate(l.n, m, v)} /></td></tr>)}</Table>
      {others.length > 0 && <div className="foot"><Sure key={l.n} className="btn ghost" ask={'Tap again to replace the rates of ' + others.join(', ')} onSure={() => copyRates(l.n, others)}>Use these rates for all drivers</Sure></div>}
      <Help>Leave a material empty to pay the usual rate. A half n half trip is paid the middle of its two materials' rates. Weekly trips works out the pay from here. New rates also apply to trips already logged in weeks not paid yet. Money already paid does not change.</Help></>}</div>;
}
