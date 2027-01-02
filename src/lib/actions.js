// Every change a person can make. Each one edits S and ends with commit().
import { BANK, FILLED, MATS, S, T, LAB, addedMat, cemOld, selfDrv, fuelHave, fuelOwe, r2, stockData, allOrders, amount, blockMax, capOf, discOf, gross, isDisc, isLoad, isOwnL, khata, matUsed, rs, salDue, byHand, cleanPhone, commit, delivered, hasRec, isMgr, labOf, lastOrder, load, oldOf, monName, nice, ordLocked, retd, salRows, toast, tripLocked, vehOf, vehRec, weekData, working } from './state.js';
import { billNo, noError, canon, uid } from './sync.js';

const clean = s => String(s || '').trim().replace(/\s+/g, ' ');
const num = v => Number(v) || 0;
const NOT_OWNER = 'Only the owner can delete, cancel or undo entries.';
const ownerOnly = (t = NOT_OWNER) => { if (isMgr()) { toast(t); return true; } return false; };
const drop = (a, f) => { const i = a.findIndex(f); return i >= 0 ? a.splice(i, 1)[0] : null; };
// A form remembers how its record looked when it was opened. If that changed since, do not write over it.
export const snap = x => canon(x);
const stale = (x, was) => { if (x && canon(x) === was) return false; toast('Someone else changed this entry at the same time. Please check it and enter your change again.'); return true; };

/* ---------- orders ---------- */
// New entries carry the order's number; older ones are known by name, day and amount.
const saleOf = o => c => c.cat === 'Cash sale' && (c.oid ? c.oid === o.id : c.name === o.name && c.date === o.date && Number(c.amt) === amount(o));
const sale = o => ({ date: o.date, type: 'in', cat: 'Cash sale', name: o.name, amt: amount(o), oid: o.id });
const discRow = (o, amt) => ({ date: o.date, type: 'disc', cat: 'Discount', name: o.name, amt, oid: o.id });
const refundOf = (o, r) => c => c.cat === 'Cement return' && c.date === r.date && c.name === refundName(o, r.q);
const refundName = (o, q) => o.name + ' · ' + q + ' ' + o.mat + ' bags';

// A name already in the register keeps its old spelling, so nobody gets two khatas.
export const spelling = n => { const same = x => x.name.toLowerCase() === n.toLowerCase(), hit = S.orders.find(same) || S.cash.find(c => same(c) && ['Khata payment', 'Khata', 'Bought for customer', 'Old balance'].includes(c.cat)); return hit ? hit.name : n; };
export function addOrder(f, date) {
  const name = clean(f.pick || f.name); if (!name) return false;
  const disc = f.pay === 'Cash' ? Math.max(0, num(f.disc)) : 0;
  const half = f.load.startsWith('Half n Half'), draft = { name, date, mat: f.mat, mat2: half ? f.mat2 : '', load: f.load, qty: Math.max(1, Math.floor(num(f.qty)) || 1), rate: num(f.rate), kar: Math.max(0, num(f.kar)), kl: 1, pay: f.pay, notes: f.notes.trim(), dels: [] };
  if (disc > gross(draft)) { toast('Discount is more than the order total of ' + rs(gross(draft)) + '.'); return false; }
  const id = billNo(S);
  if (!id) { toast(noError ? 'Could not get a bill number: ' + noError : 'Internet is needed to write more orders. Please try again in a moment.'); return false; }
  const o = { id, ...draft };
  const phone = cleanPhone(f.phone); if (phone) o.phone = phone;
  S.orders.push(o);
  if (o.pay === 'Cash') S.cash.push({ ...sale(o), amt: gross(o) - disc }); if (disc) S.cash.push(discRow(o, disc));
  commit(); return true;
}
export function editOrder(id, f, was) {
  const o = S.orders.find(x => x.id === id); if (stale(o, was)) return true;
  if (isMgr() && ordLocked(o)) { toast('This order is delivered or old. Only the owner can change it now.'); return true; }
  const paid = o.pay === 'Cash' && S.cash.find(saleOf(o)), half = f.load.startsWith('Half n Half');
  Object.assign(o, { name: spelling(clean(f.name)) || o.name, mat: f.mat, load: f.load, mat2: half ? f.mat2 : '', qty: Math.max(1, delivered(o), Math.floor(num(f.qty)) || 1), rate: num(f.rate), kar: Math.max(0, num(f.kar)), notes: f.notes.trim() });
  if (f.kl) o.kl = 1;
  S.cash.forEach(c => { if (isDisc(c) && c.oid === id) c.name = o.name; });
  if (paid) Object.assign(paid, { amt: amount(o), name: o.name, oid: id });
  commit(); return true;
}
export function setPhone(name, v) {
  const o = lastOrder(name) || oldOf(name); if (!o) return false;
  if (isMgr() && (!o.dels || ordLocked(o))) { toast('Only the owner can change this number now. You can also write it on the next order for ' + name + '.'); return false; }
  o.phone = cleanPhone(v); commit(); toast(o.phone ? 'Number saved for ' + name : 'Number removed'); return true;
}
export function cancelOrder(o) {
  if (ownerOnly()) return;
  const cash = [];
  if (o.pay === 'Cash') [saleOf(o), ...(o.rets || []).map(r => refundOf(o, r))].forEach(f => { const c = drop(S.cash, f); if (c) cash.push(c); });
  for (let c; (c = drop(S.cash, x => isDisc(x) && x.oid === o.id));) cash.push(c);
  S.orders = S.orders.filter(x => x !== o); S.cancelled.push({ o, on: T, cash }); commit();
}
export function restoreOrder(c) {
  if (ownerOnly()) return;
  S.orders.push(c.o); S.cash.push(...(c.cash || [])); S.cancelled = S.cancelled.filter(x => x !== c); commit();
}
export function switchPay(o) {
  if (isMgr() && ordLocked(o)) return;
  if (o.pay === 'Cash') { drop(S.cash, saleOf(o)); o.pay = 'Khata'; }
  else { o.pay = 'Cash'; S.cash.push(sale(o)); }
  commit();
}

