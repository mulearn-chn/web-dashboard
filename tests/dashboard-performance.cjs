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
  const calls = [];
  let measureFeed = false;
  let feedReads = 0;
  let parallel = false;
  let fail = false;
  let authValid = true;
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
      return send({ id: "u", email: member.email });
    }
    if (req.headers.prefer?.includes("count=exact")) res.setHeader("Content-Range", "0-0/1");
    if (req.method === "HEAD") return res.end();
    if (table === "portal_members") return send([member]);
    if (table === "events" && url.searchParams.has("id")) {
      return send([{ id: "event", title: "Test event", status: "published", tag: "Test" }]);
    }
    if (table === "rsvp_forms") {
      if (req.method === "PATCH") {
        await wait(500);
        if (fail) return res.writeHead(400).end('{"message":"Simulated failure"}');
        let body = "";
        for await (const chunk of req) body += chunk;
        form.is_open = JSON.parse(body).is_open;
        return send(form);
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
  const localFetch = global.fetch;
  global.fetch = (input, init) => {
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
