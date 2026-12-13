import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptyState, createStore } from "../server/store.mjs";
import {
  register,
  signIn,
  newSession,
  sessionUser,
  createJourney,
  invite,
  respondInvite,
  action,
  viewJourney,
  balance,
} from "../server/domain.mjs";
function setup() {
  const s = emptyState(),
    a = register(s, {
      name: "Anna",
      email: "a@example.test",
      password: "Password123",
    }),
    b = register(s, {
      name: "Kate",
      email: "b@example.test",
      password: "Password123",
    }),
    c = register(s, {
      name: "Max",
      email: "c@example.test",
      password: "Password123",
    }),
    j = createJourney(s, a, { name: "Trip", status: "Idea", currency: "EUR" });
  return { s, a, b, c, j };
}
test("registration, password hash and session", () => {
  const { s, a } = setup();
  assert.notEqual(a.passwordHash, "Password123");
  assert.equal(signIn(s, { email: a.email, password: "Password123" }).id, a.id);
  assert.throws(() => signIn(s, { email: a.email, password: "wrong" }));
  assert.equal(sessionUser(s, newSession(s, a)).id, a.id);
  assert.throws(() =>
    register(s, { name: "x", email: a.email, password: "Password123" }),
  );
});
test("private journey, invitation, membership and owner rights", () => {
  const { s, a, b, c, j } = setup();
  assert.throws(() => viewJourney(s, b, j.id));
  invite(s, a, j, { email: b.email });
  respondInvite(s, b, { id: s.invitations[0].id, status: "accepted" });
  assert.equal(viewJourney(s, b, j.id).members.length, 2);
  assert.throws(() => action(s, b, j.id, { action: "invite", email: c.email }));
  assert.throws(() => viewJourney(s, c, j.id));
});
test("wishlist, reactions, comments and polls", () => {
  const { s, a, b, j } = setup();
  invite(s, a, j, { email: b.email });
  respondInvite(s, b, { id: s.invitations[0].id, status: "accepted" });
  action(s, a, j.id, {
    action: "addPlace",
    name: "Museum",
    category: "Attraction",
  });
  const p = s.places[0];
  action(s, b, j.id, { action: "comment", id: p.id, text: "Great" });
  action(s, b, j.id, { action: "react", id: p.id });
  assert.equal(p.comments.length, 1);
  assert.equal(p.reactions.length, 1);
  assert.throws(() => action(s, b, j.id, { action: "deletePlace", id: p.id }));
  action(s, a, j.id, {
    action: "addPoll",
    question: "Where?",
    options: "A\nB",
  });
  const poll = s.polls[0];
  action(s, b, j.id, { action: "vote", id: poll.id, selected: [1] });
  action(s, b, j.id, { action: "vote", id: poll.id, selected: [0] });
  assert.deepEqual(poll.votes[b.id], [0]);
  action(s, a, j.id, { action: "closePoll", id: poll.id });
  assert.throws(() =>
    action(s, b, j.id, { action: "vote", id: poll.id, selected: [1] }),
  );
});
test("itinerary attendance and validation", () => {
  const { s, a, j } = setup();
  action(s, a, j.id, {
    action: "addActivity",
    name: "Museum",
    day: "2027-01-02",
    startTime: "10:00",
    endTime: "12:00",
  });
  const x = s.activities[0];
  action(s, a, j.id, { action: "attendance", id: x.id, value: "maybe" });
  assert.equal(x.attendance[a.id], "maybe");
  assert.throws(() =>
    action(s, a, j.id, {
      action: "addActivity",
      name: "Bad",
      day: "2027-02-30",
      startTime: "10:00",
    }),
  );
});
test("expense subset, integer cents and repayment", () => {
  const { s, a, b, c, j } = setup();
  for (const u of [b, c]) {
    invite(s, a, j, { email: u.email });
    respondInvite(s, u, { id: s.invitations.at(-1).id, status: "accepted" });
  }
  action(s, a, j.id, {
    action: "addExpense",
    name: "Museum",
    category: "Tickets",
    amount: "120",
    payerId: a.id,
    participants: [a.id, b.id],
  });
  let v = viewJourney(s, a, j.id);
  assert.equal(v.net[a.id], 6000);
  assert.equal(v.net[b.id], -6000);
  assert.equal(v.net[c.id], 0);
  assert.equal(v.debts[0].cents, 6000);
  action(s, b, j.id, {
    action: "settle",
    fromId: b.id,
    toId: a.id,
    amount: "60",
  });
  assert.equal(viewJourney(s, b, j.id).debts.length, 0);
  const r = balance(
    [{ payerId: "a", participants: ["a", "b", "c"], cents: 100 }],
    [],
    [{ id: "a" }, { id: "b" }, { id: "c" }],
  );
  assert.equal(
    Object.values(r.net).reduce((a, b) => a + b, 0),
    0,
  );
});
test("JSON storage persistence and rollback", async () => {
  const dir = await mkdtemp(join(tmpdir(), "jt-"));
  try {
    const file = join(dir, "data.json");
    let store = await createStore({ url: "", file });
    await store.change((s) =>
      register(s, {
        name: "Anna",
        email: "anna@example.test",
        password: "Password123",
      }),
    );
    await assert.rejects(
      store.change((s) => {
        s.users = [];
        throw Error("rollback");
      }),
    );
    await store.close();
    store = await createStore({ url: "", file });
    assert.equal((await store.read()).users.length, 1);
    await store.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("budget: owner-only changes, replacement, actual amounts and currency guard", () => {
  const { s, a, b, j } = setup();
  invite(s, a, j, { email: b.email });
  respondInvite(s, b, { id: s.invitations[0].id, status: "accepted" });
  assert.throws(() =>
    action(s, b, j.id, {
      action: "setBudget",
      category: "Food",
      amount: "100",
    }),
  );
  action(s, a, j.id, { action: "setBudget", category: "Food", amount: "100" });
  action(s, a, j.id, { action: "setBudget", category: "Food", amount: "120" });
  action(s, b, j.id, {
    action: "addExpense",
    name: "Lunch",
    category: "Food",
    amount: "40",
    payerId: b.id,
    participants: [a.id, b.id],
  });
  const d = viewJourney(s, b, j.id);
  assert.equal(d.budgets.length, 1);
  assert.equal(d.budgets[0].cents, 12000);
  assert.equal(d.expenses[0].cents, 4000);
  assert.throws(() =>
    action(s, a, j.id, {
      action: "updateJourney",
      name: "Trip",
      status: "Idea",
      currency: "USD",
    }),
  );
  action(s, a, j.id, { action: "deleteBudget", id: d.budgets[0].id });
  assert.equal(viewJourney(s, a, j.id).budgets.length, 0);
});
test("checklist assignment, permissions, progress and editing", () => {
  const { s, a, b, c, j } = setup();
  for (const u of [b, c]) {
    invite(s, a, j, { email: u.email });
    respondInvite(s, u, { id: s.invitations.at(-1).id, status: "accepted" });
  }
  action(s, a, j.id, { action: "addTask", title: "Pack", assigneeId: b.id });
  const t = s.tasks[0];
  assert.throws(() => action(s, c, j.id, { action: "toggleTask", id: t.id }));
  action(s, b, j.id, { action: "toggleTask", id: t.id });
  assert.equal(t.done, true);
  assert.throws(() =>
    action(s, b, j.id, { action: "editTask", id: t.id, title: "Change" }),
  );
  action(s, a, j.id, {
    action: "editTask",
    id: t.id,
    title: "Pack documents",
    assigneeId: c.id,
  });
  assert.equal(t.assigneeId, c.id);
  action(s, a, j.id, { action: "deleteTask", id: t.id });
  assert.equal(viewJourney(s, b, j.id).tasks.length, 0);
});
test("gallery rejects non-JPEG and enforces access and deletion rights", async () => {
  const { readFile } = await import("node:fs/promises");
  const { s, a, b, c, j } = setup();
  invite(s, a, j, { email: b.email });
  respondInvite(s, b, { id: s.invitations[0].id, status: "accepted" });
  assert.throws(() =>
    action(s, a, j.id, {
      action: "addPhoto",
      data: "data:image/svg+xml;base64,abc",
    }),
  );
  const data =
    "data:image/jpeg;base64," +
    (
      await readFile(
        new URL("../server/demo/landing-collage.jpg", import.meta.url),
      )
    ).toString("base64");
  action(s, b, j.id, { action: "addPhoto", data, caption: "Demo" });
  assert.equal(viewJourney(s, a, j.id).photos[0].caption, "Demo");
  assert.throws(() => viewJourney(s, c, j.id));
  assert.throws(() =>
    action(s, c, j.id, { action: "deletePhoto", id: s.photos[0].id }),
  );
  action(s, a, j.id, { action: "deletePhoto", id: s.photos[0].id });
  assert.equal(s.photos.length, 0);
});
test("activity notifications and old-state compatibility", () => {
  const { s, a, b, j } = setup();
  for (const k of ["budgets", "tasks", "photos", "events", "notices"])
    delete s[k];
  invite(s, a, j, { email: b.email });
  respondInvite(s, b, { id: s.invitations[0].id, status: "accepted" });
  action(s, a, j.id, { action: "addTask", title: "Pack" });
  assert.equal(viewJourney(s, b, j.id).unreadCount, 1);
  assert.equal(viewJourney(s, a, j.id).unreadCount, 0);
  action(s, b, j.id, { action: "readNotices" });
  assert.equal(viewJourney(s, b, j.id).unreadCount, 0);
  assert.equal(
    viewJourney(s, b, j.id).events[0].label,
    "Added a checklist task",
  );
  action(s, a, j.id, { action: "deleteJourney" });
  assert.equal(s.tasks.length, 0);
  assert.equal(s.events.length, 0);
  assert.equal(s.notices.length, 0);
});
