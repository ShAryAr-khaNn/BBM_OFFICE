import { useState } from 'react';
import { S, khata, phoneOf, waNo } from '../lib/state.js';
import { renameCustomer, setPhone, spelling } from '../lib/actions.js';
import { Btn, Sure, Text } from '../components.jsx';

export const Phone = ({ name }) => { const p = phoneOf(name); return p ? <span className="phone"><a className="num" href={'tel:' + p}>{p}</a><a href={'https://wa.me/' + waNo(p)} target="_blank" rel="noreferrer">WhatsApp</a></span> : null; };
export function PhoneForm({ name, close }) {
  const [v, set] = useState(() => phoneOf(name));
  return <form className="dform" onSubmit={e => { e.preventDefault(); if (setPhone(name, v)) close(); }}>
    <Text label={'Phone number of ' + name} type="tel" placeholder="03xx xxxxxxx" v={v} set={set} /><button className="btn" type="submit">Save number</button><Btn ghost onClick={close}>Close</Btn></form>;
}
// Changes the name on every order and payment of this customer.
export function NameForm({ name, close }) {
  const [v, set] = useState(name), n = v.trim().replace(/\s+/g, ' '), hit = n && spelling(n), other = hit && hit !== name && (khata().some(k => k.name === hit) || S.orders.some(o => o.name === hit));
  const go = () => { const to = renameCustomer(name, n); close(to); };
  return <form className="dform" onSubmit={e => { e.preventDefault(); if (!other && n) go(); }}>
    <Text label="Customer name" required v={v} set={set} />{other ? <Sure className="btn" ask="Tap again to join them" onSure={go}>Join with {hit}</Sure> : <button className="btn" type="submit">Save name</button>}<Btn ghost onClick={() => close()}>Close</Btn>
    <p className={'note wide' + (other ? ' bad' : '')}>{other ? `${hit} is already in the register. The orders, payments and udhar of both will become one khata. This cannot be separated again.` : 'The name changes on all their orders, payments and udhar together.'}</p></form>;
}
