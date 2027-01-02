const fs = require("node:fs");
const assert = require("node:assert/strict");
require("./registration-db.cjs")(async (db, event, owner) => {
  // Simulate the broad table grants on older installations.
  await owner.query("grant all on portal_members,events,event_admins,rsvp_forms,rsvp_responses to anon,authenticated");
  await owner.query(fs.readFileSync("supabase/migrations/20270102_portal_access_limits.sql","utf8"));
  const hit = key => db.query("select public.consume_portal_request($1, 5) as retry", [key.repeat(64)])
    .then(result => result.rows[0].retry);
  const results = await Promise.all(Array.from({length:16},()=>hit("a")));
  assert.equal(results.filter(v=>v===0).length,5);
  assert.equal(results.filter(v=>v>0 && v<=60).length,11);
  assert.equal(await hit("b"),0);
  await db.query("update portal_api_limits set minute=minute-1");
  assert.equal(await hit("a"),0);
  for (const role of ["anon","authenticated"]) {
    const client=await owner.connect();
    try {
      await client.query("set role " + role);
      await assert.rejects(client.query("select public.consume_portal_request(repeat('a',64),10)"),{code:"42501"});
      for (const table of ["portal_members","event_admins","rsvp_forms","rsvp_responses","portal_api_limits"]) {
        await assert.rejects(client.query("select * from "+table+" limit 1"),{code:"42501"});
      }
      const read = () => client.query("select id from events where id=$1",[event]);
      assert.equal((await read()).rowCount,1);
      await db.query("update events set status='draft' where id=$1",[event]);
      assert.equal((await read()).rowCount,0);
      await db.query("update events set status='published' where id=$1",[event]);
    } finally { await client.query("reset role"); client.release(); }
  }
  console.log("PASS concurrent limit, reset, isolation, table permissions and public event reads");
}).catch(err=>{console.error(err);process.exitCode=1;});
