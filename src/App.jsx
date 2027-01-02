import { useRef, useState } from 'react';
import { T, isMgr, nice, ui, useStore } from './lib/state.js';
import { backup, clearAll, importFile } from './lib/actions.js';
import { canAsk, install, installed, isApple } from './lib/install.js';
import { logout } from './lib/sync.js';
import { Btn, Sure } from './components.jsx';
import Login from './Login.jsx';
import Orders from './screens/Orders.jsx';
import Khata from './screens/Khata.jsx';
import Cash from './screens/Cash.jsx';
import Stock from './screens/Stock.jsx';
import Company from './screens/Company.jsx';
import Fuel from './screens/Fuel.jsx';
import Trips from './screens/Trips.jsx';
import Salary from './screens/Salary.jsx';
import Labour from './screens/Labour.jsx';
import Vehicles from './screens/Vehicles.jsx';
import TripRates from './screens/TripRates.jsx';
import Rates from './screens/Rates.jsx';
import Users from './screens/Users.jsx';

// key, name, small explanation, screen, icon (a 24 x 24 line drawing)
const GROUPS = [
  ['Every day', [['orders', 'Roznamcha', 'Orders and deliveries', Orders, 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5'], ['khata', 'Khata', 'Customers and udhar', Khata, 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5a3 3 0 0 1 0 6M18 14.5c2 .8 3.5 2.5 3.5 5.5'],
    ['cash', 'Cash book', 'Wasool and kharch', Cash, 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v6M18 9v6'], ['trips', 'Weekly trips', 'Driver trips and trip pay', Trips, 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z']]],
  ['Cement & petroleum', [['stock', 'Cement stock', 'Bags in the godown', Stock, 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8'], ['supp', 'Cement khata', 'Cement bought and paid', Company, 'M4 20V8l6 4V8l6 4V4h4v16zM8 16h2M14 16h2'], ['fuel', 'Petroleum khata', 'Petrol and diesel from Byco', Fuel, 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M8 7h3v4H8zM14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3']]],
  ['Staff', [['salary', 'Salary', 'Salary and advance', Salary, 'M3 7h15v3M3 7v12h18V10H5a2 2 0 0 1-2-2zM17 14.5h.01'], ['labour', 'Labour', 'Add or change workers', Labour, 'M5 13a7 7 0 0 1 14 0zM3 13h18M10 6V4h4v2M8 17c1 2 2.3 3 4 3s3-1 4-3'], ['lrates', 'Labour trip rates', 'What each worker gets for a trip', TripRates, 'M5 4h14v16H5zM8 8h8M8 12h3M8 16h3M14 12v4M16 12v4']]],
  ['Setup', [['vehicles', 'Vehicles', 'Trolleys and loaders', Vehicles, 'M7 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM18 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 12V5h7l2 7h5v3M11 17h4.5'], ['rates', 'Rates', 'Price of each material', Rates, 'M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01'],
    ['users', 'Users', 'Who can log in', Users, 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-6.5 8-6.5s8 2 8 6.5M18 8h4M20 6v4'],
    ['settings', 'Backup & account', 'Backup and log out', Settings, 'M12 3v11M8 10l4 4 4-4M4 16v4h16v-4']]]
];
const TABS = GROUPS.flatMap(g => g[1]), PHONE = { orders: 'Orders', khata: 'Khata', cash: 'Cash', trips: 'Trips' };
const firstTab = () => { try { return localStorage.getItem('bbm-view'); } catch (e) { return null; } };
const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

function Settings() {
  useStore(); const file = useRef();
  return <>
    <div className="panel mb"><h2>Your login</h2><p className="lead">You are logged in as <b id="rolebadge">{isMgr() ? 'Manager' : 'Owner'}</b>. Everything you enter is saved by itself and kept online, so it is there on any phone or computer where you log in.</p>
      <div className="foot"><Btn ghost onClick={logout}>Log out</Btn></div></div>
    {!installed() && <div className="panel mb" id="install"><h2>Install the app</h2><p className="lead">Put BBM on this phone or computer, so it opens from its own icon. {canAsk() ? '' : isApple() ? 'On iPhone: open this page in Safari, tap Share, then "Add to Home Screen".' : 'Open the browser menu (⋮) and tap "Install app" or "Add to Home screen".'}</p>
      {canAsk() && <div className="foot"><Btn onClick={install}>Install BBM</Btn></div>}</div>}
    <div className="panel mb"><h2>Backup</h2><p className="lead">Download a copy of the whole register and keep it somewhere safe.</p>
      <div className="foot"><Btn onClick={backup}>Download backup</Btn>{!isMgr() && <><Btn ghost onClick={() => file.current.click()}>Import backup</Btn>
        <input ref={file} type="file" id="imp-f" accept=".json,application/json" className="hidden" aria-label="Backup file" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); }} /></>}</div></div>
    {!isMgr() && <div className="panel danger"><h2>Delete everything</h2><p className="lead">This removes every order, khata and cash entry for everyone. Download a backup first.</p>
      <div className="foot"><Sure className="btn ghost red" ask="Tap again to delete ALL data" onSure={clearAll}>Clear all data</Sure></div></div>}
  </>;
}

export default function App() {
  useStore();
  const [view, setView] = useState(firstTab), [more, setMore] = useState(false);
  const [key, name, sub, Screen] = TABS.find(t => t[0] === view) || TABS[0];
  const open = k => { setMore(false); setView(k); try { localStorage.setItem('bbm-view', k); } catch (e) { /* private window */ } window.scrollTo({ top: 0 }); };
  const toast = ui.toast && <div id="toast" role="status">{ui.toast}</div>;
  if (ui.login.show) return <><Login />{toast}</>;
  const item = ([k, n, , , d], short) => <button key={k} type="button" data-v={k} aria-current={k === key ? 'page' : undefined} onClick={() => open(k)}><Icon d={d} />{short === true ? PHONE[k] : n}</button>;
  const fine = ui.msg.startsWith('✓');
  return <div className="app">
    <nav className={'side' + (more ? ' show' : '')} aria-label="Sections">
      <div className="brand">Best Building Materials</div>
      {GROUPS.map(([g, a]) => <div className="grp" key={g}><span>{g}</span>{a.filter(t => t[0] !== 'users' || !isMgr()).map(item)}</div>)}
    </nav>
    <div className="page">
      <header className="top"><div><h1>{name}</h1><p>{sub}</p></div><div className="when"><b>{nice(T)}</b><span id="syncmsg" className={fine ? 'fine' : 'warn'} role="status">{ui.msg}</span></div></header>
      <main><section id="screen"><Screen go={open} /></section></main>
    </div>
    <nav className="bottom" aria-label="Main sections">{TABS.filter(t => PHONE[t[0]]).map(t => item(t, true))}
      <button type="button" id="more" aria-expanded={more} aria-current={!PHONE[key] ? 'page' : undefined} onClick={() => setMore(!more)}><Icon d={more ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />{more ? 'Close' : 'More'}</button></nav>
    {toast}
  </div>;
}
