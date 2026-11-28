#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(git remote get-url origin)" == *"hamdihajiali3-cell/tokyo-spor-okulu"* ]] || { echo "Yanlış depo. İşlem durduruldu."; exit 1; }
command -v node >/dev/null || { echo "Node.js gerekli."; exit 1; }
command -v npm >/dev/null || { echo "npm gerekli."; exit 1; }
echo "Yalnızca tokyo-spor-okulu Worker ve tokyo-spor-okulu-db veritabanı kullanılacaktır."
echo "Kulüp onayını, Google hesabının ücretsiz API katmanını ve veri işleme koşullarını doğrulayın."
read -r -p "Onaylıysa EVET yazın (aksi halde işlem başlamaz): " approval
[[ "$approval" == EVET ]] || exit 1
npm install --no-audit --no-fund
npm run check
node --check assets/js/microphone.js
npm run build
if ! npx wrangler whoami; then npx wrangler login; fi
echo "Cloudflare hesabınızın doğru olduğunu kontrol edin."
read -r -p "Doğru hesap ise EVET yazın: " account
[[ "$account" == EVET ]] || exit 1
db_lookup() {
  npx wrangler d1 list --json | node -e 'let s="";process.stdin.on("data",x=>s+=x);process.stdin.on("end",()=>{const a=JSON.parse(s);const d=a.find(x=>x.name==="tokyo-spor-okulu-db");if(d)process.stdout.write(d.uuid||d.id||"");});'
}
db_id="$(db_lookup)"
if [[ -z "$db_id" ]]; then
  npx wrangler d1 create tokyo-spor-okulu-db
  db_id="$(db_lookup)"
fi
[[ "$db_id" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]] || { echo "Tokyo D1 UUID bulunamadı."; exit 1; }
DB_ID="$db_id" node --input-type=module -e 'import fs from "node:fs";let c=fs.readFileSync("wrangler.toml","utf8");if(!c.includes("REPLACE_WITH_D1_DATABASE_ID")||!c.includes("name = \"tokyo-spor-okulu\""))throw Error("Beklenmeyen yapılandırma");fs.writeFileSync("wrangler.local.toml",c.replace("REPLACE_WITH_D1_DATABASE_ID",process.env.DB_ID),{mode:0o600});'
npx wrangler d1 migrations apply tokyo-spor-okulu-db --remote --config wrangler.local.toml
# Deploy once with live voice disabled, so a missing secret never opens a public voice endpoint.
npx wrangler deploy --config wrangler.local.toml
echo "Gemini anahtarını yalnızca Wrangler istemine girin; sohbete veya GitHub'a yazmayın."
npx wrangler secret put GEMINI_API_KEY --config wrangler.local.toml
secrets="$(npx wrangler secret list --config wrangler.local.toml)"
if ! grep -q '"RATE_SECRET"' <<<"$secrets"; then
  node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))' | npx wrangler secret put RATE_SECRET --config wrangler.local.toml
fi
if ! grep -q '"ADMIN_TOKEN"' <<<"$secrets"; then
  echo "İsterseniz galeri yönetimi için 32+ karakter ayrı güçlü yönetici anahtarı girin."
  read -r -p "Yönetim anahtarı ayarlansın mı? EVET/HAYIR: " admin
  if [[ "$admin" == EVET ]]; then npx wrangler secret put ADMIN_TOKEN --config wrangler.local.toml; fi
fi
node --input-type=module -e 'import fs from "node:fs";const p="wrangler.local.toml";fs.writeFileSync(p,fs.readFileSync(p,"utf8").replace("LIVE_ENABLED = \"false\"","LIVE_ENABLED = \"true\"").replace("GEMINI_FREE_TIER_CONFIRMED = \"false\"","GEMINI_FREE_TIER_CONFIRMED = \"true\""));'
npx wrangler deploy --config wrangler.local.toml
echo "Wrangler tarafından gösterilen URL'deki /api/status adresinde live:true değerini kontrol edin."
echo "Ardından gerçek telefonda Türkçe Charon konuşmasını, izinleri ve kapanışı test edin."
