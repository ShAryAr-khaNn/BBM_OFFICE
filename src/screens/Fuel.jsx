import { useState } from 'react';
import { DRV, FUELS, LAB, S, T, VEH, fuelCutDone, fuelDue, fuelHave, fuelOwe, fuelRate, fuelStart, fuelVeh, isMgr, isOwnL, litres, nice, r2, rs, sum, thisMon, useStore, working } from '../lib/state.js';
import { addFuel, giveFuel, payFuel, removeFuel, setFuelStart } from '../lib/actions.js';
import { Cell, Check, Choice, DateIn, Field, Fold, Help, Num, Pick, Sure, Table, Text, Tile, useForm, useKept } from '../components.jsx';

const Litres = p => <Num step="any" inputMode="decimal" {...p} />;
const Remove = ({ x }) => !isMgr() && <> <Sure className="btn ghost sm" aria-label="Remove entry" ask="Tap again to remove" onSure={() => removeFuel(x)}>✕</Sure></>;

function Give() {
  const first = () => ({ date: T, drv: DRV[0] || '', mat: 'Diesel', lit: '', veh: fuelVeh(DRV[0]), rate: fuelRate('Diesel') }), [f, set] = useForm(first());
  const vehs = [...new Set(Object.keys(VEH).filter(v => v !== 'Self pickup').concat(['Bucket', 'Dumper', 'Other']))], own = isOwnL(f.drv);
  return <form className="form" id="fo" onSubmit={e => { e.preventDefault(); if (giveFuel(f)) set({ lit: '' }); }}>
    <Pick label="Driver" id="fo-drv" v={f.drv} set={drv => set({ drv, veh: fuelVeh(drv) })} list={DRV} />
    <Pick label="Petrol or diesel" id="fo-fuel" v={f.mat} set={mat => set({ mat, rate: fuelRate(mat) })} list={FUELS} />
    <Litres label="Litres" id="fo-lit" min="0.01" required v={f.lit} set={lit => set({ lit })} />
    {own && <Litres label="Rate per litre (Rs)" id="fo-rate" required v={f.rate} set={rate => set({ rate })} />}
    <Pick label="Vehicle" id="fo-veh" v={f.veh} set={veh => set({ veh })} list={[['', 'Not written'], ...vehs]} /><DateIn label="Date" id="fo-date" v={f.date} set={date => set({ date })} />
    <button className="btn" type="submit">Save</button>
    <p className="hint wide" id="fo-hint">{!own ? 'Cut from stock only. Our own drivers owe nothing for it.' : Number(f.lit) * Number(f.rate) > 0 ? <><b className="num">{rs(f.lit * f.rate)}</b> will be cut from {f.drv}'s weekly pay.</> : `${f.drv} has his own loader, so this is cut from his weekly pay.`}</p></form>;
}
function Brought() {
  const first = mat => ({ date: T, mat, lit: '', rate: fuelRate(mat), amt: '', note: '', paid: false }), [f, set, reset] = useForm(first('Diesel'));
  const sumUp = x => { const n = { ...f, ...x }, t = Number(n.lit) * Number(n.rate); set(t > 0 ? { ...x, amt: Math.round(t) } : x); };   // litres x rate fills the total
  const fill = () => { if (!f.lit && Number(f.rate) > 0 && Number(f.amt) > 0) set({ lit: r2(f.amt / f.rate) }); };   // and the total fills the litres
  return <form className="form" id="ff" onSubmit={e => { e.preventDefault(); if (addFuel(f)) reset(first(f.mat)); }}>
    <Pick label="Petrol or diesel" id="f-fuel" v={f.mat} set={mat => sumUp({ mat, rate: fuelRate(mat) })} list={FUELS} />
    <Litres label="Litres" id="f-lit" min="0.01" required v={f.lit} set={lit => sumUp({ lit })} /><Litres label="Rate per litre (Rs)" id="f-rate" v={f.rate} set={rate => sumUp({ rate })} />
    <Num label="Total amount (Rs)" id="f-amt" min="1" step="any" required v={f.amt} set={amt => set({ amt })} onBlur={fill} /><DateIn label="Date" id="f-date" v={f.date} set={date => set({ date })} />
    <Text label="Note, if any" id="f-note" placeholder="e.g. 4 dabbay" v={f.note} set={note => set({ note })} />
    <Check on={f.paid} set={paid => set({ paid })}>Paid cash now (goes in that day's Cash book as kharch). Not ticked = added to what we owe Byco.</Check>
    <button className="btn" type="submit">Save</button></form>;
}
function Pay() {
  const first = { amt: '', date: T, note: '' }, [f, set, reset] = useForm(first);
  return <form className="form" id="fpf" onSubmit={e => { e.preventDefault(); if (payFuel(f)) reset(first); }}>
    <Num label="Amount (Rs)" id="fp-amt" min="1" required v={f.amt} set={amt => set({ amt })} /><DateIn label="Date" id="fp-date" v={f.date} set={date => set({ date })} />
    <Text label="Note, if any" id="fp-note" placeholder="e.g. cash, bank" v={f.note} set={note => set({ note })} /><button className="btn" type="submit">Save payment</button>
    <p className="hint wide">Cut from what we owe Byco only. It does not go in the Cash book.</p></form>;
}
// Who took how much this month, what is still to be cut, and every entry.
function Given() {
  const outs = S.fuel.outs, names = [...new Set(outs.map(x => x.drv))].sort(), [who, setWho] = useState(''), mine = n => outs.filter(x => x.drv === n && x.date.startsWith(thisMon));
  const list = outs.filter(x => !who || x.drv === who).reverse().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100);
  return <div className="panel"><h2>Who took how much</h2>{names.length ? <>
    <Table head={['This month', ...FUELS.map(f => '>' + f)]}>{names.map(n => <tr key={n}><td><b>{n}</b></td>{FUELS.map(f => { const l = litres(mine(n).filter(x => x.mat === f)); return <td key={f} className="r num">{l ? l + ' litre' : '–'}</td>; })}</tr>)}</Table>
    {names.filter(n => outs.some(x => x.drv === n && x.amt)).map(n => <p key={n} className="owes"><b>{n}</b> still has <b className={'num ' + (fuelDue(n) > 0 ? 'bad' : 'ok')}>{rs(Math.max(0, fuelDue(n)))}</b> of petroleum to be cut. Already cut: <span className="num">{rs(fuelCutDone(n))}</span></p>)}
    <div className="mt"><Pick label="Show entries of" id="fo-who" v={who} set={setWho} list={[['', 'All drivers'], ...names]} /></div>
    <ul className="trips one">{list.map(x => <li key={x._id}><span><b>{x.drv}</b> · {x.mat} {x.lit} litre{x.veh && ' · ' + x.veh}{x.amt > 0 && <> · <b className="num bad">{rs(x.amt)}</b></>}</span><span>{nice(x.date)}<Remove x={x} /></span></li>)}</ul></> : <p className="note">Nothing given to any driver yet.</p>}</div>;
}
function Record() {
  const [show, setShow] = useState('All'), { ins, pays } = S.fuel;
  const led = [...ins.map(x => ({ x, date: x.date, mat: x.mat, dr: x.amt, txt: [x.lit + ' litre' + (x.rate ? ' × ' + rs(x.rate) : ''), x.note, x.paid && 'paid cash'].filter(Boolean).join(' · ') })), ...pays.map(x => ({ x, date: x.date, mat: '', cr: x.amt, txt: 'Payment' + (x.note ? ' · ' + x.note : '') }))]
    .filter(r => show === 'All' || r.mat === show).sort((a, b) => b.date.localeCompare(a.date));
  const row = f => { const a = ins.filter(x => x.mat === f), m = a.filter(x => x.date.startsWith(thisMon)), cell = l => <td className="r num">{rs(sum(l, x => x.amt))}<br /><small>{litres(l)} litre</small></td>; return <tr key={f}><td><b>{f}</b></td>{cell(m)}{cell(a)}</tr>; };
  return <div className="panel"><h2>Byco khata</h2><Table head={['Bought', '>This month', '>All time']}>{FUELS.map(row)}</Table>
    <Choice label="Show" id="f-show" className="mt" v={show} set={setShow} list={['All', ...FUELS]} />
    <div className="mt" /><Table stack head={['Date', 'Detail', '>Taken', '>Paid']}>{led.map(r => <tr key={r.x._id}><td className="num">{nice(r.date)}</td><td>{r.mat && <b>{r.mat} </b>}{r.txt}<Remove x={r.x} /></td><td className="r num bad">{r.dr ? rs(r.dr) : ''}</td><td className="r num ok">{r.cr ? rs(r.cr) : ''}</td></tr>)}{!led.length && <tr><td colSpan="4">Nothing yet</td></tr>}</Table></div>;
}
const FORMS = { give: Give, buy: Brought, pay: Pay };
export default function Fuel() {
  useStore(); const [what, setWhat] = useKept('fuelform', 'give'), Form = FORMS[what], owe = fuelOwe(), own = LAB.filter(l => l.job === 'Own loader' && working(l)).map(l => l.n).join(', ');
  return <>
    <div className="panel mb"><div className="daysum" style={{ marginTop: 0 }}>{FUELS.map(f => <Tile key={f} c={fuelHave(f) < 0 ? 'bad' : ''} v={fuelHave(f) + ' litre'} t={f + ' in stock'} />)}<Tile c={owe > 0 ? 'bad' : 'ok'} v={rs(owe)} t="we owe Byco" /><Tile c="ok" v={rs(sum(S.fuel.pays, x => x.amt))} t="paid to Byco" /></div>
      {FUELS.some(f => fuelHave(f) < 0) && <p className="bad" style={{ margin: '10px 0 0' }}>More was given than is in stock. Check what was brought from the pump or the litres at start.</p>}</div>
    <div className="panel mb"><Choice label="What do you want to write?" id="f-what" className="big" v={what} set={setWhat} list={[['give', 'Given to a driver'], ['buy', 'Brought from Byco'], ['pay', 'Paid to Byco']]} /><div className="mt"><Form /></div>
      <Help>Petroleum brought from Byco goes into our stock, and what is given to a driver is cut from it. Our own drivers owe nothing for it. Labour with his own loader ({own || 'nobody now'}) pays for it: litres × rate is cut from his weekly pay. You choose how much to cut on the Weekly trips page.</Help></div>
    <div className="two fuel2"><Given /><Record /></div>
    {!isMgr() && <Fold title="At the start"><div className="form">{FUELS.map(f => <Field key={f} label={f + ' at start (litres)'}><Cell step="any" placeholder="0" value={fuelStart(f) || ''} aria-label={f + ' at start'} onSave={v => setFuelStart(f, v)} /></Field>)}
      <Field label="Old udhar of Byco (Rs)"><Cell placeholder="0" value={fuelStart('owe') || ''} aria-label="Old udhar of Byco" onSave={v => setFuelStart('owe', v)} /></Field></div><p className="note">Write once what was there before you started this khata.</p></Fold>}
  </>;
}
