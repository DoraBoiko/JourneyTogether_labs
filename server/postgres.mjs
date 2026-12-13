const base = {
  id: "uuid PRIMARY KEY",
  journeyId: "uuid NOT NULL REFERENCES jt_journeys(id)",
  authorId: "uuid NOT NULL REFERENCES jt_users(id)",
};
const defs = {
  users: {
    id: "uuid PRIMARY KEY",
    name: "text NOT NULL",
    email: "text NOT NULL UNIQUE",
    passwordHash: "text NOT NULL",
    role: "text NOT NULL CHECK (role IN ('user','admin'))",
    blocked: "boolean NOT NULL DEFAULT false",
    avatar: "text",
  },
  sessions: {
    hash: "text PRIMARY KEY",
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    expires: "bigint NOT NULL",
  },
  journeys: {
    id: "uuid PRIMARY KEY",
    ownerId: "uuid NOT NULL REFERENCES jt_users(id)",
    name: "text NOT NULL",
    destination: "text",
    description: "text",
    start: "text",
    end: "text",
    currency: "text NOT NULL",
    status: "text NOT NULL",
    cover: "text",
    extrasDemoSeeded: "boolean",
  },
  members: {
    id: "uuid PRIMARY KEY",
    journeyId: base.journeyId,
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    color: "text NOT NULL",
  },
  invitations: {
    id: "uuid PRIMARY KEY",
    journeyId: base.journeyId,
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    status: "text NOT NULL",
  },
  places: {
    ...base,
    name: "text NOT NULL",
    category: "text NOT NULL",
    address: "text",
    description: "text",
    lat: "double precision",
    lng: "double precision",
    website: "text",
    estimatedCents: "integer",
    image: "text",
  },
  polls: {
    ...base,
    question: "text NOT NULL",
    options: "jsonb NOT NULL",
    multiple: "boolean NOT NULL",
    deadline: "text",
    closed: "boolean NOT NULL",
  },
  activities: {
    ...base,
    name: "text NOT NULL",
    day: "text NOT NULL",
    startTime: "text NOT NULL",
    endTime: "text",
    placeId: "uuid REFERENCES jt_places(id) ON DELETE SET NULL",
    estimatedCents: "integer",
    order: "integer",
    done: "boolean NOT NULL",
  },
  expenses: {
    ...base,
    name: "text NOT NULL",
    cents: "integer NOT NULL CHECK (cents>0)",
    payerId: "uuid NOT NULL REFERENCES jt_users(id)",
    category: "text NOT NULL",
    day: "text",
  },
  settlements: {
    ...base,
    fromId: "uuid NOT NULL REFERENCES jt_users(id)",
    toId: "uuid NOT NULL REFERENCES jt_users(id)",
    cents: "integer NOT NULL CHECK (cents>0)",
  },
  budgets: {
    ...base,
    category: "text NOT NULL",
    cents: "integer NOT NULL CHECK (cents>0)",
  },
  tasks: {
    ...base,
    title: "text NOT NULL",
    assigneeId: "uuid REFERENCES jt_users(id)",
    done: "boolean NOT NULL",
  },
  photos: {
    ...base,
    caption: "text",
    data: "text NOT NULL",
    at: "text NOT NULL",
  },
  events: { ...base, label: "text NOT NULL", at: "text NOT NULL" },
  notices: {
    ...base,
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    at: "text NOT NULL",
  },
};
const children = {
  comments: {
    id: "uuid PRIMARY KEY",
    placeId: "uuid NOT NULL REFERENCES jt_places(id)",
    authorId: "uuid NOT NULL REFERENCES jt_users(id)",
    text: "text NOT NULL",
    at: "text NOT NULL",
    editedAt: "text",
  },
  reactions: {
    placeId: "uuid NOT NULL REFERENCES jt_places(id)",
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
  },
  votes: {
    pollId: "uuid NOT NULL REFERENCES jt_polls(id)",
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    choice: "integer NOT NULL",
  },
  attendance: {
    activityId: "uuid NOT NULL REFERENCES jt_activities(id)",
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
    value: "text NOT NULL",
  },
  expense_participants: {
    expenseId: "uuid NOT NULL REFERENCES jt_expenses(id)",
    userId: "uuid NOT NULL REFERENCES jt_users(id)",
  },
};
const all = { ...defs, ...children },
  names = Object.keys(all),
  qi = (k) => '"' + k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase()) + '"',
  tbl = (k) => "jt_" + k;
