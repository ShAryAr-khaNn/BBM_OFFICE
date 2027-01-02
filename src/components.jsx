import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { T, isFri, nice, rs, shift, totals } from './lib/state.js';

// Like useState, but the value is still there when you come back to the tab.
const kept = new Map();
export function useKept(key, first) {
  const [v, set] = useState(() => kept.has(key) ? kept.get(key) : first);
  return [v, x => { kept.set(key, x); set(x); }];
}
export const useForm = first => { const [f, set] = useState(first); return [f, o => set(p => ({ ...p, ...o })), set]; };
export const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

export const Field = ({ label, className, children }) => <label className={className}>{label}{children}</label>;
export const Text = ({ label, v, set, wide, ...p }) => <Field label={label} className={wide ? 'wide' : undefined}><input autoComplete="off" value={v} onChange={e => set(e.target.value)} {...p} /></Field>;
export const Num = p => <Text type="number" min="0" {...p} />;
export const DateIn = p => <Text type="date" max={T} {...p} />;
// A date that is saved as soon as it is a real one, so typing a year digit by digit saves nothing in between.
export function DaySave({ v, set, ...p }) {
  const [d, put] = useState(v); useEffect(() => put(v), [v]);
  return <DateIn v={d} set={x => { put(x); if (x >= '2000' && x !== v) set(x > T ? T : x); }} {...p} />;
}
// `list` holds names, or [value, text] pairs. A chosen value that has left the list is still shown.
export function Pick({ label, v, set, list, ...p }) {
  const all = list.map(x => Array.isArray(x) ? x : [x, x]); if (v && !all.some(([k]) => k === v)) all.push([v, v]);
  return <Field label={label}><select value={v} onChange={e => set(e.target.value)} {...p}>{all.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>;
}
export const Check = ({ on, set, children }) => <label className="chkrow"><input type="checkbox" checked={on} onChange={e => set(e.target.checked)} /> {children}</label>;

// A number inside a table: saved when you leave it or press Enter.
// `onType` hears every key, and null when you leave. Nothing above `max` is kept.
export function Cell({ value, onSave, onType = () => {}, ...p }) {
  const [v, set] = useState(value ?? ''), busy = useRef(false);
  useEffect(() => { if (!busy.current) set(value ?? ''); }, [value]);
  return <input type="number" min="0" value={v} {...p} onFocus={() => { busy.current = true; }} onChange={e => { set(e.target.value); onType(e.target.value); }}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={() => { busy.current = false; const n = p.max !== undefined && Number(v) > p.max ? String(p.max) : v; if (n !== v) set(n); if (String(n) !== String(value ?? '')) onSave(n); onType(null); }} />;
}
// Asks for a second tap before doing something serious.
export function Sure({ ask, onSure, children, ...p }) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 5000); return () => clearTimeout(t); }, [on]);
  return <button type="button" className="btn ghost" {...p} onClick={() => { if (on) { set(false); onSure(); } else set(true); }}>{on ? ask : children}</button>;
}
export const Btn = ({ ghost, className = '', ...p }) => <button type="button" className={`btn ${ghost ? 'ghost ' : ''}${className}`} {...p} />;
export const X = ({ label, ...p }) => <Btn ghost className="sm" aria-label={label} {...p}>✕</Btn>;

export function DayBar({ title, day, set }) {
  const go = d => set(d > T ? T : d);
  return <div className="daybar">
    <Btn ghost aria-label="Previous day" onClick={() => go(shift(day, -1))}>◀</Btn>
    <h2>{title}</h2>
    <input type="date" value={day} max={T} aria-label="Choose day" onChange={e => { if (e.target.value) go(e.target.value); }} />
    {day !== T && <Btn ghost onClick={() => go(T)}>Today</Btn>}
    <Btn ghost aria-label="Next day" disabled={day >= T} onClick={() => go(shift(day, 1))}>▶</Btn>
  </div>;
}
export const Tile = ({ v, t, c = '', box }) => <div className={box}><b className={'num ' + c}>{v}</b><span>{t}</span></div>;
// Today in four boxes. The money ones open their page.
export function Kpis({ go }) {
  const k = totals();
  return <div className="kpis" id="kpis"><Tile box="kpi" v={k.today} t="orders today" /><Tile box="kpi" v={k.pend} t="trips still to go" />
    <button type="button" className="kpi" onClick={() => go('cash')}><b className="num">{rs(k.hand)}</b><span>cash in hand ›</span></button><button type="button" className="kpi" onClick={() => go('khata')}><b className="num bad">{rs(k.udhar)}</b><span>total udhar ›</span></button></div>;
}
export const DayName = ({ d }) => <><b>{nice(d)}</b>{d === T && <span className="tag">TODAY</span>}{isFri(d) && <span className="tag" style={{ color: 'var(--mute)' }}>OFF</span>}</>;
// Below 700px a `stack` table shows each row as a small card, with the column name beside every value.
export function Table({ head, className = '', stack, children }) {
  const box = useRef();
  useEffect(() => { if (stack) box.current.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (td.colSpan === 1) td.dataset.l = (head[i] || '').replace(/^>/, ''); })); });
  return <div className="scroll" ref={box}><table className={className + (stack ? ' stack' : '')}>{head && <thead><tr>{head.map((h, i) => { const r = h.startsWith('>'); return <th key={i} className={r ? 'r' : undefined}>{r ? h.slice(1) : h}</th>; })}</tr></thead>}<tbody>{children}</tbody></table></div>;
}
// Explanations and long records stay folded until someone wants them.
export const Help = ({ children }) => <details className="help"><summary>How this works</summary><p>{children}</p></details>;
export const Fold = ({ title, children, ...p }) => <details className="fold panel mt" {...p}><summary>{title}</summary><div>{children}</div></details>;
// One choice out of a few, all of them visible. `list` is like Pick's.
export const Choice = ({ label, v, set, list, className = '', id }) => <div className={'choice ' + className} id={id} role="group" aria-label={label}><span className="lbl">{label}</span>
  <div>{list.map(x => Array.isArray(x) ? x : [x, x]).map(([k, t]) => <button key={k} type="button" data-k={k} aria-pressed={v === k} onClick={() => set(k)}>{t}</button>)}</div></div>;
// A khata balance: udhar in red, money they have with us in green.
export const Bal = ({ n }) => <span className={'num ' + (n > 0 ? 'bad' : 'ok')}>{n < 0 ? rs(-n) + ' advance' : rs(n)}</span>;
// True on a phone or tablet, and follows the window when it changes.
const small = matchMedia('(max-width:1080px)');
export const usePhone = () => useSyncExternalStore(f => { small.addEventListener('change', f); return () => small.removeEventListener('change', f); }, () => small.matches);
