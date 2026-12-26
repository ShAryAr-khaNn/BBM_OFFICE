# BBM_office

Best Building Materials register.

Plain HTML/JS page (`public/`) + Supabase (login aur database). Koi build step nahi.

| File | Kaam |
|---|---|
| `public/index.html` | Saari screens aur hisaab |
| `public/sync.js` | Login, save, refresh, internet band ho to entry rokna |
| `public/config.js` | Sirf online ke liye: Supabase ka URL aur public key |
| `setup.bat`, `local/setup.ps1` | Client ke Windows PC par ek click setup |
| `docker-compose.yml`, `start.sh`, `local/` | Docker setup, aur Linux par chalane ka script |
| `public/fonts/`, `public/jspdf.js` | Fonts aur PDF library, internet ke baghair bhi chalti hain |
| `public/supabase.js` | Supabase library 2.45.4 |
| `supabase/schema.sql` | Tables aur Owner/Manager ke rules |
| `vercel.json` | Vercel settings |

## Client ke Windows PC par lagana
1. Repo clone karein (ya GitHub se **Code > Download ZIP** karke kholein). Folder aisi jagah rakhein jahan se hatana na pare, jaise `C:\BBM`.
2. **`setup.bat`** par double-click karein. Bas.

Ye khud Docker check karta hai (na ho to pooch kar install karta hai; us ke baad PC restart karke `setup.bat` dobara chalana hoga), naye random passwords banata hai, database aur logins tayar karta hai, desktop par **BBM** ka shortcut rakhta hai aur page khol deta hai.

- Logins: `local\logins` file, Notepad mein kholein. Ye file baad mein badalne se password nahi badalta.
- Roz chalana: desktop par **BBM**. Data aur passwords wahi rehte hain.
- Docker Desktop ki Settings > General mein "Start Docker Desktop when you sign in" on kar dein, to BBM PC ke sath khud chalu hoga.
- `.env` aur `local\logins` ki copy USB mein rakhein. `.env` kho jaye to purana data nahi khulta.
- Rozana page ke **Download backup** button se file lein. Data sirf isi PC par hai.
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
# Baad mein online karna ho to

## 1. Supabase
1. supabase.com par free project banayein (region: Mumbai ya Singapore).
2. **SQL Editor** mein `supabase/schema.sql` poori paste karke **Run**.
3. **Authentication > Users > Add user**: owner aur manager ka email/password, **Auto Confirm User** on.
4. **Authentication > Sign In / Providers** mein "Allow new users to sign up" band kar dein.
5. SQL Editor mein (apne emails ke sath):
   ```sql
   select bbm_set_member('owner@example.com', 'owner');
   select bbm_set_member('manager@example.com', 'manager');
   ```
6. **Project Settings > API** se Project URL aur **anon / publishable** key `public/config.js` mein likhein.
   `service_role` / secret key kabhi yahan na dalein.

## 2. Vercel
```bash
npx vercel --prod
```
Is folder mein chalayein. Ya GitHub par daal kar Vercel mein import karein: Framework **Other**, build command khali.

## Yaad rakhein
- Supabase free project kuch din istemal na ho to ruk jata hai (dashboard se dobara chalta hai), aur free plan mein backup nahi hota. Page ke **Download backup** button se file lete rahein.
- Vercel ka free plan testing/zaati istemal ke liye hai; dukan par pakka chalane se pehle uski shartein dekh lein.
- Page khula ho aur internet jaye to entries device par rukti hain aur khud chali jati hain. Page kholne ke liye internet chahiye.
- Har tabdeeli `bbm_history` table mein likhi jati hai (kis ne, kab, pehle kya tha).
- Sign aur stamp ki tasveer sirf usi device par rehti hai.
