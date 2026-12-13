// Shared REST contract: action -> resource, verb, path. No database access here.
export const resourceRoutes = {
  updateJourney: ["PATCH", ""],
  deleteJourney: ["DELETE", ""],
  invite: ["POST", "/invitations"],
  removeMember: ["DELETE", "/members/:userId"],
  addPlace: ["POST", "/places"],
  editPlace: ["PATCH", "/places/:id"],
  deletePlace: ["DELETE", "/places/:id"],
  comment: ["POST", "/places/:id/comments"],
  editComment: ["PATCH", "/places/:id/comments/:commentId"],
  deleteComment: ["DELETE", "/places/:id/comments/:commentId"],
  react: ["POST", "/places/:id/reactions"],
  addPoll: ["POST", "/polls"],
  vote: ["POST", "/polls/:id/votes"],
  closePoll: ["PATCH", "/polls/:id/close"],
  deletePoll: ["DELETE", "/polls/:id"],
  addActivity: ["POST", "/activities"],
  editActivity: ["PATCH", "/activities/:id"],
  deleteActivity: ["DELETE", "/activities/:id"],
  moveActivity: ["PATCH", "/activities/:id/order"],
  attendance: ["PATCH", "/activities/:id/attendance"],
  doneActivity: ["PATCH", "/activities/:id/completion"],
  addExpense: ["POST", "/expenses"],
  editExpense: ["PATCH", "/expenses/:id"],
  deleteExpense: ["DELETE", "/expenses/:id"],
  settle: ["POST", "/settlements"],
  setBudget: ["POST", "/budgets"],
  deleteBudget: ["DELETE", "/budgets/:id"],
  addTask: ["POST", "/tasks"],
  editTask: ["PATCH", "/tasks/:id"],
  toggleTask: ["PATCH", "/tasks/:id/completion"],
  deleteTask: ["DELETE", "/tasks/:id"],
  addPhoto: ["POST", "/photos"],
  deletePhoto: ["DELETE", "/photos/:id"],
  readNotices: ["PATCH", "/notices/read"],
};
export function resourcePath(jid, action, b = {}) {
  const route = resourceRoutes[action];
  if (!route) throw Error("Unknown resource operation.");
  const [method, path] = route;
  return {
    method,
    path:
      "/journeys/" +
      encodeURIComponent(jid) +
      path.replace(/:([a-zA-Z]+)/g, (_, key) => encodeURIComponent(b[key])),
  };
}
