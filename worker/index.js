const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status)=>json({error:message},status);
async function digest(s){return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))}
async function auth(req,env){if(!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return false;const a=req.headers.get('Authorization')||'';if(!a.startsWith('Bearer ')||a.length>1024)return false;const x=await digest(a.slice(7)),y=await digest(env.ADMIN_TOKEN);let n=0;for(let i=0;i<x.length;i++)n|=x[i]^y[i];return n===0}
async function body(req){if(!req.headers.get('Content-Type')?.includes('application/json'))throw Error('JSON gerekli');const raw=await req.text();if(raw.length>4000)throw Error('İstek çok büyük');return JSON.parse(raw)}

// Short-lived, microphone-only grants; no conversation content is received here.
const LK_URL='wss://tokyo-live-private-test-s08dv7n9.livekit.cloud';
const bytes=new TextEncoder();
const b64=v=>btoa(String.fromCharCode(...v)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const enc=v=>b64(bytes.encode(JSON.stringify(v)));
async function signature(secret,value){const k=await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,bytes.encode(value)))}
async function voiceToken(req,env){
 const origin=req.headers.get('Origin');
 if(!['https://tokyosporokulu.com.tr','https://www.tokyosporokulu.com.tr'].includes(origin)||origin!==new URL(req.url).origin||req.headers.get('Sec-Fetch-Site')==='cross-site')return fail('Geçersiz kaynak',403);
 if(!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET||!env.RATE_SECRET||!env.DB)return fail('Sesli hizmet hazır değil',503);
 if(req.headers.get('Content-Type')!=='application/json')return fail('JSON gerekli',400);
 const raw=await req.text();if(raw.length>100||raw!=='{"consent":true}')return fail('Onay gerekli',400);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return fail('Bağlantı doğrulanamadı',403);
 const now=Math.floor(Date.now()/1000),day=Math.floor(now/86400),hour=Math.floor(now/3600);
 const tag=b64(await signature(env.RATE_SECRET,day+':'+ip));
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS lk_admission (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL)').run();
 await env.DB.prepare('DELETE FROM lk_admission WHERE expires < ?').bind(now).run();
 const quota=async(bucket,limit,expires)=>env.DB.prepare('INSERT INTO lk_admission(bucket,n,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 WHERE n<? RETURNING n').bind(bucket,expires,limit).first();
 if(!await quota('ip:'+hour+':'+tag,5,(hour+1)*3600))return fail('Lütfen daha sonra tekrar deneyin.',429);
 if(!await quota('day:'+day,100,(day+1)*86400))return fail('Günlük görüşme sınırı doldu.',429);
 const id=crypto.randomUUID(),room='tokyo-'+id;
 const payload={iss:env.LIVEKIT_API_KEY,sub:'visitor-'+id,nbf:now-5,exp:now+120,video:{roomJoin:true,room,canPublish:true,canPublishSources:['microphone'],canSubscribe:true,canPublishData:false},roomConfig:{maxParticipants:2,emptyTimeout:60,departureTimeout:10,agents:[{agentName:'assistant-237'}]}};
 const header=enc({alg:'HS256',typ:'JWT'})+'.'+enc(payload);
 return json({serverUrl:LK_URL,participantToken:header+'.'+b64(await signature(env.LIVEKIT_API_SECRET,header))});
}

export default {async fetch(req,env){const u=new URL(req.url),p=u.pathname,m=req.method;if(!p.startsWith('/api/'))return env.ASSETS.fetch(req);try{
if(m!=='GET'&&req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return fail('Geçersiz kaynak',403);
if(p==='/api/tokyo-live-token'&&m==='POST')return await voiceToken(req,env);
if(p==='/api/status'&&m==='GET')return json({registrations:false,live:false,tts:false,ai:false});
if(/^\/api\/(assistant|voice|live-token|live-release)$/.test(p))return fail('Bu hizmet kaldırıldı.',410);
if(p==='/api/gallery'&&m==='GET'){if(!env.DB)return json([]);return json((await env.DB.prepare('SELECT id,title,url,kind FROM gallery ORDER BY created_at DESC LIMIT 100').all()).results)}
if(p==='/api/registrations'&&m==='POST')return fail('Başvurular yalnızca WhatsApp üzerinden alınır.',410);
if(p.startsWith('/api/admin/')){if(!await auth(req,env))return fail('Yetkisiz',401);if(!env.DB)return fail('Veritabanı hazır değil',503);
if(p==='/api/admin/registrations'&&m==='GET')return json((await env.DB.prepare('SELECT id,name,phone,branch,status,created_at FROM registrations ORDER BY created_at DESC LIMIT 200').all()).results);
if(p==='/api/admin/gallery'&&m==='GET')return json((await env.DB.prepare('SELECT * FROM gallery ORDER BY created_at DESC LIMIT 200').all()).results);
if(p==='/api/admin/gallery'&&m==='POST'){const d=await body(req);if(typeof d.title!=='string'||!d.title.trim()||d.title.length>100||typeof d.url!=='string'||d.url.length>500||!['image','video'].includes(d.kind))return fail('Geçersiz galeri bilgisi',400);const url=new URL(d.url);if(url.protocol!=='https:'||url.username||url.password)return fail('HTTPS gerekli',400);await env.DB.prepare('INSERT INTO gallery (id,title,url,kind) VALUES (?,?,?,?)').bind(crypto.randomUUID(),d.title.trim(),url.href,d.kind).run();return json({ok:true},201)}
const match=p.match(/^\/api\/admin\/(registrations|gallery)\/([a-f0-9-]{36})$/);if(match){const [,table,id]=match;if(m==='DELETE'){await env.DB.prepare('DELETE FROM '+table+' WHERE id=?').bind(id).run();return json({ok:true})}if(table==='registrations'&&m==='PATCH'){const d=await body(req);if(!['new','contacted','closed'].includes(d.status))return fail('Geçersiz durum',400);await env.DB.prepare('UPDATE registrations SET status=? WHERE id=?').bind(d.status,id).run();return json({ok:true})}}}
return fail('Bulunamadı',404)}catch(e){return fail('İşlem tamamlanamadı',400)}}};
