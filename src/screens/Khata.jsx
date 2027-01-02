import { useState } from 'react';
import { S, T, amount, delivered, isDisc, isMgr, isOld, drvTxt, karD, karN, karT, khata, loadTxt, matTxt, nice, oldOf, period, phoneOf, rs, shift, sum, toast, unit, useStore } from '../lib/state.js';
import { payKhata, setOld } from '../lib/actions.js';
import { billKhata } from '../lib/bill.js';
import { Bal, Btn, Choice, DateIn, Fold, Help, Num, Pick, Table, Text, Tile, toTop, useForm, useKept } from '../components.jsx';
import { NameForm, Phone, PhoneForm } from './Phone.jsx';
import EntryForm from './Entry.jsx';
import Bill from './Bill.jsx';

const Pill = ({ pay }) => <span className={'pill ' + (pay === 'Khata' ? 'k' : 'c')}>{pay}</span>;

function Receive({ name, k }) {
  const first = { who: '', amt: '', disc: '', date: T, note: '' }, [f, set, reset] = useForm(first), payer = name || f.who, bal = (k.find(r => r.name === payer) || { bal: 0 }).bal, off = Math.max(0, Number(f.disc)), left = Math.max(0, bal) - Number(f.amt), over = -left, much = off > Math.max(0, left);
  return <form className="form" id="pf" onSubmit={e => { e.preventDefault(); if (payKhata(payer, f.amt, f.date, f.note, f.disc)) { toast([Number(f.amt) > 0 && `${rs(f.amt)} received from ${payer}`, off > 0 && `${rs(off)} discount${Number(f.amt) > 0 ? '' : ' given to ' + payer}`].filter(Boolean).join(' · ')); reset(first); } }}>
    {!name && <Pick label="Customer" id="p-name" required v={f.who} set={who => set({ who })} list={[['', 'Choose a name…'], ...k.map(r => r.name).sort()]} />}
    <Num label="Amount received (Rs)" id="p-amt" v={f.amt} set={amt => set({ amt })} /><Num label="Discount (Rs), if any" id="p-disc" placeholder="No discount" v={f.disc} set={disc => set({ disc })} /><DateIn label="Date" id="p-date" required v={f.date} set={date => set({ date })} />
    <Text label="Note, if any" id="p-note" placeholder="e.g. bank, given by" v={f.note} set={note => set({ note })} /><button className="btn" type="submit">Save payment</button>
    {payer && (Number(f.amt) > 0 || off > 0) && <p className={'hint wide' + (over > 0 || much ? ' bad' : '')}>{much ? `Discount is more than the udhar left, which is ${rs(Math.max(0, left))}.` : over > 0 ? `This is ${rs(over)} more than the udhar. It will stay with us as advance.` : `Udhar after this: ${rs(left - off)}`}</p>}</form>;
}
// Udhar from the paper register, from before BBM was used. With a name it corrects that customer's.
function OldForm({ name, close }) {
  const was = name ? Number((oldOf(name) || {}).amt || 0) : 0, first = { n: name || '', amt: Math.abs(was) || '', side: was < 0 ? 'adv' : 'owe', phone: '' }, [f, set, reset] = useForm(first);
  const old = !name && oldOf(f.n.trim());
  return <form className="dform" id="oldf" onSubmit={e => { e.preventDefault(); if (setOld(f.n, (f.side === 'adv' ? -1 : 1) * Number(f.amt), f.phone)) { toast(`Old khata saved for ${f.n.trim()}`); if (close) close(); else reset(first); } }}>
    {!name && <Text label="Customer name" id="old-n" required v={f.n} set={n => set({ n })} />}
    <Num label="Amount (Rs)" id="old-amt" required v={f.amt} set={amt => set({ amt })} />{!name && <Text label="Phone number, if any" id="old-ph" type="tel" v={f.phone} set={phone => set({ phone })} />}
    <Choice label="Whose money" className="wide" v={f.side} set={side => set({ side })} list={[['owe', 'They owe us (udhar)'], ['adv', 'Their advance with us']]} />
    <button className="btn" type="submit">Save old khata</button>{close && <Btn ghost onClick={close}>Close</Btn>}
    {old && <p className="note wide bad">{f.n.trim()} already has an old khata of {rs(Math.abs(old.amt))}. Saving puts this amount in its place.</p>}
    <p className="note wide">This does not change the Cash book. Write 0 to remove it.</p></form>;
}

