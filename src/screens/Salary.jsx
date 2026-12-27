import { useState } from 'react';
import { S, T, isMgr, labOf, monName, nice, rs, salRows, sum, toast, useStore } from '../lib/state.js';
import { paySalary, setIn, undoSalary } from '../lib/actions.js';
import { Btn, Cell, Field, Help, Table, usePhone } from '../components.jsx';

// On a phone: one line for each person with what to pay, and everything else inside it.
function Person({ r, mon, open, toggle }) {
  const left = (labOf(r.n) || {}).left, [typed, setTyped] = useState(null);
  const cut = r.paid || typed === null ? r.cut : Math.max(0, Math.min(Number(typed) || 0, r.owe, r.s)), net = r.paid ? r.net : r.s - cut;   // same rule as salRows, shown while typing
  return <div className="sal"><button type="button" className="drop" aria-expanded={open} onClick={toggle}><span><b>{r.n}</b><small>{r.paid ? 'Paid ' + nice(r.paid.date) : r.owe > 0 ? <>Advance <span className="bad">{rs(r.owe)}</span></> : 'No advance'}{left && <> · <span className="bad">left {nice(left)}</span></>}</small></span>
    <span className="pay"><b className={'num ' + (r.paid ? 'ok' : '')}>{rs(net)}</b><small>{r.paid ? 'paid' : 'to pay'}</small></span></button>
    {open && <div className="salbox">
      {r.paid ? <p className="sum"><span>Salary</span><b className="num">{rs(r.s)}</b></p> : <Field label="Monthly salary (Rs)"><Cell value={S.salary[r.n] || ''} aria-label={'Salary for ' + r.n} onSave={v => setIn('salary', r.n, v)} /></Field>}
      {r.owe > 0 && <><p className="sum"><span>Advance taken</span><b className="num bad">{rs(r.owe)}</b></p>
        {r.paid ? <p className="sum"><span>Cut from salary</span><b className="num">− {rs(r.cut)}</b></p> : <Field label="How much to cut this month (Rs)"><Cell max={Math.min(r.owe, r.s)} placeholder="0" value={S.cutPlan[r.key] || ''} aria-label={'Advance to cut from ' + r.n} onType={setTyped} onSave={v => setIn('cutPlan', r.key, v)} /></Field>}
        <p className="sum"><span>Advance left after this</span><b className="num">{rs(r.owe - cut)}</b></p></>}
      <p className="sum big"><span>{r.paid ? 'Paid' : 'To pay now'}</span><b className="num">{rs(net)}</b></p>
      {r.paid ? !isMgr() && <Btn ghost onClick={() => undoSalary(r.key)}>Undo this payment</Btn> : <Btn onClick={() => { paySalary(mon, r.n); toast(`${rs(net)} salary paid to ${r.n}`); }}>Pay {r.n}</Btn>}
    </div>}</div>;
}
export default function Salary() {
  const phone = usePhone(), [open, setOpen] = useState(null);
  useStore(); const mon = T.slice(0, 7), w = { style: { maxWidth: 100 } };
  const rows = salRows(mon), due = rows.filter(r => !r.paid);
  if (phone) return <div className="panel"><h2>{monName(mon)}</h2><p className="line"><span>Still to pay <b className="num bad">{rs(sum(due, r => r.net))}</b></span><span>Paid <b>{rows.length - due.length} of {rows.length}</b></span></p>
    {rows.map(r => <Person key={r.n} r={r} mon={mon} open={open === r.n} toggle={() => setOpen(open === r.n ? null : r.n)} />)}
    {!rows.length && <p className="note">Nobody is on salary. Add them on the Labour page.</p>}
    <Help>Tap a name. If they took an advance, write how much to cut this month, then tap Pay. What isn't cut carries to next month. Pay puts the salary in today's Cash book as kharch. Trip money is separate, on the Weekly trips page.</Help></div>;
  return <div className="panel"><h2>{monName(mon)}</h2><Table head={['Name', '>Salary', '>Advance owed', '>Cut this month', '>To pay', '>Advance left', '']}>{rows.map(r => { const left = (labOf(r.n) || {}).left; return <tr key={r.n}>
    <td><b>{r.n}</b>{left && <><br /><small className="bad">left {nice(left)}</small></>}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.s)}</span> : <Cell {...w} value={S.salary[r.n] || ''} aria-label={'Salary for ' + r.n} onSave={v => setIn('salary', r.n, v)} />}</td>
    <td className={'r num ' + (r.owe ? 'bad' : '')}>{rs(r.owe)}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.cut)}</span> : r.owe ? <Cell {...w} max={Math.min(r.owe, r.s)} placeholder="0" value={S.cutPlan[r.key] || ''} aria-label={'Advance to cut from ' + r.n} onSave={v => setIn('cutPlan', r.key, v)} /> : '–'}</td>
    <td className="r num"><b>{rs(r.net)}</b></td><td className={'r num ' + (r.left ? 'bad' : '')}>{rs(r.left)}</td>
    <td className="r">{r.paid ? <><span className="ok">Paid {nice(r.paid.date)}</span>{!isMgr() && <> <Btn ghost className="sm" onClick={() => undoSalary(r.key)}>Undo</Btn></>}</> : <Btn className="md" onClick={() => paySalary(mon, r.n)}>Pay</Btn>}</td></tr>; })}</Table>
    <Help>Advance owed is everything taken and not yet cut, from any month. Type how much to cut this month, or leave it 0. Whatever isn't cut carries to next month. Pay puts the salary in today's Cash book as kharch. Trip money is separate, on the Weekly trips tab. Only labour on salary show here; add or remove labour on the Labour tab. Someone who has left still shows while they have advance to return.</Help></div>;
}
