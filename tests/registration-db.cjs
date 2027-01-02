// Local-only integration suite. Uses an isolated, disposable PostgreSQL cluster.
// No environment connection string or Supabase project is used.
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { Pool } = require("pg");

async function run(check) {
  const bin = process.env.TEST_PG_BIN || "";
  fs.mkdirSync("build",{recursive:true});
  const root = fs.mkdtempSync(path.resolve("build/rsvp-"));
  const data = path.join(root, "data");
  const password = randomUUID();
  const passfile = path.join(root, "pw");
  const port = 54000 + Math.floor(Math.random() * 9000);
  const exec = (name, args) => execFileSync(path.join(bin, name), args,
    { windowsHide: true, stdio: ["ignore", "ignore", "inherit"] });
  fs.writeFileSync(passfile, password, { mode: 0o600 });
  try {
    exec("initdb", ["-D", data, "-U", "tester", "-A", "scram-sha-256", "--pwfile="+passfile,
      "-E", "UTF8", "--locale=C", "--no-sync"]);
  } finally {
    fs.unlinkSync(passfile);
  }
  exec("pg_ctl", ["-D", data, "-l", path.join(root, "server.log"), "-o", "-h 127.0.0.1 -p "+port, "-w", "start"]);
  const config = { host: "127.0.0.1", port, user: "tester", password, database: "postgres", max: 16 };
  const owner = new Pool(config);
  const db = new Pool({ ...config, options: "-c role=service_role" });
  try {
    const schema = fs.readFileSync("supabase/schema.sql","utf8");
    await owner.query(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as 'select null::uuid';
      create function auth.jwt() returns jsonb language sql as 'select null::jsonb';
    `);
    await owner.query(schema);
    assert.equal((await db.query("select current_user")).rows[0].current_user, "service_role");
    const event = (await db.query("insert into events(title,slug,event_month,event_date_label,description,poster_url) values ('Mock','mock','Dec','24/12','demo','/poster') returning id")).rows[0].id;
    async function form(slug, limit=null, linked=true) {
      return (await db.query("insert into rsvp_forms(title,subdomain_slug,event_id,fields,max_responses) values ($1,$1,$2,$3,$4) returning id",
        [slug,linked?event:null, JSON.stringify([{id:"member",label:"Your μID",type:"text"}]),limit])).rows[0].id;
    }
    const insert = (id, email, member="", token=null) => db.query(
      "insert into rsvp_responses(form_id,respondent_name,respondent_email,answers,submission_id) values ($1,'Fixture',$2,$3,$4)",
      [id,email,{member,email},token]).then(()=>"ok",e=>e.code);
    const legacy = await form("legacy");
    await db.query("insert into rsvp_responses(form_id,respondent_name,respondent_email,answers) select $1,'Fixture',' Old@Example.invalid ', $2 from generate_series(1,2)",[legacy,{member:"Test@mulearn"}]);
    const migration = fs.readFileSync("supabase/migrations/20261224_registration_reliability.sql","utf8");
    // Simulate a failure immediately before commit and verify atomic recovery.
    const session = await owner.connect();
    try {
      await assert.rejects(session.query(migration.replace("commit;", "select 1/0; commit;")), {code:"22012"});
      await session.query("rollback");
      assert.equal((await session.query("select * from rsvp_responses limit 1")).fields.length,6);
      await session.query(migration);
      for (const role of ["anon", "authenticated"]) {
        await session.query("set role " + role);
        await assert.rejects(session.query("select * from rsvp_responses"), {code:"42501"});
        await assert.rejects(session.query("select public.rsvp_muid('[]', '{}')"),{code:"42501"});
        await assert.rejects(session.query("insert into rsvp_responses(form_id,respondent_name,respondent_email) values ($1,'Test','')",[legacy]));
        await session.query("reset role");
      }
    } finally {
      session.release();
    }
    console.log("PASS migration failure rollback, service role and RLS isolation");
    assert.equal(await insert(legacy,"old@example.invalid"),"PR004");
    assert.equal(await insert(legacy,"other@example.invalid"," TEST@mulearn "),"PR004");
    assert.equal((await db.query("select count(*)::int n from rsvp_responses")).rows[0].n,2);
    const linked = await form("event");
    // The previous API omits submission_id and the normalized columns.
    const oldInsert = "insert into rsvp_responses(form_id,respondent_name,respondent_email,answers) values ($1,'Test','earlier@example.invalid','{}')";
    await db.query(oldInsert,[linked]);
    await assert.rejects(db.query(oldInsert,[linked]),{code:"PR004"});
    const race = async (submit, expected, accepted) => {
      const codes = await Promise.all(Array.from({length:12},(_,i)=>submit(i)));
      assert.equal(codes.filter(x=>x==="ok").length,accepted,JSON.stringify(codes));
      assert.equal(codes.filter(x=>x===expected).length,12-accepted);
    };
    await race(i=>insert(linked,i%2?"OLD@example.invalid":" old@example.invalid "),"PR004",1);
    await race(i=>insert(linked,"",i%2?"test@mulearn":" TEST@mulearn "),"PR004",1);
    const limited = await form("limited",3);
    await race(i=>insert(limited,i+"@example.invalid"),"PR005",3);
    await db.query("update rsvp_forms set is_open=false where id=$1",[linked]);
    assert.equal(await insert(linked,""),"PR003");
    await db.query("update rsvp_forms set is_open=true where id=$1",[linked]);
    assert.equal(await insert(linked,""),"ok");
    const survey = await form("survey",null,false);
    const token = randomUUID();
    await race(()=>insert(survey,"test@example.invalid","same",token),"PR001",1);
    assert.equal(await insert(survey,"new@example.invalid","same",token),"PR002");
    assert.equal(await insert(survey,"test@example.invalid","same"),"ok");
    assert.equal(await insert(survey,"test@example.invalid","same"),"ok");
    console.log("PASS historical duplicates, normalized email and muID, 12-way races, capacity, close/reopen, retry and standalone forms");
    if (check) await check(db, event, owner);
  } finally {
    await Promise.all([owner.end(), db.end()]);
    exec("pg_ctl",["-D",data,"-m","fast","-w","stop"]);
    fs.rmSync(root,{recursive:true,force:true});
  }
}
module.exports = run;
if (require.main === module) run().catch(e=>{console.error(e.message);process.exitCode=1});
