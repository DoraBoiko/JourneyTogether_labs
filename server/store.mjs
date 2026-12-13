import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { dirname, resolve } from "node:path";
export const emptyState = () => ({
  users: [],
  sessions: [],
  journeys: [],
  members: [],
  invitations: [],
  places: [],
  polls: [],
  activities: [],
  expenses: [],
  settlements: [],
  budgets: [],
  tasks: [],
  photos: [],
  events: [],
  notices: [],
});
export async function createStore({
  url = process.env.DATABASE_URL,
  file = resolve("data/state.json"),
} = {}) {
  if (url) {
    const { postgresStore } = await import("./postgres.mjs");
    return postgresStore(url);
  }
  await mkdir(dirname(file), { recursive: true });
  let state;
  try {
    state = JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    state = emptyState();
    await writeFile(file, JSON.stringify(state, null, 2));
  }
  let tail = Promise.resolve();
  return {
    kind: "JSON file",
    async read() {
      await tail;
      return structuredClone(state);
    },
    change(fn) {
      const job = tail.then(async () => {
        const next = structuredClone(state);
        const result = await fn(next);
        await writeFile(file + ".tmp", JSON.stringify(next, null, 2));
        await rename(file + ".tmp", file);
        state = next;
        return result;
      });
      tail = job.catch(() => {});
      return job;
    },
    async close() {
      await tail;
    },
  };
}
