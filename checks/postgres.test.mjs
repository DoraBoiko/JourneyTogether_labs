import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../server/store.mjs";
import {
  register,
  createJourney,
  action,
  viewJourney,
} from "../server/domain.mjs";
import { randomUUID } from "node:crypto";
try {
  process.loadEnvFile(".env");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
test("PostgreSQL: real connection, relational writes, read, rollback and cleanup", async () => {
  assert.ok(
    process.env.DATABASE_URL,
    "Set DATABASE_URL in .env before running this test.",
  );
  const store = await createStore();
  let uid, jid;
  try {
    await store.change((s) => {
      const u = register(s, {
        name: "Integration test",
        email: `${randomUUID()}@example.test`,
        password: "Integration123!",
      });
      uid = u.id;
      const j = createJourney(s, u, {
        name: "PG test",
        status: "Idea",
        currency: "EUR",
      });
      jid = j.id;
      action(s, u, j.id, {
        action: "addPlace",
        name: "Test place",
        category: "Attraction",
      });
    });
    const s = await store.read(),
      u = s.users.find((x) => x.id === uid);
    assert.equal(viewJourney(s, u, jid).places[0].name, "Test place");
    await assert.rejects(
      store.change((s) => {
        s.users.find((x) => x.id === uid).name = "rollback";
        throw Error("rollback");
      }),
    );
    assert.equal(
      (await store.read()).users.find((x) => x.id === uid).name,
      "Integration test",
    );
  } finally {
    if (uid)
      await store.change((s) => {
        const u = s.users.find((x) => x.id === uid);
        if (u && s.journeys.some((j) => j.id === jid))
          action(s, u, jid, { action: "deleteJourney" });
        s.users = s.users.filter((x) => x.id !== uid);
      });
    await store.close();
  }
});
