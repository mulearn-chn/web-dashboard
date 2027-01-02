import assert from "node:assert/strict";
import test from "node:test";
import { requestGroup, localLimit, checkApiRequest } from "../src/lib/api-limit.ts";

const request = (path, method="GET", headers={}) =>
  checkApiRequest(new Request("https://portal.example"+path, {method,headers}), path);

test("separate budgets and deterministic minute reset", () => {
  assert.equal(requestGroup("/api/public/forms/form","POST"),"submit");
  assert.equal(requestGroup("/api/public/forms/visit","POST"),"submit");
  assert.equal(requestGroup("/api/events/id/admins","POST"),"invite");
  assert.equal(requestGroup("/api/public/forms/form/visit","POST"),"visit");
  assert.equal(requestGroup("/api/forms/form/export","GET"),"export");
  assert.equal(localLimit("a",1,59000),0);
  assert.equal(localLimit("a",1,59001),1);
  assert.equal(localLimit("b",1,59002),0);
  assert.equal(localLimit("a",1,60000),0);
});

test("cross-origin admin writes and large payloads stop before a database call", async () => {
  assert.equal((await request("/api/team","POST",{origin:"https://other.example"})).status,403);
  assert.equal((await request("/api/team","POST",{"content-length":"2000000"})).status,413);
  assert.equal(await request("/api/team","OPTIONS"),undefined);
  const local = new Request("http://localhost:3001/api/forms/f", { method:"PATCH",
    headers: { host:"127.0.0.1:3001", origin:"http://127.0.0.1:3001" } });
  assert.equal(await checkApiRequest(local,"/api/forms/f"),undefined);
});

test("local rate limiting groups different slugs and ignores untrusted IP headers", async t => {
  t.mock.method(Date,"now",()=>7200000);
  delete process.env.VERCEL;
  delete process.env.PORTAL_SHARED_LIMITS;
  for (let i=0; i<12; i++) {
    assert.equal(await request("/api/events/"+i+"/admins","POST",{"x-forwarded-for":String(i)}),undefined);
  }
  const res = await request("/api/team","POST");
  assert.equal(res.status,429);
  assert.equal(res.headers.get("Retry-After"),"60");
  assert.equal(res.headers.get("Cache-Control"),"no-store");
  assert.equal(await request("/api/public/events"),undefined);
});

test("shared store receives an opaque bucket, returns 429, and falls back on failure", async t => {
  process.env.VERCEL="1";
  process.env.NEXT_PUBLIC_SUPABASE_URL="https://fixture.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY="fixture";
  const keys=[];
  const fetchMock = t.mock.method(globalThis,"fetch",async (_,opts)=>{
    const body=JSON.parse(opts.body);
    keys.push(body.p_bucket);
    if (keys.length===3) throw new Error("fixture offline");
    return Response.json(17);
  });
  for (const ip of ["192.0.2.1","192.0.2.2"]) {
    const res=await request("/api/public/events","GET",{"x-vercel-forwarded-for":ip});
    assert.equal(res.status,429);
    assert.equal(res.headers.get("retry-after"),"17");
    assert.equal(res.headers.get("Access-Control-Allow-Origin"),"*");
  }
  assert.match(keys[0],/^[a-f0-9]{64}$/);
  assert.notEqual(keys[0],keys[1]);
  assert.equal(await request("/api/public/events"),undefined);
  assert.equal(await request("/api/public/events"),undefined);
  assert.equal(fetchMock.mock.calls.length,3);
});