// A discount for a cash customer, cut from that order's entry in the Cash book.
export function discountOrder(id, amt) {
  const o = S.orders.find(x => x.id === id), d = Math.max(0, num(amt)); if (!o || !d) return false;
  if (isMgr() && (discOf(o) || o.date < T)) { toast('Only the owner can change an old entry or a discount already given.'); return false; }
  if (d > gross(o)) { toast('Discount is more than the order total of ' + rs(gross(o)) + '.'); return false; }
  const c = S.cash.find(saleOf(o)); if (!c) { toast('Could not find this order in the Cash book, so no discount was given.'); return false; }
  c.oid = id; S.cash = S.cash.filter(x => !(isDisc(x) && x.oid === id)); S.cash.push(discRow(o, d)); commit(); return true;
}
export function removeDiscount(id) { if (ownerOnly()) return; S.cash = S.cash.filter(x => !(isDisc(x) && x.oid === id)); commit(); }

/* ---------- trips on an order ---------- */
export function deliver(o, { veh, drv, fill, qty, trips, withId, rideIds }, date) {
  const left = o.qty - delivered(o); if (left <= 0) return;
  const lo = withId && S.orders.find(x => x.id === withId);
  if (veh === 'Self pickup') drv = selfDrv(lo || o, date, fill);
  if (lo) {   // cement bags going along with a trolley or loader: one trip
    lo.dels.push({ date, veh, drv, q: 1, cem: left + ' ' + o.mat + ' bags' }); o.dels.push({ date, veh, drv, q: left, ride: lo.id }); commit(); return;
  }
  const d = { date, veh, drv, q: Math.min(Math.max(1, num(qty) || 1), left) }, cems = [];
  rideIds.forEach(id => { const c = S.orders.find(x => x.id === id), n = c ? c.qty - delivered(c) : 0; if (n > 0 && n <= 5) { c.dels.push({ date, veh, drv, q: n, ride: o.id }); cems.push(n + ' ' + c.mat + ' bags'); } });
  if (cems.length) d.cem = cems.join(', ');
  if (!isLoad(o.load) && veh !== 'Self pickup') {   // bags and pieces are shared out over the trips they took
    const max = o.load === 'Piece' ? blockMax(veh) : 0, cap = capOf(veh, o.load); let rest = d.q;
    const n = Math.min(rest, Math.max(1, Math.floor(num(trips)) || 1, max ? Math.ceil(rest / max) : 1)), size = cap && Math.ceil(rest / cap) === n ? cap : Math.ceil(rest / n);
    for (let k = n; k > 0; k--) { const q = k === 1 ? rest : Math.min(size, rest - (k - 1)); o.dels.push({ ...d, q }); rest -= q; }
  } else o.dels.push(d);
  if (isOwnL(drv) && !num(o.kar)) toast(`No karaya is written on this order, so ${drv} gets nothing for it. Add the karaya with Edit order.`);
  commit();
}
export function selfPick(o, qty, date, fill) {
  const q = Math.min(o.qty - delivered(o), Math.floor(num(qty))); if (q < 1) { toast('Write how many the customer took.'); return false; }
  o.dels.push({ date, veh: 'Self pickup', drv: selfDrv(o, date, fill), q }); commit(); return true;
}
const riders = (o, t) => S.orders.flatMap(x => x.dels.filter(d => d.ride === o.id && d.date === t.date && d.veh === t.veh && d.drv === t.drv).map(d => ({ x, d })));
export function editTrip(o, i, veh, drv, was, fill) {
  const t = o.dels[i]; if (stale(t, was)) return;
  if (isMgr() && tripLocked(t)) { toast('This is an old trip. Only the owner can change it.'); return; }
  if (veh === 'Self pickup') drv = selfDrv(o, t.date, fill);
  const also = riders(o, t); Object.assign(t, { veh, drv }); also.forEach(({ d }) => Object.assign(d, { veh, drv })); commit();
}
export function removeTrip(o, i, was) {
  if (ownerOnly()) return; const t = o.dels[i]; if (stale(t, was)) return;
  const also = riders(o, t); o.dels.splice(i, 1); also.forEach(({ x, d }) => x.dels.splice(x.dels.indexOf(d), 1)); commit();
}
export function returnBags(o, qty, date) {
  const q = Math.min(delivered(o) - retd(o), Math.max(0, Math.floor(num(qty)))); if (q <= 0) return false;
  (o.rets || (o.rets = [])).push({ date, q });
  if (o.pay === 'Cash') S.cash.push({ date, type: 'out', cat: 'Cement return', name: refundName(o, q), amt: q * o.rate });
  commit(); return true;
}
export function removeReturn(o, r) { if (ownerOnly()) return; if (o.pay === 'Cash') drop(S.cash, refundOf(o, r)); o.rets.splice(o.rets.indexOf(r), 1); commit(); }
export function addExtra(f, date) { S.extra.push({ date, veh: f.veh, drv: f.drv, q: Math.max(1, num(f.q) || 1), note: f.note.trim(), ...(isOwnL(f.drv) ? { kar: Math.max(0, num(f.kar)) } : {}) }); commit(); }
export function removeExtra(x) { if (ownerOnly()) return; S.extra = S.extra.filter(y => y !== x); commit(); }

