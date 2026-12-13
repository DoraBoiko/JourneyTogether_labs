import { Router } from "express";
import { check, publicUser } from "../domain.mjs";
export function adminRoutes(store, wrap, requireUser) {
  const r = Router();
  r.use(requireUser, (req, res, next) =>
    req.user.role === "admin"
      ? next()
      : res.status(403).json({ error: "Admin access required." }),
  );
  r.get(
    "/",
    wrap(async (req, res) => {
      const s = await store.read();
      res.json({
        users: s.users.map(publicUser),
        places: s.places.map((p) => ({
          id: p.id,
          name: p.name,
          journey: s.journeys.find((j) => j.id === p.journeyId)?.name,
          comments: p.comments,
        })),
        polls: s.polls.map((p) => ({ id: p.id, question: p.question })),
      });
    }),
  );
  r.post(
    "/users/:id/block",
    wrap(async (req, res) => {
      await store.change((s) => {
        const u = s.users.find((x) => x.id === req.params.id);
        check(u && u.role !== "admin", "Cannot block this account.");
        u.blocked = !!req.body.blocked;
        if (u.blocked) s.sessions = s.sessions.filter((x) => x.userId !== u.id);
      });
      res.json({ ok: true });
    }),
  );
  r.delete(
    "/content/:kind/:id",
    wrap(async (req, res) => {
      await store.change((s) => {
        const { kind, id } = req.params;
        check(
          ["places", "polls", "comments"].includes(kind),
          "Invalid content type.",
        );
        if (kind === "comments") {
          for (const p of s.places)
            p.comments = p.comments.filter((x) => x.id !== id);
        } else {
          s[kind] = s[kind].filter((x) => x.id !== id);
          if (kind === "places")
            for (const a of s.activities)
              if (a.placeId === id) a.placeId = null;
        }
      });
      res.json({ ok: true });
    }),
  );
  return r;
}
