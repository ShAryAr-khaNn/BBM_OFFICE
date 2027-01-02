# BBM_office

Best Building Materials register.

React 18 + Vite app. Data aur login Supabase par (online), ya Docker mein (apne PC par). App ka code dono mein ek hi hai.

| File | Kaam |
|---|---|
| `src/screens/` | Sab screens aur Urdu bill |
| `src/lib/state.js` | Data aur sara hisaab |
| `src/lib/actions.js` | Har tabdeeli (order, trip, payment...) |
| `src/lib/sync.js` | Login, save, refresh, internet band ho to entry rokna |
| `src/lib/bill.js` | Urdu bill ki tasveer |
| `supabase/schema.sql` | Tables aur Owner/Manager ke rules |
| `vercel.json`, `.env.example` | Vercel ki settings |
| `setup.bat`, `local/setup.ps1` | Client ke Windows PC par ek click setup |
| `docker-compose.yml`, `Dockerfile`, `start.sh`, `local/` | Docker setup |

## Hisaab ke rules
- **Karaya 1 load ka** likha jata hai aur trips se zarb hota hai. Cement 200 bags aur block 400 pcs ka 1 load gina jata hai, phir deliver karne par asal trips se khud theek ho jata hai. Jin orders par `kl` nahi (purane), un ka karaya poore order ka hi rehta hai.
- **Discount** cash entries mein `type: 'disc'` ki line hai. Is se cash nahi hilta: cash order ki wasool ya khata ka udhar kam hota hai.
- **Apna loader** (job "Own loader") wale ko trip rate nahi, apni trips ka karaya milta hai.
- **Material ka alag trip rate** `S.tripRate` mein `naam|material` ke naam se hai. **Naya material** `S.rates` mein `kind` ke sath hai.
- **Petroleum khata** (Byco): laya hua tel hamare stock mein aata hai, driver ko diya hua stock se katta hai. Apne driver par kuch nahi, apna loader wale ki hafte ki pay se litre × rate katta hai (kitna katna hai, Weekly trips par likhte hain). Byco ko di hui payment Cash book mein nahi jati; sirf "Paid cash now" wala tel kharch banta hai.
- **Petroleum aur khuli hui bori ki apni table nahi**: yeh `stockIns` / `stockPays` ki rows hain jin par `k` (`fuelIn`, `fuelOut`, `fuelPay`, `open`) likha hai. Shuru ke litre `stockOpen` mein, rate `rates` mein `fuel|Diesel` jaise naam se. Is liye `schema.sql` dobara chalane ki zarurat nahi.
- **Cement company ki payment** (`nc: 1`) sirf cement khata se katti hai. Purani payments jo Cash book mein thin, wahan hi rehti hain.
- **Cement company ka purana udhar** `stockOpen` mein `owe|Bestway cement` jaise naam se hai (`amt`, `date`). "We owe" mein jurta hai, Cash book aur stock ko nahi chherta. Sirf owner likhta hai.
- **Customer took it**: jo customer khud le jaye us par karaya aur driver ka trip nahi ginte. Trolley ho aur maal bucket wala ho to app poochti hai kis ne bhari; bucket labour ne bhari to us ki ginti aur hafte ki pay mein jurti hai. Ye jawab trip ke `drv` mein likha jata hai (`Customer (bucket filled)` / `Customer (filled himself)`), kyunke server manager ko trip ka sirf `veh` aur `drv` badalne deta hai.

## Code par kaam karna
Node 18 ya naya chahiye (`nvm use`). Pehle `./start.sh` (database), phir:
```bash
npm install
```
```bash
npm run dev
```
http://localhost:5173 kholein. Local database hi istemal hota hai.

## Client ke Windows PC par lagana
1. Repo clone karein (ya GitHub se **Code > Download ZIP** karke kholein). Folder aisi jagah rakhein jahan se hatana na pare, jaise `C:\BBM`.
2. **`setup.bat`** par double-click karein. Bas.

Ye khud Docker check karta hai (na ho to pooch kar install karta hai; us ke baad PC restart karke `setup.bat` dobara chalana hoga), naye random passwords banata hai, database aur logins tayar karta hai, desktop par **BBM** ka shortcut rakhta hai aur page khol deta hai.

