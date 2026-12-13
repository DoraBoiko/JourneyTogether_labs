import { spec, swaggerPage } from "./openapi.mjs";
import express from "express";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createStore } from "./store.mjs";
import {
  sessionUser,
  publicUser,
  listJourneys,
  incoming,
  viewJourney,
} from "./domain.mjs";
import { authRoutes } from "./api/auth.mjs";
import { journeyRoutes } from "./api/journeys.mjs";
import { adminRoutes } from "./api/admin.mjs";
try {
  process.loadEnvFile(".env");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const store = await createStore();
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "500kb" }));
app.use(express.urlencoded({ extended: false }));
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
app.use(
  wrap(async (req, res, next) => {
    req.token = (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("jt_session="))
      ?.slice(11);
    req.user = sessionUser(await store.read(), req.token);
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  }),
);
// Same-origin write requests; cookies are HttpOnly and SameSite=Lax.
app.use((req, res, next) => {
  if (
    ["POST", "PATCH", "DELETE"].includes(req.method) &&
    req.headers.origin &&
    req.headers.origin !== `${req.protocol}://${req.get("host")}`
  )
    return res.status(403).json({ error: "Cross-origin write rejected." });
  next();
});
const requireUser = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: "Sign in first." });
app.get("/api/openapi.json", (_req, res) => res.json(spec));
app.get("/api/docs", (_req, res) => res.type("html").send(swaggerPage()));
app.get("/api/health", (_req, res) =>
  res.json({ ok: true, storage: store.kind }),
);
app.use("/api/auth", authRoutes(store, wrap, requireUser));
app.use("/api/journeys", journeyRoutes(store, wrap, requireUser));
app.use("/api/admin", adminRoutes(store, wrap, requireUser));
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API endpoint not found." }),
);
app.use("/server", (_req, res) => res.sendStatus(404));
app.use(express.static(resolve("dist"), { index: false }));
const template = await readFile("dist/index.html", "utf8");
const { render } = await import("../dist/server/entry-server.js");
app.get(
  "*",
  wrap(async (req, res) => {
    if (
      !req.user &&
      /^\/(dashboard|profile|journeys|admin)(\/|$)/.test(req.path)
    )
      return res.redirect("/login");
    const s = await store.read(),
      initial = {
        user: req.user ? publicUser(req.user) : null,
        dashboard: null,
        journey: null,
      };
    if (req.user && req.path === "/dashboard")
      initial.dashboard = {
        journeys: listJourneys(s, req.user),
        invitations: incoming(s, req.user),
      };
    const m = req.path.match(/^\/journeys\/([^/]+)/);
    if (req.user && m) {
      try {
        initial.journey = viewJourney(s, req.user, m[1]);
      } catch (e) {
        if (e.status !== 404) throw e;
      }
    }
    const html = render(req.originalUrl, initial);
    const json = JSON.stringify(initial).replace(/</g, "\\u003c");
    res
      .set("Cache-Control", "no-store")
      .type("html")
      .send(
        template
          .replace("<!--app-html-->", () => html)
          .replace(
            "<!--initial-data-->",
            () =>
              `<script id="initial-data" type="application/json">${json}</script>`,
          ),
      );
  }),
);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (!err.status) console.error(err);
  res
    .status(err.status || 500)
    .json({ error: err.status ? err.message : "Unexpected server error." });
});
const server = app.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
  () =>
    console.log(
      `Journey Together: http://${process.env.HOST || "127.0.0.1"}:${process.env.PORT || 3000} (${store.kind})`,
    ),
);
process.on("SIGINT", () =>
  server.close(() => store.close().then(() => process.exit(0))),
);
