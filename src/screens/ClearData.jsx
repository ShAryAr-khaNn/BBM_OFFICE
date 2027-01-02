import { useRef, useSyncExternalStore } from 'react';
import { S, isMgr, toast, useStore } from '../lib/state.js';
import { backup, clearAll } from '../lib/actions.js';
import { logout } from '../lib/sync.js';
import { Btn } from '../components.jsx';

// "Clear all data" is on no menu, so nobody presses it by mistake. This page opens only from the site's address with #clear-all-data at its end.
const LINK = '#clear-all-data';
const hear = f => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
export const useClearLink = () => useSyncExternalStore(hear, () => window.location.hash === LINK);
export const closeClearLink = () => { if (window.location.hash !== LINK) return; window.history.replaceState(null, '', window.location.pathname); window.dispatchEvent(new Event('hashchange')); };

export default function ClearData({ go }) {
  useStore(); const box = useRef();
  if (isMgr()) return <div className="panel danger"><h2>Only the owner can do this</h2><p className="lead">You are logged in as <b>Manager</b>. Log out, then log in with the owner's email. This page will open again.</p>
    <div className="foot"><Btn onClick={logout}>Log out</Btn><Btn ghost onClick={() => go('orders')}>Go back</Btn></div></div>;
  const yes = () => { box.current.close(); clearAll(); toast('All data deleted. The register is empty now.'); go('orders'); };
  return <div className="panel danger"><h2>Delete everything</h2><p className="lead">This removes every order, khata, cash, trip, salary, cement and petroleum entry for everyone. Rates, labour and vehicles go back to how they were at the start. Logins stay. Download a backup first.</p>
    <div className="foot"><Btn ghost onClick={backup}>Download backup</Btn><Btn className="wipe" onClick={() => box.current.showModal()}>Clear all data</Btn></div>
    <dialog ref={box} className="askbox" aria-labelledby="ask-t"><h2 id="ask-t">Delete all data?</h2><p className="lead"><b className="num">{S.orders.length}</b> orders, <b className="num">{S.cash.length}</b> cash entries and everything else will be deleted for everyone. Only a backup can bring it back.</p>
      <div className="foot"><Btn ghost autoFocus onClick={() => box.current.close()}>No, keep it</Btn><Btn className="wipe" onClick={yes}>Yes, delete all</Btn></div></dialog></div>;
}
