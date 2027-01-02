import { DRIVERS, LAB, S, T, TROL, VEH, allTrips, countFor, isBucket, isFri, isMgr, isOwnL, labOf, longDay, monOf, namesOn, nice, rs, shift, shortDow, sum, tc, tripsFor, useStore, vehPick, weekData, weekStart, working } from '../lib/state.js';
import { addExtra, payWeek, removeExtra, setIn, unpayWeek } from '../lib/actions.js';
import { Btn, Cell, DayBar, Field, Fold, Help, Num, Pick, Table, Text, Tile, X, toTop, useForm, useKept } from '../components.jsx';

function AddTrip({ day }) {
  const veh = vehPick(false), first = { veh, drv: VEH[veh] || DRIVERS[0] || '', q: 1, kar: '', note: '' }, [f, set, reset] = useForm(first);
  return <form className="dform" id="xf" onSubmit={e => { e.preventDefault(); addExtra(f, day); reset(first); }}>
    <Pick label="Vehicle" id="x-veh" v={f.veh} set={v => set({ veh: v, drv: VEH[v] || f.drv })} list={Object.keys(VEH).filter(v => v !== 'Self pickup')} /><Pick label="Driver" id="x-drv" v={f.drv} set={drv => set({ drv })} list={DRIVERS} />
    <Num label="Trips" id="x-q" min="1" v={f.q} set={q => set({ q })} />{isOwnL(f.drv) && <Num label="Karaya for 1 trip (Rs)" id="x-kar" v={f.kar} set={kar => set({ kar })} />}<Text label="For / note" id="x-note" placeholder="e.g. own site" v={f.note} set={note => set({ note })} /><button className="btn" type="submit">Add trip</button></form>;
}
// Petroleum a worker with his own loader took, and how much of it to cut from this week's pay.
function FuelCut({ r, wk, paid }) {
  const key = wk + '|' + r.n, plan = v => setIn('cutPlan', key, v);
  return <div className="dlog"><h3>Petroleum of {r.n}</h3><div className="daysum"><Tile v={rs(r.pay)} t="his pay this week" /><Tile c="bad" v={rs(r.due)} t="petroleum he took" /><Tile v={rs(r.cut)} t={paid ? 'was cut' : 'will be cut'} /><Tile c="ok" v={rs(r.net)} t={paid ? 'given to him' : 'to give him'} /><Tile v={rs(r.left)} t="left for next week" /></div>
    {!paid && <div className="dform"><Field label="How much to cut (Rs)"><Cell max={Math.min(r.due, r.pay)} value={r.cut} aria-label={'Petroleum to cut from ' + r.n} onSave={plan} /></Field><Btn ghost onClick={() => plan('')}>Cut full amount</Btn><Btn ghost onClick={() => plan('0')}>Cut nothing</Btn></div>}</div>;
}
export default function Trips() {
  useStore();
  const [day, keepDay] = useKept('tripday', T), [wk, keepWk] = useKept('week', weekStart);
  const setDay = d => { keepDay(d); keepWk(monOf(d)); }, setWk = w => { const x = w > weekStart ? weekStart : w; keepWk(x); keepDay(x === weekStart ? T : x); };
  const trips = allTrips(), W = weekData(wk, trips), paid = S.paidWeeks[wk], today = trips.filter(t => t.date === day), count = sum(today, tc);
  const dayTot = W.days.map((_, i) => sum(W.rows, r => r.per[i])), show = i => !isFri(W.days[i]) || dayTot[i] > 0, cols = [0, 1, 2, 3, 4, 5, 6].filter(show);
  const weeks = []; for (let w = weekStart, first = monOf(trips.reduce((m, t) => t.date < m ? t.date : m, T)); w >= first && weeks.length < 60; w = shift(w, -7)) weeks.push(w);
  return <>
    <div className="panel mb"><DayBar title={`${day === T ? 'Today' : longDay(day)}${isFri(day) ? ' (off)' : ''}`} day={day} set={setDay} />
      <div className="daysum"><Tile v={count} t="trips this day" />{namesOn(day, today).map(n => <Tile key={n} v={countFor(n, today)} t={n + (isBucket(n) ? ' · trolleys filled' : '')} />)}</div>
      {today.length ? <ul className="trips">{today.map((t, i) => <li key={i}><span><b>{t.drv}</b> · {t.veh}{tc(t) > 1 ? ' · ' + tc(t) + ' trips' : ''}</span><span>{t.name}{t.mat ? ' · ' + t.mat : ''}{isOwnL(t.drv) && (t.kp ? ' · karaya ' + rs(t.kp) : <> · <b className="bad">no karaya</b></>)}{t.extra && !isMgr() && <> <X label="Remove trip" onClick={() => removeExtra(t.extra)} /></>}</span></li>)}</ul> : <p className="note">No trips on this day yet.</p>}
      <p className="note">Deliveries on the Roznamcha show here by themselves.</p><details className="help"><summary>Add a trip that is not on an order</summary><AddTrip day={day} /></details></div>
    <div className="panel mb"><div className="daybar"><Btn ghost aria-label="Previous week" onClick={() => setWk(shift(wk, -7))}>◀</Btn><h2>Week {nice(wk)} – {nice(shift(wk, 5))}</h2>{wk !== weekStart && <Btn ghost onClick={() => setWk(weekStart)}>This week</Btn>}<Btn ghost aria-label="Next week" disabled={wk >= weekStart} onClick={() => setWk(shift(wk, 7))}>▶</Btn></div>
      <div className="daysum"><Tile v={W.total} t="trips this week" /><Tile v={rs(W.net)} t={W.net < W.pay ? 'trip pay to give, after petroleum' : 'trip pay'} /><Tile c={paid ? 'ok' : ''} v={paid ? 'Paid' : 'Not paid'} t={paid ? 'on ' + nice(paid.date) : 'status'} /></div></div>
    <div className="panel"><h2>Trips day by day</h2><div className="scroll"><table className="grid"><thead><tr><th>Driver</th>{cols.map(i => { const d = W.days[i]; return <th key={d} data-d={d <= T ? d : undefined} className={(d === T ? 'today' : '') + (d === day ? ' sel' : '')} onClick={d <= T ? () => setDay(d) : undefined}>{shortDow(d)}<br />{Number(d.slice(8))}{isFri(d) && <><br /><small>off</small></>}</th>; })}<th>Total</th><th>Usual rate</th><th>Pay</th></tr></thead><tbody>
      {W.rows.map(r => { const l = labOf(r.n) || {}, own = isOwnL(r.n), none = own ? tripsFor(r.n, W.inWk).filter(t => !t.kp).length : 0; return <tr key={r.n}><td><b>{r.n}</b>{l.job === 'Own loader' && <><br /><small>own loader</small>{none > 0 && <><br /><small className="bad">{none} without karaya</small></>}</>}{l.job === 'Bucket' && <><br /><small>trolleys filled</small></>}{l.left && <><br /><small className="bad">left {nice(l.left)}</small></>}</td>
        {cols.map(i => <td key={i} className={'num ' + (r.per[i] ? '' : 'z')}>{r.per[i] || '·'}</td>)}<td className="num"><b>{r.c}</b></td><td>{own ? <b>karaya</b> : <Cell value={S.tripRate[r.n] || ''} placeholder="rate" style={{ maxWidth: 90 }} aria-label={'Rate per trip for ' + r.n} onSave={v => setIn('tripRate', r.n, v)} />}</td><td className="num">{r.r || r.pay ? rs(r.pay) : '–'}</td></tr>; })}
      <tr className="tot"><td>Total</td>{cols.map(i => <td key={i} className="num">{dayTot[i] || '·'}</td>)}<td className="num">{W.total}</td><td /><td className="num">{rs(W.pay)}</td></tr></tbody></table></div>
      {W.rows.filter(r => r.due > 0 || r.cut > 0).map(r => <FuelCut key={wk + r.n} {...{ r, wk, paid }} />)}
      <div className="paidbox">{paid ? <><span className="ok">Paid {rs(paid.amt)} on {nice(paid.date)}. Entered in the Cash book as Trip pay.</span>{!isMgr() && <Btn ghost onClick={() => unpayWeek(wk)}>Undo</Btn>}</>
        : <><span>{W.pay ? "Pay everyone for this week in one go. It goes into today's Cash book as kharch." : "Set each driver's rate per trip to work out the pay."}</span><Btn disabled={!W.pay} onClick={() => payWeek(wk)}>Mark week paid</Btn></>}</div>
      <Help>Each day's trips add up into this week. Tap a day to open it. A delivery of several loads counts as that many trips. {LAB.filter(l => l.job === 'Bucket' && working(l)).map(l => l.n).join(', ') || 'The bucket labour'} gets paid for every trolley ({TROL.join(', ')}) he fills with bareek rait, moti rait, mitti, malba, crush or pain. Loader trips, cement and blocks don't count for the bucket labour. Cement bags (5 or less) sent along on a trolley or loader trip are not counted as an extra trip. {LAB.filter(l => l.job === 'Own loader' && working(l)).map(l => l.n).join(', ') || 'Labour with his own loader'} gets all the karaya of what he delivers. If an order has no karaya written, he gets nothing for it. Petroleum he took from us is cut from it. A different rate for each material is set on the Labour trip rates page.</Help></div>
    <Fold title="Record of every week"><Table head={['Week', '>Trips', '>Pay', '>Status']}>{weeks.map(w => { const d = weekData(w, trips), p = S.paidWeeks[w], now = w === weekStart; return <tr key={w} className={'go' + (w === wk ? ' cur' : '')} onClick={() => { setWk(w); toTop(); }}><td><b>{nice(w)} – {nice(shift(w, 5))}</b>{now && <span className="tag">THIS WEEK</span>}</td><td className="r num">{d.total}</td><td className="r num">{p ? rs(p.amt) : d.pay ? rs(d.net) : '–'}</td><td className={'r ' + (p ? 'ok' : now ? '' : 'bad')}>{p ? 'Paid' : now ? 'Running' : 'Not paid'}</td></tr>; })}</Table>
      <p className="note">Tap a week to open it. Weeks run Saturday to Thursday. Friday is off.</p></Fold>
  </>;
}
