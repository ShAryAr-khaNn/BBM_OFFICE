import { useState } from 'react';
import { BANK, DRV, S, STAFF, T, amount, byHand, daysBack, discOf, gross, isBought, isMgr, isMoney, khata, khulaRate, longDay, matTxt, nice, openOn, rs, sum, sumCash, toast, useStore } from '../lib/state.js';
import EntryForm from './Entry.jsx';
import { addCash, addKhula, discountOrder, removeDiscount, removeKhula } from '../lib/actions.js';
import { Btn, Choice, DayBar, DayName, Fold, Help, Num, Pick, Sure, Table, Text, Tile, toTop, useForm, useKept } from '../components.jsx';

const CATS = { in: ['Khata payment', 'Other wasool'], out: ['Other kharch', BANK, 'Khata', 'Advance', 'Salary', 'Trip pay'] };
function namesFor(cat) {
  if (cat === 'Khata payment') return khata().map(r => r.name).sort();
  if (cat === 'Khata') return [...new Set(S.orders.map(o => o.name).concat(khata().map(r => r.name)))].sort();
  return cat === 'Trip pay' ? DRV : ['Advance', 'Salary'].includes(cat) ? STAFF : null;
}
// What the button says; the saved category stays the same.
const CATTXT = { 'Khata payment': 'Khata payment', 'Other wasool': 'Other wasool', 'Other kharch': 'Other kharch (food, repair…)', 'Khata': 'Bought for a customer' };

function Entry({ day }) {
  const [f, set] = useForm({ type: 'out', cat: 'Other kharch', name: '', what: '', amt: '' }), names = namesFor(f.cat);
  const setCat = cat => set({ cat, name: '', what: '' });
  const save = e => { e.preventDefault(); if (addCash(f, day)) { toast(`${rs(f.amt)} ${f.type === 'in' ? 'wasool' : 'kharch'} added`); set({ name: '', what: '', amt: '' }); }; };
  return <div className="panel mt"><h2>Add entry{day !== T && ' for ' + nice(day)}</h2><form className="form" id="cf" onSubmit={save}>
    <Choice label="Type" id="c-type" className="big wide" v={f.type} set={type => { set({ type }); setCat(CATS[type][0]); }} list={[['in', '+ Wasool (money in)'], ['out', '− Kharch (money out)']]} />
    <Choice label="What for" id="c-cat" className="wide" v={f.cat} set={setCat} list={CATS[f.type].map(c => [c, CATTXT[c] || c])} />
    {f.cat === BANK ? null : names ? <Pick label="Name" id="c-name" required v={f.name} set={name => set({ name })} list={[['', 'Choose a name…'], ...names]} /> : <Text label="Name / detail" id="c-name" required placeholder="e.g. Repair, Zain" v={f.name} set={name => set({ name })} />}
    {f.cat === 'Khata' && <Text label="What was bought" id="c-what" placeholder="e.g. Steel, bricks" v={f.what} set={what => set({ what })} />}
    <Num label="Amount (Rs)" id="c-amt" min="1" required v={f.amt} set={amt => set({ amt })} />
    <button className="btn" type="submit">Save entry</button></form>
    <Help>Cash orders and khata payments land here by themselves as wasool. A Wasool marked Khata payment here is also cut from that customer's khata. A Kharch marked Khata is something we bought for them that isn't our material: the cash goes out here and the same amount is added to their khata. An Advance is cut from that person's salary. Cash put in the BBM bank is kharch here and changes no khata.</Help></div>;
}
const KHULA = 'Khula cement';
// One line for each person on a day. A worker and a customer with the same name stay apart.
const STAFFCAT = ['Salary', 'Advance', 'Trip pay'], BUYER = ['Cash sale', 'Khata payment', 'Khata', 'Bought for customer', 'Cement return'];
function people(list) {
  const m = new Map();
  list.forEach(c => {
    const staff = STAFFCAT.includes(c.cat), who = staff ? c.name.replace(/ \(.+\)$/, '') : c.cat === 'Cement return' ? c.name.split(' · ')[0] : c.cat === KHULA ? KHULA : c.name;
    const key = (staff ? 'staff|' : BUYER.includes(c.cat) ? 'buyer|' : c.cat + '|') + who; if (!m.has(key)) m.set(key, { key, who, all: [] }); m.get(key).all.push(c);
  });
  return [...m.values()];
}
const detail = c => c.cat === KHULA ? c.name : c.cat + (c.what ? ' · ' + c.what : '') + (c.disc ? ' · after ' + rs(c.disc) + ' discount' : '') + (isBought(c) ? ' · added to khata' : '');
// "Salary Rs 12,000 · Advance Rs 3,224 (3 times)"
const parts = all => [...new Set(all.map(c => c.cat))].map(k => { const a = all.filter(c => c.cat === k); return k + ' ' + rs(sum(a, c => c.amt)) + (a.length > 1 ? ` (${a.length} times)` : ''); }).join(' · ');
// Closed, a side shows only its total. Open, it lists the people, and each person opens to their entries.
function Side({ title, c, list }) {
  const [show, setShow] = useKept('side' + title, false), [open, setOpen] = useState(null), [edit, setEdit] = useState(null), all = people(list);
  const row = c => edit === c._id ? <tr key={c._id}><td colSpan="2"><EntryForm c={c} close={() => setEdit(null)} /></td></tr>
    : <tr key={c._id} className="in"><td>{detail(c)}{/ \(.+\)$/.test(c.name) && <small> {c.name.match(/ (\(.+\))$/)[1]}</small>}</td><td className="r num">{rs(c.amt)}{!isMgr() && byHand(c) && <> <Btn ghost className="sm" onClick={() => setEdit(c._id)}>Change</Btn></>}{!isMgr() && c.cat === KHULA && <> <Sure className="btn ghost sm" ask="Tap again to remove" onSure={() => removeKhula(c)}>Remove</Sure></>}</td></tr>;
  return <div className="panel side1"><button type="button" className="drop" aria-expanded={show} onClick={() => setShow(!show)}><span><b>{title}</b><small>{all.length ? all.length + (all.length === 1 ? ' name' : ' names') : 'Nothing yet'}</small></span><b className={'num ' + c}>{rs(sum(list, c => c.amt))}</b></button>
    {show && all.length > 0 && <Table>{all.flatMap(g => [
      <tr key={g.key} className="go" onClick={() => setOpen(open === g.key ? null : g.key)}><td><button type="button" className="namebtn who1" aria-expanded={open === g.key}>{g.who}</button><small>{g.all.length === 1 ? detail(g.all[0]) : parts(g.all)}</small></td><td className="r num"><b>{rs(sum(g.all, c => c.amt))}</b></td></tr>,
      ...(open === g.key ? g.all.map(row) : [])])}</Table>}</div>;
}

