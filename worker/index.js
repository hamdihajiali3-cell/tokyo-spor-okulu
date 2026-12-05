const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status)=>json({error:message},status);
async function digest(s){return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))}
async function auth(req,env){if(!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return false;const a=req.headers.get('Authorization')||'';if(!a.startsWith('Bearer ')||a.length>1024)return false;const x=await digest(a.slice(7)),y=await digest(env.ADMIN_TOKEN);let n=0;for(let i=0;i<x.length;i++)n|=x[i]^y[i];return n===0}
async function body(req){if(!req.headers.get('Content-Type')?.includes('application/json'))throw Error('JSON gerekli');const raw=await req.text();if(raw.length>4000)throw Error('İstek çok büyük');return JSON.parse(raw)}
export default {async fetch(req,env){const u=new URL(req.url),p=u.pathname,m=req.method;if(!p.startsWith('/api/'))return env.ASSETS.fetch(req);try{
if(m!=='GET'&&req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return fail('Geçersiz kaynak',403);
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
