import { useState } from 'react';
import { BANK, DRV, STAFF, isBought, isDisc, khata, S } from '../lib/state.js';
import { editCash, removeCash, snap } from '../lib/actions.js';
import { Btn, DateIn, Num, Pick, Sure, Text, useForm } from '../components.jsx';

// Owner only: corrects or removes an entry that was written by hand.
export default function EntryForm({ c, close }) {
  const [was] = useState(() => snap(c)), [f, set] = useForm({ name: c.name, amt: c.amt, date: c.date, what: c.what || '' }), kh = c.cat === 'Khata payment' || isBought(c) || (isDisc(c) && !c.oid);
  const names = kh ? [...new Set(khata().map(r => r.name).concat(S.orders.map(o => o.name)))].sort() : c.cat === 'Trip pay' ? DRV : ['Advance', 'Salary'].includes(c.cat) ? STAFF : null;
  return <form className="dform entry" onSubmit={e => { e.preventDefault(); if (editCash(c._id, f, was)) close(); }}>
    {c.oid || c.cat === BANK ? null : names ? <Pick label="Name" v={f.name} set={name => set({ name })} list={names} /> : <Text label="Name / detail" required v={f.name} set={name => set({ name })} />}
    <Num label="Amount (Rs)" min="1" required v={f.amt} set={amt => set({ amt })} /><DateIn label="Date" required v={f.date} set={date => set({ date })} />
    {(kh || c.what) && <Text label={isBought(c) ? 'What was bought' : 'Note'} v={f.what} set={what => set({ what })} />}
    <button className="btn" type="submit">Save changes</button><Sure className="btn ghost red" ask="Tap again to remove" onSure={() => { removeCash(c._id, was); close(); }}>Remove</Sure><Btn ghost onClick={close}>Close</Btn>
  </form>;
}