- Logins: `local\logins` file, Notepad mein kholein. Ye file baad mein badalne se password nahi badalta.
- Roz chalana: desktop par **BBM**. Data aur passwords wahi rehte hain.
- Docker Desktop ki Settings > General mein "Start Docker Desktop when you sign in" on kar dein, to BBM PC ke sath khud chalu hoga.
- `.env` aur `local\logins` ki copy USB mein rakhein. `.env` kho jaye to purana data nahi khulta.
- **Backup & account** page ke **Download backup** button se file lein. Data sirf isi PC par hai.
- Update: `git pull`, phir `setup.bat`.

## Apne PC (Linux) par chalana (testing, Docker)
```bash
./start.sh
```
Phir http://localhost:8080 kholein. Test logins `local/logins` mein hain. Data Docker volume mein rehta hai aur band karne se nahi jata.

| Kaam | Command |
|---|---|
| Band karna | `docker compose stop` |
| Sab data mita kar naya shuru (wapas nahi aata) | `docker compose down -v` phir `./start.sh` |
| Database dekhna (DBeaver) | host `127.0.0.1`, port `5433`, database aur user `postgres`, password `.env` ki `DB_PASSWORD` |

Port badalna ho to `.env` mein `WEB_PORT=...` ya `DB_PORT=...` likhein.
Page sirf isi PC par khulta hai, WiFi ke doosre phones par nahi.

---
# Online: Vercel + Supabase

Vercel par sirf page chalta hai, database nahi. Is liye database online (Supabase) hona zaroori hai; PC wala Docker database Vercel se nahi khulta.

## 1. Supabase (database aur login)
1. supabase.com par free project banayein (region: Mumbai ya Singapore).
2. **SQL Editor** mein `supabase/schema.sql` poori paste karke **Run**.
3. **Authentication > Users > Add user**: owner aur manager ka email/password, **Auto Confirm User** on.
4. **Authentication > Sign In / Providers** mein "Allow new users to sign up" band kar dein.
5. SQL Editor mein (apne emails ke sath):
   ```sql
   select bbm_set_member('owner@example.com', 'owner');
   select bbm_set_member('manager@example.com', 'manager');
   ```

## 2. Vercel (page)
1. vercel.com > **Add New > Project** > GitHub se `BBM_office` import karein. Framework khud **Vite** aa jayega.
2. **Environment Variables** mein ye dalein (Supabase > Project Settings > API Keys se):
   - `VITE_SUPABASE_KEY` = **anon / publishable** key. `service_role` / secret key kabhi nahi.
   - `SUPABASE_SECRET_KEY` = **Secret key** (Sensitive mark karein). Ye sirf server par rehti hai, app ke **Users** page ke liye: owner wahin se login bana, badal aur hata sakta hai. Is naam ke aage `VITE_` kabhi na lagayein, warna key sab ko nazar aa jayegi.
3. **Deploy**. Project URL pehle se `.env.production` mein hai (doosra Supabase project ho to wahan badlein). Variables baad mein badlein to **Redeploy** karna parta hai.

Sara data mitana ho (demo ke baad): `https://bbm-office.vercel.app/#clear-all-data` Owner ke login se kholein. Yeh button app ke kisi menu mein nahi hai.

PC ka data online le jana ho: local app mein **Download backup**, phir online app mein Owner se **Import backup**.

## Yaad rakhein
- Supabase free project kuch din istemal na ho to ruk jata hai (dashboard se dobara chalta hai), aur free plan mein backup nahi hota. **Backup & account** page ke **Download backup** button se file lete rahein.
- Vercel ka free plan testing/zaati istemal ke liye hai; dukan par pakka chalane se pehle uski shartein dekh lein.
- Page khula ho aur internet jaye to entries device par rukti hain aur khud chali jati hain. App bina internet ke khul to jati hai, lekin data dekhne ke liye internet chahiye.
- Phone ya PC par app ki tarah lagane ke liye: **Backup & account** > **Install BBM**. iPhone par Safari > Share > **Add to Home Screen**.
- Har tabdeeli `bbm_history` table mein likhi jati hai (kis ne, kab, pehle kya tha).
- Sign aur stamp ki tasveer sirf usi device par rehti hai.

