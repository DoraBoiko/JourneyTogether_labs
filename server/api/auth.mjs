import { imageData } from "../images.mjs";
import { Router } from "express";
import {
  register,
  signIn,
  newSession,
  publicUser,
  hashToken,
  check,
  str,
} from "../domain.mjs";
export function authRoutes(store, wrap, requireUser) {
  const r = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 7 * 86400000,
    path: "/",
  };
  for (const [path, fn] of [
    ["register", register],
    ["login", signIn],
  ])
    r.post(
      "/" + path,
      wrap(async (req, res) => {
        const { user, token } = await store.change((s) => {
          const u = fn(s, req.body);
          return { user: publicUser(u), token: newSession(s, u) };
        });
        res.cookie("jt_session", token, cookieOptions).json({ user });
      }),
    );
  r.get(
    "/me",
    wrap(async (req, res) =>
      res.json({ user: req.user ? publicUser(req.user) : null }),
    ),
  );
  r.post(
    "/logout",
    wrap(async (req, res) => {
      if (req.token)
        await store.change((s) => {
          s.sessions = s.sessions.filter(
            (x) => x.hash !== hashToken(req.token),
          );
        });
      res.clearCookie("jt_session", { path: "/" }).json({ ok: true });
    }),
  );
  r.patch(
    "/profile",
    requireUser,
    wrap(async (req, res) => {
      const user = await store.change((s) => {
        const u = s.users.find((x) => x.id === req.user.id);
        check(u && !u.blocked, "Unauthorized", 401);
        u.name = str(req.body.name, "Name", 80);
        if (req.body.avatar !== undefined)
          u.avatar = imageData(req.body.avatar);
        return publicUser(u);
      });
      res.json({ user });
    }),
  );
  return r;
}
