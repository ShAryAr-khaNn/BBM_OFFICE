import { useEffect, useState } from 'react';
import { isMgr, toast, useStore } from '../lib/state.js';
import { token } from '../lib/sync.js';
import { Btn, Check, Choice, Help, Sure, Text, useForm } from '../components.jsx';

const ROLES = [['manager', 'Manager'], ['owner', 'Owner']];
const CAN = { manager: 'Writes orders, deliveries, payments and kharch, and pays salary. Cannot delete, cancel, undo or correct old entries.', owner: 'Can do everything, also delete all data and manage logins.' };
const GRANT = 'grant usage on schema public to service_role;\ngrant select, insert, update, delete on public.bbm_members to service_role;';

async function ask(body) {
  let r, d;
  try { r = await fetch('/api/users', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await token() }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error('Internet is needed to manage logins.'); }
  try { d = await r.json(); } catch (e) { throw Object.assign(new Error('This page works only on the online site.'), { code: 'local' }); }
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong.'), { code: d.code });
  return d;
}
const Role = ({ v, set }) => <div className="wide"><Choice label="What this person may do" v={v} set={set} list={ROLES} /><p className="hint">{CAN[v]}</p></div>;

function Setup({ code }) {
  if (code === 'local') return <p className="lead">On this PC the logins are in the file local/logins. Use the online site to add people.</p>;
  if (code === 'grant') return <><p className="lead">One last step, only once. In Supabase open SQL Editor, paste this and tap Run. Then open this page again.</p><pre className="code">{GRANT}</pre><Btn ghost onClick={() => navigator.clipboard.writeText(GRANT).then(() => toast('Copied'), () => toast('Could not copy. Select the text instead.'))}>Copy</Btn></>;
  if (code === 'key') return <ol className="steps"><li>In Supabase open Project Settings › API Keys and copy the <b>Secret key</b>.</li><li>In Vercel open your project › Settings › Environment Variables. Add the name <b>SUPABASE_SECRET_KEY</b>, paste the key as its value, and mark it Sensitive.</li><li>In Vercel open Deployments › ⋯ › Redeploy, then open this page again.</li></ol>;
  return null;
}
function Add({ done, close }) {
  const [f, set] = useForm({ email: '', password: '', role: 'manager' }), [see, setSee] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const save = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await ask({ do: 'add', ...f }); toast(f.email.trim() + ' can log in now'); done(); } catch (x) { setErr(x.message); setBusy(false); } };
  return <form className="dform" id="uf" onSubmit={save}><Text label="Email" id="u-email" type="email" required placeholder="munshi@bbm.com" v={f.email} set={email => set({ email })} />
    <Text label="Password (8 or more)" id="u-pass" type={see ? 'text' : 'password'} autoComplete="new-password" minLength="8" required v={f.password} set={password => set({ password })} /><Check on={see} set={setSee}>Show password</Check>
    <Role v={f.role} set={role => set({ role })} /><button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Add person'}</button><Btn ghost onClick={close}>Close</Btn>
    {err && <p className="hint bad wide" role="alert">{err}</p>}<p className="note wide">Give them the email and password yourself. No email is sent, so it need not be a real one.</p></form>;
}
function Edit({ u, done, close }) {
  const [role, setRole] = useState(u.role), [pass, setPass] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async (body, msg) => { setBusy(true); setErr(''); try { await ask({ id: u.id, ...body }); toast(msg); done(); } catch (x) { setErr(x.message); setBusy(false); } };
  return <div className="dform"><Role v={role} set={setRole} />{role !== u.role && <Btn disabled={busy} onClick={() => go({ do: 'role', role }, u.email + ' is now ' + role)}>Save as {role}</Btn>}
    <Text label="New password (8 or more)" autoComplete="new-password" v={pass} set={setPass} /><Btn ghost disabled={busy || pass.length < 8} onClick={() => go({ do: 'password', password: pass }, 'Password changed for ' + u.email)}>Change password</Btn>
    <Sure className="btn ghost red" disabled={busy} ask="Tap again to remove" onSure={() => go({ do: 'remove' }, u.email + ' cannot log in any more')}>Remove login</Sure><Btn ghost onClick={close}>Close</Btn>
    {err && <p className="hint bad wide" role="alert">{err}</p>}<p className="note wide">Removing a login does not remove the entries this person wrote.</p></div>;
}
export default function Users() {
  useStore();
  const [list, setList] = useState(null), [err, setErr] = useState(null), [open, setOpen] = useState(null);
  const load = () => ask({ do: 'list' }).then(d => { setList(d.users); setErr(null); }, setErr), done = () => { setOpen(null); load(); };
  useEffect(() => { if (!isMgr()) load(); }, []);
  if (isMgr()) return <div className="empty">Only the owner can manage logins.</div>;
  if (err) return <div className="panel"><h2>{err.message}</h2><Setup code={err.code} /><div className="foot"><Btn ghost onClick={load}>Try again</Btn></div></div>;
  if (!list) return <div className="empty">Loading…</div>;
  return <div className="panel"><div className="row" style={{ margin: 0 }}><h2>Who can log in ({list.length})</h2>{open !== 'new' && <Btn onClick={() => setOpen('new')}>+ New person</Btn>}</div>
    {open === 'new' && <Add done={done} close={() => setOpen(null)} />}
    <ul className="trips">{list.map(u => <li key={u.id} className="usr"><div><span><b>{u.email}</b><small>{u.role === 'owner' ? 'Owner' : 'Manager'}{u.me ? ' · you' : ''}</small></span>{!u.me && open !== u.id && <Btn ghost className="md" onClick={() => setOpen(u.id)}>Change</Btn>}</div>{open === u.id && <Edit u={u} done={done} close={() => setOpen(null)} />}</li>)}</ul>
    <Help>A manager writes the daily work. Only an owner can delete, cancel, undo or correct old entries. You cannot change or remove your own login here, so there is always one owner.</Help></div>;
}
