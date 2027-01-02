const assert = require("node:assert/strict");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");

require("./registration-db.cjs")(async (db, _, owner) => {
  await owner.query(fs.readFileSync("supabase/migrations/20270102_event_insights.sql","utf8"));
  for (const role of ["anon", "authenticated"]) {
    const session = await owner.connect();
    try {
      await session.query("set role " + role);
      await assert.rejects(session.query("select event_insights('test',false)"), {code:"42501"});
      await assert.rejects(session.query("select * from event_insight_visits"), {code:"42501"});
      await assert.rejects(session.query("select record_event_visit('test',gen_random_uuid())"), {code:"42501"});
      await session.query("reset role");
    } finally { session.release(); }
  }
  const event = (await db.query("insert into events(title,slug,event_month,event_date_label,description,poster_url) values ('Insights','test','Jan','2','Fixture','/') returning id")).rows[0].id;
  const load = async (pub=true) => (await db.query("select event_insights('test',$1) as data",[pub])).rows[0].data;
  assert.equal(await load(), null);
  assert.equal((await load(false)).total,0);
  const fields = [{id:"track",label:"Track",type:"multiselect",options:["Code","Design"]},
    {id:"size",label:"Team size",type:"number"}, {id:"name",type:"text",label:"Private"}];
  const form = (await db.query("insert into rsvp_forms(event_id,title,fields,subdomain_slug,max_responses) values ($1,'Test',$2,'visit',30) returning id",[event,JSON.stringify(fields)])).rows[0].id;
  const visit = () => db.query("select record_event_visit('visit',$1)",[session]);
  const session = randomUUID();
  await visit();
  await db.query("insert into event_insight_settings(event_id,tracking_since) values($1,now())",[event]);
  await Promise.all([visit(),visit()]);
  await db.query(`insert into rsvp_responses(form_id,respondent_name,respondent_email,answers,submitted_at)
    select $1,'Private',i||'@example.invalid',$2,
    ((now() at time zone 'Asia/Kolkata')::date + case when i=1 then interval '-1 minute' else interval '0' end) at time zone 'Asia/Kolkata'
    from generate_series(1,6) i`,[form,{track:["Code","Code","Design","private"],name:"secret",size:"3"}]);
  const report = await load(false);
  assert.equal(report.total,6);
  assert.equal(report.capacity,30);
  assert.equal(report.today,5);
  assert.equal(report.yesterday,1);
  assert.deepEqual(report.daily.slice(-2),[1,5]);
  assert.equal(report.hours[0][0],5);
  assert.equal(report.hours[23][1],1);
  assert.equal(report.visits.views,1);
  assert.equal(report.charts.length,2);
  const chart = report.charts.find(x=>x.label==="Track");
  assert.deepEqual(chart.buckets,{Code:6,Design:6});
  assert.equal(report.charts.find(x=>x.label==="Team size").buckets["3"],6);
  assert.doesNotMatch(JSON.stringify(report),/private|secret|example.invalid/i);
  await db.query("update event_insight_settings set shared=true,charts=array[$2::text] where event_id=$1",[event,chart.key]);
  assert.equal((await load()).charts.length,1);
  assert.equal((await load()).visits,null);
  await db.query("update events set status='draft' where id=$1",[event]);
  assert.equal(await load(),null);
  await db.query("update events set status='archived' where id=$1",[event]);
  assert.equal((await load()).total,6);
  await db.query("update event_insight_settings set shared=false where event_id=$1",[event]);
  assert.equal(await load(),null);
  console.log("PASS opt-in sharing, RLS, visits, IST, custom charts, archive, draft and revocation");
}).catch(error => { console.error(error); process.exitCode = 1; });
