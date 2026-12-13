import { resourceRoutes } from "../../shared/resources.mjs";
import { Router } from "express";
import {
  listJourneys,
  incoming,
  createJourney,
  respondInvite,
  viewJourney,
  action,
} from "../domain.mjs";
export function journeyRoutes(store, wrap, requireUser) {
  const r = Router();
  r.use(requireUser);
  r.get(
    "/",
    wrap(async (req, res) => {
      const s = await store.read();
      res.json({
        journeys: listJourneys(s, req.user),
        invitations: incoming(s, req.user),
      });
    }),
  );
  r.post(
    "/",
    wrap(async (req, res) =>
      res
        .status(201)
        .json(await store.change((s) => createJourney(s, req.user, req.body))),
    ),
  );
  r.post(
    "/invitations/respond",
    wrap(async (req, res) => {
      await store.change((s) => respondInvite(s, req.user, req.body));
      res.json({ ok: true });
    }),
  );
  r.get(
    "/:id",
    wrap(async (req, res) =>
      res.json(viewJourney(await store.read(), req.user, req.params.id)),
    ),
  );
  for (const [name, [method, path]] of Object.entries(resourceRoutes)) {
    const route = "/:journeyId" + path;
    r[method.toLowerCase()](
      route,
      wrap(async (req, res) => {
        const { journeyId, ...params } = req.params;
        const result = await store.change((s) =>
          action(s, req.user, journeyId, {
            ...req.body,
            ...params,
            action: name,
          }),
        );
        res.json(result);
      }),
    );
  }
  r.post(
    "/:id/actions",
    wrap(async (req, res) =>
      res.json(
        await store.change((s) => action(s, req.user, req.params.id, req.body)),
      ),
    ),
  );
  return r;
}