const unique = {
  members: "UNIQUE (journey_id,user_id), UNIQUE (journey_id,color)",
  budgets: "UNIQUE (journey_id,category)",
  notices: "UNIQUE (journey_id,user_id)",
  reactions: "PRIMARY KEY (place_id,user_id)",
  votes: "PRIMARY KEY (poll_id,user_id,choice)",
  attendance: "PRIMARY KEY (activity_id,user_id)",
  expense_participants: "PRIMARY KEY (expense_id,user_id)",
};
export const schemaSQL =
  names
    .map(
      (k) =>
        `CREATE TABLE IF NOT EXISTS ${tbl(k)} (${Object.entries(all[k])
          .map(([n, t]) => `${qi(n)} ${t}`)
          .join(
            ", ",
          )}, row_order integer NOT NULL${unique[k] ? ", " + unique[k] : ""});`,
    )
    .join("\n") +
  "\n" +
  Object.keys(defs)
    .filter((k) => defs[k].journeyId)
    .map(
      (k) =>
        `CREATE INDEX IF NOT EXISTS ${tbl(k)}_journey_idx ON ${tbl(k)} (journey_id);`,
    )
    .join("\n");
function flatten(s) {
  const rows = Object.fromEntries(names.map((k) => [k, [...(s[k] || [])]]));
  for (const p of rows.places) {
    for (const c of p.comments || [])
      rows.comments.push({ ...c, placeId: p.id });
    for (const userId of p.reactions || [])
      rows.reactions.push({ placeId: p.id, userId });
  }
  for (const p of rows.polls)
    for (const [userId, choices] of Object.entries(p.votes || {}))
      for (const choice of choices)
        rows.votes.push({ pollId: p.id, userId, choice });
  for (const a of rows.activities)
    for (const [userId, value] of Object.entries(a.attendance || {}))
      rows.attendance.push({ activityId: a.id, userId, value });
  for (const e of rows.expenses)
    for (const userId of e.participants || [])
      rows.expense_participants.push({ expenseId: e.id, userId });
  return rows;
}
function unpack(rows) {
  const s = Object.fromEntries(Object.keys(defs).map((k) => [k, rows[k]]));
  const index = (k) => new Map(s[k].map((x) => [x.id, x]));
  const places = index("places"),
    polls = index("polls"),
    activities = index("activities"),
    expenses = index("expenses");
  for (const p of s.places) {
    p.comments = [];
    p.reactions = [];
  }
  for (const p of s.polls) p.votes = {};
  for (const a of s.activities) a.attendance = {};
  for (const e of s.expenses) e.participants = [];
  for (const { placeId, ...c } of rows.comments)
    places.get(placeId)?.comments.push(c);
  for (const r of rows.reactions)
    places.get(r.placeId)?.reactions.push(r.userId);
  for (const v of rows.votes) {
    const p = polls.get(v.pollId);
    if (p) (p.votes[v.userId] ??= []).push(v.choice);
  }
  for (const a of rows.attendance) {
    const p = activities.get(a.activityId);
    if (p) p.attendance[a.userId] = a.value;
  }
  for (const p of rows.expense_participants)
    expenses.get(p.expenseId)?.participants.push(p.userId);
  return s;
}
async function readRows(c) {
  const rows = {};
  for (const k of names) {
    const cols = Object.keys(all[k]);
    const r = await c.query(
      `SELECT ${cols.map((n) => `${qi(n)} AS "${n}"`).join(", ")} FROM ${tbl(k)} ORDER BY row_order`,
    );
    rows[k] = r.rows.map((row) => {
      if (k === "sessions") row.expires = Number(row.expires);
      return row;
    });
  }
  return unpack(rows);
}
async function writeRows(c, s) {
  const rows = flatten(s);
  for (const k of [...names].reverse()) await c.query(`DELETE FROM ${tbl(k)}`);
  for (const k of names) {
    const cols = Object.keys(all[k]);
    for (const [i, row] of rows[k].entries()) {
      const vals = cols.map((n) =>
        row[n] == null
          ? null
          : all[k][n].startsWith("jsonb")
            ? JSON.stringify(row[n])
            : row[n],
      );
      vals.push(i);
      await c.query(
        `INSERT INTO ${tbl(k)} (${cols.map(qi).join(", ")},row_order) VALUES (${vals.map((_, i) => "$" + (i + 1)).join(", ")})`,
        vals,
      );
    }
  }
}
export async function postgresStore(url) {
  const { default: pg } = await import("pg");
  const { Pool } = pg;
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query(schemaSQL);
    const result = await pool.query("SELECT current_database()");
    console.log("Connected database:", result.rows[0].current_database);
  } catch (e) {
    await pool.end();
    throw e;
  }
  return {
    kind: "PostgreSQL (relational tables)",
    async read() {
      const c = await pool.connect();
      try {
        await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        const s = await readRows(c);
        await c.query("COMMIT");
        return s;
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
    async change(fn) {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        await c.query("SELECT pg_advisory_xact_lock(20261213)");
        const s = await readRows(c);
        const result = await fn(s);
        await writeRows(c, s);
        await c.query("COMMIT");
        return result;
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}
export const adapterInternals = { flatten, unpack };
