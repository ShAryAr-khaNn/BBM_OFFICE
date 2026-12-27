import { useState } from 'react';
import { S, delivered, isBought, khata, loadTxt, matTxt, nice, rs, sum, toast, unit, useStore } from '../lib/state.js';
import { payKhata } from '../lib/actions.js';
import { billKhata } from '../lib/bill.js';
import { Btn, Help, Num, Pick, Table, Text, Tile, toTop, useKept } from '../components.jsx';
import Bill from './Bill.jsx';

const Pill = ({ pay }) => <span className={'pill ' + (pay === 'Khata' ? 'k' : 'c')}>{pay}</span>;

function Receive({ name, names }) {
  const [who, setWho] = useState(''), [amt, setAmt] = useState(''), payer = name || who;
  return <form className="form" id="pf" onSubmit={e => { e.preventDefault(); if (payKhata(payer, amt)) { toast(`${rs(amt)} received from ${payer}`); setAmt(''); setWho(''); } }}>
    {!name && <Pick label="Customer" id="p-name" required v={who} set={setWho} list={[['', 'Choose a name…'], ...names]} />}<Num label="Amount (Rs)" id="p-amt" min="1" required v={amt} set={setAmt} /><button className="btn" type="submit">Save payment</button></form>;
}
function Customer({ name, k, close, showBill }) {
  const os = S.orders.filter(o => o.name === name), pend = os.filter(o => delivered(o) < o.qty), of = f => S.cash.filter(c => f(c) && c.name === name).reverse();
  const pays = of(c => c.cat === 'Khata payment'), bought = of(isBought);
  const rows = os.flatMap(o => o.dels.map(d => ({ d, o, kar: d === o.dels[0] ? Number(o.kar || 0) : 0 })))
    .concat(os.flatMap(o => (o.rets || []).map(r => ({ d: { date: r.date, q: -Number(r.q), drv: 'Returned', veh: 'Back to stock' }, o, kar: 0 })))).sort((a, b) => b.d.date.localeCompare(a.d.date));
  const cash = sum(rows.filter(x => x.o.pay === 'Cash'), x => Number(x.d.q) * x.o.rate + x.kar);
  return <div className="panel mb"><div className="daybar"><Btn ghost onClick={close}>← All customers</Btn><h2>{name}</h2><Btn ghost onClick={() => showBill(billKhata(name))}>Khata statement</Btn></div>
    <div className="daysum"><Tile v={rs(k.taken)} t="khata total" /><Tile c="ok" v={rs(k.paid)} t="paid on khata" /><Tile c="bad" v={rs(k.bal)} t="udhar left" /><Tile v={rs(cash)} t="bought for cash" /></div>
    <h3 className="sub">Receive a payment</h3><Receive name={name} />
    <h3 className="sub">Material taken and who delivered it</h3>
    {rows.length ? <Table stack head={['Date', 'Material', '>Qty', 'Delivered by', '>Amount', 'Cash / Khata']}>{rows.map(({ d, o, kar }, i) => { const back = d.q < 0; return <tr key={i}><td className="num">{nice(d.date)}</td><td>{matTxt(o)}<br /><small>{back ? 'Bags returned' : loadTxt(o)}</small></td>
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
  const [bill, setBill] = useState(null), [q, setQ] = useState(''), list = k.filter(r => r.name.toLowerCase().includes(q.trim().toLowerCase())), wait = k.filter(r => r.pend > 0);
  if (name) return <><Customer key={name} name={name} k={k.find(r => r.name === name)} close={() => { setName(''); window.scrollTo({ top: 0 }); }} showBill={setBill} />{bill && <Bill bill={bill} close={() => setBill(null)} />}</>;
  return <div className="two">
    <div className="panel"><h2>Who owes us</h2><Text label="Find a customer" id="k-find" type="search" placeholder="Type a name" v={q} set={setQ} />
      <Table className="mt" head={['Customer', '>Udhar left']}>{list.map(r => <tr key={r.name} className="go" onClick={() => { setName(r.name); toTop(); }}><td><button type="button" className="namebtn">{r.name}</button><small>took {rs(r.taken)} · paid {rs(r.paid)}</small></td><td className={'r num big ' + (r.bal > 0 ? 'bad' : 'ok')}>{rs(r.bal)} ›</td></tr>)}
        {!list.length && <tr><td colSpan="2">{k.length ? 'No customer with this name.' : 'No khata customers yet.'}</td></tr>}
        {!q && <tr className="tot"><td>Total</td><td className="r num bad">{rs(sum(k, r => r.bal))}</td></tr>}</Table>
      {wait.length > 0 && <p className="note">Still to deliver: {wait.map(r => r.name + ' ' + rs(r.pend)).join(', ')}.</p>}
      <Help>Tap a name to see everything they took. The whole order goes on the khata as soon as it is written, delivered or not.</Help></div>
    <div className="panel"><h2>Receive a payment</h2><Receive names={names} />
      <Help>The payment goes into today's Cash book by itself as wasool from this customer.</Help>
      <h3 className="sub">Payments received</h3>
      <Table head={['Date', 'Customer', '>Paid']}>{S.cash.filter(c => c.cat === 'Khata payment').reverse().map(c => <tr key={c._id}><td>{nice(c.date)}</td><td>{c.name}</td><td className="r num">{rs(c.amt)}</td></tr>)}</Table></div>
  </div>;
}
