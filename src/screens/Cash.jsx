import { DRV, S, STAFF, T, daysBack, isBought, khata, longDay, nice, openOn, rs, sum, sumCash, useStore } from '../lib/state.js';
import { addCash } from '../lib/actions.js';
import { DayBar, DayName, Num, Pick, Table, Text, Tile, toTop, useForm, useKept } from '../components.jsx';

const CATS = { in: ['Khata payment', 'Other wasool'], out: ['Other kharch', 'Khata', 'Advance', 'Salary', 'Trip pay'] };
function namesFor(cat) {
  if (cat === 'Khata payment') return khata().map(r => r.name).sort();
  if (cat === 'Khata') return [...new Set(S.orders.map(o => o.name).concat(khata().map(r => r.name)))].sort();
  return cat === 'Trip pay' ? DRV : ['Advance', 'Salary'].includes(cat) ? STAFF : null;
}
const first = cat => (namesFor(cat) || [''])[0] || '';

function Entry({ day }) {
  const [f, set] = useForm({ type: 'out', cat: 'Other kharch', name: '', what: '', amt: '' }), names = namesFor(f.cat);
  const setCat = cat => set({ cat, name: first(cat), what: '' });
  const save = e => { e.preventDefault(); if (addCash(f, day)) set({ name: first(f.cat), what: '', amt: '' }); };
  return <div className="panel mt"><h2>Add entry for {nice(day)}</h2><form className="form" id="cf" onSubmit={save}>
    <Pick label="Type" id="c-type" v={f.type} set={type => { set({ type }); setCat(CATS[type][0]); }} list={[['out', 'Kharch'], ['in', 'Wasool']]} />
    <Pick label="Category" id="c-cat" v={f.cat} set={setCat} list={CATS[f.type]} />
    {names ? <Pick label="Name / detail" id="c-name" v={f.name} set={name => set({ name })} list={names} /> : <Text label="Name / detail" id="c-name" required placeholder="e.g. Diesel, Zain" v={f.name} set={name => set({ name })} />}
    {f.cat === 'Khata' && <Text label="What was bought" id="c-what" placeholder="e.g. Steel, bricks" v={f.what} set={what => set({ what })} />}
    <Num label="Amount" id="c-amt" min="1" required v={f.amt} set={amt => set({ amt })} />
    <button className="btn" type="submit">Add</button></form>
    <p className="note">Cash orders and khata payments land here by themselves as wasool. A Wasool marked Khata payment here is also cut from that customer's khata. A Kharch marked Khata is something we bought for them that isn't our material: the cash goes out here and the same amount is added to their khata. An Advance is cut from that person's salary.</p></div>;
}
const Side = ({ title, list }) => <div className="panel"><h2>{title}</h2><Table>{list.map(c => <tr key={c._id}><td>{c.name}<br /><small>{c.cat}{c.what ? ' · ' + c.what : ''}{isBought(c) ? ' · added to khata' : ''}</small></td><td className="r num">{rs(c.amt)}</td></tr>)}
  {!list.length && <tr><td>Nothing yet</td></tr>}<tr className="tot"><td>Total</td><td className="r num">{rs(sum(list, c => c.amt))}</td></tr></Table></div>;

export default function Cash() {
  useStore();
  const [day, setDay] = useKept('cashday', T), on = t => S.cash.filter(c => c.type === t && c.date === day), op = openOn(day), wi = sumCash('in', day), wo = sumCash('out', day);
  return <>
    <div className="panel"><div className="mb"><DayBar title={'Cash book · ' + longDay(day)} day={day} set={setDay} /></div>
      <div className="kpis" style={{ margin: 0 }}><Tile box="kpi flat" v={rs(op)} t="opening (day before's closing)" /><Tile box="kpi flat" c="ok" v={'+ ' + rs(wi)} t="wasool" /><Tile box="kpi flat" c="bad" v={'− ' + rs(wo)} t="kharch" /><Tile box="kpi flat" v={rs(op + wi - wo)} t="closing, carried to next day" /></div></div>
    <Entry day={day} />
    <div className="two mt"><Side title="Wasool" list={on('in')} /><Side title="Kharch" list={on('out')} /></div>
    <div className="row"><h2>Record of every day</h2></div>
    <div className="panel"><Table head={['Day', '>Opening', '>Wasool', '>Kharch', '>Closing']}>{daysBack(S.cash.reduce((m, c) => c.date < m ? c.date : m, T), 370).map(d => { const o = openOn(d), i = sumCash('in', d), x = sumCash('out', d);
      return <tr key={d} className={'go' + (d === day ? ' cur' : '')} onClick={() => { setDay(d); toTop(); }}><td><DayName d={d} /></td><td className="r num">{rs(o)}</td><td className="r num ok">{i ? rs(i) : '–'}</td><td className="r num bad">{x ? rs(x) : '–'}</td><td className="r num"><b>{rs(o + i - x)}</b></td></tr>; })}</Table>
      <p className="note">Tap a day to see its wasool and kharch. Each day's closing is the next day's opening.</p></div>
  </>;
}