// One line of the running khata.
const lineTxt = ({ o, r, c, date }) => !date ? ['Old khata', 'from before BBM'] : r ? [`${r.q} bags returned`, matTxt(o)] : o ? [`${matTxt(o)} · ${loadTxt(o)} × ${o.qty}`, `Bill ${o.id}${Number(o.kar) ? ' · incl. karaya ' + (karN(o) > 1 ? rs(o.kar) + ' × ' + karN(o) + ' = ' : '') + rs(karT(o)) : ''} · ${delivered(o) >= o.qty ? 'delivered' : delivered(o) + ' of ' + o.qty + ' delivered'}`]
  : isDisc(c) ? ['Discount', c.oid ? 'on bill ' + c.oid : c.what] : c.cat === 'Khata payment' ? ['Payment received', c.what] : ['Bought for them', c.what];

// Which days of the khata to show. Empty dates mean no limit.
const mon = T.slice(0, 7) + '-01', lastEnd = shift(mon, -1);
const SPANS = { all: ['', ''], month: [mon, T], last: [lastEnd.slice(0, 7) + '-01', lastEnd] };
function Dates({ v, set }) {
  const [kind, setKind] = useState('all'), [from, to] = v;
  return <div className="dates"><Choice label="Show" id="k-span" v={kind} set={k => { setKind(k); if (SPANS[k]) set(SPANS[k]); }} list={[['all', 'All'], ['month', 'This month'], ['last', 'Last month'], ['own', 'Choose dates']]} />
    {kind === 'own' && <div className="form"><DateIn label="From this date" id="k-from" v={from} set={x => set([x, to])} /><DateIn label="To this date" id="k-to" v={to} set={x => set([from, x])} /></div>}</div>;
}

