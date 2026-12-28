// Tests the whole lab: runs every query in the README while checkout is
// healthy, slow and failing. Used by GitHub Actions on a fresh copy, where
// Grafana still has its first login.
import assert from "node:assert/strict";
import fs from "node:fs";

const GRAFANA = "http://localhost:3000";
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const json = { "content-type": "application/json" };
const admin = { ...json, authorization: "Basic " + btoa("admin:admin") };

const readme = fs.readFileSync("README.md", "utf8");
const queries = Object.fromEntries(
  [...readme.matchAll(/^\| ([^|]+) \| `(.+?)` \|/gm)].map((m) => [m[1], m[2]]));
queries.Alert = readme.match(/```promql\n(.+?)\n```/s)[1];
assert.equal(Object.keys(queries).length, 5);

async function until(name, test) {
  for (let i = 0; i < 60; i++) {
    if (await test().catch(() => false)) return console.log("ready:", name);
    await wait(1);
  }
  throw new Error(`${name} did not start`);
}
await until("store", async () => (await fetch("http://localhost:4000/metrics")).ok);
await until("prometheus", async () => {
  const res = await fetch("http://localhost:9090/api/v1/targets");
  return (await res.json()).data.activeTargets[0]?.health === "up";
});
await until("grafana", async () => (await fetch(GRAFANA + "/api/health")).ok);

// The same address the README tells you to use.
const address = readme.match(/`(http:\/\/prometheus:\d+)`/)[1];
const added = await (await fetch(GRAFANA + "/api/datasources", {
  method: "POST",
  headers: admin,
  body: JSON.stringify({ name: "check", type: "prometheus", url: address, access: "proxy" }),
})).json();
const uid = added.datasource.uid;

async function ask(name) {
  const res = await fetch(GRAFANA + "/api/ds/query", {
    method: "POST",
    headers: admin,
    body: JSON.stringify({
      from: "now-1m", to: "now",
      queries: [{ refId: "A", datasource: { uid, type: "prometheus" }, expr: queries[name], instant: true }],
    }),
  });
  const { A } = (await res.json()).results;
  assert.ok(!A.error, `${name}: ${A.error}`);
  return A.frames.map((f) => f.data.values[1][0]);
}
async function numbers(label) {
  const out = {};
  for (const name of Object.keys(queries)) out[name] = await ask(name);
  console.log(label, out);
  return out;
}
const fault = (mode) => fetch("http://localhost:4000/fault?mode=" + mode);

await wait(20);
let n = await numbers("healthy");
assert.equal(n["Requests per second"].length, 3);
assert.ok(n["Orders per minute"][0] > 0);
assert.equal(n["Error rate"][0], 0);
assert.ok(n["Checkout p95 time"][0] < 0.5);
assert.equal(n.Alert[0], 0);

await fault("slow");
await wait(70);
n = await numbers("slow");
assert.ok(n["Checkout p95 time"][0] > 1);

await fault("errors");
await wait(70);
n = await numbers("errors");
assert.ok(n["Error rate"][0] > 0);
assert.ok(n.Alert[0] > 0.05);
await fault("off");

// Signing in through the Codespaces address works, and other sites are refused.
const login = await fetch(GRAFANA + "/login", {
  method: "POST", headers: json, body: JSON.stringify({ user: "admin", password: "admin" }),
});
const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const from = (origin) => fetch(GRAFANA + "/api/ds/query", {
  method: "POST", headers: { ...json, cookie, origin }, body: "{}",
}).then((r) => r.status);
assert.notEqual(await from(`https://${process.env.CODESPACE_NAME}-3000.app.github.dev`), 403);
assert.equal(await from("https://example.com"), 403);
console.log("lab ok");
