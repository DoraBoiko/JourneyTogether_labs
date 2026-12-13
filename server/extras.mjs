import { randomUUID } from "node:crypto";
const keys = ["budgets", "tasks", "photos", "events", "notices"];
export function upgradeState(s) {
  for (const k of keys) if (!Array.isArray(s[k])) s[k] = [];
  return s;
}
export function extraView(s, j, u) {
  upgradeState(s);
  const rows = (k) => s[k].filter((x) => x.journeyId === j.id);
  const events = rows("events").slice(-100).reverse();
  const seen = rows("notices").find((x) => x.userId === u.id)?.at || "";
  return {
    budgets: rows("budgets"),
    tasks: rows("tasks"),
    photos: rows("photos"),
    events,
    unreadCount: events.filter((x) => x.authorId !== u.id && x.at > seen)
      .length,
  };
}
const labels = {
  updateJourney: "Updated journey settings",
  invite: "Sent an invitation",
  removeMember: "Removed a member",
  addPlace: "Added a place",
  editPlace: "Edited a place",
  deletePlace: "Removed a place",
  comment: "Added a comment",
  deleteComment: "Removed a comment",
  editComment: "Edited a comment",
  moveActivity: "Reordered an activity",
  react: "Updated a reaction",
  addPoll: "Created a poll",
  vote: "Voted in a poll",
  closePoll: "Closed a poll",
  deletePoll: "Removed a poll",
  addActivity: "Added an activity",
  editActivity: "Edited an activity",
  deleteActivity: "Removed an activity",
  attendance: "Updated attendance",
  doneActivity: "Updated activity completion",
  addExpense: "Added an expense",
  editExpense: "Edited an expense",
  deleteExpense: "Removed an expense",
  settle: "Recorded a repayment",
  setBudget: "Updated a budget category",
  deleteBudget: "Removed a budget category",
  addTask: "Added a checklist task",
  editTask: "Edited a checklist task",
  toggleTask: "Updated task completion",
  deleteTask: "Removed a checklist task",
  addPhoto: "Added a photo",
  deletePhoto: "Removed a photo",
};
export function recordEvent(s, jid, u, action) {
  upgradeState(s);
  const label = labels[action];
  if (label)
    s.events.push({
      id: randomUUID(),
      journeyId: jid,
      authorId: u.id,
      label,
      at: new Date().toISOString(),
    });
  const rows = s.events.filter((x) => x.journeyId === jid);
  if (rows.length > 100) {
    const old = new Set(rows.slice(0, -100).map((x) => x.id));
    s.events = s.events.filter((x) => !old.has(x.id));
  }
}
export function extraAction(
  s,
  u,
  j,
  b,
  { check, str, centsOf, find, base, mine, mids },
) {
  upgradeState(s);
  switch (b.action) {
    case "setBudget": {
      check(j.ownerId === u.id, "Only the owner can set the budget.", 403);
      const category = str(b.category, "Category", 40),
        cents = centsOf(b.amount);
      const old = s.budgets.find(
        (x) => x.journeyId === j.id && x.category === category,
      );
      if (old) old.cents = cents;
      else s.budgets.push({ ...base(), category, cents });
      return true;
    }
    case "deleteBudget": {
      check(
        j.ownerId === u.id,
        "Only the owner can remove budget categories.",
        403,
      );
      const x = find("budgets");
      s.budgets = s.budgets.filter((y) => y.id !== x.id);
      return true;
    }
    case "addTask":
    case "editTask": {
      const assigneeId = b.assigneeId || null;
      check(
        !assigneeId || mids.includes(assigneeId),
        "Select a valid assignee.",
      );
      const d = { title: str(b.title, "Task", 160), assigneeId };
      if (b.action === "addTask")
        s.tasks.push({ ...base(), ...d, done: false });
      else {
        const x = find("tasks");
        mine(x, u, j);
        Object.assign(x, d);
      }
      return true;
    }
    case "toggleTask": {
      const x = find("tasks");
      check(
        j.ownerId === u.id ||
          x.authorId === u.id ||
          x.assigneeId === u.id ||
          !x.assigneeId,
        "Only the assignee, author or owner can complete this task.",
        403,
      );
      x.done = !x.done;
      return true;
    }
    case "deleteTask": {
      const x = find("tasks");
      mine(x, u, j);
      s.tasks = s.tasks.filter((y) => y.id !== x.id);
      return true;
    }
    case "addPhoto": {
      check(
        s.photos.filter((x) => x.journeyId === j.id).length < 12,
        "This local demo supports 12 photos per journey.",
      );
      const data = String(b.data || "");
      check(
        data.length <= 450000 &&
          /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data),
        "Choose a compressed JPEG image (up to 330 KB).",
      );
      const bytes = Buffer.from(data.split(",")[1], "base64");
      check(
        bytes.length >= 4 &&
          bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes.at(-2) === 255 &&
          bytes.at(-1) === 217,
        "Invalid JPEG image.",
      );
      s.photos.push({
        ...base(),
        caption: str(b.caption, "Caption", 160, false),
        data,
        at: new Date().toISOString(),
      });
      return true;
    }
    case "deletePhoto": {
      const x = find("photos");
      mine(x, u, j);
      s.photos = s.photos.filter((y) => y.id !== x.id);
      return true;
    }
    case "readNotices": {
      const old = s.notices.find(
        (x) => x.journeyId === j.id && x.userId === u.id,
      );
      const at = new Date().toISOString();
      if (old) old.at = at;
      else s.notices.push({ ...base(), userId: u.id, at });
      return true;
    }
    default:
      return false;
  }
}