function CashDiscount({ day }) {
  const list = S.orders.filter(o => o.pay === 'Cash' && o.date === day), given = list.filter(discOf), [f, set] = useForm({ id: '', amt: '' });
  return <Fold title={'Discount for a cash customer' + (given.length ? ` (${given.length} given)` : '')}>{list.length ? <form className="form" id="cdf" onSubmit={e => { e.preventDefault(); if (discountOrder(Number(f.id), f.amt)) { toast(rs(f.amt) + ' discount given'); set({ id: '', amt: '' }); } }}>
    <Pick label="Cash order" id="cd-o" required v={f.id} set={id => set({ id })} list={[['', 'Choose an order…'], ...list.map(o => [String(o.id), `${o.name} · ${matTxt(o)} · ${rs(gross(o))}`])]} /><Num label="Discount (Rs)" id="cd-amt" min="1" required v={f.amt} set={amt => set({ amt })} /><button className="btn" type="submit">Give discount</button></form> : <p className="note">No cash orders on {nice(day)}.</p>}
    {given.length > 0 && <ul className="trips">{given.map(o => <li key={o.id}><span><b>{o.name}</b> · {rs(gross(o))} − {rs(discOf(o))} = <b className="num ok">{rs(amount(o))}</b></span>{!isMgr() && <Sure className="btn ghost sm" ask="Tap again to remove" onSure={() => removeDiscount(o.id)}>Remove</Sure>}</li>)}</ul>}
    <p className="note">The discount is cut from that order's wasool. For a khata customer, give the discount on the Khata page.</p></Fold>;
}

function Khula({ day }) {
  const [f, set] = useForm({ q: '', r: khulaRate() }), total = Number(f.q) * Number(f.r);
  return <Fold title="Khula cement sold (5 kg bags)"><form className="form" id="kcf" onSubmit={e => { e.preventDefault(); if (addKhula(f, day)) set({ q: '' }); }}>
    <Num label="How many 5 kg bags?" id="kc-q" min="1" required v={f.q} set={q => set({ q })} /><Num label="Rate for 1 bag (Rs)" id="kc-r" min="1" required v={f.r} set={r => set({ r })} /><button className="btn" type="submit">Add {total > 0 ? rs(total) + ' ' : ''}to wasool</button></form>
    <p className="note">Goes only in the Cash book, as wasool for {nice(day)}. It does not go on the Roznamcha or in any khata, and does not change cement stock. Stock is cut when you tap Bori opened on the Cement stock page.</p></Fold>;
}

export default function Cash() {
  useStore();
  const [day, setDay] = useKept('cashday', T), on = t => S.cash.filter(c => c.type === t && c.date === day), op = openOn(day), wi = sumCash('in', day), wo = sumCash('out', day);
  return <>
    <div className="panel"><div className="mb"><DayBar title={day === T ? 'Today' : longDay(day)} day={day} set={setDay} /></div>
      <div className="kpis" style={{ margin: 0 }}><Tile box="kpi flat" v={rs(op)} t="opening (day before's closing)" /><Tile box="kpi flat" c="ok" v={'+ ' + rs(wi)} t="wasool" /><Tile box="kpi flat" c="bad" v={'− ' + rs(wo)} t="kharch" /><Tile box="kpi flat" v={rs(op + wi - wo)} t="closing, carried to next day" /></div></div>
    <Entry day={day} />
    <Khula day={day} /><CashDiscount key={day} day={day} />
    <div className="two mt"><Side title="Wasool" c="ok" list={on('in')} /><Side title="Kharch" c="bad" list={on('out')} /></div>
    <Fold title="Record of every day"><Table head={['Day', '>Opening', '>Wasool', '>Kharch', '>Closing']}>{daysBack(S.cash.reduce((m, c) => c.date < m && isMoney(c) ? c.date : m, T), 370).map(d => { const o = openOn(d), i = sumCash('in', d), x = sumCash('out', d);
      return <tr key={d} className={'go' + (d === day ? ' cur' : '')} onClick={() => { setDay(d); toTop(); }}><td><DayName d={d} /></td><td className="r num">{rs(o)}</td><td className="r num ok">{i ? rs(i) : '–'}</td><td className="r num bad">{x ? rs(x) : '–'}</td><td className="r num"><b>{rs(o + i - x)}</b></td></tr>; })}</Table>
      <p className="note">Tap a day to see its wasool and kharch. Each day's closing is the next day's opening.</p></Fold>
  </>;
}
