import { useState } from 'react';
import { S, delivered, isBought, khata, loadTxt, matTxt, nice, rs, sum, unit, useStore } from '../lib/state.js';
import { payKhata } from '../lib/actions.js';
import { billKhata } from '../lib/bill.js';
import { Btn, Field, Num, Pick, Table, Tile, toTop, useKept } from '../components.jsx';
import Bill from './Bill.jsx';

const Pill = ({ pay }) => <span className={'pill ' + (pay === 'Khata' ? 'k' : 'c')}>{pay}</span>;

function Customer({ name, k, close, showBill }) {
  const os = S.orders.filter(o => o.name === name), pend = os.filter(o => delivered(o) < o.qty), of = f => S.cash.filter(c => f(c) && c.name === name).reverse();
  const pays = of(c => c.cat === 'Khata payment'), bought = of(isBought);
  const rows = os.flatMap(o => o.dels.map(d => ({ d, o, kar: d === o.dels[0] ? Number(o.kar || 0) : 0 })))
    .concat(os.flatMap(o => (o.rets || []).map(r => ({ d: { date: r.date, q: -Number(r.q), drv: 'Returned', veh: 'Back to stock' }, o, kar: 0 })))).sort((a, b) => b.d.date.localeCompare(a.d.date));
  const cash = sum(rows.filter(x => x.o.pay === 'Cash'), x => Number(x.d.q) * x.o.rate + x.kar);
  return <div className="panel mb"><div className="daybar"><h2>{name}</h2><Btn onClick={() => showBill(billKhata(name))}>Khata statement</Btn><Btn ghost onClick={close}>✕ Close</Btn></div>
    <div className="daysum"><Tile v={rs(k.taken)} t="khata total" /><Tile c="ok" v={rs(k.paid)} t="paid on khata" /><Tile c="bad" v={rs(k.bal)} t="udhar left" /><Tile v={rs(cash)} t="bought for cash" /></div>
    <h3 className="sub">Material taken and who delivered it</h3>
    {rows.length ? <Table head={['Date', 'Material', '>Qty', 'Delivered by', '>Amount', 'Cash / Khata']}>{rows.map(({ d, o, kar }, i) => { const back = d.q < 0; return <tr key={i}><td className="num">{nice(d.date)}</td><td>{matTxt(o)}<br /><small>{back ? 'Bags returned' : loadTxt(o)}</small></td>
      <td className={'r num' + (back ? ' bad' : '')}>{d.q} {unit(o.load, Math.abs(Number(d.q)))}</td><td><b>{d.drv}</b><br /><small>{d.veh}</small></td>
      <td className="r num">{back ? '−' + rs(-Number(d.q) * o.rate) : rs(Number(d.q) * o.rate + kar)}{kar > 0 && <><br /><small>incl. karaya {rs(kar)}</small></>}</td><td><Pill pay={o.pay} /></td></tr>; })}</Table> : <p className="note">Nothing delivered yet.</p>}
    {pend.length > 0 && <><h3 className="sub">Ordered, still to deliver</h3><ul className="trips">{pend.map(o => <li key={o.id}><span>{matTxt(o)} · {loadTxt(o)} · {o.qty - delivered(o)} of {o.qty} left</span><span>{nice(o.date)}</span></li>)}</ul></>}
    {bought.length > 0 && <><h3 className="sub">Bought for them (added to khata)</h3><ul className="trips">{bought.map(c => <li key={c._id}><span>{c.what || 'Bought for them'} · <b className="num bad">{rs(c.amt)}</b></span><span>{nice(c.date)}</span></li>)}</ul></>}
    <h3 className="sub">Payments</h3>
    {pays.length ? <ul className="trips">{pays.map(c => <li key={c._id}><span className="num ok">{rs(c.amt)}</span><span>{nice(c.date)}</span></li>)}</ul> : <p className="note">No khata payments yet.</p>}
  </div>;
}

export default function Khata() {
  useStore();
  const k = khata(), names = k.map(r => r.name).sort(), [kept, setName] = useKept('customer', ''), name = names.includes(kept) ? kept : '';
  const [bill, setBill] = useState(null), [who, setWho] = useState(''), [amt, setAmt] = useState(''), payer = who || (k[0] || {}).name || '';
  return <>
    <div className="panel mb"><Field label="Customer history"><select id="k-name" value={name} onChange={e => setName(e.target.value)}><option value="">Choose a name…</option>{names.map(n => <option key={n}>{n}</option>)}</select></Field></div>
    {name && <Customer name={name} k={k.find(r => r.name === name)} close={() => setName('')} showBill={setBill} />}
    <div className="two">
      <div className="panel"><h2>Khata balances</h2><Table head={['Customer', '>Total', '>Paid', '>Udhar']}>{k.map(r => <tr key={r.name} className={'go' + (r.name === name ? ' cur' : '')} onClick={() => { setName(r.name); toTop(); }}><td><b>{r.name}</b> ›</td><td className="r num">{rs(r.taken)}</td><td className="r num">{rs(r.paid)}</td><td className={'r num ' + (r.bal > 0 ? 'bad' : 'ok')}>{rs(r.bal)}</td></tr>)}
        <tr className="tot"><td>Total</td><td /><td /><td className="r num bad">{rs(sum(k, r => r.bal))}</td></tr></Table>
        <p className="note">Tap a name to see everything they took. The whole order goes on the khata as soon as it is written, delivered or not. Still to deliver: {k.filter(r => r.pend > 0).map(r => r.name + ' ' + rs(r.pend)).join(', ') || 'nothing'}.</p></div>
      <div className="panel"><h2>Receive a payment</h2>
        <form className="form" id="pf" onSubmit={e => { e.preventDefault(); if (payKhata(payer, amt)) setAmt(''); }}><Pick label="Customer" id="p-name" v={payer} set={setWho} list={k.map(r => r.name)} /><Num label="Amount" id="p-amt" min="1" required v={amt} set={setAmt} /><button className="btn" type="submit">Cut from khata</button></form>
        <p className="note">The payment goes into today's Cash book by itself as wasool from this customer.</p>
        <Table head={['Date', 'Customer', '>Paid']}>{S.cash.filter(c => c.cat === 'Khata payment').reverse().map(c => <tr key={c._id}><td>{nice(c.date)}</td><td>{c.name}</td><td className="r num">{rs(c.amt)}</td></tr>)}</Table></div>
    </div>
    {bill && <Bill bill={bill} close={() => setBill(null)} />}
  </>;
}
