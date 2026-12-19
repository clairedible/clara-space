import { createClient } from '@libsql/client';
import { strict as assert } from 'node:assert';
process.env.DATABASE_URL='file:/tmp/flow67-isolated.db';
process.env.DATABASE_AUTH_TOKEN='';
const client=createClient({url:process.env.DATABASE_URL});
await client.executeMultiple(`DROP TABLE IF EXISTS flow_items; DROP TABLE IF EXISTS flow_state; DROP TABLE IF EXISTS day_star; DROP TABLE IF EXISTS tasks; DROP TABLE IF EXISTS routines; DROP TABLE IF EXISTS tags;
CREATE TABLE flow_items(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,task_id INTEGER NOT NULL,sort_order INTEGER NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE flow_state(id INTEGER PRIMARY KEY,running INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE day_star(id INTEGER PRIMARY KEY,kind TEXT NOT NULL,ref_id INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE tasks(id INTEGER PRIMARY KEY,tag_id INTEGER,title TEXT,done INTEGER,parent_id INTEGER);
CREATE TABLE routines(id INTEGER PRIMARY KEY);
CREATE TABLE tags(id INTEGER PRIMARY KEY);
INSERT INTO tasks VALUES(101,NULL,'parent',0,NULL),(102,NULL,'child',0,101),(103,NULL,'next',0,NULL);
INSERT INTO routines VALUES(201); INSERT INTO tags VALUES(301);`);
const {flow}=await import('./packages/web/src/api/routes/flow');
const {star}=await import('./packages/web/src/api/routes/star');
const {createApp}=await import('./packages/web/src/api/__core/app');
const app=createApp({flow,star});
async function rpc(route:string,input?:unknown){
 const res=await app.request('/api/rpc/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input===undefined?{}:{json:input})});
 assert.equal(res.status,200,await res.clone().text());return (await res.json() as any).json;
}
async function seed(running=true){
 await client.executeMultiple(`DELETE FROM flow_items; DELETE FROM flow_state; DELETE FROM day_star; UPDATE tasks SET tag_id=NULL;
 INSERT INTO flow_items VALUES(1,'task',101,0,1),(2,'task',102,1,1),(3,'routine',201,2,1);
 INSERT INTO flow_state VALUES(1,${running?1:0},1); INSERT INTO day_star VALUES(1,'task',101,1);`);
}
const original=(await client.execute('SELECT id,title,done,parent_id FROM tasks')).rows;
await seed();await rpc('star/clear');assert.equal((await rpc('star/get')).refId,102);assert.deepEqual((await rpc('flow/list')).items.map((x:any)=>x.refId),[102,201]);
await rpc('flow/remove',{kind:'task',refId:102});assert.equal((await rpc('star/get')).refId,201);
await rpc('star/clear');assert.equal(await rpc('star/get'),null);assert.equal((await rpc('flow/list')).running,false);
await seed();await rpc('flow/remove',{kind:'routine',refId:201});assert.equal((await rpc('star/get')).refId,101);await rpc('flow/moveToTag',{refId:101,tagId:301});assert.equal((await rpc('star/get')).refId,102);assert.equal((await client.execute('SELECT tag_id FROM tasks WHERE id=101')).rows[0].tag_id,301);
await rpc('flow/moveToTag',{refId:102,tagId:301});assert.equal(await rpc('star/get'),null);assert.equal((await rpc('flow/list')).running,false);
await seed(false);await rpc('star/clear');assert.equal((await rpc('flow/list')).items.length,3);assert.equal(await rpc('star/get'),null);
await seed(false);await rpc('flow/remove',{kind:'task',refId:101});assert.equal(await rpc('star/get'),null);assert.equal((await rpc('flow/list')).items.length,2);
assert.deepEqual((await client.execute('SELECT id,title,done,parent_id FROM tasks')).rows,original);
console.log('PASS actual API handlers + isolated SQLite: star cross/head cross handoff, routine next/empty stop, non-head unchanged, tag handoff, paused semantics, task identity/status/hierarchy preserved');
client.close();