/* ---------- money ---------- */
// A discount is cut from the udhar only and never goes in the Cash book. It can also be given without a payment.
export function payKhata(name, amt, date = T, note = '', disc = 0) {
  if (!name) return false; const d = Math.max(0, num(disc)), paid = Math.max(0, num(amt));
  if (!paid && !d) { toast('Write the amount received or a discount.'); return false; }
  const left = Math.max(0, (khata().find(r => r.name === name) || { bal: 0 }).bal - paid);
  if (d > left) { toast('Discount is more than the udhar left, which is ' + rs(left) + '.'); return false; }
  if (d) S.cash.push({ date: date || T, type: 'disc', cat: 'Discount', name, amt: d, ...(!paid && note.trim() ? { what: note.trim() } : {}) });
  if (!paid) { commit(); return true; }
  const c = { date: date || T, type: 'in', cat: 'Khata payment', name, amt: num(amt) }; if (note.trim()) c.what = note.trim();
  S.cash.push(c); commit(); return true;
}
// Correcting an entry that was written by hand. `id` and not the entry itself, because S may have been loaded again meanwhile.
const handEntry = (id, was) => { const c = S.cash.find(x => x._id === id); return c && byHand(c) && !stale(c, was) ? c : c && byHand(c) ? null : (toast('This entry is not here any more.'), null); };
export function editCash(id, f, was) {
  if (ownerOnly('Only the owner can change a cash book entry.')) return false;
  const c = handEntry(id, was), name = clean(f.name), amt = num(f.amt); if (!c) return true; if (!name || !(amt > 0)) return false;
  Object.assign(c, { name, amt, date: f.date || c.date }); if (f.what.trim()) c.what = f.what.trim(); else delete c.what;
  commit(); toast('Entry corrected'); return true;
}
export function removeCash(id, was) { if (ownerOnly()) return; const c = handEntry(id, was); if (!c) return; S.cash = S.cash.filter(x => x !== c); commit(); toast(`Removed ${c.name}'s entry`); }
// Udhar from before BBM. Below 0 it is an advance they had with us. 0 takes it away.
export function setOld(n, amt, phone) {
  if (ownerOnly('Only the owner can write old udhar.')) return false;
  const name = spelling(clean(n)), v = num(amt); if (!name) return false;
  const c = oldOf(name);
  if (c) { if (v) c.amt = v; else S.cash = S.cash.filter(x => x !== c); } else if (v) S.cash.push({ date: T, type: 'old', cat: 'Old balance', name, amt: v });
  if (v && cleanPhone(phone)) (lastOrder(name) || oldOf(name)).phone = cleanPhone(phone);
  commit(); return true;
}
// Changes the name on everything the customer has. If the new name already exists, the two khatas become one.
export function renameCustomer(old, to) {
  if (ownerOnly('Only the owner can change a customer name.')) return ''; const n = spelling(clean(to)) === old ? clean(to) : spelling(clean(to)); if (!n || n === old) return '';
  const own = ['Cash sale', 'Khata payment', 'Khata', 'Bought for customer', 'Old balance', 'Discount'], a = oldOf(old), b = oldOf(n);
  const cash = c => { if (own.includes(c.cat) && c.name === old) c.name = n; else if (c.cat === 'Cement return' && c.name.startsWith(old + ' · ')) c.name = n + c.name.slice(old.length); };
  if (a && b) { b.amt = num(b.amt) + num(a.amt); S.cash = S.cash.filter(c => c !== a && (c !== b || b.amt)); }
  allOrders().forEach(o => { if (o.name === old) o.name = n; }); S.cash.forEach(cash); S.cancelled.forEach(c => (c.cash || []).forEach(cash));
  commit(); return n;
}
export function addCash(f, date) {
  const name = f.cat === BANK ? 'BBM bank' : clean(f.name), amt = num(f.amt); if (!name || !(amt > 0)) return false;
  const e = { date, type: f.type, cat: f.cat, name, amt }; if (f.cat === 'Khata' && f.what.trim()) e.what = f.what.trim();
  S.cash.push(e); commit(); return true;
}
// Cement sold loose in 5 kg bags: only wasool in the Cash book. The stock was already cut when the bori was opened.
export function addKhula(f, date) {
  const q = Math.floor(num(f.q)), r = num(f.r); if (q < 1 || !(r > 0)) return false;
  S.rates['khula|'] = { Bag: r }; S.cash.push({ date, type: 'in', cat: 'Khula cement', name: `${q} bags (5 kg) × ${rs(r)}`, amt: q * r });
  commit(); toast(`Khula cement ${rs(q * r)} added to wasool`); return true;
}
export function removeKhula(c) { if (ownerOnly()) return; S.cash = S.cash.filter(x => x !== c); commit(); }
export function payWeek(w) {
  if (S.paidWeeks[w]) return;
  const W = weekData(w), items = W.rows.filter(r => r.pay > 0).map(r => ({ n: r.n, amt: r.net, ...(r.cut ? { cut: r.cut } : {}) }));
  items.filter(i => i.amt > 0).forEach(i => S.cash.push({ date: T, type: 'out', cat: 'Trip pay', name: i.n + ' (week ' + nice(w) + ')', amt: i.amt }));
  S.paidWeeks[w] = { date: T, amt: W.net, items }; commit();
}
export function unpayWeek(w) {
  if (ownerOnly()) return; const p = S.paidWeeks[w]; if (!p) return;
  p.items.forEach(i => drop(S.cash, c => c.date === p.date && c.cat === 'Trip pay' && c.name === i.n + ' (week ' + nice(w) + ')' && c.amt === i.amt));
  delete S.paidWeeks[w]; commit();
}
// `date` is the day the money was given.
function paid(r, mon, date) {
  S.cuts[r.key] = { cut: r.cut, net: r.net, date }; delete S.cutPlan[r.key];
  S.cash.push({ date, type: 'out', cat: 'Salary', name: r.n + ' (' + monName(mon) + ')', amt: r.net });
}
export function paySalary(mon, n, date = T) { const r = salRows(mon).find(x => x.n === n); if (r && !r.paid) { paid(r, mon, date); commit(); } }
export function payAll(mon, date = T) { const due = salDue(mon); due.forEach(r => paid(r, mon, date)); commit(); return due.length; }
const salEntry = (key, p) => { const [mon, n] = key.split('|'); return c => c.cat === 'Salary' && c.name === n + ' (' + monName(mon) + ')' && c.date === p.date; };
export function salaryDate(key, d) {
  if (ownerOnly('Only the owner can change an old entry.') || !d) return; const p = S.cuts[key]; if (!p) return; const date = d > T ? T : d, c = S.cash.find(salEntry(key, p));
  if (c) c.date = date; p.date = date; commit();
}
export function undoSalary(key) {
  if (ownerOnly()) return; const p = S.cuts[key]; if (!p) return;
  drop(S.cash, salEntry(key, p));
  S.cutPlan[key] = p.cut || ''; delete S.cuts[key]; commit();
}
export const setIn = (part, key, v) => { S[part][key] = v; commit(); };
export const setRate = (m, l, v) => { (S.rates[m] || (S.rates[m] = {}))[l] = num(v); commit(); };
/* A worker's rate for one material; empty means his usual rate. */
export function setMatRate(n, m, v) { const k = n + '|' + m; if (v === '') delete S.tripRate[k]; else S.tripRate[k] = Math.max(0, num(v)); commit(); }
const matRates = n => Object.keys(S.tripRate).filter(k => k.startsWith(n + '|'));
export function copyRates(from, to) {
  to.forEach(n => { matRates(n).forEach(k => delete S.tripRate[k]); S.tripRate[n] = S.tripRate[from] || ''; matRates(from).forEach(k => { S.tripRate[n + k.slice(from.length)] = S.tripRate[k]; }); });
  commit(); toast('All drivers now have the same rates as ' + from + '.');
}
export function addMaterial(f) {
  const n = clean(f.n.replace(/[|<>"`]/g, '')), r = { kind: f.kind, ur: f.ur.trim() }, ft = num(f.ft), fl = num(f.fl); if (!n) return '';
  if (MATS.some(m => m.toLowerCase() === n.toLowerCase())) { toast(n + ' is already in the list.'); return ''; }
  if (f.kind === 'loose') { if (f.fill) r.fill = 1; if (ft > 0) Object.assign(r, { 'Full Trolley': ft, 'Half Trolley': Math.round(ft / 2) }); if (fl > 0) Object.assign(r, { 'Full Loader': fl, 'Half Loader': Math.round(fl / 2) }); }
  else if (num(f.r) > 0) r[f.kind === 'cement' ? 'Bag' : 'Piece'] = num(f.r);
  S.rates[n] = r; commit(); toast(n + ' added to the material list'); return n;
}
export function removeMaterial(m) {
  if (ownerOnly() || !addedMat(m) || matUsed(m)) return;
  delete S.rates[m]; delete S.stock.open[m]; delete S.stock.open['owe|' + m]; Object.keys(S.tripRate).forEach(k => { if (k.endsWith('|' + m)) delete S.tripRate[k]; }); commit(); toast(m + ' deleted');
}
export function setCemOld(m, v) { if (ownerOnly('Only the owner can write old udhar.')) return; S.stock.open['owe|' + m] = { amt: Math.max(0, num(v)), date: cemOld(m).date }; commit(); }
export const setOpenStock = (m, v) => { S.stock.open[m] = num(v); commit(); };

/* ---------- cement and its companies ---------- */
// A bori opened to sell loose leaves the stock, so its bags are below 0.
export function openBori(m, qty) {
  const q = Math.floor(num(qty)), st = stockData().find(x => x.m === m); if (q < 1 || !st) return false;
  if (q > st.have) { toast(`Only ${Math.max(0, st.have)} ${m} bags in stock. Correct the stock first.`); return false; }
  S.stock.opened.push({ k: 'open', date: T, mat: m, bags: -q }); commit(); toast(`${q} bori opened. ${st.have - q} ${m} bags left in stock.`); return true;
}
export function removeOpened(x) { if (ownerOnly()) return; S.stock.opened = S.stock.opened.filter(y => y !== x); commit(); }
export function addCement(f) {
  const bags = num(f.bags), rate = num(f.rate), paid = f.paid && rate > 0, date = f.date || T; if (!(bags > 0)) return false;
  S.stock.ins.push({ date, mat: f.mat, bags, rate, note: f.note.trim(), paid });
  if (paid) S.cash.push({ date, type: 'out', cat: 'Cement purchase', name: f.mat + ' ' + bags + ' bags', amt: bags * rate });
  commit(); return true;
}
export function removeCement(x) {
  if (ownerOnly()) return; if (x.paid) drop(S.cash, c => c.cat === 'Cement purchase' && c.date === x.date && c.amt === x.bags * x.rate);
  S.stock.ins = S.stock.ins.filter(y => y !== x); commit();
}
export function payCompany(f) {
  const amt = num(f.amt), date = f.date || T, note = f.note.trim(); if (!(amt > 0)) return false;
  S.stock.pays.push({ date, mat: f.mat, amt, note, nc: 1 }); commit(); return true;   // nc: not in the Cash book. Older payments are in it.
}
export function removeCompanyPay(p) {
  if (ownerOnly()) return; if (!p.nc) drop(S.cash, c => c.cat === 'Cement payment' && c.date === p.date && c.amt === p.amt && c.name.startsWith(p.mat));
  S.stock.pays = S.stock.pays.filter(y => y !== p); commit();
}

/* ---------- petroleum ---------- */
export function addFuel(f) {
  const lit = r2(num(f.lit)), rate = num(f.rate), amt = Math.round(num(f.amt)), date = f.date || T, fid = uid(); if (!(lit > 0) || amt < 1) return false;
  if (rate > 0) S.rates['fuel|' + f.mat] = { Litre: rate };
  S.fuel.ins.push({ k: 'fuelIn', date, mat: f.mat, lit, rate, amt, note: f.note.trim(), paid: f.paid, ...(f.paid ? { fid } : {}) });
  if (f.paid) S.cash.push({ date, type: 'out', cat: 'Petroleum', name: `${f.mat} ${lit} litre`, amt, fid });
  commit(); toast(`${f.mat} ${rs(amt)}${f.paid ? ' added to kharch' : ' added to petroleum khata'}`); return true;
}
export function giveFuel(f) {
  const lit = r2(num(f.lit)), own = isOwnL(f.drv), rate = num(f.rate); if (!f.drv || !(lit > 0)) return false;
  if (own && !(rate > 0)) { toast(`Write the rate per litre, because this is cut from ${f.drv}'s pay.`); return false; }
  S.fuel.outs.push({ k: 'fuelOut', date: f.date || T, drv: f.drv, mat: f.mat, lit, veh: f.veh, ...(own ? { rate, amt: Math.round(lit * rate) } : {}) });
  commit(); toast(`${f.drv}: ${lit} litre ${f.mat}. ${own ? rs(lit * rate) + ' will be cut from his weekly pay. ' : ''}${fuelHave(f.mat)} litre left in stock.`); return true;
}
export function payFuel(f) {
  const amt = Math.round(num(f.amt)); if (amt < 1) return false;
  S.fuel.pays.push({ k: 'fuelPay', date: f.date || T, mat: 'Petroleum', amt, note: f.note.trim() }); commit(); toast(`${rs(amt)} paid to Byco. Udhar left ${rs(fuelOwe())}.`); return true;
}
export function removeFuel(x) {
  if (ownerOnly()) return; if (x.fid) S.cash = S.cash.filter(c => c.fid !== x.fid);
  ['ins', 'outs', 'pays'].forEach(k => { S.fuel[k] = S.fuel[k].filter(y => y !== x); }); commit();
}
export function setFuelStart(k, v) { if (ownerOnly('Only the owner can change what was there at the start.')) return; S.stock.open['fuel|' + k] = Math.max(0, num(v)); commit(); }

/* ---------- labour. These return { ok, msg } ---------- */
const NAME_LOCK = 'Only the owner can change a name that already has records.';
const onBucket = old => LAB.find(l => l.n !== old && l.job === 'Bucket' && working(l));
function renameLabour(a, b) {
  S.orders.forEach(o => o.dels.forEach(d => { if (d.drv === a) d.drv = b; })); S.extra.concat(S.fuel.outs).forEach(x => { if (x.drv === a) x.drv = b; });
  Object.values(S.paidWeeks).forEach(p => (p.items || []).forEach(i => { if (i.n === a) i.n = b; }));
  S.cash.forEach(c => { if (['Advance', 'Salary', 'Trip pay'].includes(c.cat)) { if (c.name === a) c.name = b; else if (c.name.startsWith(a + ' (')) c.name = b + c.name.slice(a.length); } });
  matRates(a).forEach(k => { S.tripRate[b + k.slice(a.length)] = S.tripRate[k]; delete S.tripRate[k]; });
  [S.tripRate, S.salary].forEach(m => { if (a in m) { m[b] = m[a]; delete m[a]; } });
  [S.cuts, S.cutPlan].forEach(m => Object.keys(m).forEach(k => { if (k.endsWith('|' + a)) { m[k.slice(0, -a.length) + b] = m[k]; delete m[k]; } }));
}
export function saveLabour(old, f, was) {
  const n = clean(f.n), job = f.job, veh = job === 'Driver' ? f.veh : '', sal = f.sal === '1' ? 1 : 0, no = msg => ({ ok: false, msg });
  let l = old ? labOf(old) : null, extra = '';
  if (!n) return no('Write the name.');
  if (old && stale(l, was)) return { ok: true, msg: '' };
  if (n !== old && LAB.some(x => x.n !== old && x.n.toLowerCase() === n.toLowerCase())) return no(`There is already a ${n}. Add something to tell them apart, e.g. ${n} 2.`);
  if (isMgr() && old && n !== old && hasRec(old)) return no(NAME_LOCK);
  if (n === 'Customer') return no('Please use a real name.');
  const w = job === 'Bucket' && onBucket(old);
  if (w) return no(`${w.n} is on the bucket now. Mark ${w.n} as left first, or change his job, so trolleys aren't paid twice.`);
  if (veh) { const h = LAB.find(x => x.n !== old && working(x) && x.job === 'Driver' && x.veh === veh); if (h) { h.veh = ''; extra = ` ${veh} taken off ${h.n}; he now has no fixed vehicle.`; } }
  if (l) { if (n !== old) renameLabour(old, n); Object.assign(l, { n, job, veh, sal, from: f.from }); }
  else S.labour.push({ n, job, veh, sal, from: f.from || T, left: '' });
  S.tripRate[n] = f.rate; if (sal) S.salary[n] = f.salary;
  commit();
  return { ok: true, msg: (old ? n + ' updated.' : n + ' added. He is now on the driver lists, Weekly trips' + (sal ? ' and Salary.' : '.')) + extra };
}
export function labourLeft(l, d) { l.left = d < (l.from || '') ? l.from : d || T; l.veh = ''; commit(); return l.n + ' marked as left on ' + nice(l.left) + '.'; }
export function labourBack(l) {
  if (l.job === 'Bucket' && onBucket(l.n)) return 'Someone else is on the bucket now. Mark him left first, or change his job.';
  l.left = ''; l.from = T; commit(); return l.n + ' is back from today. Give him a vehicle with Edit if he drives one.';
}
export function removeLabour(l) { if (ownerOnly() || hasRec(l.n)) return ''; S.labour = S.labour.filter(x => x !== l); delete S.tripRate[l.n]; matRates(l.n).forEach(k => delete S.tripRate[k]); delete S.salary[l.n]; commit(); return l.n + ' deleted.'; }

/* ---------- vehicles ---------- */
export function saveVehicle(old, f, was) {
  const n = clean(f.n), low = n.toLowerCase(), max = Math.max(0, Math.floor(num(f.max))) || '', v = old ? vehOf(old) : null, no = msg => ({ ok: false, msg });
  if (!n) return no('Write the vehicle name.');
  if (old && stale(v, was)) return { ok: true, msg: '' };
  if (S.vehicles.some(x => x.n !== old && x.n.toLowerCase() === low) || low === 'self pickup' || low.endsWith("'s loader")) return no(`The name ${n} is already used. Choose another name.`);
  if (isMgr() && old && n !== old && (vehRec(old) || S.fuel.outs.some(x => x.veh === old))) return no(NAME_LOCK);
  if (v) {
    if (n !== old) { allOrders().forEach(o => o.dels.forEach(d => { if (d.veh === old) d.veh = n; })); S.extra.concat(S.fuel.outs).forEach(t => { if (t.veh === old) t.veh = n; }); LAB.forEach(l => { if (l.veh === old) l.veh = n; }); }
    Object.assign(v, { n, type: f.type, max });
  } else S.vehicles.push({ n, type: f.type, max, off: '' });
  LAB.forEach(l => { if (l.veh === n && l.n !== f.drv) l.veh = ''; }); const d = f.drv && labOf(f.drv); if (d) d.veh = n;
  commit(); return { ok: true, msg: old ? n + ' updated.' : n + ' added. It is now on the vehicle lists.' };
}
export function stopVehicle(v) { v.off = T; LAB.forEach(l => { if (l.veh === v.n) l.veh = ''; }); commit(); return v.n + ' is off the vehicle lists. Its old trips are kept.'; }
export function useVehicle(v) { v.off = ''; commit(); return v.n + ' is back in use. Give it a driver with Edit.'; }
export function removeVehicle(v) { if (ownerOnly() || vehRec(v.n)) return ''; S.vehicles = S.vehicles.filter(x => x !== v); commit(); return v.n + ' deleted.'; }

/* ---------- whole register ---------- */
// The Claude page keeps the same things in other places: put them where BBM keeps them. Its karaya is always for 1 load.
function fromArtifact(r) {
  const cash = [], own = new Map(r.orders.map(o => [o.id, o]));
  r.orders.forEach(o => { o.kl = 1; const d = Math.max(0, num(o.disc)), was = gross(o) - Math.min(d, gross(o)); delete o.disc; if (d) cash.push(discRow(o, d));
    const c = o.pay === 'Cash' && r.cash.find(x => x.cat === 'Cash sale' && !x.oid && x.name === o.name && x.date === o.date && num(x.amt) === was); if (c) c.oid = o.id; });
  r.orders.concat((r.cancelled || []).map(c => c.o)).forEach(o => o.dels.forEach(d => { const fill = d.fill; delete d.fill; if (fill === undefined || d.veh !== 'Self pickup') return;
    const was = d.drv; d.drv = FILLED[fill ? 1 : 0]; if (d.cem) r.orders.forEach(x => x.dels.forEach(c => { if (c.ride === o.id && c.date === d.date && c.veh === d.veh && c.drv === was) c.drv = d.drv; })); }));
  (r.kdisc || []).forEach(x => cash.push({ date: x.date, type: 'disc', cat: 'Discount', name: x.name, amt: num(x.amt), ...(own.has(x.oid) ? { oid: x.oid } : {}) }));
  r.cash.push(...cash); r.tripRate = r.tripRate || {};
  Object.entries(r.matRate || {}).forEach(([n, a]) => Object.entries(a || {}).forEach(([m, v]) => { r.tripRate[n + '|' + m] = v; }));
  (r.mats || []).forEach(({ n, ...m }) => { r.rates[n] = { ...r.rates[n], ...m }; });
  const st = r.stock = { open: {}, ins: [], pays: [], ...r.stock }, fu = r.fuel || {}, rows = (a, k) => (a || []).map(({ fuel, ...x }) => ({ ...x, k, mat: fuel || 'Petroleum' }));
  st.opened = (st.opened || []).map(x => ({ ...x, k: 'open', bags: -num(x.bags) }));
  r.fuel = { ins: rows(fu.ins, 'fuelIn'), outs: rows(fu.outs, 'fuelOut'), pays: rows(fu.pays, 'fuelPay') };
  st.open['fuel|owe'] = num(fu.open); Object.entries(fu.openL || {}).forEach(([f, v]) => { st.open['fuel|' + f] = num(v); });
  Object.entries(fu.rate || {}).forEach(([f, v]) => { r.rates['fuel|' + f] = { Litre: num(v) }; }); if (r.khulaRate) r.rates['khula|'] = { Bag: num(r.khulaRate) };
  Object.entries(st.old || {}).forEach(([m, v]) => { st.open['owe|' + m] = { amt: num(v.amt), date: v.date || T }; }); delete st.old;
  r.cutPlan = { ...r.cutPlan, ...fu.plan };
  ['kdisc', 'matRate', 'mats', 'rateV', '_at', 'khulaRate'].forEach(k => delete r[k]);
}
export function clearAll() { if (!ownerOnly()) load(null); }
export async function importFile(file) {
  if (ownerOnly()) return;
  if (S.orders.length || S.cash.length) { toast('There are already entries here. A backup can only be imported into an empty register.'); return; }
  try {
    let r = JSON.parse(await file.text()); if (r && typeof r.json === 'string') r = JSON.parse(r.json);
    if (!r || !Array.isArray(r.orders) || !Array.isArray(r.cash) || !r.rates) throw new Error();
    if ('rateV' in r || '_at' in r) fromArtifact(r);
    load(r); toast('Imported ' + r.orders.length + ' orders and ' + r.cash.length + ' cash entries.');
  } catch (e) { toast('That is not a BBM backup file.'); }
}
export function saveFile(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
export const backup = () => saveFile('BBM backup ' + T + '.json', new Blob([JSON.stringify(S)], { type: 'application/json' }));

