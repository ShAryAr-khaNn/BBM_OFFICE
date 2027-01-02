import { useState } from 'react';
import { DRIVERS, LOADCAP, askFill, buckOn, fillOf, LOADS, MATS, OWNV, S, VEH, amount, blockMax, cemFor, delivered, discOf, estTrips, isHalf, isLdr, isLoad, isMgr, karN, karT, ldrFor, loadTxt, matTxt, nTrips, nice, ordLocked, phoneOf, rateFor, retd, rs, tripLocked, unit, vehList, vehPick } from '../lib/state.js';
import { cancelOrder, deliver, editOrder, editTrip, removeReturn, removeTrip, returnBags, selfPick, snap, switchPay } from '../lib/actions.js';
import { billDay, billOrder } from '../lib/bill.js';
import { NameForm, Phone, PhoneForm } from './Phone.jsx';
import { Btn, Check, Choice, Num, Pick, Sure, Text, X, useForm } from '../components.jsx';

// Only for a trolley the bucket labour could have filled.
const Filler = ({ date, v, set }) => <Choice label="Who filled the trolley?" id="who-filled" className="wide" v={v} set={set} list={[[1, buckOn(date) + ' filled it'], [0, 'Customer filled it']]} />;
function DeliverForm({ o, day, done }) {
  const L = isLoad(o.load), lo = ldrFor(o), rides = cemFor(o), first = vehPick(isLdr(lo ? lo.load : o.load));
  const rest = o.qty - delivered(o), [f, set] = useForm({ veh: first, drv: VEH[first] || DRIVERS[0] || '', qty: L ? 1 : rest, trips: estTrips(first, o.load, rest), withLo: true, off: [], fill: 1 });
  const limits = OWNV.filter(blockMax);
  const save = () => { deliver(o, { ...f, withId: lo && f.withLo ? lo.id : null, rideIds: rides.filter(c => !f.off.includes(c.id)).map(c => c.id) }, day); done(); };
  return <div className="dform">
    <Pick label="Vehicle" v={f.veh} set={veh => set({ veh, drv: VEH[veh] || f.drv, trips: estTrips(veh, o.load, Number(f.qty)) })} list={vehList()} />
    {f.veh !== 'Self pickup' && <Pick label="Driver" v={f.drv} set={drv => set({ drv })} list={DRIVERS} />}
    <Num label={L && f.veh !== 'Self pickup' ? 'Trips' : 'Quantity'} min="1" v={f.qty} set={qty => set({ qty, trips: estTrips(f.veh, o.load, Number(qty)) })} />
    {!L && f.veh !== 'Self pickup' && <Num label="Trips" min="1" v={f.trips} set={trips => set({ trips })} />}
    {f.veh === 'Self pickup' && askFill(lo && f.withLo ? lo : o, day) && <Filler date={day} v={f.fill} set={fill => set({ fill })} />}
    {lo && <Check on={f.withLo} set={withLo => set({ withLo })}>Send with {matTxt(lo)} on the same trip (logs that trip too, counted as 1 trip)</Check>}
    {rides.map(c => <Check key={c.id} on={!f.off.includes(c.id)} set={on => set({ off: on ? f.off.filter(x => x !== c.id) : [...f.off, c.id] })}>Send {c.qty - delivered(c)} {c.mat} bags on this same trip (counted as 1 trip)</Check>)}
    {o.load === 'Piece' && limits.length > 0 && <p className="note wide">{limits.map(n => n + ' takes ' + blockMax(n) + ' blocks a trip').join(', ')}. More than that is split into trips by itself.</p>}
    <Btn onClick={save}>Save trip</Btn><Btn ghost onClick={done}>Close</Btn>
  </div>;
}
function EditForm({ o, close }) {
  // An older order keeps its karaya for the whole order, unless both ways give the same money.
  const [was] = useState(() => snap(o)), dv = delivered(o), kl = !!o.kl || !Number(o.kar) || (isLoad(o.load) && o.qty === 1);
  const [f, set] = useForm({ name: o.name, mat: o.mat, load: o.load, mat2: o.mat2 || 'Crush', qty: o.qty, rate: o.rate, kar: o.kar || '', notes: o.notes || '' });
  const pick = x => { const n = { ...f, ...x }; set({ ...x, rate: rateFor(n.mat, n.load, n.mat2) }); };
  return <div className="dform">
    <Text label="Customer" v={f.name} set={name => set({ name })} />
    <Pick label="Material" v={f.mat} set={mat => pick({ mat })} list={MATS} />
    <Pick label="Load" v={f.load} set={load => pick({ load })} list={LOADS} />
    {isHalf(f.load) && <Pick label="Second material" v={f.mat2} set={mat2 => pick({ mat2 })} list={MATS} />}
    <Num label="Quantity" min={Math.max(1, dv)} v={f.qty} set={qty => set({ qty })} />
    <Num label="Rate (each)" v={f.rate} set={rate => set({ rate })} />
    <Num label={kl ? 'Karaya for 1 load (Rs)' : 'Karaya for the whole order (Rs)'} placeholder="Write karaya" v={f.kar} set={kar => set({ kar })} />
    <Text wide label="Additional information" v={f.notes} set={notes => set({ notes })} />
    <Btn onClick={() => { editOrder(o.id, { ...f, kl }, was); close(); }}>Save changes</Btn><Btn ghost onClick={close}>Close</Btn>
    {f.name.trim() !== o.name && <p className="note wide bad">Only this order goes to {f.name.trim() || '…'}. The other orders and payments stay with {o.name}. To correct the name everywhere, use More › Change customer name.</p>}
    {dv > 0 && <p className="note wide">{dv} already delivered, so quantity can't go below {dv}. To change the vehicle of a trip, tap Change next to that trip.</p>}
  </div>;
}
function TripForm({ o, i, close }) {
  const t = o.dels[i], [was] = useState(() => snap(t)), [f, set] = useForm({ veh: t.veh, drv: t.drv, fill: fillOf(t) === 0 ? 0 : 1 });
  return <li style={{ display: 'block', border: 0, padding: 0 }}><div className="dform" style={{ margin: '4px 0 8px' }}>
    <Pick label="Vehicle" v={f.veh} set={veh => set({ veh, drv: VEH[veh] || (DRIVERS.includes(f.drv) ? f.drv : DRIVERS[0] || '') })} list={vehList()} />
    {f.veh !== 'Self pickup' && <Pick label="Driver" v={f.drv} set={drv => set({ drv })} list={DRIVERS} />}
    {f.veh === 'Self pickup' && askFill(o, t.date) && <Filler date={t.date} v={f.fill} set={fill => set({ fill })} />}
    <Btn onClick={() => { editTrip(o, i, f.veh, f.drv, was, f.fill); close(); }}>Save</Btn>
    {!isMgr() && <Sure className="btn ghost red" ask="Tap again to remove" onSure={() => { removeTrip(o, i, was); close(); }}>Remove trip</Sure>}
    <Btn ghost onClick={close}>Close</Btn>
  </div></li>;
}
// The customer came with his own vehicle.
function SelfForm({ o, day, close }) {
  const max = o.qty - delivered(o), [q, set] = useState(max), [fill, setFill] = useState(1), ask = askFill(o, day);
  return <div className="dform">
    <Num label={`How many ${unit(o.load, 2)} did the customer take?`} min="1" max={max} v={q} set={set} />
    {ask && <Filler date={day} v={fill} set={setFill} />}
    <Btn onClick={() => { if (selfPick(o, q, day, fill)) close(); }}>Save</Btn><Btn ghost onClick={close}>Close</Btn>
    <p className="note wide">{o.kl ? 'No karaya and no driver trip is counted for what the customer takes.' : 'No driver trip is counted for what the customer takes.'}{ask && ` If ${buckOn(day)} filled it, it is added to his trolleys filled.`}</p>
  </div>;
}
function ReturnForm({ o, day, close }) {
  const max = delivered(o) - retd(o), [q, set] = useState(max);
  return <div className="dform">
    <Num label="Bags returned" min="1" max={max} v={q} set={set} />
    <Btn onClick={() => { if (returnBags(o, q, day)) close(); }}>Save return</Btn><Btn ghost onClick={close}>Cancel</Btn>
    <p className="note wide">{o.pay === 'Khata' ? 'The money is cut from ' + o.name + "'s khata" : 'The money goes in the Cash book as kharch, given back to ' + o.name}. The bags go back into cement stock.</p>
  </div>;
}

// `open` says which form of which card is showing, so only one is open at a time.
export default function OrderCard({ o, day, open, setOpen, showBill }) {
  const d = delivered(o), rt = retd(o), done = d >= o.qty, L = isLoad(o.load), lo = ldrFor(o), lock = isMgr() && ordLocked(o);
  const is = k => open === o.id + '|' + k, show = k => setOpen(o.id + '|' + k), close = () => setOpen(null);
  const off = o.pay === 'Cash' ? discOf(o) : 0, rides = done ? [] : cemFor(o), kn = karN(o), sameDay = S.orders.filter(x => x.name === o.name && x.date === o.date).length;
  return <article className="card">
    <div className="hd"><div><h3>{o.name}</h3><div className="what">{matTxt(o)} · {loadTxt(o)} <span className="num">× {o.qty}</span></div><Phone name={o.name} /></div>
      <div className="amt"><b className="num">{rs(amount(o))}</b>{off > 0 && <small className="ok">after {rs(off)} discount</small>}<span className={'pill ' + (o.pay === 'Khata' ? 'k' : 'c')}>{o.pay}</span></div></div>
    {L && o.qty <= 12 ? <div className="bar">{Array.from({ length: o.qty }, (_, i) => <i key={i} style={{ background: i < d ? 'var(--acc)' : 'transparent' }} />)}</div>
      : <div className="bar cont"><i style={{ width: Math.min(100, d / o.qty * 100) + '%' }} /></div>}
    <div className="prog"><span><b>{d}</b> of {o.qty} {unit(o.load, o.qty)} delivered{rt > 0 && <> · <b className="bad">{rt} returned</b></>}</span><span className={'num ' + (done ? 'ok' : '')}>{done ? 'Delivered' : (o.qty - d) + ' left'}</span></div>
    <div className="what" style={{ margin: '8px 0 0' }}>Bill {o.id} · {nice(o.date)}{o.kar > 0 && <> · includes karaya {kn > 1 && `${rs(o.kar)} × ${kn} loads = `}<b className="num">{rs(karT(o))}</b>{!!o.kl && !L && !done && <><br /><small>Counting {LOADCAP[o.load]} {unit(o.load, 2)} in a load. It corrects itself to the real trips when you deliver.</small></>}</>}</div>
    {lo && !done && <div className="what" style={{ margin: '8px 0 0' }}>Can go with the {matTxt(lo)} trip</div>}
    {rides.length > 0 && <div className="what" style={{ margin: '8px 0 0' }}>Can take {rides.map(c => c.qty - delivered(c) + ' ' + c.mat + ' bags').join(' and ')} on the same trip</div>}
    {o.notes && <div className="what" style={{ margin: '8px 0 0' }}>Note: {o.notes}</div>}
    {o.dels.length > 0 && <ul className="trips">{o.dels.map((t, i) => is('trip' + i) ? <TripForm key={i} o={o} i={i} close={close} /> : <li key={i}>
      <span>{L && t.veh !== 'Self pickup' ? t.q + (Number(t.q) === 1 ? ' trip' : ' trips') : t.q + ' ' + unit(o.load, t.q)} · {t.veh === 'Self pickup' ? <><b>Customer took it</b>{fillOf(t) >= 0 && askFill(o, t.date) && ` · ${fillOf(t) ? buckOn(t.date) : 'customer'} filled it`}</> : <><b>{t.veh}</b> · {t.drv}</>}{t.cem && <> · <b>+ {t.cem}</b></>}{t.ride ? ' · went on the same trip' : ''}</span>
      <span>{nice(t.date)}{!t.ride && !(isMgr() && tripLocked(t)) && <> <Btn ghost className="sm" aria-label="Change vehicle" onClick={() => show('trip' + i)}>Change</Btn></>}</span></li>)}</ul>}
    {rt > 0 && <ul className="trips">{o.rets.map((r, i) => <li key={i}><span><b className="bad">{r.q} bags returned</b> · {rs(r.q * o.rate)} {o.pay === 'Khata' ? 'cut from khata' : 'given back in cash'}</span><span>{nice(r.date)}{!isMgr() && <> <X label="Remove return" onClick={() => removeReturn(o, r)} /></>}</span></li>)}</ul>}
    {is('deliver') && !done && <DeliverForm o={o} day={day} done={close} />}
    {is('self') && !done && <SelfForm o={o} day={day} close={close} />}
    {is('edit') && <EditForm o={o} close={close} />}
    {is('name') && <NameForm name={o.name} close={close} />}
    {is('phone') && <PhoneForm name={o.name} close={close} />}
    {is('return') && <ReturnForm o={o} day={day} close={close} />}
    <div className="foot">
      {!done && !is('deliver') && <><Btn onClick={() => show('deliver')}>Deliver</Btn>{!is('self') && <Btn ghost onClick={() => { if (o.qty - d > 1 || askFill(o, day)) show('self'); else { selfPick(o, 1, day); close(); } }}>Customer took it</Btn>}</>}
      <Btn ghost onClick={() => showBill(billOrder(o))}>Bill</Btn>
      <Btn ghost aria-expanded={is('more')} onClick={() => is('more') ? close() : show('more')}>{is('more') ? 'Less' : 'More'}</Btn>
    </div>
    {is('more') && <div className="foot more">
      {!lock && <Btn ghost onClick={() => show('edit')}>Edit order</Btn>}
      <Btn ghost onClick={() => show('phone')}>{phoneOf(o.name) ? 'Change number' : 'Add phone number'}</Btn>
      {!isMgr() && <Btn ghost onClick={() => show('name')}>Change customer name</Btn>}
      {!lock && <Btn ghost onClick={() => { switchPay(o); close(); }}>Change to {o.pay === 'Cash' ? 'Khata' : 'Cash'}</Btn>}
      {o.load === 'Bag' && d - rt > 0 && <Btn ghost onClick={() => show('return')}>Bags returned</Btn>}
      {sameDay > 1 && <Btn ghost onClick={() => showBill(billDay(o.name, o.date))}>One bill for {sameDay} orders</Btn>}
      {!isMgr() && <Sure className="btn ghost red" ask={o.dels.length ? `Tap again: cancel it and its ${nTrips(o, o.dels)} trip${nTrips(o, o.dels) === 1 ? '' : 's'}` : 'Tap again to cancel'} onSure={() => { cancelOrder(o); close(); }}>Cancel order</Sure>}
      {isMgr() && lock && <p className="note">Only the owner can change an old or delivered order.</p>}
    </div>}
  </article>;
}
export const paySum = (a, p) => a.filter(o => o.pay === p).reduce((s, o) => s + amount(o), 0);
