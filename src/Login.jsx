import { useState } from 'react';
import { ui } from './lib/state.js';
import { signIn } from './lib/sync.js';
import { Check, Text } from './components.jsx';

export default function Login() {
  const [email, setEmail] = useState(''), [pass, setPass] = useState(''), [busy, setBusy] = useState(false), [see, setSee] = useState(false);
  const go = async e => { e.preventDefault(); setBusy(true); try { await signIn(email, pass); } finally { setBusy(false); } };
  return <div id="login"><div className="panel">
    <h1>Best Building Materials</h1>
    <p className="note" id="lg-msg" role="status">{busy ? 'Logging in…' : ui.login.msg}</p>
    {ui.login.form && <form id="lg-form" onSubmit={go}>
      <Text label="Email" id="lg-email" type="email" autoComplete="username" required v={email} set={setEmail} />
      <Text label="Password" id="lg-pass" type={see ? 'text' : 'password'} autoComplete="current-password" required v={pass} set={setPass} />
      <Check on={see} set={setSee}>Show password</Check>
      <button className="btn" id="lg-go" type="submit" disabled={busy}>Log in</button>
    </form>}
  </div></div>;
}
