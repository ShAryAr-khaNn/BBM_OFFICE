import { useEffect, useRef, useState } from 'react';
import { SS, cleanPhoto, drawBill, ssSave, trimC } from '../lib/bill.js';
import { saveFile } from '../lib/actions.js';
import { Btn } from '../components.jsx';

function SignPad({ save, close }) {
  const c = useRef(), last = useRef(null);
  const at = e => { const r = c.current.getBoundingClientRect(); return [(e.clientX - r.left) * c.current.width / r.width, (e.clientY - r.top) * c.current.height / r.height]; };
  const line = (p, q) => { const x = c.current.getContext('2d'); x.strokeStyle = '#14206b'; x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); };
  const down = e => { try { c.current.setPointerCapture(e.pointerId); } catch (_) { /* fine without */ } const p = at(e); last.current = p; line(p, [p[0] + 0.1, p[1]]); };
  const move = e => { if (!last.current) return; const p = at(e); line(last.current, p); last.current = p; };
  const up = () => { last.current = null; };
  return <div id="signpad" role="dialog" aria-label="Draw signature"><div className="box"><h2 style={{ fontSize: 20, marginBottom: 8 }}>Sign here with your finger</h2>
    <canvas id="sp-c" ref={c} width="1000" height="400" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    <div className="foot"><Btn onClick={() => { const o = trimC(c.current); if (o) save(o.toDataURL('image/png')); close(); }}>Save sign</Btn><Btn ghost onClick={() => c.current.getContext('2d').clearRect(0, 0, 1000, 400)}>Clear</Btn><Btn ghost onClick={close}>Cancel</Btn></div></div></div>;
}
const Seg = ({ v, set, a, b }) => <div className="seg">{[a, b].map((t, i) => <button key={t} type="button" aria-pressed={v === !!i} onClick={() => set(!!i)}>{t}</button>)}</div>;

export default function Bill({ bill, close }) {
  const [narrow, setNarrow] = useState(false), [paid, setPaid] = useState(false), [ss, setSs] = useState({ ...SS }), [pad, setPad] = useState(false);
  const [msg, setMsg] = useState('Download it, then send it on WhatsApp or print it. Receipt slip is sized for a small 80 mm receipt printer.');
  const box = useRef(), can = useRef(null), photo = String(ss.stamp).startsWith('data:');
  const setSign = o => { Object.assign(SS, o); if (!ssSave()) setMsg('Could not keep the picture on this device. Try a smaller picture.'); setSs({ ...SS }); };
  useEffect(() => { let live = true; drawBill(bill, narrow, paid).then(c => { if (live && box.current) { can.current = c; box.current.replaceChildren(c); } }); return () => { live = false; }; }, [bill, narrow, paid, ss]);
  useEffect(() => { const k = e => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; }; }, []);
  const picture = key => async e => {
    const f = e.target.files[0]; if (!f) return; setMsg('Cleaning the picture…');
    try { const u = await cleanPhoto(f); if (!u) throw new Error(); setMsg('Added. It will be on every bill you download.'); setSign({ [key]: u }); } catch (_) { setMsg('Could not read that picture. Try another one.'); }
  };
  const save = async pdf => {
    const c = can.current; if (!c) return;
    const name = ((paid ? 'Paid ' : '') + bill.file + (narrow ? ' slip' : '')).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Bill';
    try {
      if (pdf) {
        setMsg('Making the PDF…'); const { jsPDF } = await import('jspdf'), w = narrow ? 80 : 148, h = w * c.height / c.width;
        const doc = new jsPDF({ unit: 'mm', format: [w, h], orientation: h >= w ? 'p' : 'l' }); doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h); saveFile(name + '.pdf', doc.output('blob'));
      } else saveFile(name + '.png', await new Promise(r => c.toBlob(r, 'image/png')));
      setMsg('Saved. Now send it on WhatsApp or print it.');
    } catch (e) { setMsg('Could not make the file. Check the internet and try again.'); }
  };
  return <div id="billov" role="dialog" aria-modal="true" aria-label="Bill">
    <div className="bbar"><Btn ghost onClick={close}>✕ Close</Btn><Seg v={narrow} set={setNarrow} a="Full page" b="Receipt slip" /><Seg v={paid} set={setPaid} a="Simple bill" b="Paid bill" />
      <Btn onClick={() => save(false)}>Download picture</Btn><Btn onClick={() => save(true)}>Download PDF</Btn></div>
    <p className="note" role="status">{msg}</p>
    <div className="ssbar"><label className="chk"><input type="checkbox" checked={ss.on} onChange={e => setSign({ on: e.target.checked })} /> Sign &amp; stamp on bill</label>
      {ss.on && <><Btn ghost onClick={() => setPad(true)}>✍ {ss.sign ? 'Sign again' : 'Draw sign'}</Btn><label className="btn ghost">Sign photo<input type="file" accept="image/*" onChange={picture('sign')} /></label>
        {ss.sign && <Btn ghost onClick={() => setSign({ sign: '' })}>Remove sign</Btn>}
        <span className="seg" role="group" aria-label="Stamp"><label aria-pressed={photo}>My stamp photo<input type="file" accept="image/*" onChange={picture('stamp')} /></label><button type="button" aria-pressed={!photo} onClick={() => setSign({ stamp: 'none' })}>No stamp</button></span></>}</div>
    <div id="billbox" className={narrow ? 'narrow' : ''} ref={box} />
    {pad && <SignPad save={sign => setSign({ sign })} close={() => setPad(false)} />}
  </div>;
}
