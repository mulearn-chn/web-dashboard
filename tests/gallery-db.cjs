const assert = require("node:assert/strict");
const fs = require("node:fs");

require("./registration-db.cjs")(async (db, event, owner) => {
  const poster = async () => (await db.query("select poster_url from events where id=$1",[event])).rows[0].poster_url;
  const before = await poster();
  await owner.query(fs.readFileSync("supabase/migrations/20270102_event_gallery.sql","utf8"));
  const update = async photos => (await db.query(
    "update events set gallery_urls=$2 where id=$1 returning gallery_urls",[event,photos]
  )).rows[0].gallery_urls;
  assert.deepEqual((await db.query("select gallery_urls from events where id=$1",[event])).rows[0].gallery_urls,[]);
  assert.deepEqual(await update(["second","first"]),["second","first"]);
  await assert.rejects(update(Array(25).fill("limit")), {code:"23514"});
  await assert.rejects(update([null]), {code:"23514"});
  assert.deepEqual(await update([]),[]);
  assert.equal(await poster(),before);
  console.log("PASS existing event gallery default, ordered URLs, limits and original poster");
}).catch(err => {console.error(err); process.exitCode=1;});
