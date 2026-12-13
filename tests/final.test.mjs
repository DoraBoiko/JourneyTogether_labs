import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { emptyState } from "../server/store.mjs";
import {
  register,
  createJourney,
  action,
  viewJourney,
  publicUser,
} from "../server/domain.mjs";
import { imageData } from "../server/images.mjs";
import { adapterInternals, schemaSQL } from "../server/postgres.mjs";
import { resourcePath, resourceRoutes } from "../shared/resources.mjs";
import { spec } from "../server/openapi.mjs";
const setup = () => {
  const s = emptyState(),
    u = register(s, {
      name: "Demo",
      email: "x@example.test",
      password: "TestPass123!",
    }),
    j = createJourney(s, u, {
      name: "Demo",
      status: "Planning",
      currency: "EUR",
    });
  return { s, u, j };
};
test("validated avatar, cover and place photo", async () => {
  const { s, u, j } = setup();
  const image =
    "data:image/jpeg;base64," +
    (
      await readFile(
        new URL("../server/demo/landing-collage.jpg", import.meta.url),
      )
    ).toString("base64");
  u.avatar = imageData(image);
  assert.equal(publicUser(u).avatar, image);
  assert.throws(() => imageData("data:image/svg+xml;base64,abc"));
  action(s, u, j.id, {
    action: "updateJourney",
    name: j.name,
    status: j.status,
    currency: j.currency,
    cover: image,
  });
  action(s, u, j.id, {
    action: "addPlace",
    name: "Museum",
    category: "Attraction",
    website: "https://example.org/",
    estimatedAmount: "12.50",
    image,
  });
  assert.equal(viewJourney(s, u, j.id).cover, image);
  assert.equal(viewJourney(s, u, j.id).places[0].estimatedCents, 1250);
  assert.throws(() =>
    action(s, u, j.id, {
      action: "addPlace",
      name: "Bad",
      category: "Attraction",
      website: "javascript:alert(1)",
    }),
  );
});
test("comment editing, activity estimated cost and manual order", () => {
  const { s, u, j } = setup();
  action(s, u, j.id, {
    action: "addPlace",
    name: "Museum",
    category: "Attraction",
  });
  const p = s.places[0];
  action(s, u, j.id, { action: "comment", id: p.id, text: "Old" });
  action(s, u, j.id, {
    action: "editComment",
    id: p.id,
    commentId: p.comments[0].id,
    text: "New",
  });
  assert.equal(p.comments[0].text, "New");
  for (const [name, startTime] of [
    ["First", "10:00"],
    ["Second", "12:00"],
  ])
    action(s, u, j.id, {
      action: "addActivity",
      name,
      day: "2027-01-01",
      startTime,
      estimatedAmount: "0",
    });
  action(s, u, j.id, {
    action: "moveActivity",
    id: s.activities[1].id,
    direction: "up",
  });
  assert.equal(viewJourney(s, u, j.id).activities[0].name, "Second");
  assert.equal(s.activities[0].estimatedCents, 0);
});
test("relational serialization: nested comments, votes, participants and attendance", () => {
  const { s, u, j } = setup();
  action(s, u, j.id, {
    action: "addPlace",
    name: "Museum",
    category: "Attraction",
  });
  const p = s.places[0];
  action(s, u, j.id, { action: "comment", id: p.id, text: "Great" });
  action(s, u, j.id, { action: "react", id: p.id });
  action(s, u, j.id, {
    action: "addPoll",
    question: "Go?",
    options: "Yes\nNo",
  });
  action(s, u, j.id, { action: "vote", id: s.polls[0].id, selected: [0] });
  action(s, u, j.id, {
    action: "addExpense",
    name: "Ticket",
    category: "Tickets",
    amount: "20",
    payerId: u.id,
    participants: [u.id],
  });
  action(s, u, j.id, {
    action: "addActivity",
    name: "Museum",
    day: "2027-01-01",
    startTime: "10:00",
  });
  action(s, u, j.id, {
    action: "attendance",
    id: s.activities[0].id,
    value: "yes",
  });
  const flat = adapterInternals.flatten(s);
  assert.equal(flat.comments.length, 1);
  assert.equal(flat.votes.length, 1);
  assert.equal(flat.expense_participants.length, 1);
  const restored = adapterInternals.unpack(structuredClone(flat));
  assert.deepEqual(restored.polls[0].votes, s.polls[0].votes);
  assert.deepEqual(restored.expenses[0].participants, [u.id]);
  assert.equal(restored.places[0].comments[0].text, "Great");
  assert.match(schemaSQL, /REFERENCES jt_users/);
});
test("REST paths and OpenAPI coverage", () => {
  assert.deepEqual(
    resourcePath("abc", "editComment", { id: "p", commentId: "c" }),
    { method: "PATCH", path: "/journeys/abc/places/p/comments/c" },
  );
  for (const [method, path] of Object.values(resourceRoutes))
    assert.ok(
      spec.paths["/journeys/{journeyId}" + path.replace(/:(\w+)/g, "{$1}")][
        method.toLowerCase()
      ],
    );
});
