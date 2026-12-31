import { useState } from 'react';
import { CEM, LOADS, LOADCAP, MATS, S, T, daysBack, delivered, gross, isHalf, isLoad, isMgr, karN, karT, khata, kindOf, loadTxt, longDay, matTxt, nTrips, nice, phoneOf, cleanPhone, rateFor, rateOf, rs, stockData, sum, toast, totals, useStore } from '../lib/state.js';
import { addOrder, restoreOrder } from '../lib/actions.js';
import { Bal, Btn, Choice, DayBar, DayName, Field, Fold, Num, Pick, Table, Text, Tile, toTop, useForm, useKept } from '../components.jsx';
import Bill from './Bill.jsx';
import MatForm from './Material.jsx';
import OrderCard, { paySum } from './OrderCard.jsx';

const blank = () => ({ name: '', phone: '', auto: '', mat: 'Bareek rait', load: 'Full Trolley', mat2: 'Crush', qty: 1, rate: rateOf('Bareek rait', 'Full Trolley'), kar: '', disc: '', notes: '', all: false });
const TROLLEY = ['Full Trolley', 'Half Trolley', 'Full Loader', 'Half Loader', 'Half n Half Trolley', 'Half n Half Loader'];
const groups = () => [['Rait, crush, mitti', MATS.filter(m => kindOf(m) === 'load')], ['Cement', CEM], ['Blocks', MATS.filter(m => kindOf(m) === 'Piece')]];
const same = (a, b) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.toLowerCase();

// One box for old and new customers. A name that is already in the register keeps its old spelling, so nobody gets two khatas.
function Customer({ v, set, names, choose }) {
  const [on, setOn] = useState(false), q = v.trim().toLowerCase(), exact = names.find(n => same(v, n)), k = exact && khata().find(r => r.name === exact);
  const list = on && !exact ? names.filter(n => n.toLowerCase().includes(q)).sort((a, b) => b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)).slice(0, 6) : [];
  return <div className="who"><Text label="Customer name" id="o-name" placeholder="Type a name" required v={v} set={set} onFocus={() => setOn(true)} onBlur={() => setOn(false)} />
    {list.length > 0 && <div className="chips" id="o-names">{list.map(n => <button key={n} type="button" onMouseDown={e => e.preventDefault()} onClick={() => choose(n)}>{n}</button>)}</div>}
    {q && <p className="hint">{!exact ? 'New customer' : k ? <>Khata customer · {k.bal < 0 ? '' : 'udhar '}<b><Bal n={k.bal} /></b></> : 'Has bought before, for cash'}</p>}</div>;
}

