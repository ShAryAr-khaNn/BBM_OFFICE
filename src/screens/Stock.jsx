import { useState } from 'react';
import { CEM, S, isMgr, nice, rs, stockData, useStore } from '../lib/state.js';
import { openBori, removeCement, removeOpened, setOpenStock } from '../lib/actions.js';
import { Cell, Field, Help, Num, Sure, Table, Tile, X } from '../components.jsx';

function Open({ m }) {
  const [q, set] = useState(1);
  return <form className="bori" onSubmit={e => { e.preventDefault(); if (openBori(m, q)) set(1); }}><Num label="How many bori opened?" min="1" required aria-label={'Bori opened of ' + m} v={q} set={set} /><button className="btn ghost" type="submit">Bori opened</button></form>;
}
export default function Stock() {
  useStore();
  const cem = S.orders.filter(o => CEM.includes(o.mat));
  const moves = [
    ...S.stock.ins.map(x => ({ date: x.date, mat: x.mat, inn: Number(x.bags), txt: (x.note || 'Received') + (x.rate ? ' · ' + rs(x.rate) + ' per bag' : '') + (x.paid ? ' · paid cash' : ''), x })),
    ...S.stock.opened.map(x => ({ date: x.date, mat: x.mat, out: -x.bags, txt: -x.bags + ' bori opened', open: x })),
    ...cem.flatMap(o => o.dels.map(d => ({ date: d.date, mat: o.mat, out: Number(d.q), txt: o.name + ' · ' + d.veh + (d.ride ? ' (same trip)' : '') }))),
    ...cem.flatMap(o => (o.rets || []).map(r => ({ date: r.date, mat: o.mat, inn: Number(r.q), txt: 'Returned by ' + o.name })))
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80);
  return <>
    <div className="two">{stockData().map(x => <div className="panel" key={x.m}><h2>{x.m}</h2>
      <div className="daysum" style={{ marginTop: 0 }}><Tile c={x.have < 50 ? 'bad' : ''} v={x.have} t="bags in stock" /><Tile v={x.booked} t="booked, not delivered" /><Tile c={x.free < 0 ? 'bad' : 'ok'} v={x.free} t="free to sell" /></div>
      {x.free < 50 && <p className="bad" style={{ margin: '10px 0 0' }}>{x.free < 0 ? 'More booked than in stock. Order cement.' : 'Stock is low. Order cement soon.'}</p>}
      <p className="note">Start {x.open} + received {x.inn} − delivered {x.out}{x.ret ? ' + returned ' + x.ret : ''}{x.opened ? ' − opened ' + x.opened : ''} = {x.have}</p><Open m={x.m} /></div>)}</div>
    <Help>New cement is entered on the Cement khata page and comes into stock by itself. Delivered cement goes out of stock by itself when a trip is logged on the Roznamcha. Bags a customer returns come back into stock by themselves. When you open a bori to sell it loose, write how many and tap Bori opened; they are cut from stock.</Help>
    <div className="row"><h2>Stock in and out</h2></div>
    <div className="panel"><Table head={['Date', 'Company', '>In', '>Out', 'Detail']}>{moves.map((m, i) => <tr key={i}><td className="num">{nice(m.date)}</td><td>{m.mat.replace(' cement', '')}</td><td className="r num ok">{m.inn ? '+' + m.inn : ''}</td><td className="r num bad">{m.out ? '−' + m.out : ''}</td><td>{m.txt}{m.x && !isMgr() && <> <X label="Remove entry" onClick={() => removeCement(m.x)} /></>}{m.open && !isMgr() && <> <Sure className="btn ghost sm" aria-label="Remove opened bori" ask="Tap again to remove" onSure={() => removeOpened(m.open)}>✕</Sure></>}</td></tr>)}
      {!moves.length && <tr><td colSpan="5">Nothing yet</td></tr>}</Table></div>
    <div className="panel mt"><h2>Stock at start</h2><div className="form">{CEM.map(m => <Field key={m} label={m + ' (bags)'}><Cell value={S.stock.open[m] || 0} onSave={v => setOpenStock(m, v)} /></Field>)}</div>
      <p className="note">Count the bags in the godown once and enter it here. After that, stock updates by itself.</p></div>
  </>;
}
