import { imageData } from "./images.mjs";
import {
  upgradeState,
  extraView,
  extraAction,
  recordEvent,
} from "./extras.mjs";
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
export const id = () => randomUUID();
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const check = (condition, message, status = 400) => {
  if (!condition) throw new HttpError(status, message);
};
export function str(value, label, max = 120, required = true) {
  const v = String(value ?? "").trim();
  check(
    (!required || v.length > 0) && v.length <= max,
    `${label} must ${required ? "not be empty and " : ""}be at most ${max} characters.`,
  );
  return v;
}
export const emailOf = (v) => str(v, "Email", 254).toLowerCase();
export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  blocked: !!u.blocked,
  avatar: u.avatar || "",
});
export function hashPassword(p) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(p, salt, 64).toString("hex")}`;
}
export function verifyPassword(p, encoded) {
  try {
    const [salt, hash] = encoded.split(":");
    return timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(p, salt, 64));
  } catch {
    return false;
  }
}
export const hashToken = (t) => createHash("sha256").update(t).digest("hex");
export function register(s, b, role = "user") {
  const email = emailOf(b.email),
    name = str(b.name, "Name", 80),
    p = String(b.password ?? "");
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email.");
  check(
    p.length >= 8 && p.length <= 128,
    "Password must contain 8–128 characters.",
  );
  check(
    !s.users.some((u) => u.email === email),
    "Email is already registered.",
    409,
  );
  const user = {
    id: id(),
    name,
    email,
    passwordHash: hashPassword(p),
    role,
    blocked: false,
    avatar: "",
  };
  s.users.push(user);
  return user;
}
export function signIn(s, b) {
  const email = emailOf(b.email),
    user = s.users.find((u) => u.email === email),
    password = String(b.password ?? "");
  check(
    password.length <= 128 &&
      user &&
      !user.blocked &&
      verifyPassword(password, user.passwordHash),
    "Incorrect email or password, or account blocked.",
    401,
  );
  return user;
}
export function newSession(s, user) {
  const token = randomBytes(32).toString("hex");
  s.sessions = s.sessions.filter((x) => x.expires > Date.now());
  s.sessions.push({
    hash: hashToken(token),
    userId: user.id,
    expires: Date.now() + 7 * 86400000,
  });
  return token;
}
export function sessionUser(s, token) {
  if (!token) return null;
  const sess = s.sessions.find(
    (x) => x.hash === hashToken(token) && x.expires > Date.now(),
  );
  return s.users.find((u) => u.id === sess?.userId && !u.blocked) || null;
}
export const COLORS = [
  "#338b88",
  "#9d328b",
  "#aa5948",
  "#b98325",
  "#596fb4",
  "#9566b1",
  "#337c4a",
  "#aa536f",
];
export const statuses = ["Idea", "Planning", "In progress", "Completed"];
const currencies = ["EUR", "USD", "UAH", "GBP", "PLN", "CZK", "JPY"];
const date = (v) => {
  const t = str(v, "Date", 10, false);
  check(
    !t ||
      (/^\d{4}-\d{2}-\d{2}$/.test(t) &&
        !Number.isNaN(Date.parse(t)) &&
        new Date(t).toISOString().slice(0, 10) === t),
    "Invalid date.",
  );
  return t;
};
export function journeyData(b) {
  const start = date(b.start),
    end = date(b.end);
  check(!start || !end || start <= end, "End date must be on or after start.");
  check(statuses.includes(b.status), "Invalid status.");
  check(currencies.includes(b.currency), "Invalid currency.");
  return {
    name: str(b.name, "Journey name"),
    destination: str(b.destination, "Destination", 120, false),
    description: str(b.description, "Description", 1000, false),
    start,
    end,
    currency: b.currency,
    status: b.status,
    ...(b.cover !== undefined ? { cover: imageData(b.cover) } : {}),
  };
}
export function createJourney(s, u, b) {
  const j = { id: id(), ownerId: u.id, ...journeyData(b) };
  s.journeys.push(j);
  s.members.push({ id: id(), journeyId: j.id, userId: u.id, color: COLORS[0] });
  return j;
}
export function getJourney(s, u, jid, owner = false) {
  const j = s.journeys.find((x) => x.id === jid);
  check(
    j && s.members.some((x) => x.journeyId === jid && x.userId === u.id),
    "Journey not found or access denied.",
    404,
  );
  check(!owner || j.ownerId === u.id, "Only the owner can do this.", 403);
  return j;
}
export function memberList(s, jid) {
  return s.members
    .filter((m) => m.journeyId === jid)
    .map((m) => ({
      id: m.userId,
      name: s.users.find((u) => u.id === m.userId)?.name || "Former member",
      color: m.color,
      avatar: s.users.find((u) => u.id === m.userId)?.avatar || "",
    }));
}
export function listJourneys(s, u) {
  return s.journeys
    .filter((j) =>
      s.members.some((m) => m.journeyId === j.id && m.userId === u.id),
    )
    .map((j) => ({ ...j, memberCount: memberList(s, j.id).length }));
}
export function incoming(s, u) {
  return s.invitations
    .filter((i) => i.userId === u.id && i.status === "pending")
    .map((i) => ({
      ...i,
      journeyName: s.journeys.find((j) => j.id === i.journeyId)?.name,
    }))
    .filter((i) => i.journeyName);
}
export function invite(s, u, j, b) {
  getJourney(s, u, j.id, true);
  const target = s.users.find(
    (x) => x.email === emailOf(b.email) && !x.blocked,
  );
  check(target, "No active registered user with that email.", 404);
  check(
    !s.members.some((m) => m.journeyId === j.id && m.userId === target.id),
    "Already a member.",
    409,
  );
  check(
    !s.invitations.some(
      (i) =>
        i.journeyId === j.id &&
        i.userId === target.id &&
        i.status === "pending",
    ),
    "Invitation already sent.",
    409,
  );
  s.invitations.push({
    id: id(),
    journeyId: j.id,
    userId: target.id,
    status: "pending",
  });
}
export function respondInvite(s, u, b) {
  const inv = s.invitations.find(
    (i) => i.id === b.id && i.userId === u.id && i.status === "pending",
  );
  check(inv, "Invitation not found.", 404);
  check(["accepted", "declined"].includes(b.status), "Invalid response.");
  inv.status = b.status;
  if (
    b.status === "accepted" &&
    !s.members.some((m) => m.journeyId === inv.journeyId && m.userId === u.id)
  ) {
    const used = s.members
      .filter((m) => m.journeyId === inv.journeyId)
      .map((m) => m.color);
    const color = COLORS.find((c) => !used.includes(c));
    check(color, "This demo supports up to 8 members per journey.");
    s.members.push({ id: id(), journeyId: inv.journeyId, userId: u.id, color });
  }
}
export function balance(expenses, settlements, members) {
  const net = Object.fromEntries(members.map((m) => [m.id, 0]));
  for (const e of expenses) {
    net[e.payerId] = (net[e.payerId] || 0) + e.cents;
    const n = e.participants.length;
    const base = Math.floor(e.cents / n),
      rem = e.cents % n;
    e.participants.forEach(
      (p, i) => (net[p] = (net[p] || 0) - base - (i < rem ? 1 : 0)),
    );
  }
  for (const p of settlements) {
    net[p.fromId] = (net[p.fromId] || 0) + p.cents;
    net[p.toId] = (net[p.toId] || 0) - p.cents;
  }
  const debts = [],
    debtors = Object.entries(net)
      .filter(([, v]) => v < 0)
      .map(([id, v]) => [id, -v]),
    creditors = Object.entries(net).filter(([, v]) => v > 0);
  let a = 0,
    b = 0;
  while (a < debtors.length && b < creditors.length) {
    const cents = Math.min(debtors[a][1], creditors[b][1]);
    debts.push({ fromId: debtors[a][0], toId: creditors[b][0], cents });
    debtors[a][1] -= cents;
    creditors[b][1] -= cents;
    if (!debtors[a][1]) a++;
    if (!creditors[b][1]) b++;
  }
  return { net, debts };
}
export const activityOrder = (a, b) =>
  a.day.localeCompare(b.day) ||
  (a.order ?? Number(a.startTime.replace(":", "")) + 10000) -
    (b.order ?? Number(b.startTime.replace(":", "")) + 10000) ||
  a.startTime.localeCompare(b.startTime);
export function viewJourney(s, u, jid) {
  const j = getJourney(s, u, jid);
  const data = { ...j, members: memberList(s, jid) };
  for (const k of ["places", "polls", "activities", "expenses", "settlements"])
    data[k] = s[k].filter((x) => x.journeyId === jid);
  data.activities.sort(activityOrder);
  data.polls = data.polls.map((p) => ({
    ...p,
    closed:
      p.closed ||
      !!(p.deadline && p.deadline < new Date().toISOString().slice(0, 10)),
  }));
  return {
    ...data,
    ...extraView(s, j, u),
    ...balance(data.expenses, data.settlements, data.members),
  };
}
const optionalCost = (v) =>
  v == null || v === ""
    ? null
    : String(v) === "0" || String(v) === "0.00"
      ? 0
      : centsOf(v);
const safeUrl = (v) => {
  const t = str(v, "Website", 500, false);
  if (t) {
    let url;
    try {
      url = new URL(t);
    } catch {}
    check(
      url && ["https:", "http:"].includes(url.protocol),
      "Enter an HTTP or HTTPS URL.",
    );
  }
  return t;
};
const centsOf = (v) => {
  const text = String(v ?? "");
  check(
    /^\d{1,7}(\.\d{1,2})?$/.test(text),
    "Enter a positive amount with up to two decimal places.",
  );
  const cents = Math.round(Number(text) * 100);
  check(cents > 0, "Amount must be positive.");
  return cents;
};
const mine = (x, u, j) =>
  check(
    x.authorId === u.id || j.ownerId === u.id,
    "You cannot edit another member’s entry.",
    403,
  );
const coord = (v, min, max) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  check(Number.isFinite(n) && n >= min && n <= max, "Invalid coordinates.");
  return n;
};
const time = (v) => {
  const t = str(v, "Time", 5);
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(t), "Invalid time.");
  return t;
};
export function action(s, u, jid, b) {
  upgradeState(s);
  const j = getJourney(s, u, jid),
    mids = memberList(s, jid).map((m) => m.id);
  const own = () => getJourney(s, u, jid, true);
  const base = () => ({ id: id(), journeyId: jid, authorId: u.id });
  const find = (k) => {
    const x = s[k].find((x) => x.id === b.id && x.journeyId === jid);
    check(x, "Entry not found.", 404);
    return x;
  };
  const remove = (k) => {
    const x = find(k);
    mine(x, u, j);
    s[k] = s[k].filter((y) => y.id !== x.id);
  };
  switch (b.action) {
    case "updateJourney": {
      own();
      const d = journeyData(b);
      check(
        d.currency === j.currency ||
          (!s.expenses.some((e) => e.journeyId === jid) &&
            !s.budgets.some((e) => e.journeyId === jid)),
        "Currency cannot change after expenses exist.",
      );
      Object.assign(j, d);
      break;
    }
    case "deleteJourney":
      own();
      for (const k of [
        "members",
        "invitations",
        "places",
        "polls",
        "activities",
        "expenses",
        "settlements",
        "budgets",
        "tasks",
        "photos",
        "events",
        "notices",
      ])
        s[k] = s[k].filter((x) => x.journeyId !== jid);
      s.journeys = s.journeys.filter((x) => x.id !== jid);
      return null;
    case "invite":
      invite(s, u, j, b);
      break;
    case "removeMember": {
      own();
      check(
        b.userId !== j.ownerId && mids.includes(b.userId),
        "Invalid member.",
      );
      check(
        !s.expenses.some(
          (e) =>
            e.journeyId === jid &&
            (e.payerId === b.userId || e.participants.includes(b.userId)),
        ) &&
          !s.settlements.some(
            (e) =>
              e.journeyId === jid &&
              (e.fromId === b.userId || e.toId === b.userId),
          ),
        "Cannot remove a member with financial history.",
      );
      s.members = s.members.filter(
        (m) => !(m.journeyId === jid && m.userId === b.userId),
      );
      for (const p of s.polls.filter((x) => x.journeyId === jid))
        delete p.votes[b.userId];
      for (const t of s.tasks.filter(
        (x) => x.journeyId === jid && x.assigneeId === b.userId,
      ))
        t.assigneeId = null;
      break;
    }
    case "addPlace":
    case "editPlace": {
      const lat = coord(b.lat, -90, 90),
        lng = coord(b.lng, -180, 180);
      check(
        (lat === null) === (lng === null),
        "Enter both coordinates or neither.",
      );
      const d = {
        name: str(b.name, "Place"),
        category: str(b.category, "Category", 40),
        address: str(b.address, "Address", 200, false),
        description: str(b.description, "Description", 500, false),
        lat,
        lng,
        website: safeUrl(b.website),
        estimatedCents: optionalCost(b.estimatedAmount),
        ...(b.image !== undefined ? { image: imageData(b.image) } : {}),
      };
      if (b.action === "addPlace")
        s.places.push({ ...base(), ...d, comments: [], reactions: [] });
      else {
        const p = find("places");
        mine(p, u, j);
        Object.assign(p, d);
      }
      break;
    }
    case "deletePlace":
      remove("places");
      for (const a of s.activities.filter(
        (x) => x.journeyId === jid && x.placeId === b.id,
      ))
        a.placeId = null;
      break;
    case "comment": {
      const p = find("places");
      p.comments.push({
        id: id(),
        authorId: u.id,
        text: str(b.text, "Comment", 500),
        at: new Date().toISOString(),
      });
      break;
    }
    case "editComment": {
      const p = find("places"),
        c = p.comments.find((c) => c.id === b.commentId);
      check(c, "Comment not found.", 404);
      mine(c, u, j);
      c.text = str(b.text, "Comment", 500);
      c.editedAt = new Date().toISOString();
      break;
    }
    case "deleteComment": {
      const p = find("places"),
        c = p.comments.find((c) => c.id === b.commentId);
      check(c, "Comment not found.", 404);
      mine(c, u, j);
      p.comments = p.comments.filter((x) => x.id !== c.id);
      break;
    }
    case "react": {
      const p = find("places");
      p.reactions = p.reactions.includes(u.id)
        ? p.reactions.filter((x) => x !== u.id)
        : [...p.reactions, u.id];
      break;
    }
    case "addPoll": {
      const options = String(b.options ?? "")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      check(
        options.length >= 2 &&
          options.length <= 10 &&
          options.every((x) => x.length <= 100) &&
          new Set(options).size === options.length,
        "Enter 2–10 distinct options, one per line.",
      );
      s.polls.push({
        ...base(),
        question: str(b.question, "Question"),
        options,
        multiple: b.multiple === true,
        deadline: date(b.deadline),
        closed: false,
        votes: {},
      });
      break;
    }
    case "vote": {
      const p = find("polls");
      check(
        !p.closed &&
          (!p.deadline || p.deadline >= new Date().toISOString().slice(0, 10)),
        "Poll closed.",
      );
      const selected = Array.isArray(b.selected)
        ? [...new Set(b.selected)]
        : [];
      check(
        selected.length > 0 &&
          (p.multiple || selected.length === 1) &&
          selected.every(
            (x) => Number.isInteger(x) && x >= 0 && x < p.options.length,
          ),
        "Select valid options.",
      );
      p.votes[u.id] = selected;
      break;
    }
    case "closePoll": {
      const p = find("polls");
      mine(p, u, j);
      p.closed = true;
      break;
    }
    case "deletePoll":
      remove("polls");
      break;
    case "addActivity":
    case "editActivity": {
      const day = date(b.day),
        start = time(b.startTime),
        end = b.endTime ? time(b.endTime) : "";
      check(day && (!end || start <= end), "Choose date and valid times.");
      check(!j.start || day >= j.start, "Activity precedes journey.");
      check(!j.end || day <= j.end, "Activity follows journey.");
      const placeId = b.placeId || null;
      check(
        !placeId ||
          s.places.some((p) => p.id === placeId && p.journeyId === jid),
        "Invalid place.",
      );
      const d = {
        name: str(b.name, "Activity"),
        day,
        startTime: start,
        endTime: end,
        placeId,
        estimatedCents: optionalCost(b.estimatedAmount),
      };
      if (b.action === "addActivity")
        s.activities.push({ ...base(), ...d, attendance: {}, done: false });
      else {
        const a = find("activities");
        mine(a, u, j);
        Object.assign(a, d);
      }
      break;
    }
    case "moveActivity": {
      const a = find("activities");
      mine(a, u, j);
      check(["up", "down"].includes(b.direction), "Invalid direction.");
      const rows = s.activities
        .filter((x) => x.journeyId === jid && x.day === a.day)
        .sort(activityOrder);
      const i = rows.indexOf(a),
        n = i + (b.direction === "up" ? -1 : 1);
      if (n >= 0 && n < rows.length) {
        [rows[i], rows[n]] = [rows[n], rows[i]];
        rows.forEach((x, i) => (x.order = i));
      }
      break;
    }
    case "deleteActivity":
      remove("activities");
      break;
    case "attendance": {
      const a = find("activities");
      check(["yes", "no", "maybe"].includes(b.value), "Invalid response.");
      a.attendance[u.id] = b.value;
      break;
    }
    case "doneActivity": {
      const a = find("activities");
      mine(a, u, j);
      a.done = !a.done;
      break;
    }
    case "addExpense":
    case "editExpense": {
      const participants = Array.isArray(b.participants)
        ? [...new Set(b.participants)]
        : [];
      check(
        mids.includes(b.payerId) &&
          participants.length &&
          participants.every((x) => mids.includes(x)),
        "Select valid payer and participants.",
      );
      const d = {
        name: str(b.name, "Expense"),
        cents: centsOf(b.amount),
        payerId: b.payerId,
        participants,
        category: str(b.category, "Category", 40),
        day: date(b.day),
      };
      if (b.action === "addExpense") s.expenses.push({ ...base(), ...d });
      else {
        const e = find("expenses");
        mine(e, u, j);
        Object.assign(e, d);
      }
      break;
    }
    case "deleteExpense":
      remove("expenses");
      break;
    case "settle": {
      const cents = centsOf(b.amount),
        d = viewJourney(s, u, jid).debts.find(
          (d) => d.fromId === b.fromId && d.toId === b.toId,
        );
      check(
        b.fromId === u.id || j.ownerId === u.id,
        "Only debtor or owner can record repayment.",
        403,
      );
      check(d && cents <= d.cents, "Amount exceeds suggested debt.");
      s.settlements.push({ ...base(), fromId: b.fromId, toId: b.toId, cents });
      break;
    }
    default:
      check(
        extraAction(s, u, j, b, {
          check,
          str,
          centsOf,
          find,
          base,
          mine,
          mids,
        }),
        "Unknown action.",
      );
  }
  recordEvent(s, jid, u, b.action);
  return viewJourney(s, u, jid);
}
