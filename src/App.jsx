import { resourcePath } from "../shared/resources.mjs";
import {
  Budget,
  Checklist,
  Gallery,
  Recap,
  History,
  compressPhoto,
} from "./Extras.jsx";
import React, { useState, useEffect, createContext, useContext } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Landing } from "./Landing.jsx";
import { Weather } from "./Weather.jsx";
import { TripMap } from "./TripMap.jsx";
import { Icon, formatDate, Status, EmptyState } from "./UI.jsx";
const Context = createContext();
const useSession = () => useContext(Context);
async function api(path, method = "GET", body) {
  const r = await fetch("/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data;
  try {
    data = await r.json();
  } catch {
    throw Error("The server returned an invalid response.");
  }
  if (!r.ok) throw Error(data.error || "Request failed.");
  return data;
}
function useRequest() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
const ErrorText = ({ error }) =>
  error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
const Logo = () => (
  <Link className="brand" to="/">
    <img src="/assets/illustrations/logo.svg" width="34" height="34" alt="" />
    journey together.
  </Link>
);
function Field({
  label,
  name,
  type = "text",
  value,
  required = false,
  children,
  ...props
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || (
        <input
          name={name}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          {...props}
        />
      )}
    </label>
  );
}
function Select({ label, name, options, value }) {
  return (
    <Field label={label}>
      <select name={name} defaultValue={value}>
        {options.map((o) =>
          typeof o === "string" ? (
            <option key={o}>{o}</option>
          ) : (
            <option value={o.value} key={o.value}>
              {o.label}
            </option>
          ),
        )}
      </select>
    </Field>
  );
}
function Textarea({ label, name, value, required = false }) {
  return (
    <Field label={label}>
      <textarea
        name={name}
        defaultValue={value || ""}
        required={required}
        rows="3"
      />
    </Field>
  );
}
const readForm = (e) => Object.fromEntries(new FormData(e.currentTarget));
function Avatar({ user, color }) {
  return (
    <span className="avatar" style={{ background: color || "#7960ad" }}>
      {user.avatar ? <img src={user.avatar} alt="" /> : user.name[0]}
    </span>
  );
}
function ImageField({ name, label, existing }) {
  return (
    <div className="image-field">
      {existing && <img className="image-preview" src={existing} alt={label} />}
      <Field
        label={label}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
      />
      {existing && (
        <label>
          <input type="checkbox" name={name + "Remove"} /> Remove current image
        </label>
      )}
    </div>
  );
}
async function imageForm(b, name) {
  const f = b[name];
  delete b[name];
  if (b[name + "Remove"]) b[name] = "";
  else if (f?.size) b[name] = await compressPhoto(f);
  delete b[name + "Remove"];
  return b;
}
function CostField({ value }) {
  return (
    <Field
      label="Estimated cost (trip currency)"
      name="estimatedAmount"
      type="number"
      min="0"
      step="0.01"
      value={value == null ? "" : (value / 100).toFixed(2)}
    />
  );
}
function CommentEditor({ comment, save, busy }) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <form
      className="inline-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save(readForm(e).text)) setEditing(false);
      }}
    >
      <input
        aria-label="Edit comment"
        name="text"
        defaultValue={comment.text}
        required
        maxLength={500}
      />
      <button className="btn secondary" disabled={busy}>
        Save
      </button>
      <button
        type="button"
        className="text-btn"
        onClick={() => setEditing(false)}
      >
        Cancel
      </button>
    </form>
  ) : (
    <button className="text-btn" onClick={() => setEditing(true)}>
      Edit
    </button>
  );
}
function PollResult({ poll }) {
  const counts = poll.options.map(
    (_, i) => Object.values(poll.votes).filter((v) => v.includes(i)).length,
  );
  const max = Math.max(...counts);
  const winners = poll.options.filter((_, i) => counts[i] === max);
  return (
    <p className="small muted">
      {!max
        ? "No votes yet."
        : (winners.length > 1
            ? "Tie: "
            : poll.closed
              ? "Winner: "
              : "Leading: ") + winners.join(", ")}
    </p>
  );
}