function Customer({ name, k, all, close, rename, showBill }) {
  const [open, setOpen] = useState(null), shut = () => setOpen(null), own = !isMgr(), old = oldOf(name);
  const os = S.orders.filter(o => o.name === name), pend = os.filter(o => delivered(o) < o.qty);
  const [span, setSpan] = useState(['', '']), [from, to] = span[0] && span[1] && span[0] > span[1] ? [span[1], span[0]] : span, on = from || to, per = period(name, from, to), led = [...per.rows].reverse();   // dates the wrong way round still work
  const rows = os.flatMap(o => o.dels.map(d => ({ d, o, kar: Number(o.kar || 0) * karD(o, d) })))
    .concat(os.flatMap(o => (o.rets || []).map(r => ({ d: { date: r.date, q: -Number(r.q), drv: 'Returned', veh: 'Back to stock' }, o, kar: 0 })))).filter(x => (!from || x.d.date >= from) && (!to || x.d.date <= to)).sort((a, b) => b.d.date.localeCompare(a.d.date));
  const cash = sum(os.filter(o => o.pay === 'Cash'), amount);
  return <div className="panel mb"><div className="daybar"><Btn ghost onClick={close}>← All customers</Btn><h2>{name}</h2><Btn ghost onClick={() => showBill(billKhata(name, from, to))}>{on ? 'Statement for these dates' : 'Khata statement'}</Btn></div>
    <div className="foot"><Phone name={name} /><Btn ghost className="md" onClick={() => setOpen('phone')}>{phoneOf(name) ? 'Change number' : '+ Add phone number'}</Btn>
      {own && <><Btn ghost className="md" onClick={() => setOpen('name')}>Change name</Btn>{!old && <Btn ghost className="md" onClick={() => setOpen('old')}>+ Old udhar</Btn>}</>}</div>
    {open === 'phone' && <PhoneForm name={name} close={shut} />}{open === 'name' && <NameForm name={name} close={to => { shut(); if (to) rename(to); }} />}{open === 'old' && <OldForm name={name} close={shut} />}
    <div className="daysum" id="k-sum"><Tile c={k.bal > 0 ? 'bad' : 'ok'} v={rs(Math.abs(k.bal))} t={k.bal < 0 ? 'their advance with us' : 'udhar left'} /><Tile c="ok" v={rs(k.paid)} t="paid so far" />{k.disc > 0 && <Tile c="ok" v={rs(k.disc)} t="discount given" />}<Tile v={rs(k.taken - k.pend)} t={k.old > 0 ? 'delivered, with old udhar' : 'material delivered'} /><Tile v={rs(k.pend)} t="ordered, still to deliver" /></div>
    {k.pend > 0 && <p className="note" id="k-now">{k.taken - k.pend > k.paid + k.disc ? <>For what has reached them, they owe <b className="bad num">{rs(k.taken - k.pend - k.paid - k.disc)}</b>. The rest is for material still to deliver.</> : 'What has reached them is fully paid. The udhar is for material still to deliver.'}</p>}
    <h3 className="sub">Receive a payment</h3><Receive name={name} k={all} />
    <h3 className="sub">Hisaab, newest first</h3><Dates v={span} set={setSpan} />
    {on && <p className="line" id="k-per">{from && <span>Before {nice(from)} <b><Bal n={per.open} /></b></span>}<span>Added <b className="num">{rs(per.added)}</b></span><span>Paid <b className="num ok">{rs(per.paid)}</b></span>{per.off > 0 && <span>Discount <b className="num ok">{rs(per.off)}</b></span>}<span>Udhar {to && to < T ? 'on ' + nice(to) : 'now'} <b><Bal n={per.end} /></b></span></p>}
    <Table stack className="ledger" head={['Date', 'Detail', '>Added', '>Paid', '>Udhar after']}>{led.map((x, i) => { const [t, s] = lineTxt(x), id = x.c && x.c._id;
      if (id && open === id) return <tr key={id}><td colSpan="5">{isOld(x.c) ? <OldForm name={name} close={shut} /> : <EntryForm c={x.c} close={shut} />}</td></tr>;
      return <tr key={id || x.o.id + '|' + i}><td className="num">{x.date ? nice(x.date) : 'Start'}</td><td>{t}{s && <><br /><small>{s}</small></>}{id && own && <> <Btn ghost className="sm" onClick={() => setOpen(id)}>Change</Btn></>}</td>
        <td className="r num">{x.amt > 0 ? rs(x.amt) : ''}</td><td className="r num ok">{x.amt < 0 ? rs(-x.amt) : ''}</td><td className="r"><b><Bal n={x.bal} /></b></td></tr>; })}
      {on && !led.length && <tr><td colSpan="5">Nothing on the khata in these dates.</td></tr>}
      {from && <tr><td className="num">Before</td><td>Udhar before {nice(from)}</td><td /><td /><td className="r"><b><Bal n={per.open} /></b></td></tr>}</Table>
    {pend.length > 0 && <><h3 className="sub">Ordered, still to deliver</h3><ul className="trips">{pend.map(o => <li key={o.id}><span>{matTxt(o)} · {loadTxt(o)} · {o.qty - delivered(o)} of {o.qty} left</span><span>{nice(o.date)}</span></li>)}</ul></>}
    <Fold className="fold mt" title={'Every delivery and who took it' + (on ? ' (these dates)' : '')}>{rows.length ? <Table stack head={['Date', 'Material', '>Qty', 'Delivered by', '>Amount', 'Cash / Khata']}>{rows.map(({ d, o, kar }, i) => { const back = d.q < 0; return <tr key={i}><td className="num">{nice(d.date)}</td><td>{matTxt(o)}<br /><small>{back ? 'Bags returned' : loadTxt(o)}</small></td>
      <td className={'r num' + (back ? ' bad' : '')}>{d.q} {unit(o.load, Math.abs(Number(d.q)))}</td><td><b>{drvTxt(d)}</b><br /><small>{d.veh}</small></td>
      <td className="r num">{back ? '−' + rs(-Number(d.q) * o.rate) : rs(Number(d.q) * o.rate + kar)}{kar > 0 && <><br /><small>incl. karaya {rs(kar)}</small></>}</td><td><Pill pay={o.pay} /></td></tr>; })}</Table> : <p className="note">Nothing delivered yet.</p>}</Fold>
    {cash > 0 && <p className="note">They also bought for {rs(cash)} in cash. That is not part of this khata.</p>}
  </div>;
}

