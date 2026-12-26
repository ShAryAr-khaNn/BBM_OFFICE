import { useRef, useState } from 'react';
import { T, isMgr, nice, rs, totals, ui, useStore } from './lib/state.js';
import { backup, clearAll, importFile } from './lib/actions.js';
import { logout } from './lib/sync.js';
import { Btn, Sure, Tile } from './components.jsx';
import Login from './Login.jsx';
import Orders from './screens/Orders.jsx';
import Khata from './screens/Khata.jsx';
import Cash from './screens/Cash.jsx';
import Stock from './screens/Stock.jsx';
import Company from './screens/Company.jsx';
import Trips from './screens/Trips.jsx';
import Salary from './screens/Salary.jsx';
import Labour from './screens/Labour.jsx';
import Vehicles from './screens/Vehicles.jsx';
import Rates from './screens/Rates.jsx';

const TABS = [['orders', 'Roznamcha', Orders], ['khata', 'Khata', Khata], ['cash', 'Cash book', Cash], ['stock', 'Cement stock', Stock], ['supp', 'Company khata', Company],
  ['trips', 'Weekly trips', Trips], ['salary', 'Salary', Salary], ['labour', 'Labour', Labour], ['vehicles', 'Vehicles', Vehicles], ['rates', 'Rates', Rates]];
const firstTab = () => { try { return localStorage.getItem('bbm-view'); } catch (e) { return null; } };

export default function App() {
  useStore();
  const [view, setView] = useState(firstTab), file = useRef();
  const [key, , Screen] = TABS.find(t => t[0] === view) || TABS[0];
  const open = k => { setView(k); try { localStorage.setItem('bbm-view', k); } catch (e) { /* private window */ } window.scrollTo({ top: 0 }); };
  const toast = ui.toast && <div id="toast" role="status">{ui.toast}</div>;
  if (ui.login.show) return <><Login />{toast}</>;
  const k = totals();
  return <>
    <header className="top"><div className="wrap">
      <h1>Best Building Materials</h1>
      <p>Office register · {nice(T)}</p>
      <div className="kpis" id="kpis">
        <Tile box="kpi" v={k.today} t="orders today" /><Tile box="kpi" v={k.pend} t="trips still to go" /><Tile box="kpi" v={rs(k.hand)} t="cash in hand" /><Tile box="kpi" v={rs(k.udhar)} t="total udhar" />
      </div>
    </div></header>
    <nav className="tabs" aria-label="Sections"><div className="wrap" id="tabs">{TABS.map(([t, name]) => <button key={t} data-v={t} aria-selected={t === key} onClick={() => open(t)}>{name}</button>)}</div></nav>
    <main className="wrap">
      <p className="note">Everything you enter is saved by itself and kept online, so it is there on any phone or computer where you log in. <b id="syncmsg">{ui.msg}</b> <span className="badge" id="rolebadge">{isMgr() ? 'Manager' : 'Owner'}</span></p>
      <p className="foot">
        <Btn ghost onClick={logout}>Log out</Btn><Btn ghost onClick={backup}>Download backup</Btn>
        {!isMgr() && <><Btn ghost onClick={() => file.current.click()}>Import backup</Btn><Sure className="btn ghost" ask="Tap again to delete ALL data" onSure={clearAll}>Clear all data</Sure>
          <input ref={file} type="file" id="imp-f" accept=".json,application/json" className="hidden" aria-label="Backup file" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); }} /></>}
      </p>
      <section id="screen"><Screen /></section>
    </main>
    {toast}
  </>;
}