function Shell({ children, trip }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, setUser } = useSession(),
    nav = useNavigate(),
    req = useRequest();
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Logo />
        <button
          className="btn secondary mobile-nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="workspace-nav"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon name="menu" /> Menu
        </button>
        <nav
          id="workspace-nav"
          className={menuOpen ? "workspace-nav is-open" : "workspace-nav"}
          aria-label="Main workspace"
          onClick={(e) => {
            if (e.target.closest("a")) setMenuOpen(false);
          }}
        >
          <div className="nav-group">
            <NavLink to="/dashboard" end>
              <Icon name="grid" /> My journeys
            </NavLink>
            <NavLink to="/profile" end>
              <Icon name="user" /> My profile
            </NavLink>
            {user.role === "admin" && (
              <NavLink to="/admin" end>
                <Icon name="shield" /> Admin panel
              </NavLink>
            )}
          </div>
          {trip && (
            <>
              <div className="current-journey">
                <span className="nav-label">CURRENT JOURNEY</span>
                <div className="current-journey-info">
                  {trip.cover ? (
                    <img src={trip.cover} alt="" />
                  ) : (
                    <span className="journey-icon">
                      <Icon name="pin" />
                    </span>
                  )}
                  <div>
                    <strong>{trip.name}</strong>
                    <small>
                      {trip.destination || "Destination to be decided"}
                    </small>
                  </div>
                </div>
                <Status value={trip.status} />
              </div>
              {[
                [
                  "PLAN",
                  [
                    ["overview", "Overview", "grid"],
                    ["wishlist", "Wishlist", "heart"],
                    ["polls", "Polls", "vote"],
                    ["itinerary", "Itinerary", "calendar"],
                    ["map", "Map", "map"],
                    ["weather", "Weather", "weather"],
                  ],
                ],
                [
                  "MANAGE",
                  [
                    ["members", "Members", "users"],
                    ["expenses", "Expenses", "wallet"],
                    ["budget", "Budget", "chart"],
                    ["checklist", "Checklist", "check"],
                  ],
                ],
                [
                  "MEMORIES & UPDATES",
                  [
                    ["gallery", "Gallery", "camera"],
                    ["recap", "Recap", "book"],
                    ["history", "Activity", "bell"],
                    ["settings", "Settings", "settings"],
                  ],
                ],
              ].map(([label, links]) => (
                <div className="nav-group" key={label}>
                  <span className="nav-label">{label}</span>
                  {links.map(([path, name, icon]) => (
                    <NavLink key={path} to={`/journeys/${trip.id}/${path}`} end>
                      <Icon name={icon} />
                      <span>{name}</span>
                      {path === "history" && !!trip.unreadCount && (
                        <span className="notice-count">{trip.unreadCount}</span>
                      )}
                    </NavLink>
                  ))}
                </div>
              ))}
            </>
          )}
        </nav>
        <div className="sidebar-account">
          <Avatar user={user} />
          <div>
            <strong>{user.name}</strong>
            <small className="muted">{user.role}</small>
          </div>
        </div>
        <button
          className="btn secondary"
          disabled={req.busy}
          onClick={() =>
            req.run(async () => {
              await api("/auth/logout", "POST");
              setUser(null);
              nav("/");
            })
          }
        >
          Sign out
        </button>
        <ErrorText error={req.error} />
      </aside>
      <main id="main" className="workspace workspace-main">
        {children}
      </main>
    </div>
  );
}
function Guard({ children }) {
  return useSession().user ? children : <Navigate to="/login" replace />;
}
function Auth({ register = false }) {
  const { user, setUser } = useSession(),
    nav = useNavigate(),
    req = useRequest();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <main className="auth-page">
      <Logo />
      <div className="auth-card card">
        <p className="eyebrow">YOUR NEXT ADVENTURE</p>
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">
          {register
            ? "Start planning your adventures together."
            : "Sign in to your shared journeys."}
        </p>
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = readForm(e);
            req.run(async () => {
              const r = await api(
                "/auth/" + (register ? "register" : "login"),
                "POST",
                data,
              );
              setUser(r.user);
              nav("/dashboard");
            });
          }}
        >
          {register && (
            <Field label="Name" name="name" required maxLength={80} />
          )}
          <Field
            label="Email"
            name="email"
            type="email"
            required
            autoComplete="email"
          />
          <Field
            label="Password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={register ? "new-password" : "current-password"}
          />
          <button className="btn primary" disabled={req.busy}>
            {req.busy
              ? "Please wait…"
              : register
                ? "Create account"
                : "Sign in"}
          </button>
          <ErrorText error={req.error} />
        </form>
        <p>
          {register ? "Already have an account?" : "New here?"}{" "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Register"}
          </Link>
        </p>
      </div>
    </main>
  );
}
const currencies = ["EUR", "USD", "UAH", "GBP", "PLN", "CZK", "JPY"],
  statuses = ["Idea", "Planning", "In progress", "Completed"];
