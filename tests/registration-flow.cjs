// Run after next build. The only Supabase endpoint is a loopback PostgREST
// test double. The actual Next handlers and database trigger run unchanged.
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const run = require("./registration-db.cjs");
const listen = server => new Promise(resolve =>
  server.listen(0, "127.0.0.1", () => resolve("http://127.0.0.1:" + server.address().port)));

run(async (db, event) => {
  const fields = [
    ["email","Email"], ["multiselect","Required",["Code","Design"]],
    ["multiselect","Optional",["Extra","None"],false],
    ["checkbox","Consent"], ["checkbox","Tracks",["Workshop","Talk"]],
    ["text","Name"], ["radio","Mode",["Remote","Local"]],
    ["select","Day",["Monday","Tuesday"]]
  ].map(([type,label,options,required=true]) => ({id:label,type,label,options,required}));
  const form = (await db.query("insert into rsvp_forms(title,event_id,subdomain_slug,fields,max_responses) values ('Mock',$1,'signup',$2,2) returning *",
    [event, JSON.stringify(fields)])).rows[0];
  const getRows = async () => (await db.query("select answers from rsvp_responses where form_id=$1",[form.id])).rows;
  let track = false;
  let visits = 0;
  let formsUnavailable = false;
  let insertFailure = false;
  const rest = http.createServer(async (req,res) => {
    const table = new URL(req.url,"http://localhost").pathname.split("/").pop();
    res.setHeader("Content-Type","application/json");
    try {
      if (table === "rsvp_responses" && req.method === "POST") {
        if (insertFailure) {
          res.writeHead(409).end(JSON.stringify({code:"23505",message:"Unrelated unique constraint"}));
          return;
        }
        let payload = "";
        for await (const chunk of req) payload += chunk;
        const row = JSON.parse(payload);
        await db.query("insert into rsvp_responses(form_id,submission_id,respondent_email,respondent_name,answers) values ($1,$2,$3,$4,$5)",
          [row.form_id,row.submission_id,row.respondent_email,row.respondent_name,row.answers]);
        res.writeHead(201).end();
        return;
      }
      if (table === "event_insight_settings") return res.end(JSON.stringify(track ? [{tracking_since:new Date().toISOString()}] : []));
      if (table === "record_event_visit") {
        visits++;
        // A telemetry outage must never break the form.
        return res.writeHead(503).end('{"message":"Unavailable"}');
      }
      const count = (await getRows()).length;
      if (table === "rsvp_responses") {
        res.setHeader("Content-Range","*/"+count);
        return res.end();
      }
      if (table === "rsvp_forms") {
        if (formsUnavailable) {
          res.writeHead(400).end(JSON.stringify({code:"PGRST200",message:"Relationship unavailable"}));
          return;
        }
        const current = (await db.query("select * from rsvp_forms where id=$1",[form.id])).rows[0];
        return res.end(JSON.stringify([{...current,rsvp_responses:[{count}]}]));
      }
      if (table === "events") return res.end(JSON.stringify([{id:event,title:"Local",status:"published"}]));
      res.writeHead(404).end();
    } catch (error) {
      res.writeHead(409).end(JSON.stringify({code:error.code,message:"Local DB rejection"}));
    }
  });
  process.env.NODE_ENV="production";
  process.env.NEXT_PUBLIC_SUPABASE_URL=await listen(rest);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY="local-fixture";
  process.env.SUPABASE_SERVICE_ROLE_KEY="local-fixture";
  const localFetch = global.fetch;
  global.fetch = (input, init) => {
    const target = new URL(input.url || input);
    if (target.hostname !== "127.0.0.1") throw new Error("External request blocked");
    return localFetch(input, { ...init, redirect: "error" });
  };
  const app = require("next")({dev:false});
  await app.prepare();
  const server=http.createServer(app.getRequestHandler());
  const url=await listen(server);
  const browser=await chromium.launch({channel:"msedge",headless:true});
  try {
    async function availability(open) {
      const response=await fetch(url+"/api/public/events");
      assert.equal(response.headers.get("cache-control"),"no-store");
      const json=await response.json();
      assert.equal(json.events[0].registration_open,open);
      assert.equal(json.events[0].id,event);
      assert.equal(json.events[0].registration_url,formsUnavailable ? null : "/f/signup");
    }
    const toggle=open=>db.query("update rsvp_forms set is_open=$1 where id=$2",[open,form.id]);
    await availability(true);
    formsUnavailable=true;
    await availability(false);
    formsUnavailable=false;
    await toggle(false);
    await availability(false);
    await toggle(true);
    await availability(true);
    for(const width of [1440,390]) {
      const page=await browser.newPage({viewport:{width,height:900}});
      page.setDefaultTimeout(8000);
      track = width === 390;
      let attempts=0;
      await page.route("**/*",async route=>{
        const req=route.request();
        if(!req.url().startsWith(url+"/"))return route.abort();
        if(req.url().endsWith("/visit"))return route.continue();
        if(req.method()==="POST"){
          attempts++;
          if(attempts===1){
            // Lose a successful response, then retry with the same request ID.
            const saved=await route.fetch();
            assert.equal(saved.status(),201);
            return route.abort();
          }
        }
        return route.continue();
      });
      await page.goto(url+"/f/signup");
      const submit=page.locator("button[type=submit]");
      await submit.waitFor();
      await page.waitForTimeout(700);
      assert.equal(visits,track ? 1 : 0);
      await page.locator("#input-Email").fill(width+"@example.invalid");
      await page.locator("#input-Name").fill("Fixture");
      await page.locator('#field-Consent input').check();
      await page.locator('input[value=Workshop]').check();
      await page.locator('input[value=Remote]').check();
      await page.locator("select").selectOption("Monday");
      await submit.click();
      await page.getByText("Choose at least one option.").first().waitFor();
      assert.equal(attempts,0);
      await page.locator('input[value=Code]').check();
      await page.locator('input[value=Design]').check();
      if(width===1440)await page.locator('input[value=Extra]').check();
      await submit.click();
      await page.locator("form [role=alert]").waitFor();
      assert.match(await page.locator("form [role=alert]").innerText(),/connection/);
      assert.equal(await page.locator("#input-Name").inputValue(),"Fixture");
      await page.getByRole("button",{name:"Try again"}).click();
      await page.getByText("Response recorded",{exact:true}).waitFor();
      const rows=await getRows();
      assert.equal(rows.length,width===1440?1:2);
      const answer=rows.find(r=>r.answers.Email===width+"@example.invalid").answers;
      assert.deepEqual(answer.Required,["Code","Design"]);
      assert.deepEqual(answer.Optional,width===1440?["Extra"]:undefined);
      assert.deepEqual(answer.Tracks,["Workshop"]);
      assert.equal(answer.Consent,"Yes");
      assert.equal(answer.Day,"Monday");
      assert.equal(answer.Mode,"Remote");
      assert.equal(attempts,2);
      const send=async answers=>fetch(url+"/api/public/forms/signup",{method:"POST",body:JSON.stringify({answers})});
      insertFailure=true;
      assert.equal((await send(answer)).status,503);
      insertFailure=false;
      const duplicate=await send({...answer,Email:answer.Email.toUpperCase()});
      assert.equal(duplicate.status,409);
      assert.match((await duplicate.json()).error,/Already registered/);
      assert.equal((await send({...answer,Required:["Unknown"]})).status,400);
      await toggle(false);
      assert.equal((await send(answer)).status,403);
      await toggle(true);
      await page.close();
      console.log("PASS",width,"multiselect, checkbox, radio, select, lost response, retry, duplicate and closure");
    }
    await availability(false);
    console.log("PASS no-store feed, close/reopen and full");
  } finally {
    await browser.close();
    server.close();
    rest.close();
    await app.close();
  }
}).then(()=>process.exit(0)).catch(error=>{console.error(error.message);process.exit(1)});
