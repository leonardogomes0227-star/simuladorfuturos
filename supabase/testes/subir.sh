#!/bin/bash
# Sobe Postgres, login e API do Supabase, a função em Deno e uma "Meta" e uma IA de mentira. Só para teste.
# Precisa de Docker, Postgres 16 e Node, como root. Depois: source $SAIDA/chaves.sh && node e2e.mjs && node tela.cjs
AQUI=$(cd "$(dirname "$0")" && pwd); SAIDA=${SAIDA:-/tmp/recupera-teste}; mkdir -p $SAIDA; cd $AQUI
PG=/usr/lib/postgresql/16/bin; SEG=segredo-de-teste-com-mais-de-32-caracteres-ok
jwt(){ node -e "const c=require('crypto'),b=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const h=b({alg:'HS256',typ:'JWT'})+'.'+b({role:'$1',iss:'supabase',exp:2e9});console.log(h+'.'+c.createHmac('sha256','$SEG').update(h).digest('base64url'))"; }
export ANON=$(jwt anon) SERV=$(jwt service_role)
echo "export ANON=$ANON SERV=$SERV" > $SAIDA/chaves.sh
D=/tmp/pg-recupera; rm -rf $D; install -d -o postgres $D; su postgres -c "$PG/initdb -D $D -A trust >/dev/null; $PG/pg_ctl -D $D -o '-p 5433 -k /tmp' -l $D/log -w start" >/dev/null
P="psql -qX -h 127.0.0.1 -p 5433 -U postgres"; $P -f base.sql
docker rm -f rauth rrest >/dev/null 2>&1
docker run -d --name rauth --network host -e GOTRUE_DB_DRIVER=postgres -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:x@127.0.0.1:5433/postgres?sslmode=disable" -e DATABASE_URL="postgres://supabase_auth_admin:x@127.0.0.1:5433/postgres?sslmode=disable" -e GOTRUE_API_HOST=127.0.0.1 -e PORT=9999 -e API_EXTERNAL_URL=http://localhost:5000/auth/v1 -e GOTRUE_SITE_URL=http://localhost:5000/ -e GOTRUE_JWT_SECRET=$SEG -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_DISABLE_SIGNUP=true -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true ghcr.io/supabase/gotrue:v2.180.0 >/dev/null
for i in $(seq 25); do curl -sf 127.0.0.1:9999/health >/dev/null && break; sleep 1; done
$P -f uid.sql; $P -v ON_ERROR_STOP=1 -f $AQUI/../migrations/20261231000000_recupera.sql && echo migracao ok
docker run -d --name rrest --network host -e PGRST_DB_URI="postgres://authenticator:x@127.0.0.1:5433/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$SEG postgrest/postgrest >/dev/null
nohup node portal.mjs >$SAIDA/portal.log 2>&1 & echo $! > $SAIDA/pids
(cd $AQUI/../functions/recupera; NO_PROXY=localhost,127.0.0.1 SUPABASE_URL=http://localhost:5000 SUPABASE_SERVICE_ROLE_KEY=$SERV META_VERIFICACAO=verif META_APP_SECRET=appsec SEGREDO_RELOGIO=relog META_HOST_TESTE=http://localhost:5001 ANTHROPIC_API_KEY=${IA:-sk-teste} IA_HOST_TESTE=http://localhost:5001 TZ=UTC nohup npx --yes deno run --allow-net --allow-env --allow-read --allow-sys index.ts >$SAIDA/deno.log 2>&1 & echo $! >> $SAIDA/pids)
for i in $(seq 20); do curl -sf -o /dev/null "localhost:5000/functions/v1/recupera/meta?hub.mode=subscribe&hub.verify_token=verif&hub.challenge=9" && break; sleep 1; done
curl -s "localhost:5000/functions/v1/recupera/meta?hub.mode=subscribe&hub.verify_token=verif&hub.challenge=9"; echo " funcao"; curl -s -o /dev/null -w "%{http_code} rest\n" localhost:5000/rest/v1/lojas -H "apikey: $ANON"
