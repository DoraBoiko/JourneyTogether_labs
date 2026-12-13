import { resourceRoutes } from "../shared/resources.mjs";
const paths = {};
function add(method, path, summary, auth = true) {
  const names = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const operation = {
    summary,
    security: auth ? [{ sessionCookie: [] }] : [],
    parameters: names.map((name) => ({
      name,
      in: "path",
      required: true,
      schema: { type: "string" },
    })),
    responses: {
      200: { description: "JSON result" },
      400: { description: "Invalid data" },
      401: { description: "Sign in required" },
      403: { description: "Access denied" },
      404: { description: "Not found" },
    },
  };
  if (["POST", "PATCH"].includes(method))
    operation.requestBody = {
      required: false,
      content: {
        "application/json": {
          schema: { type: "object", additionalProperties: true },
        },
      },
    };
  (paths[path] ??= {})[method.toLowerCase()] = operation;
}
for (const name of ["register", "login", "logout"])
  add("POST", "/auth/" + name, name, false);
add("GET", "/auth/me", "Current account", false);
add("PATCH", "/auth/profile", "Update profile");
add("GET", "/journeys", "List journeys and invitations");
add("POST", "/journeys", "Create journey");
add("GET", "/journeys/{journeyId}", "Journey workspace");
add("POST", "/journeys/invitations/respond", "Accept or decline invitation");
add("GET", "/admin", "Administration");
add("POST", "/admin/users/{id}/block", "Block/unblock user");
add("DELETE", "/admin/content/{kind}/{id}", "Moderate content");
for (const [name, [method, path]] of Object.entries(resourceRoutes))
  add(method, "/journeys/{journeyId}" + path.replace(/:(\w+)/g, "{$1}"), name);
export const spec = {
  openapi: "3.0.3",
  info: {
    title: "Journey Together REST API",
    version: "2.0.0",
    description:
      "Local API. Sign in at /login before using authenticated endpoints. Payloads are validated by the server. See server/domain.mjs for field constraints.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "jt_session" },
    },
  },
  paths,
};
export function swaggerPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Journey Together API</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css"></head><body><div id="swagger-ui"></div><p><a href="/api/openapi.json">OpenAPI JSON</a> (Swagger UI requires internet)</p><script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui',withCredentials:true});</script></body></html>`;
}
