import { addMaterial } from '../lib/actions.js';
import { Btn, Check, Choice, Num, Text, useForm } from '../components.jsx';

// A new material for the list. `done` gets its name, or nothing when the form is only closed.
export default function MatForm({ done }) {
  const [f, set] = useForm({ n: '', ur: '', kind: 'loose', ft: '', fl: '', r: '', fill: true }), loose = f.kind === 'loose';
  return <form className="dform" id="mf" onSubmit={e => { e.preventDefault(); const n = addMaterial(f); if (n) done(n); }}>
    <Text label="Material name" id="m-n" required placeholder="e.g. Bajri" v={f.n} set={n => set({ n })} /><Text label="Name in Urdu for bills" id="m-ur" dir="rtl" placeholder="بجری" v={f.ur} set={ur => set({ ur })} />
    <Choice label="How it is sold" id="m-kind" className="wide" v={f.kind} set={kind => set({ kind })} list={[['loose', 'By trolley and loader'], ['piece', 'By piece'], ['cement', 'Cement, by bag']]} />
    {loose ? <><Num label="Full trolley rate (Rs)" id="m-ft" v={f.ft} set={ft => set({ ft })} /><Num label="Full loader rate (Rs)" id="m-fl" v={f.fl} set={fl => set({ fl })} />
      <Check on={f.fill} set={fill => set({ fill })}>The bucket fills this in trolleys (bucket labour is paid for it)</Check></> : <Num label={f.kind === 'cement' ? 'Rate per bag (Rs)' : 'Rate per piece (Rs)'} id="m-r" v={f.r} set={r => set({ r })} />}
    <button className="btn" type="submit">Add material</button><Btn ghost onClick={() => done()}>Close</Btn>
    <p className="note wide">{loose ? 'Half trolley and half loader are set to half the full rate. ' : f.kind === 'cement' ? 'New cement also gets its own stock and cement khata. ' : ''}You can change any rate later on the Rates page.</p></form>;
}
