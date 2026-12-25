#!/bin/bash
# Deploy sussbury-watch through the Cloudflare API, with no public surface.
#
#   CLOUDFLARE_API_TOKEN   a token with Account > Workers Scripts > Edit
#   ACCOUNT_ID             the Cloudflare account id
#   SUPABASE_URL           https://<ref>.supabase.co
#   SUPABASE_SERVICE_ROLE_KEY
#
# The token is read from the environment and never written to disk.
set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?missing CLOUDFLARE_API_TOKEN}"
: "${ACCOUNT_ID:?missing ACCOUNT_ID}"
: "${SUPABASE_URL:?missing SUPABASE_URL}"
: "${SUPABASE_SERVICE_ROLE_KEY:?missing SUPABASE_SERVICE_ROLE_KEY}"

NAME=sussbury-watch
API="https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/scripts"
HERE="$(cd "$(dirname "$0")" && pwd)"
AUTH="Authorization: Bearer $CLOUDFLARE_API_TOKEN"

echo "== upload"
curl -sS -X PUT "$API/$NAME" -H "$AUTH" \
  -F 'metadata={"main_module":"worker.js","compatibility_date":"2026-12-15","observability":{"enabled":true}};type=application/json' \
  -F "worker.js=@$HERE/sussbury-watch.js;type=application/javascript+module"

echo "== secrets"
put_secret() {
  local payload
  payload=$(python3 -c 'import json,sys;print(json.dumps({"name":sys.argv[1],"text":sys.argv[2],"type":"secret_text"}))' "$1" "$2")
  curl -sS -X PUT "$API/$NAME/secrets" -H "$AUTH" -H 'Content-Type: application/json' -d "$payload"
  echo
}
put_secret SUPABASE_URL "$SUPABASE_URL"
put_secret SUPABASE_SERVICE_ROLE_KEY "$SUPABASE_SERVICE_ROLE_KEY"

echo "== cron"
curl -sS -X PUT "$API/$NAME/schedules" -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"schedules":[{"cron":"*/5 * * * *"}]}'
echo

echo "== no public subdomain"
curl -sS -X PUT "$API/$NAME/subdomain" -H "$AUTH" -H 'Content-Type: application/json' -d '{"enabled":false}'
echo
