const byId = (resource, id) => `/api/${resource}/${encodeURIComponent(id)}`;
export const shiftApi = {
  list: (request, signal) => request("/api/shifts", { signal }),
  get: (request, id, signal) => request(byId("shifts", id), { signal }),
  save: (request, body, id) => request(id ? byId("shifts", id) : "/api/shifts", {
    method: id ? "PATCH" : "POST", body,
  }),
  remove: (request, id) => request(byId("shifts", id), { method: "DELETE" }),
};
export const assignmentApi = {
  list: (request, signal, own = false) => request(own ? "/api/assignments/my" : "/api/assignments", { signal }),
  get: (request, id, signal) => request(byId("assignments", id), { signal }),
  create: (request, body) => request("/api/assignments", { method: "POST", body }),
  remove: (request, id) => request(byId("assignments", id), { method: "DELETE" }),
};