export default function Khata() {
  useStore();
  const k = khata(), [kept, setName] = useKept('customer', ''), name = k.some(r => r.name === kept) ? kept : '', [edit, setEdit] = useState(null);
  const [bill, setBill] = useState(null), [q, setQ] = useState(''), list = k.filter(r => r.name.toLowerCase().includes(q.trim().toLowerCase()) || (/\d{3}/.test(q) && phoneOf(r.name).includes(q.replace(/\D/g, '')))), wait = k.filter(r => r.pend > 0);
  const adv = sum(k, r => Math.max(0, -r.bal));
  if (name) return <><Customer key={name} name={name} k={k.find(r => r.name === name)} all={k} close={() => { setName(''); window.scrollTo({ top: 0 }); }} rename={setName} showBill={setBill} />{bill && <Bill bill={bill} close={() => setBill(null)} />}</>;
  return <div className="two">
    <div className="panel"><h2>Who owes us</h2><Text label="Find a customer" id="k-find" type="search" placeholder="Name or phone number" v={q} set={setQ} />
      <Table className="mt" head={['Customer', '>Udhar left']}>{list.map(r => <tr key={r.name} className="go" onClick={() => { setName(r.name); toTop(); }}><td><button type="button" className="namebtn">{r.name}</button><small>took {rs(r.taken)} · paid {rs(r.paid)}{r.disc > 0 && ' · discount ' + rs(r.disc)}</small></td><td className="r big"><b><Bal n={r.bal} /></b> ›</td></tr>)}
        {!list.length && <tr><td colSpan="2">{k.length ? 'No customer with this name.' : 'No khata customers yet.'}</td></tr>}
        {!q && <tr className="tot"><td>Total udhar</td><td className="r num bad">{rs(sum(k, r => Math.max(0, r.bal)))}</td></tr>}{!q && adv > 0 && <tr className="tot"><td>Advance with us</td><td className="r num ok">{rs(adv)}</td></tr>}</Table>
      {wait.length > 0 && <p className="note">Still to deliver: {wait.map(r => r.name + ' ' + rs(r.pend)).join(', ')}.</p>}
      {!isMgr() && <details className="help"><summary>Add old udhar from the paper register</summary><OldForm /></details>}
      <Help>Tap a name to see their full hisaab. The whole order goes on the khata as soon as it is written, delivered or not.</Help></div>
    <div className="panel"><h2>Receive a payment</h2><Receive k={k} />
      <Help>The payment goes into that day's Cash book by itself as wasool from this customer. A discount is cut from their udhar only and does not go in the Cash book. To give only a discount, leave the amount empty. The owner can correct a wrong payment with Change.</Help>
      <h3 className="sub">Payments received</h3>
      <Table head={['Date', 'Customer', '>Paid']}>{S.cash.filter(c => c.cat === 'Khata payment').reverse().map(c => edit === c._id ? <tr key={c._id}><td colSpan="3"><EntryForm c={c} close={() => setEdit(null)} /></td></tr> : <tr key={c._id}><td>{nice(c.date)}</td><td>{c.name}{c.what && <><br /><small>{c.what}</small></>}</td><td className="r num">{rs(c.amt)}{!isMgr() && <> <Btn ghost className="sm" onClick={() => setEdit(c._id)}>Change</Btn></>}</td></tr>)}</Table></div>
  </div>;
}
