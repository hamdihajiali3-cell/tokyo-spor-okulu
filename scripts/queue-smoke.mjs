// Manual, bounded live smoke test: only run with the club owner's approval.
const base='https://tokyosporokulu.com.tr';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const post=async(path,body)=>fetch(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
async function test(id){
 let ticket,queued=false,ws,started=Date.now();
 try{
  let d;
  do{
   if(Date.now()-started>175000)throw Error('Queue timeout');
   const r=await post('/api/live-token',{adult:true,consent:true,language:'tr',...(ticket?{ticket}:{})});
   d=await r.json();if(d.ticket)ticket=d.ticket;
   if(!r.ok)throw Error('HTTP '+r.status+' '+(d.error||''));
   if(d.queued){if(!ticket)throw Error('Missing queue ticket');if(!queued){queued=true;console.log('Visitor',id,'WAITING, position',d.position);}await sleep(4000+Math.random()*800);}
  }while(d.queued);
  if(!ticket||!d.token||!d.setup)throw Error('Invalid live token response');
  const url=new URL('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.'+d.version+'.GenerativeService.BidiGenerateContentConstrained');
  url.searchParams.set('access_token',d.token);
  const result=await new Promise((resolve,reject)=>{
   ws=new WebSocket(url);ws.binaryType='arraybuffer';let bytes=0,done=false;
   function finish(err){if(done)return;done=true;clearTimeout(timer);if(err)reject(Error(err));else resolve(bytes);}
   const timer=setTimeout(()=>finish('Voice timeout'),60000);
   ws.onopen=()=>ws.send(JSON.stringify({setup:d.setup}));
   ws.onmessage=e=>{try{const m=JSON.parse(typeof e.data==='string'?e.data:Buffer.from(e.data).toString());if(m.error){finish('Provider error');return;}if(m.setupComplete)ws.send(JSON.stringify({realtimeInput:{text:'Kısaca merhaba de.'}}));for(const p of m.serverContent?.modelTurn?.parts||[]){if(p.inlineData?.mimeType?.startsWith('audio/'))bytes+=Buffer.from(p.inlineData.data,'base64').length;}if(m.serverContent?.turnComplete)finish(bytes?null:'No audio');}catch{finish('Invalid response');}};
   ws.onclose=e=>finish('WebSocket '+e.code+' '+(e.reason||'').slice(0,180));
  });
  return {bytes:result,queued,seconds:((Date.now()-started)/1000).toFixed(2)};
 }finally{
  if(ws&&ws.readyState!==WebSocket.CLOSED){
   await new Promise(resolve=>{const timer=setTimeout(resolve,2000);ws.addEventListener('close',()=>{clearTimeout(timer);resolve();},{once:true});try{ws.close();}catch{clearTimeout(timer);resolve();}});
  }
  if(ticket){try{const r=await post('/api/live-release',{ticket});if(!r.ok)console.log('Visitor',id,'release HTTP',r.status);}catch{console.log('Visitor',id,'release deferred to lease expiry');}}
 }
}
const results=await Promise.allSettled(Array.from({length:10},(_,i)=>test(i+1)));
for(const [i,r] of results.entries())console.log('Visitor',i+1,r.status==='fulfilled'?'PASS | Audio: '+r.value.bytes+' | Queued: '+r.value.queued+' | '+r.value.seconds+'s':'FAIL | '+r.reason.message);
const count=results.filter(r=>r.status==='fulfilled').length;
console.log('FINAL SUCCESS:',count,'/ 10');
process.exitCode=count===10?0:1;
