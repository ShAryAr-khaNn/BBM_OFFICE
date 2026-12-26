import { useState } from 'react';
import { LAB, S, VEH, VTYPES, isMgr, nice, useStore, vehRec, working } from '../lib/state.js';
import { removeVehicle, saveVehicle, snap, stopVehicle, useVehicle as bringBack } from '../lib/actions.js';
import { Btn, Num, Pick, Text, useForm } from '../components.jsx';

function Form({ v, close, say }) {
  const [was] = useState(() => v && snap(v)), lock = !!v && vehRec(v.n), [f, set] = useForm(v ? { n: v.n, type: v.type, drv: VEH[v.n] || '', max: v.max || '' } : { n: '', type: 'Trolley', drv: '', max: '' });
  const save = e => { e.preventDefault(); const r = saveVehicle(v ? v.n : '', f, was); say(r.msg); if (r.ok) close(); };
  return <form className="dform" id="vf" style={{ marginTop: 10 }} onSubmit={save}>
    <Text label="Vehicle name" id="v-n" required placeholder="e.g. Massey Red" v={f.n} set={n => set({ n })} /><Pick label="Type" id="v-type" disabled={lock} v={f.type} set={type => set({ type })} list={Object.entries(VTYPES)} />
    <Pick label="Regular driver" id="v-drv" v={f.drv} set={drv => set({ drv })} list={[['', 'No fixed driver'], ...LAB.filter(l => working(l) && l.job === 'Driver').map(l => l.n)]} />
    <Num label="Most blocks in one trip" id="v-max" min="1" placeholder="No limit" v={f.max} set={max => set({ max })} />
    <button className="btn" type="submit">{v ? 'Save changes' : 'Add vehicle'}</button><Btn ghost onClick={close}>Close</Btn>
    <p className="note wide">The bucket labour is paid for filling tractor trolleys only. A driver has one regular vehicle, so choosing him here takes him off his old one.{v && ' Changing the name also changes it in all old trips.'}{lock && ' The type is fixed because this vehicle already has trips.'}</p></form>;
}
export default function Vehicles() {
  useStore();
  const [open, setOpen] = useState(null), [msg, say] = useState(''), close = () => setOpen(null), show = k => { say(''); setOpen(k); }, name = { fontSize: 17 };
  const act = S.vehicles.filter(v => !v.off), gone = S.vehicles.filter(v => v.off);
  return <>
    <div className="panel mb"><div className="row" style={{ margin: 0 }}><h2>Vehicles in use ({act.length})</h2>{!open && <Btn onClick={() => show('new')}>+ New vehicle</Btn>}</div>
      {msg && <p className="note" role="status" style={{ color: 'var(--acc)' }}><b>{msg}</b></p>}
      {open === 'new' && <Form close={close} say={say} />}
      {act.map(v => <div key={v._id || v.n}><table><tbody><tr><td><b style={name}>{v.n}</b><br /><small>{VTYPES[v.type]} · {VEH[v.n] || 'no fixed driver'}{v.max ? ' · ' + v.max + ' blocks a trip' : ''}</small></td>
        <td className="r"><Btn ghost style={{ padding: '0 10px' }} onClick={() => show(v.n)}>Edit</Btn> <Btn ghost style={{ padding: '0 10px' }} onClick={() => { close(); say(stopVehicle(v)); }}>Stop using</Btn></td></tr></tbody></table>{open === v.n && <Form v={v} close={close} say={say} />}</div>)}
      {!act.length && <p className="note">No vehicles added</p>}
      <p className="note">These show in the vehicle list when you log a delivery or add a trip. Labour with their own loader are added on the Labour tab.</p></div>
    {gone.length > 0 && <div className="panel"><h2>Not in use</h2><table><tbody>{gone.map(v => <tr key={v._id || v.n}><td><b style={name}>{v.n}</b><br /><small>{VTYPES[v.type]} · stopped {nice(v.off)}</small></td><td className="r"><Btn ghost style={{ padding: '0 10px' }} onClick={() => say(bringBack(v))}>Use again</Btn>{!isMgr() && !vehRec(v.n) && <> <Btn ghost className="red" style={{ padding: '0 10px' }} onClick={() => say(removeVehicle(v))}>Delete</Btn></>}</td></tr>)}</tbody></table><p className="note">Old trips stay in the record. Delete only shows for a vehicle with no trips.</p></div>}
  </>;
}
