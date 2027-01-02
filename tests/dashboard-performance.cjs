// Run against a production build with playwright-core available like registration-flow.cjs.
// All authentication and database requests use a disposable loopback fixture.
const http = require("node:http");
const assert = require("node:assert/strict");
const { setTimeout: wait } = require("node:timers/promises");
const { chromium } = require("playwright-core");
const listen = server => new Promise(resolve =>
  server.listen(0, "127.0.0.1", () => resolve("http://127.0.0.1:" + server.address().port)));

async function check() {
  const member = { id: "mock", user_id: "u", role: "admin", email: "test@example.invalid", full_name: "Local Admin" };
  const form = { id: "f", event_id: "event", title: "Test form", is_open: true, fields: [], subdomain_slug: "local", created_at: new Date().toISOString() };
  const report = {
    eventId: "event", title: "Odyssey • Campus Challenge", slug: "campus", day: "2027-01-02",
    date: "2027-01-15", asOf: "2027-01-02T12:00:00Z", total: 60, today: 15,
    yesterday: 10, week: 35, capacity: 80,
    daily: [0,0,5,0,10,0,5,5,0,0,5,5,10,15],
    hours: Array.from({length:24}, (_,i) => [i===10?15:0,i===12?10:0,i===10?25:i===12?20:i===20?15:0]),
    visits: null,
    settings: {shared:false, tracking:false, traffic:false, timing:false, charts:[]},
    charts: [
      {key:"track", title:"Internal", label:"Tracks", buckets:{Code:45, Design:15}},
      {key:"small", title:"Internal", label:"Small group", buckets:{Small:1, Other:59}},
      {key:"private", title:"Internal", label:"Restricted", buckets:{Special:35}},
    ],
  };
  const event = { id: "event", title: "Test event", slug: "campus", status: "published",
    tag: "Test", poster_url: "/original-poster.png", event_sort_date: "2027-01-15", description:"Fixture", gallery_urls:[] };
  const imageUrl = n => "https://res.cloudinary.com/fixture/image/upload/v1/mulearn-chn/gallery/event/" + n + ".webp";
  let uploads = 0;
  const calls = [];
  let measureFeed = false;
  let feedReads = 0;
  let parallel = false;
  let fail = false;
  let authValid = true;
  let confirmed = true;
  let invitedOnly = false;
  let invitedEvent = "other";
  let inviteEmail = member.email;
  const rest = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const table = url.pathname.split("/").pop();
    calls.push(req.method + " " + table);
    res.setHeader("Content-Type", "application/json");
    const send = value => res.end(JSON.stringify(value));
    if (measureFeed) {
      if (++feedReads === 2) parallel = true;
      res.once("finish", () => { feedReads--; });
    }
    await wait(150);
    if (table === "user") {
      if (!authValid) return res.writeHead(401).end('{"message":"Invalid session"}');
      return send({ id: "u", email: member.email, email_confirmed_at: confirmed ? "2026-01-01T00:00:00Z" : null });
    }
    if (req.headers.prefer?.includes("count=exact")) res.setHeader("Content-Range", "0-0/1");
    if (req.method === "HEAD") return res.end();
    if (table === "portal_members") return send(invitedOnly ? [] : [member]);
    if (table === "event_admins" && url.searchParams.has("email")) {
      return send([{ email: inviteEmail, event_id: invitedEvent, full_name: "Fixture" }]);
    }
    if (table === "events" && url.searchParams.has("slug")) {
      assert.equal(url.searchParams.get("slug"),"eq.campus");
      assert.equal(url.searchParams.get("status"),"in.(published,archived)");
      return send(event.status === "draft" ? [] : [event]);
    }
    if (table === "events" && url.searchParams.has("id")) {
      if (req.method === "PATCH") {
        let body = "";
        for await (const chunk of req) body += chunk;
        Object.assign(event,JSON.parse(body));
        return send(event);
      }
      return send([event]);
    }
    if (table === "event_insights") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const params = JSON.parse(body);
      assert.equal(params.p_slug, "campus");
      return send(params.p_public && !report.settings.shared ? null : report);
    }
    if (table === "event_insight_settings") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const next = JSON.parse(body);
      report.settings = { ...next, tracking: Boolean(next.tracking_since) };
      if (next.tracking_since) report.visits = {
        since: next.tracking_since, views: 170, sessions: 105, today: 20, week: 100, registrations: 60,
      };
      return res.writeHead(201).end();
    }
    if (table === "rsvp_forms") {
      if (url.searchParams.get("select")?.includes("export_token")) return send([{...form,export_token:"fixture"}]);
      if (invitedOnly && url.searchParams.has("id")) {
        assert.equal(url.searchParams.get("event_id"), "in.(" + invitedEvent + ")");
        if (invitedEvent !== form.event_id) return send([]);
      }
      if (req.method === "PATCH") {
        await wait(500);
        if (fail) return res.writeHead(400).end('{"message":"Simulated failure"}');
        let body = "";
        for await (const chunk of req) body += chunk;
        form.is_open = JSON.parse(body).is_open;
        return send([form]);
      }
      if (url.searchParams.get("select") === "*") return send([form]);
      assert.match(url.searchParams.get("select"), /rsvp_responses\(count\)/);
      return send([{ ...form, rsvp_responses: [{ count: 1234 }] }]);
    }
    return send([]);
  });
  process.env.NODE_ENV = "production";
  process.env.NEXT_PUBLIC_SUPABASE_URL = await listen(rest);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture";
  process.env.CLOUDINARY_CLOUD_NAME = "fixture";
  process.env.CLOUDINARY_API_KEY = "fixture";
  process.env.CLOUDINARY_API_SECRET = "fixture";
  const localFetch = global.fetch;
  global.fetch = async (input, init) => {
    if (String(input.url || input) === "https://api.cloudinary.com/v1_1/fixture/image/upload") {
      assert.equal(init.body.get("folder"),"mulearn-chn/gallery/event");
      assert.equal(init.body.get("file").type,"image/webp");
      uploads++;
      return uploads === 2 ? Response.json({error:{message:"Retry"}},{status:503}) :
        Response.json({secure_url:imageUrl(uploads),public_id:String(uploads)});
    }
    if (new URL(input.url || input).hostname !== "127.0.0.1") throw new Error("External request blocked");
    return localFetch(input, { ...init, redirect: "error" });
  };
  const app = require("next")({ dev: false });
  await app.prepare();
  const server = http.createServer(app.getRequestHandler());
  const url = await listen(server);
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    await page.route("**/*", route => route.request().url().startsWith(url + "/") ? route.continue() : route.abort());
    const session = { access_token: "fixture", refresh_token: "fixture", expires_at: Date.now()/1000 + 3600, user: { id: "u" } };
    await page.context().addCookies([{ name: "sb-127-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"), url }]);
    await page.goto(url + "/dashboard/forms");
    const button = name => page.getByRole("button", { name, exact: true });
    await button("Close form").waitFor();
    assert.match(await page.locator("body").innerText(), /1234/);
    assert.equal(calls.filter(c => c === "GET user").length, 1);
    assert.ok(!calls.includes("GET rsvp_responses"));
    await page.waitForLoadState("networkidle");
    const start = Date.now();
    await button("Close form").evaluate(el => { el.click(); el.click(); });
    await button("Updating…").waitFor();
    assert.ok(await button("Updating…").isDisabled());
    const feedback = Date.now() - start;
    await button("Reopen form").waitFor();
    console.log("Pending feedback", feedback, "ms, confirmed in", Date.now() - start, "ms");
    assert.equal(calls.filter(c => c === "PATCH rsvp_forms").length, 1);
    await page.setViewportSize({ width: 390, height: 844 });
    fail = true;
    await button("Reopen form").click();
    await page.getByText(/Could not confirm registration status/).waitFor();
    assert.ok(await button("Reopen form").isEnabled());
    await button("Dismiss").click();
    fail = false;
    await button("Reopen form").click();
    await button("Close form").waitFor();
    assert.equal(form.is_open, true);
    await page.setViewportSize({ width: 1440, height: 900 });
    calls.length = 0;
    await page.goto(url + "/dashboard");
    await page.getByText("Events published", { exact: true }).first().waitFor();
    console.log("Overview requests", calls);
    assert.equal(calls.length, 8);
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "Forms", exact: true }).first().click();
    await page.getByText("Loading dashboard…", { exact: true }).waitFor();
    await button("Close form").waitFor();
    console.log("Sidebar navigation showed loading feedback");
    calls.length = 0;
    measureFeed = true;
    const feed = await fetch(url + "/api/public/events");
    assert.equal(feed.status, 200);
    assert.deepEqual(calls.sort(), ["GET events", "GET rsvp_forms"]);
    assert.ok(parallel);
    measureFeed = false;
    console.log("Independent feed reads overlapped");
    await page.goto(url + "/dashboard/events/event");
    await page.waitForLoadState("networkidle");
    await button("Forms").click();
    await button("Close form").click();
    await button("Settings").click();
    await button("Closed (Click to Open)").waitFor();
    await button("Forms").click();
    await button("Reopen form").waitFor();
    console.log("Form status stayed synchronized across event tabs");
    await button("Details").click();
    const galleryInput = page.getByLabel("Choose gallery photos");
    const png = Buffer.from(await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 2560;
      canvas.height = 320;
      canvas.getContext("2d").fillRect(0, 0, 200, 200);
      return canvas.toDataURL().split(",")[1];
    }), "base64");
    const photo = name => ({ name, mimeType: "image/png", buffer: png });
    await galleryInput.setInputFiles([{name:"skip.txt",mimeType:"text/plain",buffer:png}]);
    await page.getByText(/Skipped empty/).waitFor();
    await galleryInput.setInputFiles([photo("a.png"), photo("b.png")]);
    await button("Move photo 2 earlier").waitFor();
    assert.equal(uploads,0);
    await button("Save Details").click();
    await page.getByText(/Photo 2 failed/).waitFor();
    assert.deepEqual(event.gallery_urls,[]);
    await button("Save Details").click();
    await page.getByText("Event details saved.").waitFor();
    assert.equal(uploads,3);
    const first = imageUrl(1), second = imageUrl(3);
    assert.deepEqual(event.gallery_urls,[first,second]);
    await page.setViewportSize({width:390,height:844});
    await button("Move photo 2 earlier").click();
    await button("Save Details").click();
    await page.getByText("Event details saved.").waitFor();
    assert.deepEqual(event.gallery_urls,[second,first]);
    const galleryApi = url + "/api/public/events/campus/gallery";
    assert.deepEqual(await (await fetch(galleryApi)).json(),{gallery_urls:[second,first]});
    await button("Remove photo 2").click();
    await button("Save Details").click();
    await page.getByText("Event details saved.").waitFor();
    assert.equal(event.poster_url,"/original-poster.png");
    assert.deepEqual(event.gallery_urls,[second]);
    assert.equal(uploads,3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    event.status = "draft";
    assert.equal((await fetch(galleryApi)).status,404);
    event.status = "archived";
    assert.deepEqual(await (await fetch(galleryApi)).json(),{gallery_urls:[second]});
    event.status = "published";
    const patch = gallery_urls => page.request.patch(url + "/api/events/event",{data:{gallery_urls}});
    assert.equal((await patch([first,first])).status(),400);
    assert.equal((await patch(["https://example.invalid/test.jpg"])).status(),400);
    member.role = "event_admin";
    member.allowed_event_ids = ["other"];
    assert.equal((await patch([])).status(),403);
    member.role = "admin";
    await page.setViewportSize({width:1440,height:900});
    console.log("PASS gallery multi-upload, retry, ordering, removal, poster preservation, visibility and permissions");
    const api = url + "/api/public/events/campus/insights";
    assert.equal((await fetch(api)).status,404);
    await button("Insights").click();
    await page.getByText("Private insights").waitFor();
    await page.getByLabel(/Share event title/).check();
    await page.getByLabel(/Include registration trends/).check();
    await page.getByLabel(/Count registration page views/).check();
    await page.getByLabel(/Include page views/).check();
    await page.getByText(/Public questions/).click();
    await page.getByLabel(/Internal · Tracks/).check();
    await page.getByLabel(/Internal · Small group/).check();
    await button("Preview public report").click();
    await page.getByText("Public preview", {exact:false}).waitFor();
    assert.equal((await fetch(api)).status,404);
    await button("Save settings").click();
    await page.getByText("Public link enabled").waitFor();
    const response = await fetch(api);
    assert.equal(response.headers.get("cache-control"),"no-store");
    const summary = await response.json();
    assert.equal(summary.charts.length,1);
    assert.doesNotMatch(JSON.stringify(summary), /Internal|Small|Restricted|eventId|settings/);
    const visitor = await browser.newPage();
    visitor.setDefaultTimeout(6000);
    await visitor.route("**/*", route => route.request().url().startsWith(url + "/") ? route.continue() : route.abort());
    await visitor.goto(url + "/events/campus/insights");
    await visitor.getByText("Conversion funnel").waitFor();
    await visitor.getByText("Tracks",{exact:true}).waitFor();
    for (const width of [1440,390]) {
      await visitor.setViewportSize({width,height:900});
      assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    }
    await page.getByLabel(/Share event title/).uncheck();
    await button("Save settings").click();
    await page.getByText("Private insights").waitFor();
    await visitor.getByRole("button",{name:"Refresh", exact:true}).click();
    await visitor.getByText(/unavailable or private/).waitFor();
    assert.equal((await fetch(api)).status,404);
    member.role = "documentation";
    const denied = await page.request.patch(url + "/api/events/event/insights",{data:report.settings});
    assert.equal(denied.status(),403);
    console.log("PASS admin preview, opt-in sharing, small group suppression, desktop/mobile, revocation and roles");
    const adminApi = url + "/api/team";
    const formApi = url + "/api/forms/f";
    assert.equal((await page.request.get(adminApi)).status(),403);
    assert.equal((await visitor.request.get(adminApi)).status(),401);
    assert.equal((await visitor.request.get(formApi + "/export")).status(),401);
    assert.equal((await visitor.request.get(formApi + "/export?token=fixture")).status(),200);
    confirmed = false;
    assert.equal((await page.request.get(formApi)).status(),401);
    confirmed = true;
    invitedOnly = true;
    await page.goto(url + "/dashboard");
    await page.waitForURL(/\/dashboard\/events$/);
    assert.equal(await page.getByText("New event", {exact:true}).count(),0);
    assert.equal((await page.request.get(adminApi)).status(),403);
    assert.equal((await page.request.get(formApi + "/export")).status(),403);
    assert.equal((await page.request.patch(formApi,{data:{event_id:"event"}})).status(),403);
    assert.equal((await page.request.patch(formApi,{data:{event_id:null}})).status(),403);
    assert.equal((await page.request.patch(formApi,{data:{is_open:true}})).status(),404);
    assert.equal((await page.request.delete(formApi)).status(),404);
    assert.equal((await page.request.get(formApi)).status(),404);
    assert.equal(form.is_open, false);
    invitedEvent = "event";
    assert.equal((await page.request.get(formApi)).status(),200);
    assert.equal((await page.request.get(formApi + "/export")).status(),200);
    assert.equal((await page.request.patch(formApi,{data:{is_open:true}})).status(),200);
    assert.equal(form.is_open, true);
    inviteEmail = "unrelated@example.invalid";
    assert.equal((await page.request.get(formApi)).status(),401);
    invitedOnly = false;
    console.log("PASS verified sessions, scoped landing page, roles, form reads, writes and Sheets exports");
    await visitor.close();
    authValid = false;
    await page.goto(url + "/dashboard/forms");
    await page.waitForURL(/\/login/);
    console.log("Counts, double click, failure, mobile retry and invalid session passed");
  } finally {
    await browser.close();
    server.close();
    await app.close();
    rest.close();
  }
}
check().then(() => process.exit(0), err => { console.error(err); process.exit(1); });
