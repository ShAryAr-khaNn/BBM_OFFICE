import { useState } from 'react';
import { JOBS, LAB, OWNV, S, T, hasRec, isMgr, nice, rs, useStore, working } from '../lib/state.js';
import { labourBack, labourLeft, removeLabour, saveLabour, snap } from '../lib/actions.js';
import { Btn, DateIn, Help, Num, Pick, Text, useForm } from '../components.jsx';

const job = l => JOBS[l.job].split(' (')[0];
const payTxt = l => (l.sal ? rs(S.salary[l.n]) + '/month + ' : '') + (l.job === 'Own loader' ? 'gets the karaya of his trips' : S.tripRate[l.n] ? rs(S.tripRate[l.n]) + (l.job === 'Bucket' ? '/trolley' : '/trip') : 'trip rate not set');

function Form({ l, close, say }) {
  const [was] = useState(() => l && snap(l)), old = l ? l.n : '';
  const [f, set] = useForm(l ? { n: l.n, job: l.job, veh: l.veh || '', sal: l.sal ? '1' : '0', salary: S.salary[l.n] || '', rate: S.tripRate[l.n] || '', from: l.from || '' } : { n: '', job: 'Driver', veh: '', sal: '1', salary: 12000, rate: 200, from: T });
  const save = e => { e.preventDefault(); const r = saveLabour(old, f, was); say(r.msg); if (r.ok) close(); };
  return <form className="dform" id="lf" style={{ marginTop: 10 }} onSubmit={save}>
    <Text label="Name" id="l-n" required placeholder="e.g. Asif" v={f.n} set={n => set({ n })} /><Pick label="Job" id="l-job" v={f.job} set={j => set({ job: j })} list={Object.entries(JOBS)} />
    {f.job === 'Driver' && <Pick label="Vehicle he drives" id="l-veh" v={f.veh} set={veh => set({ veh })} list={[['', 'No fixed vehicle (any)'], ...OWNV]} />}
    <Pick label="Pay" id="l-sal" v={f.sal} set={sal => set({ sal })} list={[['1', 'Salary + trip money'], ['0', 'Trip money only']]} />
    {f.sal === '1' && <Num label="Monthly salary (Rs)" id="l-salary" v={f.salary} set={salary => set({ salary })} />}
    {f.job !== 'Own loader' && <Num label="Rate per trip (Rs)" id="l-rate" v={f.rate} set={rate => set({ rate })} />}<DateIn label="Started on" id="l-from" v={f.from} set={from => set({ from })} />
    <button className="btn" type="submit">{l ? 'Save changes' : 'Add labour'}</button><Btn ghost onClick={close}>Close</Btn>
    <p className="note wide">Vehicle is only for drivers. Giving a vehicle to someone takes it off whoever had it before. For the bucket job, the rate is per trolley filled. Someone with his own loader gets the karaya, so he has no trip rate.{l && ' Changing the name also changes it in all old trips, advances and salary records.'}</p></form>;
}
function Left({ l, close, say }) {
  const [d, set] = useState(T);
  return <div className="dform"><DateIn label="Last day of work" v={d} set={set} /><Btn style={{ background: 'var(--bad)' }} onClick={() => { say(labourLeft(l, d)); close(); }}>{l.n} has left</Btn><Btn ghost onClick={close}>Cancel</Btn>
    <p className="note wide">He comes off the driver lists now. His trips up to his last day still count in that week. His old trips, advances and salary stay in the record. If he still owes advance, he stays on the Salary tab until it is cut or returned.</p></div>;
}
export default function Labour() {
  useStore();
  const [open, setOpen] = useState(null), [msg, say] = useState(''), close = () => setOpen(null), show = k => { say(''); setOpen(k); };
  const act = LAB.filter(working), gone = LAB.filter(l => !working(l)), name = { fontSize: 17 }, side = { whiteSpace: 'nowrap', verticalAlign: 'middle' };
  return <>
    <div className="panel mb"><div className="row" style={{ margin: 0 }}><h2>Working labour ({act.length})</h2>{!open && <Btn onClick={() => show('new')}>+ New labour</Btn>}</div>
      {msg && <p className="note" role="status" style={{ color: 'var(--acc)' }}><b>{msg}</b></p>}
      {open === 'new' && <Form close={close} say={say} />}
      {act.map(l => <div key={l._id || l.n} className="scroll"><table><tbody><tr><td><b style={name}>{l.n}</b><br /><small>{job(l)}{l.job === 'Driver' ? ' · ' + (l.veh || 'Any vehicle') : ''}{l.from ? ' · since ' + nice(l.from) : ''}</small><br /><small className="num">{payTxt(l)}</small></td>
        <td className="r" style={side}><Btn ghost className="md" onClick={() => show('edit|' + l.n)}>Edit</Btn> <Btn ghost className="md red" onClick={() => show('left|' + l.n)}>Left</Btn></td></tr></tbody></table>
        {open === 'edit|' + l.n && <Form l={l} close={close} say={say} />}{open === 'left|' + l.n && <Left l={l} close={close} say={say} />}</div>)}
      {!act.length && <p className="note">No labour added</p>}</div>
    <div className="panel"><h2>Left</h2>{gone.length ? <table><tbody>{gone.map(l => <tr key={l._id || l.n}><td><b style={name}>{l.n}</b><br /><small>{job(l)} · {l.from ? nice(l.from) + ' to ' : 'left '}{nice(l.left)}</small></td>
      <td className="r" style={side}><Btn ghost className="md" onClick={() => say(labourBack(l))}>Came back</Btn>{!isMgr() && !hasRec(l.n) && <> <Btn ghost className="md red" onClick={() => say(removeLabour(l))}>Delete</Btn></>}</td></tr>)}</tbody></table> : <p className="note">Nobody has left</p>}
      <Help>Labour who left keep all their old records. Came back puts them on the lists again from today. Delete only shows for someone with no records at all (e.g. added by mistake).</Help></div>
  </>;
}
