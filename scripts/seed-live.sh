#!/usr/bin/env bash
# Generate guides on the live site through its own API (saved in the production database).
U=https://web-production-14e7b322.up.railway.app
for app in "$@"; do
  slug=$(curl -s -X POST $U/api/runs -H "Content-Type: application/json" -d "{\"input\":\"$app\"}" | sed -E 's/.*"slug":"([^"]+)".*/\1/')
  until curl -s $U/api/runs/$slug | grep -qE '"status":"(done|failed)"'; do sleep 5; done
  curl -s $U/api/runs/$slug | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);console.log([r.input,r.status,r.guide?.verdict.difficulty,r.writerModel,Math.round((r.stats?.ms||0)/1000)+'s','\$'+(r.stats?.usd??0),(r.verify?.confirmed??0)+'/'+(r.verify?.checked??0),r.error||''].join(' | '))})"
done