function NewOrder({ day, after }) {
  const [f, set, reset] = useForm({ ...blank(), pay: 'Khata' }), [newMat, setNewMat] = useState(false), names = [...new Set(khata().map(r => r.name).concat(S.orders.map(o => o.name)))].sort();
  const pick = x => { const n = { ...f, ...x }; set({ ...x, rate: rateFor(n.mat, n.load, n.mat2) }); };
  // Bags and blocks start with an empty quantity, so 50 bags never turns into 50 trolleys by mistake.
  const load = l => pick({ load: l, ...(isLoad(l) === isLoad(f.load) ? {} : { qty: isLoad(l) ? 1 : '' }) });
  const mat = m => { const k = kindOf(m), l = k !== 'load' ? k : isLoad(f.load) ? f.load : 'Full Trolley'; pick({ mat: m, load: l, all: false, ...(isLoad(l) && isLoad(f.load) ? {} : { qty: isLoad(l) ? 1 : '' }) }); };
  const k = kindOf(f.mat), loads = f.all ? LOADS : k === 'load' ? TROLLEY : [k], cem = stockData().find(x => x.m === f.mat), L = isLoad(f.load);
  const draft = { load: f.load, qty: Math.max(0, Number(f.qty)), rate: Number(f.rate), kar: Math.max(0, Number(f.kar)), kl: 1, dels: [] }, kn = karN(draft), disc = f.pay === 'Cash' ? Math.max(0, Number(f.disc)) : 0, over = disc > gross(draft), total = gross(draft) - (over ? 0 : disc);
  const known = names.find(n => same(f.name, n)), old = known ? phoneOf(known) : '', digits = cleanPhone(f.phone);
  // A number we already have fills in by itself. One that was typed by hand is left alone.
  const setName = (name, x) => { const n = names.find(y => same(name, y)), auto = n ? phoneOf(n) : ''; set({ name, ...x, ...(!f.phone || f.phone === f.auto ? { phone: auto, auto } : {}) }); };
  const save = e => { e.preventDefault(); const name = names.find(n => same(f.name, n)) || f.name; if (addOrder({ ...f, name }, day)) { toast(`Order added for ${name.trim()} · ${rs(total)}`); reset({ ...blank(), pay: f.pay }); after(); } };
  return <div className="panel"><h2>New order{day !== T && ' for ' + nice(day)}</h2>
    <form className="order" id="of" onSubmit={save}>
      <Customer v={f.name} set={name => setName(name)} names={names} choose={name => setName(name, khata().some(r => r.name === name) ? { pay: 'Khata' } : {})} />
      <div><Text label="Phone number, if any" id="o-phone" type="tel" placeholder="03xx xxxxxxx" v={f.phone} set={phone => set({ phone })} />
        {digits && digits.length < 10 ? <p className="hint bad">This number looks too short.</p> : old && digits && digits !== old && <p className="hint bad">This changes the number of {known}. It was {old}. If this is another person, write a different name.</p>}</div>
      <div className="mats" id="o-mat">{groups().map(([g, list]) => <Choice key={g} label={g} v={f.mat} set={mat} list={list.map(m => [m, m.replace(/^Block | cement$/g, '')])} />)}
        <button type="button" className="link" id="o-newmat" onClick={() => setNewMat(true)}>Material not in the list? + New material</button></div>
      <div><Choice label="Load" id="o-load" v={f.load} set={load} list={loads.map(l => [l, l === 'Bag' ? 'Bags' : l === 'Piece' ? 'Pieces' : l])} />
        {!f.all && <button type="button" className="link" onClick={() => set({ all: true })}>Other kind of load</button>}</div>
      {isHalf(f.load) && <Pick label="Second material" id="o-mat2" v={f.mat2} set={mat2 => pick({ mat2 })} list={MATS} />}
      <div className="form">
        <Field label={L ? 'How many loads' : f.load === 'Bag' ? 'How many bags' : 'How many pieces'}><div className="step">
          <button type="button" aria-label="One less" onClick={() => set({ qty: Math.max(1, Number(f.qty) - 1) })}>−</button>
          <input type="number" id="o-qty" min="1" required autoComplete="off" value={f.qty} onChange={e => set({ qty: e.target.value })} />
          <button type="button" aria-label="One more" onClick={() => set({ qty: Number(f.qty) + 1 })}>+</button></div></Field>
        <Num label={L ? 'Rate per load (Rs)' : f.load === 'Bag' ? 'Rate per bag (Rs)' : 'Rate per piece (Rs)'} id="o-rate" v={f.rate} set={rate => set({ rate })} />
        <Num label="Karaya for 1 load (Rs)" id="o-kar" placeholder="Write karaya" v={f.kar} set={kar => set({ kar })} />
      </div>
      {draft.kar > 0 && kn > 1 && <p className="hint" id="o-karsum">Karaya {rs(draft.kar)} × {kn} loads = <b className="num">{rs(karT(draft))}</b>{!L && `, counting ${LOADCAP[f.load]} ${f.load === 'Bag' ? 'bags' : 'pieces'} in a load. It corrects itself to the real trips when you deliver.`}</p>}
      {cem && <p className={'hint' + (Number(f.qty) > cem.free ? ' bad' : '')}>{cem.have} bags in stock, {cem.free} free after booked orders.{Number(f.qty) > cem.free && ' This order is more than that.'}</p>}
      <Text label="Address or note, if any" id="o-notes" v={f.notes} set={notes => set({ notes })} />
      <Choice label="Payment" id="o-pay" className="big" v={f.pay} set={pay => set({ pay })} list={[['Cash', 'Cash now'], ['Khata', 'On khata']]} />
      {f.pay === 'Cash' && <div><Num label="Discount (Rs), if any" id="o-disc" placeholder="No discount" v={f.disc} set={disc => set({ disc })} />{over && <p className="hint bad">Discount is more than the order total of {rs(gross(draft))}.</p>}</div>}
      <div className="total"><div><span>Total</span><b className="num" id="o-total">{rs(total)}</b>{!Number(f.rate) && <small className="bad">No rate written</small>}</div><button className="btn" type="submit">Save order</button></div>
    </form>
    {newMat && <MatForm done={n => { setNewMat(false); if (n) mat(n); }} />}
  </div>;
}

