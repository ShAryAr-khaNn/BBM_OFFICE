import { CEM, S, T, cemOld, isMgr, nice, rs, sum, toast, useStore } from '../lib/state.js';
import { addCement, payCompany, removeCompanyPay, setCemOld } from '../lib/actions.js';
import { Cell, Check, DateIn, Field, Help, Num, Pick, Table, Text, X, useForm } from '../components.jsx';

const short = m => m.replace(' cement', ''), cost = x => Number(x.bags) * Number(x.rate || 0);

function Received() {
  const first = { date: T, mat: CEM[0], bags: '', rate: '', note: '', paid: false }, [f, set, reset] = useForm(first);
  return <div className="panel mb"><h2>Add cement received</h2><form className="form" id="sf" onSubmit={e => { e.preventDefault(); if (addCement(f)) { toast(`${f.bags} bags of ${f.mat} added`); reset(first); } }}>
    <DateIn label="Date" id="s-date" v={f.date} set={date => set({ date })} /><Pick label="Company" id="s-mat" v={f.mat} set={mat => set({ mat })} list={CEM} />
    <Num label="Bags" id="s-bags" min="1" required v={f.bags} set={bags => set({ bags })} /><Num label="Rate per bag" id="s-rate" required v={f.rate} set={rate => set({ rate })} />
    <Text label="From / note" id="s-note" placeholder="e.g. dealer name" v={f.note} set={note => set({ note })} />
    <Check on={f.paid} set={paid => set({ paid })}>Paid cash now (goes in that day's Cash book as kharch). Not ticked = added to what we owe the company.</Check>
    <button className="btn" type="submit">Add cement</button></form><p className="note">The bags go into the Cement stock tab by themselves.</p></div>;
}
function Pay() {
  const first = { mat: CEM[0], amt: '', date: T, note: '' }, [f, set, reset] = useForm(first);
  return <div className="panel"><h2>Pay a cement company</h2><form className="form" id="spf" onSubmit={e => { e.preventDefault(); if (payCompany(f)) { toast(`${rs(f.amt)} paid for ${f.mat}`); reset(first); } }}>
    <Pick label="Company" id="sp-mat" v={f.mat} set={mat => set({ mat })} list={CEM} /><Num label="Amount (Rs)" id="sp-amt" min="1" required v={f.amt} set={amt => set({ amt })} />
    <DateIn label="Date" id="sp-date" v={f.date} set={date => set({ date })} /><Text label="Note" id="sp-note" placeholder="e.g. cheque, bank" v={f.note} set={note => set({ note })} /><button className="btn" type="submit">Save payment</button></form>
    <p className="note">The payment is cut from the cement khata only. It does not go in the Cash book.</p>
    <ul className="trips">{[...S.stock.pays].reverse().map(p => <li key={p._id}><span><b>{short(p.mat)}</b> · <span className="num ok">{rs(p.amt)}</span>{p.note ? ' · ' + p.note : ''}</span><span>{nice(p.date)}{!isMgr() && <> <X label="Remove payment" onClick={() => removeCompanyPay(p)} /></>}</span></li>)}{!S.stock.pays.length && <li><span>No payments yet</span></li>}</ul></div>;
}
export default function Company() {
  useStore();
  const { ins, pays } = S.stock, noRate = ins.filter(x => !x.rate).length;
  const sup = CEM.map(m => { const a = ins.filter(x => x.mat === m), bought = sum(a, cost), paid = sum(a.filter(x => x.paid), cost) + sum(pays.filter(p => p.mat === m), p => p.amt); const old = cemOld(m).amt; return { m, old, bought, paid, owe: old + bought - paid }; });
  const led = [...CEM.map(m => ({ mat: m, txt: 'Purana baqaya (from register)', date: cemOld(m).date, dr: cemOld(m).amt })).filter(x => x.dr > 0), ...ins.flatMap(x => [{ date: x.date, mat: x.mat, txt: x.bags + ' bags received' + (x.note ? ' · ' + x.note : ''), dr: cost(x) }, ...(x.paid ? [{ date: x.date, mat: x.mat, txt: 'Paid cash on delivery', cr: cost(x) }] : [])]),
    ...pays.map(p => ({ date: p.date, mat: p.mat, txt: 'Payment' + (p.note ? ' · ' + p.note : ''), cr: Number(p.amt) }))].sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <div className="two owed mb"><div className="panel"><h2>What we owe</h2><Table stack head={['Company', '>Old udhar', '>Bought', '>Paid', '>We owe']}>{sup.map(s => <tr key={s.m}><td><b>{short(s.m)}</b></td><td className="r num">{rs(s.old)}</td><td className="r num">{rs(s.bought)}</td><td className="r num ok">{rs(s.paid)}</td><td className={'r num ' + (s.owe > 0 ? 'bad' : 'ok')}>{rs(s.owe)}</td></tr>)}
      <tr className="tot"><td>Total</td><td /><td /><td /><td className="r num bad">{rs(sum(sup, s => s.owe))}</td></tr></Table>
      {noRate > 0 && <p className="note bad">{noRate} delivery has no rate, so it isn't counted. Add the rate to count it.</p>}
      {!isMgr() && <><h3 className="sub">Old udhar before starting this khata</h3><div className="form">{CEM.map(m => <Field key={m} label={m + ' (Rs)'}><Cell placeholder="0" value={cemOld(m).amt || ''} aria-label={'Old udhar of ' + m} onSave={v => setCemOld(m, v)} /></Field>)}</div><p className="note">Write once what we owed the company in the paper register. It does not change the Cash book or the stock.</p></>}
      <Help>Cement received without "Paid cash now" is added here by itself. Bought = bags × rate per bag.</Help></div><Pay /></div><Received />
    <div className="row"><h2>Cement khata record</h2></div>
    <div className="panel"><Table stack head={['Date', 'Company', 'Detail', '>Bought', '>Paid']}>{led.map((x, i) => <tr key={i}><td className="num">{nice(x.date)}</td><td>{short(x.mat)}</td><td>{x.txt}</td><td className="r num bad">{x.dr ? rs(x.dr) : ''}</td><td className="r num ok">{x.cr ? rs(x.cr) : ''}</td></tr>)}{!led.length && <tr><td colSpan="5">Nothing yet</td></tr>}</Table></div>
  </>;
}