function JourneyForm({ journey, onSave, busy }) {
  const [error, setError] = useState("");
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        try {
          await onSave(await imageForm(readForm(e), "cover"));
        } catch (err) {
          setError(err.message);
        }
      }}
    >
      <Field label="Journey name" name="name" required value={journey?.name} />
      <Field
        label="Destination (optional)"
        name="destination"
        value={journey?.destination}
      />
      <Textarea
        label="Description"
        name="description"
        value={journey?.description}
      />
      <div className="form-grid">
        <Field
          label="Start date"
          name="start"
          type="date"
          value={journey?.start}
        />
        <Field label="End date" name="end" type="date" value={journey?.end} />
        <Select
          label="Currency"
          name="currency"
          options={currencies}
          value={journey?.currency || "EUR"}
        />
        <Select
          label="Status"
          name="status"
          options={statuses}
          value={journey?.status || "Idea"}
        />
      </div>
      <ImageField
        name="cover"
        label="Journey cover (optional)"
        existing={journey?.cover}
      />
      <ErrorText error={error} />
      <button className="btn primary" disabled={busy}>
        {journey ? "Save changes" : "Create journey"}
      </button>
    </form>
  );
}
function Dashboard() {
  const { initial, user } = useSession(),
    nav = useNavigate(),
    [data, setData] = useState(initial.dashboard),
    [show, setShow] = useState(false),
    [filter, setFilter] = useState(""),
    req = useRequest();
  function refresh() {
    return req.run(async () => setData(await api("/journeys")));
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <Shell>
      <header className="workspace-heading">
        <div>
          <p className="eyebrow">YOUR SHARED SPACE</p>
          <h1>Hello, {user.name}!</h1>
          <p className="muted">Where are we going next?</p>
        </div>
        <button className="btn primary" onClick={() => setShow(!show)}>
          + New journey
        </button>
      </header>
      <ErrorText error={req.error} />
      {show && (
        <section className="card section-block">
          <h2>Create a journey</h2>
          <JourneyForm
            busy={req.busy}
            onSave={(b) =>
              req.run(async () => {
                const j = await api("/journeys", "POST", b);
                nav(`/journeys/${j.id}/overview`);
              })
            }
          />
        </section>
      )}
      <section className="section-block">
        <h2>Invitations</h2>
        {!data ? (
          <p>Loading…</p>
        ) : data.invitations.length === 0 ? (
          <p className="muted">No pending invitations.</p>
        ) : (
          data.invitations.map((i) => (
            <article className="card compact-row" key={i.id}>
              <strong>{i.journeyName}</strong>
              <div className="actions">
                {["accepted", "declined"].map((s) => (
                  <button
                    className={
                      s === "accepted" ? "btn primary" : "btn secondary"
                    }
                    key={s}
                    disabled={req.busy}
                    onClick={() =>
                      req.run(async () => {
                        await api("/journeys/invitations/respond", "POST", {
                          id: i.id,
                          status: s,
                        });
                        setData(await api("/journeys"));
                      })
                    }
                  >
                    {s === "accepted" ? "Accept" : "Decline"}
                  </button>
                ))}
              </div>
            </article>
          ))
        )}
      </section>
      <section>
        <div className="compact-row">
          <h2>My journeys</h2>
          <input
            placeholder="Search journeys"
            aria-label="Search journeys"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="trip-grid">
          {data?.journeys
            .filter((j) => j.name.toLowerCase().includes(filter.toLowerCase()))
            .map((j, i) => (
              <Link
                className="card trip-card"
                to={`/journeys/${j.id}/overview`}
                key={j.id}
              >
                <div className={"journey-cover cover-" + (i % 3)}>
                  {j.cover && (
                    <img className="cover-image" src={j.cover} alt="" />
                  )}
                  <Status value={j.status} />
                  <span aria-hidden="true">✈</span>
                </div>
                <div className="card-body">
                  <h3>{j.name}</h3>
                  <p className="muted">
                    {j.destination || "Destination to be decided"}
                  </p>
                  <small className="muted">
                    {j.memberCount} {j.memberCount === 1 ? "member" : "members"}{" "}
                    · {j.start ? formatDate(j.start) : "Dates flexible"}
                  </small>
                </div>
              </Link>
            ))}
        </div>
        {data &&
          !data.journeys.some((j) =>
            j.name.toLowerCase().includes(filter.toLowerCase()),
          ) && (
            <EmptyState
              title={filter ? "No journeys found" : "No journeys yet"}
              text={
                filter
                  ? "Try another search."
                  : "Create your first journey to get started."
              }
              onClear={filter ? () => setFilter("") : undefined}
            />
          )}
      </section>
    </Shell>
  );
}
function Profile() {
  const { user, setUser } = useSession(),
    req = useRequest();
  return (
    <Shell>
      <h1>My profile</h1>
      <section className="card section-block">
        <p className="muted">{user.email}</p>
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const b = readForm(e);
            req.run(async () => {
              const r = await api(
                "/auth/profile",
                "PATCH",
                await imageForm(b, "avatar"),
              );
              setUser(r.user);
            });
          }}
        >
          <Avatar user={user} />
          <Field label="Name" name="name" value={user.name} required />
          <ImageField
            name="avatar"
            label="Profile photo"
            existing={user.avatar}
          />
          <button className="btn primary" disabled={req.busy}>
            Save profile
          </button>
          <ErrorText error={req.error} />
        </form>
      </section>
    </Shell>
  );
}
const money = (c, currency) => `${currency} ${(c / 100).toFixed(2)}`;
function Trip() {
  const { id, tab = "overview" } = useParams(),
    { user, initial } = useSession(),
    nav = useNavigate(),
    [data, setData] = useState(
      initial.journey?.id === id ? initial.journey : null,
    ),
    [coords, setCoords] = useState(null),
    req = useRequest();
  useEffect(() => {
    setData(initial.journey?.id === id ? initial.journey : null);
    req.run(async () => setData(await api("/journeys/" + id)));
  }, [id]);
  const act = (action, b = {}) =>
    req.run(async () => {
      const route = resourcePath(id, action, b);
      const d = await api(route.path, route.method, b);
      if (d) setData(d);
      else nav("/dashboard");
      return true;
    });
  if (!data)
    return (
      <Shell>
        <ErrorText error={req.error} />
        {!req.error && <p>Loading journey…</p>}
      </Shell>
    );
  const d = data,
    owner = d.ownerId === user.id,
    person = (id) =>
      d.members.find((m) => m.id === id)?.name || "Former member",
    can = (x) => owner || x.authorId === user.id,
    ctx = { d, act, owner, user, person, can, busy: req.busy };
  return (
    <Shell trip={d}>
      <header className="workspace-heading">
        <div>
          <p className="eyebrow">
            <Link to="/dashboard">MY JOURNEYS</Link> / {d.status.toUpperCase()}
          </p>
          <h1>{d.name}</h1>
          <p className="muted">
            {d.destination || "Destination to be decided"} · {d.members.length}{" "}
            {d.members.length === 1 ? "member" : "members"}
          </p>
        </div>
        <button
          className="btn secondary"
          disabled={req.busy}
          onClick={() =>
            req.run(async () => setData(await api("/journeys/" + id)))
          }
        >
          Refresh
        </button>
      </header>
      <ErrorText error={req.error} />
      {tab === "overview" && (
        <>
          <div className="trip-banner">
            {d.cover && <img className="cover-image" src={d.cover} alt="" />}
            <div>
              <Status value={d.status} />
              <h2>{d.name}</h2>
              <p>{d.description}</p>
              <p>
                {d.start ? formatDate(d.start) : "Flexible dates"}{" "}
                {d.end && `– ${formatDate(d.end)}`}
              </p>
              <div className="banner-companions">
                {d.members.map((m) => (
                  <Avatar key={m.id} user={m} color={m.color} />
                ))}{" "}
                <span>
                  {d.members.length} travel{" "}
                  {d.members.length === 1 ? "companion" : "companions"}
                </span>
              </div>
            </div>
          </div>
          <div className="stats section-block">
            {[
              ["Wishlist", d.places.length, "wishlist"],
              ["Activities", d.activities.length, "itinerary"],
              ["Polls", d.polls.length, "polls"],
              [
                "Expenses",
                money(
                  d.expenses.reduce((a, e) => a + e.cents, 0),
                  d.currency,
                ),
                "expenses",
              ],
            ].map(([label, val, path]) => (
              <Link key={path} to={`/journeys/${id}/${path}`} className="card">
                <span className="stat-icon">
                  <Icon
                    name={
                      {
                        wishlist: "heart",
                        itinerary: "calendar",
                        polls: "vote",
                        expenses: "wallet",
                      }[path]
                    }
                  />
                </span>
                <p>{label}</p>
                <strong>{val}</strong>
              </Link>
            ))}
          </div>
          <Weather destination={d.destination} />
        </>
      )}
      {tab === "wishlist" && <Wishlist {...ctx} />}{" "}
      {tab === "polls" && <Polls {...ctx} />}{" "}
      {tab === "itinerary" && <Itinerary {...ctx} />}{" "}
      {tab === "expenses" && <Expenses {...ctx} />}{" "}
      {tab === "weather" && <Weather destination={d.destination} />}{" "}
      {tab === "map" && (
        <>
          <TripMap
            key={d.id}
            destination={d.destination}
            places={d.places}
            activities={d.activities}
            members={d.members}
            onPick={(lat, lng, details = {}) =>
              setCoords({ lat, lng, ...details })
            }
          />
          <section className="card section-block" id="map-place-form">
            <h2>Add a place from the map</h2>
            <p className="muted">
              Click the map or choose a search result to set coordinates.
            </p>
            <PlaceForm
              key={
                coords
                  ? `${coords.lat},${coords.lng},${coords.name || ""}`
                  : "empty"
              }
              coords={coords}
              busy={req.busy}
              save={(b) => act("addPlace", b)}
            />
          </section>
        </>
      )}{" "}
      {tab === "members" && <Members {...ctx} />}{" "}
      {tab === "budget" && <Budget {...ctx} />}{" "}
      {tab === "checklist" && <Checklist {...ctx} />}{" "}
      {tab === "gallery" && <Gallery {...ctx} />}{" "}
      {tab === "recap" && <Recap {...ctx} />}{" "}
      {tab === "history" && <History {...ctx} />}{" "}
      {tab === "settings" && (
        <section className="card">
          <h2>Journey settings</h2>
          {owner ? (
            <>
              <JourneyForm
                journey={d}
                busy={req.busy}
                onSave={(b) => act("updateJourney", b)}
              />
              <div className="danger-zone">
                <h3>Danger zone</h3>
                <p className="muted">
                  Permanently delete this journey and its shared data.
                </p>
                <button
                  className="btn danger"
                  disabled={req.busy}
                  onClick={() => {
                    if (window.confirm("Delete this journey and its data?"))
                      act("deleteJourney");
                  }}
                >
                  Delete journey
                </button>
              </div>
            </>
          ) : (
            <p>Only the journey owner can edit these settings.</p>
          )}
        </section>
      )}
    </Shell>
  );
}
const categories = [
  "Attraction",
  "Food",
  "Nature",
  "Accommodation",
  "Entertainment",
  "Shopping",
  "Other",
];
function PlaceForm({ place, coords, save, busy }) {
  const [error, setError] = useState("");
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget,
          b = readForm(e);
        try {
          setError("");
          if ((await save(await imageForm(b, "image"))) && !place) f.reset();
        } catch (err) {
          setError(err.message);
        }
      }}
    >
      <Field
        label="Place name"
        name="name"
        required
        value={place?.name ?? coords?.name}
      />
      <Select
        label="Category"
        name="category"
        options={categories}
        value={place?.category || "Attraction"}
      />
      <Field
        label="Address"
        name="address"
        value={place?.address ?? coords?.address}
      />
      <Textarea label="Notes" name="description" value={place?.description} />
      <Field
        label="Website (optional)"
        name="website"
        type="url"
        value={place?.website}
      />
      <CostField value={place?.estimatedCents} />
      <ImageField
        name="image"
        label="Place photo (optional)"
        existing={place?.image}
      />
      <ErrorText error={error} />
      <div className="form-grid">
        <Field
          label="Latitude (optional)"
          name="lat"
          type="number"
          step="any"
          min="-90"
          max="90"
          value={coords?.lat ?? place?.lat}
        />
        <Field
          label="Longitude (optional)"
          name="lng"
          type="number"
          step="any"
          min="-180"
          max="180"
          value={coords?.lng ?? place?.lng}
        />
      </div>
      <button className="btn primary" disabled={busy}>
        {place ? "Save place" : "Add place"}
      </button>
    </form>
  );
}
function Wishlist({ d, act, user, person, can, busy }) {
  const [search, setSearch] = useState(""),
    [cat, setCat] = useState("all"),
    [editing, setEditing] = useState(null);
  const filtered = d.places.filter(
    (p) =>
      p.name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (cat === "all" || p.category === cat),
  );
  return (
    <>
      <h2>Wishlist</h2>
      <p className="muted">Collect places you want to explore together.</p>
      <details className="card section-block">
        <summary>Add a place</summary>
        <PlaceForm busy={busy} save={(b) => act("addPlace", b)} />
      </details>
      <div className="inline-form">
        <input
          aria-label="Search places"
          placeholder="Search places"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Category"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {!filtered.length && (
        <EmptyState
          title={d.places.length ? "No places found" : "No places yet"}
          text={
            d.places.length
              ? "Try another search or category."
              : "Add your first place to the wishlist."
          }
          onClear={
            d.places.length
              ? () => {
                  setSearch("");
                  setCat("all");
                }
              : undefined
          }
        />
      )}
      <div className="trip-grid wishlist-grid">
        {filtered.map((p) => (
          <article className="card" key={p.id}>
            <div className="compact-row">
              <span
                className="tag"
                style={{
                  borderLeft: `4px solid ${d.members.find((m) => m.id === p.authorId)?.color || "#65509d"}`,
                }}
              >
                {p.category}
              </span>
              <small>{person(p.authorId)}</small>
            </div>
            <h3>{p.name}</h3>
            {p.image ? (
              <img className="place-image" src={p.image} alt={p.name} />
            ) : (
              <div className="place-placeholder" aria-hidden="true">
                <Icon name="pin" />
              </div>
            )}
            <p>{p.address}</p>
            {p.website && (
              <p>
                <a href={p.website} target="_blank" rel="noreferrer">
                  Visit website
                </a>
              </p>
            )}
            {p.estimatedCents != null && (
              <p>Estimated: {money(p.estimatedCents, d.currency)}</p>
            )}
            <p>{p.description}</p>
            <div className="actions">
              <Link
                className="text-btn"
                to={`/journeys/${d.id}/itinerary?place=${p.id}`}
              >
                Plan this place
              </Link>
              <Link
                className="text-btn"
                to={`/journeys/${d.id}/polls?place=${p.id}`}
              >
                Vote on this place
              </Link>
            </div>
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => act("react", { id: p.id })}
            >
              {p.reactions.includes(user.id) ? "♥" : "♡"} {p.reactions.length}
            </button>
            {can(p) && (
              <div className="actions">
                <button
                  className="text-btn"
                  onClick={() => setEditing(editing === p.id ? null : p.id)}
                >
                  Edit
                </button>
                <button
                  className="text-btn danger"
                  disabled={busy}
                  onClick={() => act("deletePlace", { id: p.id })}
                >
                  Delete
                </button>
              </div>
            )}
            {editing === p.id && (
              <PlaceForm
                place={p}
                busy={busy}
                save={async (b) => {
                  if (await act("editPlace", { id: p.id, ...b }))
                    setEditing(null);
                }}
              />
            )}
            <details className="comments-panel">
              <summary>Comments ({p.comments.length})</summary>
              {p.comments.map((c) => (
                <div className="comment" key={c.id}>
                  <small>
                    {person(c.authorId)} · {c.at?.slice(0, 10)}{" "}
                    {c.editedAt && " (edited)"}
                  </small>
                  <p>{c.text}</p>
                  {can(c) && (
                    <CommentEditor
                      comment={c}
                      busy={busy}
                      save={(text) =>
                        act("editComment", { id: p.id, commentId: c.id, text })
                      }
                    />
                  )}
                  {can(c) && (
                    <button
                      className="text-btn danger"
                      disabled={busy}
                      onClick={() =>
                        act("deleteComment", { id: p.id, commentId: c.id })
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <form
                className="inline-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    b = readForm(e);
                  if (await act("comment", { id: p.id, ...b })) f.reset();
                }}
              >
                <input
                  name="text"
                  required
                  maxLength={500}
                  placeholder="Write a comment"
                  aria-label="Comment"
                />
                <button className="btn secondary" disabled={busy}>
                  Send
                </button>
              </form>
            </details>
          </article>
        ))}
      </div>
    </>
  );
}
function Polls({ d, act, user, can, busy }) {
  const [params] = useSearchParams(),
    selectedPlace = d.places.find((p) => p.id === params.get("place"));
  return (
    <>
      <h2>Polls</h2>
      <details
        className="card section-block"
        open={!!selectedPlace || undefined}
      >
        <summary>Create a poll</summary>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget,
              b = readForm(e);
            if (await act("addPoll", { ...b, multiple: b.multiple === "on" }))
              f.reset();
          }}
        >
          <Field
            label="Question"
            name="question"
            required
            value={selectedPlace ? `Visit ${selectedPlace.name}?` : undefined}
          />
          <Textarea
            label="Options (one per line)"
            name="options"
            required
            value={selectedPlace ? "Yes\nNo" : undefined}
          />
          <Field label="Deadline (optional)" name="deadline" type="date" />
          <label>
            <input name="multiple" type="checkbox" /> Allow multiple choices
          </label>
          <button className="btn primary" disabled={busy}>
            Create poll
          </button>
        </form>
      </details>
      {!d.polls.length && (
        <EmptyState
          title="No polls yet"
          text="Create a poll to make a decision together."
        />
      )}
      <div className="trip-grid polls-grid">
        {d.polls.map((p) => (
          <article className="card" key={p.id}>
            <h3>{p.question}</h3>
            <PollResult poll={p} />
            <small className="muted">
              {p.closed ? "Closed" : "Deadline: " + (p.deadline || "Not set")} ·{" "}
              {Object.keys(p.votes).length} voted
            </small>
            <form
              className="form-stack"
              key={JSON.stringify(p.votes[user.id])}
              onSubmit={(e) => {
                e.preventDefault();
                const selected = new FormData(e.currentTarget)
                  .getAll("choice")
                  .map(Number);
                act("vote", { id: p.id, selected });
              }}
            >
              {p.options.map((o, i) => {
                const votes = Object.values(p.votes).filter((v) =>
                    v.includes(i),
                  ).length,
                  percentage = Object.keys(p.votes).length
                    ? Math.round((votes / Object.keys(p.votes).length) * 100)
                    : 0;
                return (
                  <div key={i} className="poll-option">
                    <label className="poll-choice">
                      <input
                        type={p.multiple ? "checkbox" : "radio"}
                        name="choice"
                        value={i}
                        defaultChecked={p.votes[user.id]?.includes(i)}
                        disabled={p.closed}
                      />{" "}
                      {o}
                    </label>
                    <div className="poll-result">
                      <progress
                        value={percentage}
                        max="100"
                        aria-label={`${o} ${percentage}%`}
                      />
                      <small>
                        {votes} · {percentage}%
                      </small>
                    </div>
                  </div>
                );
              })}
              <button className="btn primary" disabled={busy || p.closed}>
                Submit vote
              </button>
            </form>
            {can(p) && (
              <div className="actions">
                <button
                  className="text-btn"
                  disabled={busy || p.closed}
                  onClick={() => act("closePoll", { id: p.id })}
                >
                  Close poll
                </button>
                <button
                  className="text-btn danger"
                  disabled={busy}
                  onClick={() => act("deletePoll", { id: p.id })}
                >
                  Delete
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
function ActivityForm({ d, save, busy, a, selectedPlace }) {
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget,
          b = readForm(e);
        if ((await save(b)) && !a) f.reset();
      }}
    >
      <Field
        label="Activity"
        name="name"
        required
        value={a?.name ?? selectedPlace?.name}
      />
      <Field
        label="Date"
        name="day"
        type="date"
        required
        value={a?.day || d.start}
      />
      <div className="form-grid">
        <Field
          label="Start time"
          name="startTime"
          type="time"
          required
          value={a?.startTime}
        />
        <Field
          label="End time (optional)"
          name="endTime"
          type="time"
          value={a?.endTime}
        />
      </div>
      <CostField value={a?.estimatedCents ?? selectedPlace?.estimatedCents} />
      <Select
        label="Wishlist place (optional)"
        name="placeId"
        value={a?.placeId || selectedPlace?.id || ""}
        options={[
          { value: "", label: "None" },
          ...d.places.map((p) => ({ value: p.id, label: p.name })),
        ]}
      />
      <button className="btn primary" disabled={busy}>
        {a ? "Save" : "Add activity"}
      </button>
    </form>
  );
}
function Itinerary({ d, act, can, user, person, busy }) {
  const [params] = useSearchParams(),
    selectedPlace = d.places.find((p) => p.id === params.get("place"));
  const [day, setDay] = useState(""),
    [edit, setEdit] = useState(null);
  return (
    <>
      <h2>Itinerary</h2>
      <details
        className="card section-block"
        open={!!selectedPlace || undefined}
      >
        <summary>Add an activity</summary>
        <ActivityForm
          selectedPlace={selectedPlace}
          d={d}
          busy={busy}
          save={(b) => act("addActivity", b)}
        />
      </details>
      <label className="inline-form">
        Filter by day{" "}
        <input
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
        <button className="btn secondary" onClick={() => setDay("")}>
          All days
        </button>
      </label>
      {!d.activities.some((a) => !day || day === a.day) && (
        <EmptyState
          title="No activities for this day"
          text="Choose another date or add an activity."
          onClear={day ? () => setDay("") : undefined}
        />
      )}
      <ol className="activity-list timeline-list">
        {d.activities
          .filter((a) => !day || day === a.day)
          .map((a, index, rows) => (
            <li className="timeline-item" key={a.id}>
              {(index === 0 || rows[index - 1].day !== a.day) && (
                <h3 className="timeline-day">
                  <Icon name="calendar" /> {formatDate(a.day)}
                </h3>
              )}
              <article className="card timeline-card">
                <span className="tag">
                  {a.startTime} {a.endTime && `– ${a.endTime}`}
                </span>
                <h3>
                  {a.done ? "✓ " : ""}
                  {a.name}
                </h3>
                <p>
                  {a.placeId && d.places.find((p) => p.id === a.placeId)?.name
                    ? `${d.places.find((p) => p.id === a.placeId).name} · `
                    : ""}
                  Added by {person(a.authorId)}
                </p>
                {a.estimatedCents != null && (
                  <p>Estimated: {money(a.estimatedCents, d.currency)}</p>
                )}
                <div className="actions">
                  {["yes", "no", "maybe"].map((v) => (
                    <button
                      className={
                        "btn " +
                        (a.attendance[user.id] === v ? "primary" : "secondary")
                      }
                      key={v}
                      disabled={busy}
                      onClick={() => act("attendance", { id: a.id, value: v })}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <p className="small muted">
                  {Object.entries(a.attendance)
                    .map(([id, v]) => `${person(id)}: ${v}`)
                    .join(" · ")}
                </p>
                {can(a) && (
                  <div className="actions">
                    <button
                      className="text-btn"
                      onClick={() => setEdit(edit === a.id ? null : a.id)}
                    >
                      Edit
                    </button>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        act("moveActivity", { id: a.id, direction: "up" })
                      }
                    >
                      ↑ Earlier in list
                    </button>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        act("moveActivity", { id: a.id, direction: "down" })
                      }
                    >
                      ↓ Later in list
                    </button>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() => act("doneActivity", { id: a.id })}
                    >
                      {a.done ? "Mark pending" : "Mark done"}
                    </button>
                    <button
                      className="text-btn danger"
                      disabled={busy}
                      onClick={() => act("deleteActivity", { id: a.id })}
                    >
                      Delete
                    </button>
                  </div>
                )}
                {edit === a.id && (
                  <ActivityForm
                    a={a}
                    d={d}
                    busy={busy}
                    save={async (b) => {
                      if (await act("editActivity", { id: a.id, ...b }))
                        setEdit(null);
                    }}
                  />
                )}
              </article>
            </li>
          ))}
      </ol>
    </>
  );
}
function ExpenseForm({ d, save, busy, e, user }) {
  return (
    <form
      className="form-stack"
      onSubmit={async (ev) => {
        ev.preventDefault();
        const f = ev.currentTarget,
          b = readForm(ev);
        if (
          (await save({
            ...b,
            participants: new FormData(f).getAll("participants"),
          })) &&
          !e
        )
          f.reset();
      }}
    >
      <Field label="Expense name" name="name" required value={e?.name} />
      <div className="form-grid">
        <Field
          label={"Amount (" + d.currency + ")"}
          name="amount"
          type="number"
          required
          min="0.01"
          step="0.01"
          value={e ? (e.cents / 100).toFixed(2) : ""}
        />
        <Field label="Date" name="day" type="date" value={e?.day} />
      </div>
      <Select
        label="Category"
        name="category"
        options={[
          "Food",
          "Transport",
          "Accommodation",
          "Tickets",
          "Shopping",
          "Other",
        ]}
        value={e?.category || "Food"}
      />
      <Select
        label="Paid by"
        name="payerId"
        value={e?.payerId || user.id}
        options={d.members.map((m) => ({ value: m.id, label: m.name }))}
      />
      <fieldset>
        <legend>Split between selected members</legend>
        {d.members.map((m) => (
          <label className="check-row" key={m.id}>
            <input
              name="participants"
              type="checkbox"
              value={m.id}
              defaultChecked={e ? e.participants.includes(m.id) : true}
            />
            {m.name}
          </label>
        ))}
      </fieldset>
      <button className="btn primary" disabled={busy}>
        {e ? "Save expense" : "Add expense"}
      </button>
    </form>
  );
}
function Expenses({ d, act, person, can, user, owner, busy }) {
  const [edit, setEdit] = useState(null);
  return (
    <>
      <h2>Shared expenses</h2>
      <p className="muted">Keep track of your shared spending.</p>
      <div className="stats stats-three section-block">
        {[
          [
            "Total expenses",
            d.expenses.reduce((n, e) => n + e.cents, 0),
            "wallet",
          ],
          [
            "You paid",
            d.expenses
              .filter((e) => e.payerId === user.id)
              .reduce((n, e) => n + e.cents, 0),
            "card",
          ],
          [
            (d.net[user.id] || 0) < 0 ? "You owe" : "You are owed",
            Math.abs(d.net[user.id] || 0),
            "chart",
          ],
        ].map(([label, value, icon]) => (
          <div className="card" key={label}>
            <span className="stat-icon">
              <Icon name={icon} />
            </span>
            <p>{label}</p>
            <strong>{money(value, d.currency)}</strong>
          </div>
        ))}
      </div>
      <div className="two-col">
        <section className="card">
          <h3>Balances</h3>
          {Object.entries(d.net).map(([id, c]) => (
            <div className="compact-row" key={id}>
              <span>{person(id)}</span>
              <strong className={c < 0 ? "negative" : "positive"}>
                {money(c, d.currency)}
              </strong>
            </div>
          ))}
        </section>
        <section className="card">
          <h3>Who owes whom</h3>
          {d.debts.length === 0 ? (
            <p className="muted">All settled.</p>
          ) : (
            d.debts.map((x) => (
              <div className="comment" key={x.fromId + x.toId + x.cents}>
                <p>
                  {person(x.fromId)} → {person(x.toId)}{" "}
                  <strong>{money(x.cents, d.currency)}</strong>
                </p>
                {(owner || x.fromId === user.id) && (
                  <form
                    className="inline-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("settle", { ...x, amount: readForm(e).amount });
                    }}
                  >
                    <input
                      aria-label="Repayment amount"
                      type="number"
                      min="0.01"
                      max={(x.cents / 100).toFixed(2)}
                      step="0.01"
                      name="amount"
                      defaultValue={(x.cents / 100).toFixed(2)}
                      required
                    />
                    <button className="btn secondary" disabled={busy}>
                      Record repayment
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </section>
      </div>
      <details className="card section-block">
        <summary>Add an expense</summary>
        <ExpenseForm
          d={d}
          user={user}
          busy={busy}
          save={(b) => act("addExpense", b)}
        />
      </details>
      <section className="card section-block">
        <h3>Expense history</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Expense</th>
                <th>Date</th>
                <th>Paid by</th>
                <th>Participants</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {d.expenses.map((e) => (
                <tr key={e.id}>
                  <td>
                    {e.name}
                    <small className="muted"> · {e.category}</small>
                  </td>
                  <td>{e.day ? formatDate(e.day) : "—"}</td>
                  <td>{person(e.payerId)}</td>
                  <td>{e.participants.map(person).join(", ")}</td>
                  <td>{money(e.cents, d.currency)}</td>
                  <td>
                    {can(e) && (
                      <>
                        <button
                          className="text-btn"
                          onClick={() => setEdit(edit === e.id ? null : e.id)}
                        >
                          Edit
                        </button>
                        <button
                          className="text-btn danger"
                          disabled={busy}
                          onClick={() => act("deleteExpense", { id: e.id })}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan="4">Total</th>
                <td>
                  {money(
                    d.expenses.reduce((s, e) => s + e.cents, 0),
                    d.currency,
                  )}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {edit && (
          <ExpenseForm
            key={edit}
            e={d.expenses.find((e) => e.id === edit)}
            user={user}
            d={d}
            busy={busy}
            save={async (b) => {
              if (await act("editExpense", { id: edit, ...b })) setEdit(null);
            }}
          />
        )}
      </section>
      <section className="card section-block">
        <h3>Repayment history</h3>
        {d.settlements.map((s) => (
          <p key={s.id}>
            {person(s.fromId)} → {person(s.toId)} · {money(s.cents, d.currency)}
          </p>
        ))}
        <p className="muted small">
          Records only; no money is transferred by this application.
        </p>
      </section>
    </>
  );
}
function Members({ d, act, owner, busy }) {
  return (
    <section className="card">
      <h2>Members</h2>
      <ul className="members">
        {d.members.map((m) => (
          <li key={m.id}>
            <Avatar user={m} color={m.color} />
            <strong>{m.name}</strong>{" "}
            <small className="tag member-role">
              {m.id === d.ownerId ? "Owner" : "Member"}
            </small>
            {owner && m.id !== d.ownerId && (
              <button
                className="text-btn danger"
                disabled={busy}
                onClick={() => act("removeMember", { userId: m.id })}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {owner && (
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (await act("invite", readForm(e))) f.reset();
          }}
        >
          <Field
            label="Invite a registered user by email"
            name="email"
            type="email"
            required
          />
          <button className="btn primary" disabled={busy}>
            Send invitation
          </button>
        </form>
      )}
    </section>
  );
}
function Admin() {
  const { user } = useSession(),
    [data, setData] = useState(null),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    req = useRequest();
  useEffect(() => {
    if (user.role === "admin")
      req.run(async () => setData(await api("/admin")));
  }, []);
  if (user.role !== "admin")
    return (
      <Shell>
        <h1>Access denied</h1>
      </Shell>
    );
  const change = (path, method, b) =>
    req.run(async () => {
      await api(path, method, b);
      setData(await api("/admin"));
    });
  return (
    <Shell>
      <p className="eyebrow">SYSTEM MANAGEMENT</p>
      <h1>Admin panel</h1>
      <p className="muted">Manage users and moderate community content.</p>
      {data && (
        <div className="stats stats-three section-block">
          {[
            ["Total users", data.users.length, "users"],
            [
              "Active accounts",
              data.users.filter((u) => !u.blocked).length,
              "check",
            ],
            [
              "Blocked accounts",
              data.users.filter((u) => u.blocked).length,
              "shield",
            ],
          ].map(([label, value, icon]) => (
            <div className="card" key={label}>
              <span className="stat-icon">
                <Icon name={icon} />
              </span>
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <ErrorText error={req.error} />
      <section className="card section-block">
        <h2>Users</h2>
        <div className="inline-form">
          <input
            aria-label="Search users"
            placeholder="Name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Account status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All accounts</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data?.users
                .filter(
                  (u) =>
                    (u.name + " " + u.email)
                      .toLowerCase()
                      .includes(search.toLowerCase()) &&
                    (status === "all" || (status === "blocked") === u.blocked),
                )
                .map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td>
                      <Status value={u.blocked ? "Blocked" : "Active"} />{" "}
                      {u.role !== "admin" && (
                        <button
                          className="text-btn"
                          disabled={req.busy}
                          onClick={() =>
                            change(`/admin/users/${u.id}/block`, "POST", {
                              blocked: !u.blocked,
                            })
                          }
                        >
                          {u.blocked ? "Unblock" : "Block"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>Content moderation</h2>
        {data?.places.map((p) => (
          <article className="comment" key={p.id}>
            <p>
              {p.name} · {p.journey}
            </p>
            <button
              className="text-btn danger"
              disabled={req.busy}
              onClick={() => {
                if (window.confirm("Remove this place from the journey?"))
                  change("/admin/content/places/" + p.id, "DELETE");
              }}
            >
              Remove place
            </button>
            {p.comments.map((c) => (
              <p key={c.id}>
                {c.text}{" "}
                <button
                  className="text-btn danger"
                  disabled={req.busy}
                  onClick={() =>
                    change("/admin/content/comments/" + c.id, "DELETE")
                  }
                >
                  Remove comment
                </button>
              </p>
            ))}
          </article>
        ))}
        {data?.polls.map((p) => (
          <div className="comment" key={p.id}>
            {p.question}{" "}
            <button
              className="text-btn danger"
              disabled={req.busy}
              onClick={() => {
                if (window.confirm("Remove this poll?"))
                  change("/admin/content/polls/" + p.id, "DELETE");
              }}
            >
              Remove poll
            </button>
          </div>
        ))}
      </section>
    </Shell>
  );
}
export function App({ initial }) {
  const [user, setUser] = useState(initial.user);
  return (
    <Context.Provider
      value={{
        user,
        setUser,
        initial:
          user?.id === initial.user?.id
            ? initial
            : { user, dashboard: null, journey: null },
      }}
    >
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth key="login" />} />
        <Route path="/register" element={<Auth key="register" register />} />
        <Route
          path="/dashboard"
          element={
            <Guard>
              <Dashboard />
            </Guard>
          }
        />
        <Route
          path="/profile"
          element={
            <Guard>
              <Profile />
            </Guard>
          }
        />
        <Route
          path="/journeys/:id/:tab?"
          element={
            <Guard>
              <Trip />
            </Guard>
          }
        />
        <Route
          path="/admin"
          element={
            <Guard>
              <Admin />
            </Guard>
          }
        />
        <Route
          path="*"
          element={
            <main className="container">
              <h1>Page not found</h1>
              <Link to="/">Return home</Link>
            </main>
          }
        />
      </Routes>
    </Context.Provider>
  );
}
