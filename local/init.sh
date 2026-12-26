#!/bin/sh
# Runs once, on an empty database: the roles Supabase normally has.
set -e
psql -v ON_ERROR_STOP=1 -v pw="$POSTGRES_PASSWORD" -U postgres <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit password :'pw'; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login superuser password :'pw'; alter role supabase_auth_admin set search_path = auth;
create schema auth authorization supabase_auth_admin;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
SQL
