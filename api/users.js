// Vercel function: lets the owner add, change and remove logins from the app.
// SUPABASE_SECRET_KEY lives only in Vercel's settings. It can do anything, so nothing here runs before the caller is proven to be an owner.
const BASE = process.env.VITE_SUPABASE_URL || 'https://wjnjqfmftnvdrbwdpgsl.supabase.co';   // the same public address as in .env.production
const KEY = (process.env.SUPABASE_SECRET_KEY || '').trim();

class Refuse extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function call(path, { method = 'GET', body, token, headers = {} } = {}) {
  const auth = token || (KEY.startsWith('sb_') ? '' : KEY);   // new secret keys go only in `apikey`; the old service_role key goes in both
  const r = await fetch(BASE + path, { method, headers: { apikey: KEY, 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer ' + auth } : {}), ...headers }, body: body && JSON.stringify(body) });
  const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
  return { ok: r.ok, status: r.status, data };
}
async function members(query = '', opt) {
  const r = await call('/rest/v1/bbm_members' + query, opt);
  if (r.ok) return r.data;
  if (r.data && ['42501', 'PGRST205'].includes(r.data.code)) throw new Refuse(503, 'The database does not allow this page to change logins yet.', 'grant');
  if (r.status === 401) throw new Refuse(503, 'The secret key in Vercel is not right.', 'key');
  throw new Refuse(502, 'The database did not accept that. Please try again.');
}
const id = x => encodeURIComponent(x);
const admin = (path, opt) => call('/auth/v1/admin/users' + path, opt);
const why = r => (r.data && (r.data.msg || r.data.message)) || 'The login service did not accept that.';

async function findLogin(email) {
  for (let page = 1; page <= 20; page++) {
    const r = await admin(`?page=${page}&per_page=200`), a = (r.data && r.data.users) || [], hit = a.find(u => (u.email || '').toLowerCase() === email);
    if (hit || a.length < 200) return hit;
  }
}

async function handle(req) {
  if (req.method !== 'POST') throw new Refuse(405, 'Not allowed.');
  if (!KEY) throw new Refuse(503, 'The secret key is not set in Vercel yet.', 'key');
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
  if (!token) throw new Refuse(401, 'Please log in again.');
  const me = await call('/auth/v1/user', { token });
  if (!me.ok || !me.data || !me.data.id) throw new Refuse(401, me.data && /api key/i.test(me.data.message || '') ? 'The secret key in Vercel is not right.' : 'Please log in again.', /api key/i.test((me.data && me.data.message) || '') ? 'key' : undefined);
  const mine = await members('?select=role&user_id=eq.' + id(me.data.id));
  if (!mine.length || mine[0].role !== 'owner') throw new Refuse(403, 'Only the owner can manage logins.');

  const b = await req.json().catch(() => ({})), str = v => typeof v === 'string' ? v : '';
  const email = str(b.email).trim().toLowerCase(), password = str(b.password), role = str(b.role), user = str(b.id);
  const goodPass = () => { if (password.length < 8) throw new Refuse(400, 'The password needs at least 8 letters or numbers.'); if (new TextEncoder().encode(password).length > 72) throw new Refuse(400, 'That password is too long.'); };
  const goodRole = () => { if (!['owner', 'manager'].includes(role)) throw new Refuse(400, 'Choose what this person may do.'); };
  const other = async () => {   // someone already in BBM, and never yourself: so one owner always stays
    if (!/^[0-9a-f-]{36}$/i.test(user)) throw new Refuse(400, 'Choose a login.');
    if (user === me.data.id) throw new Refuse(400, 'You cannot do this to your own login.');
    const a = await members('?select=email&user_id=eq.' + id(user)); if (!a.length) throw new Refuse(404, 'This login is not in BBM any more.'); return a[0];
  };
  const save = (user_id, mail) => members('?on_conflict=user_id', { method: 'POST', body: { user_id, email: mail, role }, headers: { prefer: 'resolution=merge-duplicates' } });

  if (b.do === 'list') return { users: (await members('?select=user_id,email,role&order=role.desc,email')).map(u => ({ id: u.user_id, email: u.email, role: u.role, me: u.user_id === me.data.id })) };
  if (b.do === 'add') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refuse(400, 'Write a full email, e.g. munshi@bbm.com'); goodPass(); goodRole();
    if ((await members('?select=user_id&email=eq.' + id(email))).length) throw new Refuse(409, email + ' is already in the list.');
    let r = await admin('', { method: 'POST', body: { email, password, email_confirm: true } }), made = r.ok;
    if (!r.ok && r.status === 422) { const old = await findLogin(email); if (old) r = await admin('/' + id(old.id), { method: 'PUT', body: { password, email_confirm: true } }); }   // made earlier in Supabase, but never given a role
    if (!r.ok || !r.data || !r.data.id) throw new Refuse(400, why(r));
    try { await save(r.data.id, email); } catch (e) { if (made) await admin('/' + id(r.data.id), { method: 'DELETE' }); throw e; }
    return { ok: true };
  }
  if (b.do === 'role') { goodRole(); const u = await other(); await save(user, u.email); return { ok: true }; }
  if (b.do === 'password') { goodPass(); await other(); const r = await admin('/' + id(user), { method: 'PUT', body: { password } }); if (!r.ok) throw new Refuse(400, why(r)); return { ok: true }; }
  if (b.do === 'remove') { await other(); await members('?user_id=eq.' + id(user), { method: 'DELETE' }); await admin('/' + id(user), { method: 'DELETE' }); return { ok: true }; }   // the first step alone already shuts them out
  throw new Refuse(400, 'Not known.');
}

export default {
  async fetch(req) {
    try { return reply(200, await handle(req)); }
    catch (e) { if (e instanceof Refuse) return reply(e.status, { error: e.message, code: e.code }); console.error('users', e && e.message); return reply(500, { error: 'Something went wrong. Please try again.' }); }
  }
};