export default function Orders({ go: openTab }) {
  useStore();
  const [day, setDay] = useKept('day', T), [filter, setFilter] = useKept('filter', 'all'), [open, setOpen] = useState(null), [bill, setBill] = useState(null), [adding, setAdding] = useState(false);
  const go = d => { setDay(d); setOpen(null); }, k = totals();
  const all = [...S.orders].sort((a, b) => b.id - a.id), today = all.filter(o => o.date === day), is = { all: () => true, pending: o => delivered(o) < o.qty, done: o => delivered(o) >= o.qty };
  const list = today.filter(is[filter]);
  const older = day === T ? all.filter(o => o.date < T && delivered(o) < o.qty) : [], gone = S.cancelled.filter(c => c.o.date === day);
  const tripsOn = d => sum(S.orders, o => nTrips(o, o.dels.filter(t => t.date === d)));
  const cards = a => <div className="cards">{a.map(o => <OrderCard key={o.id} {...{ o, day, open, setOpen }} showBill={setBill} />)}</div>;
  return <>
    <Btn className="newbtn" aria-expanded={adding} onClick={() => { setAdding(!adding); setTimeout(() => { const f = document.getElementById('of'); if (!adding && f) { f.closest('.panel').scrollIntoView({ block: 'start' }); document.getElementById('o-name').focus({ preventScroll: true }); } }); }}>{adding ? '✕ Close new order' : '+ New order'}</Btn>
    <div className="kpis" id="kpis"><Tile box="kpi" v={k.today} t="orders today" /><Tile box="kpi" v={k.pend} t="trips still to go" />
      <button type="button" className="kpi" onClick={() => openTab('cash')}><b className="num">{rs(k.hand)}</b><span>cash in hand ›</span></button><button type="button" className="kpi" onClick={() => openTab('khata')}><b className="num bad">{rs(k.udhar)}</b><span>total udhar ›</span></button></div>
    <div className="panel mb"><DayBar title={day === T ? 'Today' : longDay(day)} day={day} set={go} />
      <p className="line"><span><b>{today.length}</b> orders</span><span><b>{tripsOn(day)}</b> {tripsOn(day) === 1 ? 'trip' : 'trips'} delivered</span><span>Cash <b className="num ok">{rs(paySum(today, 'Cash'))}</b></span><span>Khata <b className="num bad">{rs(paySum(today, 'Khata'))}</b></span></p></div>
    <div className="desk"><div className={'ask' + (adding ? ' open' : '')}><NewOrder day={day} after={() => { setFilter('all'); setAdding(false); }} /></div>
    <div><div className="row first"><h2>{day === T ? "Today's orders" : 'Orders on ' + nice(day)}</h2><div className="chips">{[['all', 'All'], ['pending', 'To deliver'], ['done', 'Delivered']].map(([f, t]) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t} {today.filter(is[f]).length}</button>)}</div></div>
    {list.length ? cards(list) : <div className="empty">{today.length ? 'No orders of this kind on this day.' : `No orders written on ${nice(day)}.`}</div>}
    {older.length > 0 && <><div className="row"><h2>Still to deliver from earlier days ({older.length})</h2></div>{cards(older)}</>}
    {gone.length > 0 && <><div className="row"><h2>Cancelled orders</h2></div><div className="panel"><ul className="trips" style={{ border: 0, margin: 0 }}>{gone.map(c => <li key={c._id}>
      <span><s>{c.o.name} · {matTxt(c.o)} · {loadTxt(c.o)} ×{c.o.qty}</s>{c.o.dels.length ? ` · had ${nTrips(c.o, c.o.dels)} trip${nTrips(c.o, c.o.dels) === 1 ? '' : 's'}` : ''}</span>
      <span>cancelled {nice(c.on)}{!isMgr() && <> <Btn ghost className="sm" onClick={() => restoreOrder(c)}>Undo</Btn></>}</span></li>)}</ul></div></>}
    </div></div>
    <Fold title="Record of every day"><Table head={['Day', '>Orders', '>Trips', '>Cash', '>Khata']}>{daysBack(S.orders.reduce((m, o) => o.date < m ? o.date : m, T), 120).map(d => {
      const a = S.orders.filter(o => o.date === d), c = paySum(a, 'Cash'), k = paySum(a, 'Khata');
      return <tr key={d} className={'go' + (d === day ? ' cur' : '')} onClick={() => { go(d); toTop(); }}><td><DayName d={d} /></td><td className="r num">{a.length || '–'}</td><td className="r num">{tripsOn(d) || '–'}</td><td className="r num">{c ? rs(c) : '–'}</td><td className="r num">{k ? rs(k) : '–'}</td></tr>;
    })}</Table><p className="note">Every day gets its own page, even days with no orders. Tap a day to open its Roznamcha.</p></Fold>
    {bill && <Bill bill={bill} close={() => setBill(null)} />}
  </>;
}
