// D1 serializes writes; reservation and capacity check happen in ONE SQL update.
export const WAIT_MS=180000, LEASE_MS=240000, MAX_WAITING=200;
export function concurrentLimit(value){
 const s=String(value??'');return /^[1-5]$/.test(s)?Number(s):5;
}
export function validTicket(id){return typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);}
export async function enqueue(db,id,now){
 await db.prepare('DELETE FROM live_queue WHERE expires<=?').bind(now).run();
 return db.prepare("INSERT INTO live_queue(id,state,expires) SELECT ?,'waiting',? WHERE (SELECT COUNT(*) FROM live_queue WHERE state='waiting' AND expires>?)<? RETURNING id").bind(id,now+WAIT_MS,now,MAX_WAITING).first();
}
export async function reserve(db,id,now,max){
 const admitted=await db.prepare("UPDATE live_queue SET state='active',expires=? WHERE id=? AND state='waiting' AND expires>? AND (SELECT COUNT(*) FROM live_queue WHERE state='active' AND expires>?)<? AND NOT EXISTS(SELECT 1 FROM live_queue q WHERE q.state='waiting' AND q.expires>? AND q.rowid<live_queue.rowid) RETURNING id").bind(now+LEASE_MS,id,now,now,max,now).first();
 if(admitted)return {state:'active'};
 const row=await db.prepare("SELECT state,(SELECT COUNT(*) FROM live_queue q WHERE q.state='waiting' AND q.expires>? AND q.rowid<live_queue.rowid)+1 AS position FROM live_queue WHERE id=? AND expires>?").bind(now,id,now).first();
 if(!row)return {state:'expired'};
 return row.state==='waiting'?{state:'waiting',position:Number(row.position)}:{state:'used'};
}
export async function release(db,id){await db.prepare('DELETE FROM live_queue WHERE id=?').bind(id).run();}
