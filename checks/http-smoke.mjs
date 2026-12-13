import assert from "node:assert/strict";
const base = process.env.JT_TEST_URL || "http://127.0.0.1:3000";
let cookie = "";
async function call(path, method = "GET", body) {
  const r = await fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.headers.get("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  assert.ok(r.ok, `${path}: ${r.status}`);
  return r;
}
console.log("Storage:", await (await call("/api/health")).json());
await call("/api/auth/login", "POST", {
  email: "anna@example.test",
  password: "DemoPass123!",
});
const data = await (await call("/api/journeys")).json();
assert.ok(data.journeys.length);
const j = data.journeys[0];
for (const path of ["/dashboard", `/journeys/${j.id}/overview`]) {
  const html = await (await call(path)).text();
  const root =
    html.split('<div id="root">')[1]?.split('<script id="initial-data"')[0] ||
    "";
  assert.ok(root.includes(j.name), `SSR missing data on ${path}`);
  console.log("SSR OK", path);
}
const d = await (await call("/api/journeys/" + j.id)).json();
assert.ok(d.members.length);
console.log("API OK", d.name);
let added;
try {
  const result = await (
    await call(`/api/journeys/${j.id}/places`, "POST", {
      name: "Smoke test place",
      category: "Other",
    })
  ).json();
  added = result.places.find((p) => p.name === "Smoke test place");
  assert.ok(added);
  await call(`/api/journeys/${j.id}/places/${added.id}`, "PATCH", {
    name: "Smoke test changed",
    category: "Other",
  });
  console.log("REST POST/PATCH OK");
} finally {
  if (added) await call(`/api/journeys/${j.id}/places/${added.id}`, "DELETE");
}
await call("/api/auth/logout", "POST");
console.log("HTTP smoke checks passed.");
