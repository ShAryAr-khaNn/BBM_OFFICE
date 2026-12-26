import { useState } from 'react';
import { LOADS, MATS, S, T, daysBack, delivered, isHalf, isMgr, khata, loadTxt, longDay, matTxt, nice, rateFor, rateOf, rs, stockData, sum, useStore } from '../lib/state.js';
import { addOrder, restoreOrder } from '../lib/actions.js';
import { Btn, DayBar, DayName, Field, Num, Pick, Table, Text, Tile, toTop, useForm, useKept } from '../components.jsx';
import Bill from './Bill.jsx';
import OrderCard, { paySum } from './OrderCard.jsx';

const blank = () => ({ pick: '', name: '', mat: 'Bareek rait', load: 'Full Trolley', mat2: 'Crush', qty: 1, rate: rateOf('Bareek rait', 'Full Trolley'), kar: '', notes: '' });

function NewOrder({ day, after }) {
  const [f, set, reset] = useForm({ ...blank(), pay: 'Khata' });
  const pick = x => { const n = { ...f, ...x }; set({ ...x, rate: rateFor(n.mat, n.load, n.mat2) }); };
  const cem = stockData().find(x => x.m === f.mat);
  const save = e => { e.preventDefault(); if (addOrder(f, day)) { reset({ ...blank(), pay: f.pay }); after(); } };
  return <div className="panel"><h2>New order for {nice(day)}</h2>
    <form className="form" id="of" onSubmit={save}>
      <Field label="Customer"><select id="o-pick" value={f.pick} onChange={e => set({ pick: e.target.value, ...(e.target.value ? { pay: 'Khata' } : {}) })}><option value="">+ New customer</option><optgroup label="Khata customers">{khata().map(r => r.name).sort().map(n => <option key={n}>{n}</option>)}</optgroup></select></Field>
      {!f.pick && <Text label="New customer name" id="o-name" placeholder="Write the name" required v={f.name} set={name => set({ name })} />}
      <Pick label="Material" id="o-mat" v={f.mat} set={mat => pick({ mat })} list={MATS} />
      <Pick label="Load" id="o-load" v={f.load} set={load => pick({ load })} list={LOADS} />
      {isHalf(f.load) && <Pick label="Second material" id="o-mat2" v={f.mat2} set={mat2 => pick({ mat2 })} list={MATS} />}
      <Num label="Quantity" id="o-qty" min="1" required v={f.qty} set={qty => set({ qty })} />
      <Num label="Rate (each)" id="o-rate" v={f.rate} set={rate => set({ rate })} />
      <Num label="Karaya (Rs)" id="o-kar" placeholder="0" v={f.kar} set={kar => set({ kar })} />
      <Field label="Payment"><div className="seg">{['Cash', 'Khata'].map(p => <button key={p} type="button" aria-pressed={f.pay === p} onClick={() => set({ pay: p })}>{p}</button>)}</div></Field>
      <Text wide label="Additional information" id="o-notes" placeholder="Address or anything extra" v={f.notes} set={notes => set({ notes })} />
      <button className="btn" type="submit">Add order</button>
    </form>
    {cem && <p className="note">{cem.m}: {cem.have} bags in stock, {cem.free} free after booked orders.</p>}
  </div>;
}

export default function Orders() {
  useStore();
  const [day, setDay] = useKept('day', T), [filter, setFilter] = useKept('filter', 'all'), [open, setOpen] = useState(null), [bill, setBill] = useState(null);
  const go = d => { setDay(d); setOpen(null); };
  const all = [...S.orders].sort((a, b) => b.id - a.id), today = all.filter(o => o.date === day);
  const list = today.filter(o => filter === 'all' || (delivered(o) < o.qty) === (filter === 'pending'));
  const older = day === T ? all.filter(o => o.date < T && delivered(o) < o.qty) : [], gone = S.cancelled.filter(c => c.o.date === day);
  const tripsOn = d => sum(S.orders, o => o.dels.filter(t => t.date === d && !t.ride && t.veh !== 'Self pickup').length);
  const cards = a => <div className="cards">{a.map(o => <OrderCard key={o.id} {...{ o, day, open, setOpen }} showBill={setBill} />)}</div>;
  return <>
    <div className="panel mb"><DayBar title={'Roznamcha · ' + longDay(day)} day={day} set={go} />
      <div className="daysum">
        <Tile v={today.length} t="orders this day" /><Tile v={tripsOn(day)} t="trips delivered" /><Tile c="ok" v={rs(paySum(today, 'Cash'))} t="cash orders" />
        <Tile c="bad" v={rs(paySum(today, 'Khata'))} t="khata orders" /><Tile v={rs(sum(today, o => o.kar))} t="karaya earned" />
      </div></div>
    <NewOrder day={day} after={() => setFilter('all')} />
    <div className="row"><h2>Orders on {nice(day)}</h2><div className="chips">{[['all', 'All'], ['pending', 'Pending'], ['done', 'Delivered']].map(([k, t]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t}</button>)}</div></div>
    {list.length ? cards(list) : <div className="empty">No orders written on {nice(day)}.</div>}
    {older.length > 0 && <><div className="row"><h2>Still pending from earlier days</h2></div>{cards(older)}</>}
    {gone.length > 0 && <><div className="row"><h2>Cancelled orders</h2></div><div className="panel"><ul className="trips" style={{ border: 0, margin: 0 }}>{gone.map(c => <li key={c._id}>
      <span><s>{c.o.name} · {matTxt(c.o)} · {loadTxt(c.o)} ×{c.o.qty}</s>{c.o.dels.length ? ` · had ${c.o.dels.length} trip${c.o.dels.length > 1 ? 's' : ''}` : ''}</span>
      <span>cancelled {nice(c.on)}{!isMgr() && <> <Btn ghost className="sm" onClick={() => restoreOrder(c)}>Undo</Btn></>}</span></li>)}</ul></div></>}
    <div className="row"><h2>Record of every day</h2></div>
    <div className="panel"><Table head={['Day', '>Orders', '>Trips', '>Cash', '>Khata']}>{daysBack(S.orders.reduce((m, o) => o.date < m ? o.date : m, T), 120).map(d => {
      const a = S.orders.filter(o => o.date === d), c = paySum(a, 'Cash'), k = paySum(a, 'Khata');
      return <tr key={d} className={'go' + (d === day ? ' cur' : '')} onClick={() => { go(d); toTop(); }}><td><DayName d={d} /></td><td className="r num">{a.length || '–'}</td><td className="r num">{tripsOn(d) || '–'}</td><td className="r num">{c ? rs(c) : '–'}</td><td className="r num">{k ? rs(k) : '–'}</td></tr>;
    })}</Table><p className="note">Every day gets its own page, even days with no orders. Tap a day to open its Roznamcha.</p></div>
    {bill && <Bill bill={bill} close={() => setBill(null)} />}
  </>;
}
