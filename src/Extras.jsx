import React, { useState, useEffect } from "react";
import { Icon, EmptyState, formatDate } from "./UI.jsx";
const money = (n, c) => `${c} ${(n / 100).toFixed(2)}`;
const dataOf = (e) => Object.fromEntries(new FormData(e.currentTarget));
const categories = [
  "Accommodation",
  "Transport",
  "Food",
  "Tickets",
  "Shopping",
  "Other",
];
const formSubmit = (e, fn) => {
  e.preventDefault();
  const form = e.currentTarget;
  Promise.resolve(fn(dataOf(e))).then((ok) => {
    if (ok) form.reset();
  });
};
function Stat({ label, value }) {
  return (
    <article className="card">
      <span className="stat-icon"><Icon name={label === "Members" ? "users" : label === "Memories" ? "camera" : label === "Activities completed" ? "check" : "chart"} /></span>
      <p className="muted">{label}</p>
      <strong>{value}</strong>
    </article>
  );
}
function Bars({ rows, currency }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.planned, r.actual]));
  return (
    <div className="extra-bars">
      {rows.map((r) => (
        <div key={r.category}>
          <strong>{r.category}</strong>
          <div className="extra-bar-row">
            <span>Planned</span>
            <div className="extra-track">
              <div style={{ width: `${(r.planned / max) * 100}%` }} />
            </div>
            <span>{money(r.planned, currency)}</span>
          </div>
          <div className="extra-bar-row">
            <span>Actual</span>
            <div className="extra-track actual">
              <div style={{ width: `${(r.actual / max) * 100}%` }} />
            </div>
            <span>{money(r.actual, currency)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
function budgetRows(d) {
  return [
    ...new Set([
      ...d.budgets.map((x) => x.category),
      ...d.expenses.map((x) => x.category),
    ]),
  ]
    .sort()
    .map((category) => ({
      category,
      planned: d.budgets.find((x) => x.category === category)?.cents || 0,
      actual: d.expenses
        .filter((x) => x.category === category)
        .reduce((n, x) => n + x.cents, 0),
    }));
}
export function Budget({ d, owner, act, busy }) {
  const rows = budgetRows(d),
    planned = rows.reduce((n, x) => n + x.planned, 0),
    actual = rows.reduce((n, x) => n + x.actual, 0);
  return (
    <>
      <h2>Trip budget</h2>
      <p className="muted">
        Plan your spending and compare it with shared expenses.
      </p>
      <div className="stats stats-three section-block">
        <Stat label="Planned" value={money(planned, d.currency)} />
        <Stat label="Actual" value={money(actual, d.currency)} />
        <Stat
          label={!planned ? "Budget not set" : planned >= actual ? "Remaining" : "Over budget"}
          value={!planned ? "—" : money(Math.abs(planned - actual), d.currency)}
        />
      </div>
      {planned > 0 && <section className="card section-block"><div className="compact-row"><strong>Budget used</strong><strong className={actual > planned ? "negative" : "positive"}>{Math.round(actual / planned * 100)}%</strong></div><progress value={Math.min(actual, planned)} max={planned} aria-label="Budget used" /></section>}
      {owner && (
        <section className="card section-block">
          <h3>Set category budget</h3>
          <form
            className="form-stack"
            onSubmit={(e) => formSubmit(e, (b) => act("setBudget", b))}
          >
            <div className="form-grid">
              <label className="field">
                Category
                <select name="category">
                  {[
                    ...new Set([...categories, ...rows.map((x) => x.category)]),
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Amount ({d.currency})
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  max="9999999"
                  step="0.01"
                  required
                />
              </label>
            </div>
            <button className="btn primary" disabled={busy}>
              Save budget
            </button>
          </form>
          <p className="muted small">
            Saving an existing category replaces its planned amount.
          </p>
        </section>
      )}
      <section className="card section-block">
        <h3>Planned vs actual</h3>
        {rows.length ? (
          <Bars rows={rows} currency={d.currency} />
        ) : (
          <p className="muted">No budget categories or expenses yet.</p>
        )}
      </section>
      <section className="card">
        <h3>Category breakdown</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Planned</th>
                <th>Actual</th>
                <th>Remaining</th>
                {owner && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.category}>
                  <td>{r.category}</td>
                  <td>{money(r.planned, d.currency)}</td>
                  <td>{money(r.actual, d.currency)}</td>
                  <td className={r.planned < r.actual ? "negative" : "positive"}>{money(r.planned - r.actual, d.currency)}</td>
                  {owner && (
                    <td>
                      {d.budgets.find((x) => x.category === r.category) && (
                        <button
                          className="text-btn danger"
                          disabled={busy}
                          onClick={() =>
                            act("deleteBudget", {
                              id: d.budgets.find(
                                (x) => x.category === r.category,
                              ).id,
                            })
                          }
                        >
                          Remove plan
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th>Total</th><td>{money(planned, d.currency)}</td><td>{money(actual, d.currency)}</td><td>{money(planned - actual, d.currency)}</td>{owner && <td />}</tr></tfoot>
          </table>
        </div>
      </section>
    </>
  );
}
export function Checklist({ d, act, busy, person, can, owner, user }) {
  const [edit, setEdit] = useState(null),
    done = d.tasks.filter((x) => x.done).length;
  const [filter, setFilter] = useState("all");
  const filtered = d.tasks.filter((t) => filter === "all" || (filter === "pending" && !t.done) || (filter === "completed" && t.done) || (filter === "mine" && t.assigneeId === user.id));
  const selected = d.tasks.find((x) => x.id === edit);
  return (
    <>
      <h2>Shared checklist</h2>
      <p className="muted">
        Keep track of everything you need before the adventure.
      </p>
      <section className="card section-block">
        <div className="compact-row">
          <strong>
            {done} of {d.tasks.length} completed
          </strong>
          <span>
            {d.tasks.length ? Math.round((done / d.tasks.length) * 100) : 0}%
          </span>
        </div>
        <progress
          className="extra-progress"
          value={done}
          max={d.tasks.length || 1}
        />
      </section>
      <section className="card section-block">
        <h3>{selected ? "Edit task" : "Add a task"}</h3>
        <form
          key={edit || "new"}
          className="form-stack"
          onSubmit={(e) =>
            formSubmit(e, async (b) => {
              const ok = await act(selected ? "editTask" : "addTask", {
                ...b,
                id: edit,
              });
              if (ok) setEdit(null);
              return ok;
            })
          }
        >
          <label className="field">
            Task
            <input
              name="title"
              required
              maxLength="160"
              defaultValue={selected?.title || ""}
            />
          </label>
          <label className="field">
            Assigned to
            <select name="assigneeId" defaultValue={selected?.assigneeId || ""}>
              <option value="">Everyone</option>
              {d.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button className="btn primary" disabled={busy}>
              {selected ? "Save changes" : "Add task"}
            </button>
            {selected && (
              <button
                type="button"
                className="btn secondary"
                onClick={() => setEdit(null)}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
      <section className="card">
        <div className="compact-row"><h3>Tasks</h3><select aria-label="Filter tasks" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All tasks</option><option value="pending">Pending</option><option value="completed">Completed</option><option value="mine">My tasks</option></select></div>
        {!filtered.length && <p className="muted">No tasks match this filter.</p>}
        {filtered.map((t) => (
          <article className="extra-task" key={t.id}>
            <label className="check-row">
              <input
                type="checkbox"
                checked={t.done}
                disabled={
                  busy ||
                  !(
                    owner ||
                    t.authorId === user.id ||
                    t.assigneeId === user.id ||
                    !t.assigneeId
                  )
                }
                onChange={() => act("toggleTask", { id: t.id })}
              />
              <span>
                <span className={t.done ? "task-done" : ""}>{t.title}</span>
                <small className="muted">
                  {t.assigneeId ? person(t.assigneeId) : "Everyone"}
                </small>
              </span>
            </label>
            {can(t) && (
              <div className="actions">
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() => setEdit(t.id)}
                >
                  Edit
                </button>
                <button
                  className="text-btn danger"
                  disabled={busy}
                  onClick={() => act("deleteTask", { id: t.id })}
                >
                  Remove
                </button>
              </div>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
export async function compressPhoto(file) {
  if (
    !file ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG or WebP image under 12 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(Error("Cannot read this image."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      900 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL("image/jpeg", 0.82);
    for (let q = 0.7; data.length > 440000 && q >= 0.2; q -= 0.1)
      data = canvas.toDataURL("image/jpeg", q);
    if (data.length > 440000)
      throw Error("Image is too large after compression.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function Gallery({ d, act, busy, person, can }) {
  const [error, setError] = useState(""),
    [processing, setProcessing] = useState(false),
    [active, setActive] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const photo = d.photos.find((x) => x.id === active);
  return (
    <>
      <h2>Shared photo album</h2>
      <p className="muted">
        Save memories from your adventure. {d.photos.length}/12 photos.
      </p>
      <section className="card section-block">
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              b = dataOf(e);
            setProcessing(true);
            setError("");
            try {
              const data = await compressPhoto(file || b.photo);
              if (await act("addPhoto", { data, caption: b.caption })) {
                form.reset();
                setFile(null);
              }
            } catch (e) {
              setError(e.message);
            } finally {
              setProcessing(false);
            }
          }}
        >
          <div className="photo-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy && !processing) setFile(e.dataTransfer.files[0] || null); }}>
            <Icon name="camera" />
            <strong>Drop a photo here or choose a file</strong>
            {preview && <img src={preview} alt="Selected photo preview" />}
            {file && <small>{file.name}</small>}
            <label className="field">Choose a photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" disabled={busy || processing} onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          </div>
          <label className="field">
            Caption
            <input
              name="caption"
              maxLength="160"
              placeholder="A moment to remember"
            />
          </label>
          <button
            className="btn primary"
            disabled={busy || processing || !file || d.photos.length >= 12}
          >
            {processing ? "Preparing photo…" : "Add photo"}
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      </section>
      {photo && (
        <section className="card section-block">
          <button className="btn secondary" onClick={() => setActive(null)}>
            Close preview
          </button>
          <img
            className="extra-preview"
            src={photo.data}
            alt={photo.caption || "Journey photo"}
          />
          <p>{photo.caption}</p>
          <a
            className="btn secondary"
            href={photo.data}
            download="journey-photo.jpg"
          >
            Download photo
          </a>
        </section>
      )}
      <div className="extra-gallery">
        {d.photos.map((p) => (
          <article className="card" key={p.id}>
            <button
              className="extra-photo-button"
              onClick={() => setActive(p.id)}
            >
              <img
                src={p.data}
                alt={p.caption || "Journey photo"}
                loading="lazy"
              />
            </button>
            <h3>{p.caption || "Untitled memory"}</h3>
            <p className="muted small">Added by {person(p.authorId)}</p>
            {can(p) && (
              <button
                className="text-btn danger"
                disabled={busy}
                onClick={() => act("deletePhoto", { id: p.id })}
              >
                Remove photo
              </button>
            )}
          </article>
        ))}
      </div>
      {!d.photos.length && <p className="muted">Add your first memory.</p>}
    </>
  );
}
export function Recap({ d, person }) {
  const total = d.expenses.reduce((n, e) => n + e.cents, 0),
    done = d.activities.filter((a) => a.done).length;
  return (
    <>
      <h2>Journey recap</h2>
      <p className="muted">
        {{ Idea: "Your next adventure is taking shape.", Planning: "Live summary — your journey is being planned.", "In progress": "Live summary — the journey is still in progress.", Completed: "Your completed adventure, in numbers." }[d.status] || "Live journey summary."}
      </p>
      <div className="stats section-block">
        <Stat label="Members" value={d.members.length} />
        <Stat
          label="Activities completed"
          value={`${done}/${d.activities.length}`}
        />
        <Stat label="Total spent" value={money(total, d.currency)} />
        <Stat label="Memories" value={d.photos.length} />
      </div>
      <section className="card section-block">
        <h3>Journey highlights</h3>
        <p>
          {d.places.length} suggested {d.places.length === 1 ? "place" : "places"} · {d.polls.length} {d.polls.length === 1 ? "poll" : "polls"} · {d.tasks.filter((t) => t.done).length} completed {d.tasks.filter((t) => t.done).length === 1 ? "task" : "tasks"}
        </p>
        <p>{d.debts.length} outstanding suggested repayments</p>
        <p><strong>Budget remaining: </strong>{d.budgets.length ? money(d.budgets.reduce((n, x) => n + x.cents, 0) - total, d.currency) : "Not set"}</p>
        <Bars rows={budgetRows(d)} currency={d.currency} />
      </section>
      {d.photos.length > 0 && <section className="card section-block"><h3>Journey memories</h3><div className="extra-gallery">{d.photos.slice(0, 6).map((p) => <div key={p.id}><img className="recap-photo" src={p.data} alt={p.caption || "Journey memory"} /><small>{p.caption || "Untitled memory"}</small></div>)}</div></section>}
      <section className="card">
        <h3>Member contributions</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Places suggested</th>
                <th>Paid</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {d.members.map((m) => (
                <tr key={m.id}>
                  <td>{person(m.id)}</td>
                  <td>{d.places.filter((p) => p.authorId === m.id).length}</td>
                  <td>
                    {money(
                      d.expenses
                        .filter((e) => e.payerId === m.id)
                        .reduce((n, e) => n + e.cents, 0),
                      d.currency,
                    )}
                  </td>
                  <td>{money(d.net[m.id] || 0, d.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
export function History({ d, act, busy, person, user }) {
  const [filter, setFilter] = useState("all");
  const unreadIds = new Set(d.events.filter((e) => e.authorId !== user.id).slice(0, d.unreadCount).map((e) => e.id));
  const events = filter === "unread" ? d.events.filter((e) => unreadIds.has(e.id)) : d.events;
  const [localTime, setLocalTime] = useState(false);
  useEffect(() => setLocalTime(true), []);
  const day = (date) => localTime ? new Date(date).toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"}) : formatDate(date);
  return (
    <>
      <div className="compact-row">
        <div>
          <h2>Activity & notifications</h2>
          <p className="muted">
            {d.unreadCount} unread updates from other members. Refresh to
            retrieve new activity.
          </p>
        </div>
        <button
          className="btn secondary"
          disabled={busy || !d.unreadCount}
          onClick={() => act("readNotices")}
        >
          Mark as read
        </button>
      </div>
      <div className="actions history-filters">
        <button className={`btn ${filter === "all" ? "primary" : "secondary"}`} onClick={() => setFilter("all")}>All activity</button>
        <button className={`btn ${filter === "unread" ? "primary" : "secondary"}`} onClick={() => setFilter("unread")}>Unread ({d.unreadCount})</button>
      </div>
      <section className="card section-block">
        {!events.length && <p className="muted">{filter === "unread" ? "No unread updates." : "No recent activity yet."}</p>}
        {events.map((e, index) => (
          <React.Fragment key={e.id}>
            {(index === 0 || day(events[index - 1].at) !== day(e.at)) && <h3 className="event-day">{day(e.at)}</h3>}
            <article className={`extra-event${unreadIds.has(e.id) ? " unread-event" : ""}`}>
              <span className="event-icon"><Icon name={/photo/i.test(e.label) ? "camera" : /task/i.test(e.label) ? "check" : /expense|payment|repayment/i.test(e.label) ? "wallet" : /poll|vote/i.test(e.label) ? "vote" : /place/i.test(e.label) ? "pin" : "bell"} /></span>
              <div className="event-copy"><strong>{person(e.authorId)}</strong> <span>{e.label}</span>{unreadIds.has(e.id) && <small className="muted"> · New</small>}</div>
              <time dateTime={e.at} className="muted small">{localTime ? new Date(e.at).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"}) : e.at.slice(11, 16) + " UTC"}</time>
            </article>
          </React.Fragment>
        ))}
      </section>
    </>
  );
}
