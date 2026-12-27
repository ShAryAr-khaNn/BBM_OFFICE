import { S, T, isMgr, labOf, monName, nice, rs, salRows, useStore } from '../lib/state.js';
import { paySalary, setIn, undoSalary } from '../lib/actions.js';
import { Btn, Cell, Help, Table } from '../components.jsx';

export default function Salary() {
  useStore(); const mon = T.slice(0, 7), w = { style: { maxWidth: 100 } };
  return <div className="panel"><h2>{monName(mon)}</h2><Table stack head={['Name', '>Salary', '>Advance owed', '>Cut this month', '>To pay', '>Advance left', '']}>{salRows(mon).map(r => { const left = (labOf(r.n) || {}).left; return <tr key={r.n}>
    <td><b>{r.n}</b>{left && <><br /><small className="bad">left {nice(left)}</small></>}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.s)}</span> : <Cell {...w} value={S.salary[r.n] || ''} aria-label={'Salary for ' + r.n} onSave={v => setIn('salary', r.n, v)} />}</td>
    <td className={'r num ' + (r.owe ? 'bad' : '')}>{rs(r.owe)}</td>
    <td className="r">{r.paid ? <span className="num">{rs(r.cut)}</span> : r.owe ? <Cell {...w} max={Math.min(r.owe, r.s)} placeholder="0" value={S.cutPlan[r.key] || ''} aria-label={'Advance to cut from ' + r.n} onSave={v => setIn('cutPlan', r.key, v)} /> : '–'}</td>
    <td className="r num"><b>{rs(r.net)}</b></td><td className={'r num ' + (r.left ? 'bad' : '')}>{rs(r.left)}</td>
    <td className="r">{r.paid ? <><span className="ok">Paid {nice(r.paid.date)}</span>{!isMgr() && <> <Btn ghost className="sm" onClick={() => undoSalary(r.key)}>Undo</Btn></>}</> : <Btn className="md" onClick={() => paySalary(mon, r.n)}>Pay</Btn>}</td></tr>; })}</Table>
    <Help>Advance owed is everything taken and not yet cut, from any month. Type how much to cut this month, or leave it 0. Whatever isn't cut carries to next month. Pay puts the salary in today's Cash book as kharch. Trip money is separate, on the Weekly trips tab. Only labour on salary show here; add or remove labour on the Labour tab. Someone who has left still shows while they have advance to return.</Help></div>;
}
