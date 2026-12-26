#!/usr/bin/env bash
# Starts BBM on this PC. Safe to run again; data stays. Stop: docker compose stop
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -f .env ] && docker volume inspect "${BBM_NAME:-bbm}_data" >/dev/null 2>&1; then
  echo "Old BBM data exists on this PC but its .env is missing. Copy .env and local/logins from the old folder first."; exit 1
fi
[ -f .env ] || { umask 077; printf 'DB_PASSWORD=%s\nJWT_SECRET=%s\n' "$(openssl rand -hex 16)" "$(openssl rand -hex 32)" > .env; }
[ -f local/logins ] || cp local/logins.example local/logins
set -a; BBM_KEEP_PORT=${WEB_PORT:-}; . ./.env; . local/logins; [ -z "$BBM_KEEP_PORT" ] || WEB_PORT=$BBM_KEEP_PORT; set +a
URL=http://localhost:${WEB_PORT:-8080}

b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
token() { local h; h="$(printf '{"alg":"HS256","typ":"JWT"}' | b64).$(printf '{"role":"%s","exp":2082758400}' "$1" | b64)"; printf '%s.%s' "$h" "$(printf %s "$h" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64)"; }
printf "window.BBM_CONFIG = { url: location.origin, key: '%s' };\n" "$(token anon)" > local/config.local.js
chmod 644 local/config.local.js

# Without internet the last built page is used.
docker compose build -q web || { docker image inspect "${BBM_NAME:-bbm}-web" >/dev/null 2>&1 && echo "Could not build the newest page (internet?). Starting the last one."; }
docker compose up -d --no-build
ready=; for _ in $(seq 60); do curl -fs "$URL/auth/v1/health" >/dev/null 2>&1 && { ready=1; break; }; sleep 1; done
[ -n "$ready" ] || { echo "Login service did not start. See: docker compose logs auth"; exit 1; }
sql() { docker compose exec -T db psql -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
sql < supabase/schema.sql 2>&1 | grep -v NOTICE || true
sql -c "select 'public.bbm_save(jsonb)'::regprocedure" >/dev/null   # stops here if the tables were not made
sql -c "notify pgrst, 'reload schema'"
person() {
  [ -n "$(sql -Atv e="$1" <<< "select 1 from auth.users where lower(email) = lower(:'e')")" ] ||
    curl -fsS -o /dev/null -X POST "$URL/auth/v1/admin/users" -H "Authorization: Bearer $(token service_role)" -H 'Content-Type: application/json' \
      -d "{\"email\":\"$1\",\"password\":\"$2\",\"email_confirm\":true}"
  sql -Atv e="$1" -v r="$3" <<< "select public.bbm_set_member(:'e', :'r')"
}
person "$OWNER_EMAIL" "$OWNER_PASSWORD" owner
person "$MANAGER_EMAIL" "$MANAGER_PASSWORD" manager
echo; echo "BBM is running: $URL   (logins are in local/logins)"
