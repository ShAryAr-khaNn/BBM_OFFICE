import { useState } from 'react';
import { S, T, isMgr, labOf, monName, monOnly, monShift, nice, rs, salDue, salRows, shift, sum, thisMon, toast, useStore } from '../lib/state.js';
import { payAll, paySalary, salaryDate, setIn, undoSalary } from '../lib/actions.js';
import { Btn, Cell, Choice, DaySave, Field, Help, Sure, Table, useKept, usePhone } from '../components.jsx';

// The owner can put right the day a salary was given.
const PaidDay = ({ r }) => <DaySave label="Change date" aria-label={'Change date for ' + r.n} v={r.paid.date} set={d => salaryDate(r.key, d)} />;

// On a phone or tablet: one line for each person with what to pay, and everything else inside it.
function Person({ r, mon, on, open, toggle }) {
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
      {r.paid ? !isMgr() && <><PaidDay r={r} /><Btn ghost onClick={() => undoSalary(r.key)}>Undo this payment</Btn></> : <Btn onClick={() => { paySalary(mon, r.n, on); toast(`${rs(net)} paid to ${r.n} for ${monOnly(mon)}`); }}>Pay {r.n}{on !== T && ' on ' + nice(on)}</Btn>}
    </div>}</div>;
}
// The day the money was given, and everyone in one go.
function PayBar({ mon, on, setOn }) {
  const due = salDue(mon), quick = [T, shift(T, -1), shift(T, -2)], [other, setOther] = useState(false); if (!due.length) return null;
  return <div className="paybar"><Choice label="Which day did you give the money?" id="s-on" v={other ? 'other' : on} set={d => { setOther(d === 'other'); if (d !== 'other') setOn(d); }} list={[[T, 'Today'], [quick[1], 'Yesterday'], [quick[2], nice(quick[2])], ['other', 'Other date']]} />
    {other && <DaySave label="Date" id="s-day" v={on} set={setOn} />}<p className="note" style={{ margin: 0 }}>Will be written as paid on <b>{nice(on)}</b></p>
    <Sure key={mon + on} className="btn ghost" ask={`Tap again to pay ${due.length} ${due.length === 1 ? 'person' : 'people'} on ${nice(on)}`} onSure={() => { const n = payAll(mon, on); toast(`${monOnly(mon)} salary paid to ${n}`); }}>Pay {monOnly(mon)} to everyone · {rs(sum(due, r => r.net))}</Sure></div>;
}
export default function Salary() {
  useStore();
  const phone = usePhone(), [open, setOpen] = useState(null), [on, setOn] = useState(T), [mon, keepMon] = useKept('salmonth', thisMon), setMon = m => { keepMon(m > thisMon ? thisMon : m); setOpen(null); };
  const w = { style: { maxWidth: 100 } }, rows = salRows(mon), due = rows.filter(r => !r.paid);
  const head = <><div className="daybar"><Btn ghost aria-label="Previous month" onClick={() => setMon(monShift(mon, -1))}>◀</Btn><h2>{monName(mon)}</h2>{mon !== thisMon && <Btn ghost onClick={() => setMon(thisMon)}>This month</Btn>}<Btn ghost aria-label="Next month" disabled={mon >= thisMon} onClick={() => setMon(monShift(mon, 1))}>▶</Btn></div>
    <p className="line"><span>Still to pay <b className="num bad">{rs(sum(due, r => r.net))}</b></span><span>Paid <b>{rows.length - due.length} of {rows.length}</b></span></p><PayBar {...{ mon, on, setOn }} /></>;
  const none = !rows.length && <p className="note">Nobody is on salary. Add them on the Labour page.</p>;
  if (phone) return <div className="panel">{head}
    {rows.map(r => <Person key={mon + r.n} {...{ r, mon, on }} open={open === r.n} toggle={() => setOpen(open === r.n ? null : r.n)} />)}{none}
    <Help>Tap a name. If they took an advance, write how much to cut this month, then tap Pay. What isn't cut carries to next month. Pay puts the salary in the Cash book as kharch on the day you chose. If you pay a month late, tap ◀ to go to that month first. Trip money is separate, on the Weekly trips page.</Help></div>;
  return <div className="panel">{head}<Table head={['Name', '>Salary', '>Advance owed', '>Cut this month', '>To pay', '>Advance left', '']}>{rows.map(r => { const left = (labOf(r.n) || {}).left; return <tr key={mon + r.n}>
    <td><b>{r.n}</b>{left && <><br /><small className="bad">left {nice(left)}</small></>}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.s)}</span> : <Cell {...w} value={S.salary[r.n] || ''} aria-label={'Salary for ' + r.n} onSave={v => setIn('salary', r.n, v)} />}</td>
    <td className={'r num ' + (r.owe ? 'bad' : '')}>{rs(r.owe)}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.cut)}</span> : r.owe ? <Cell {...w} max={Math.min(r.owe, r.s)} placeholder="0" value={S.cutPlan[r.key] || ''} aria-label={'Advance to cut from ' + r.n} onSave={v => setIn('cutPlan', r.key, v)} /> : '–'}</td>
    <td className="r num"><b>{rs(r.net)}</b></td><td className={'r num ' + (r.left ? 'bad' : '')}>{rs(r.left)}</td>
    <td className="r">{r.paid ? <><span className="ok">{monOnly(mon)} salary paid {nice(r.paid.date)}</span>{!isMgr() && <div className="paidday"><PaidDay r={r} /><Btn ghost className="sm" onClick={() => undoSalary(r.key)}>Undo</Btn></div>}</> : <Btn className="md" onClick={() => { paySalary(mon, r.n, on); toast(`${rs(r.net)} paid to ${r.n} for ${monOnly(mon)}`); }}>Pay {monOnly(mon)}</Btn>}</td></tr>; })}</Table>{none}
    <Help>Advance owed is everything taken and not yet cut, from any month. Type how much to cut this month, or leave it 0. Whatever isn't cut carries to next month. Pay puts the salary in the Cash book as kharch on the day you chose, with the name of the month. If you pay a month late, tap ◀ to go to that month first. Trip money is separate, on the Weekly trips page. Only labour on salary show here; add or remove labour on the Labour page. Someone who has left still shows while they have advance to return.</Help></div>;
}
