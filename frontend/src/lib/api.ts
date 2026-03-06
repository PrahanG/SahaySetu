const API_URL = "http://localhost:8000/api";

export async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  let token = null;
  if (typeof window !== "undefined") {
    token = localStorage.getItem("sahay_setu_token");
  }

  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Something went wrong");
  }

  return response.json();
}

export const api = {
  // Auth
  login: (data: any) => fetchWithAuth("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  signup: (data: any) => fetchWithAuth("/auth/signup", { method: "POST", body: JSON.stringify(data) }),
  getMe: () => fetchWithAuth("/auth/me"),

  // Organization
  getOrganization: () => fetchWithAuth("/organization/me"),
  updateOrganization: (data: any) => fetchWithAuth("/organization/", { method: "POST", body: JSON.stringify(data) }),

  // Grants
  getGrants: (minAmount: number = 0, maxAmount: number = 0) =>
    fetchWithAuth(`/grants/?min_amount=${minAmount}&max_amount=${maxAmount}`),
  getGrant: (id: string | number) => fetchWithAuth(`/grants/${id}`),
  getGrantOverview: (id: string | number) => fetchWithAuth(`/grants/${id}/overview`),
  discoverGrants: (keyword: string = "ai", minAmount: number = 0, maxAmount: number = 0) =>
    fetchWithAuth(`/grants/discover/live?keyword=${encodeURIComponent(keyword)}&min_amount=${minAmount}&max_amount=${maxAmount}`),

  // Applications
  getApplications: () => fetchWithAuth("/applications/"),
  getApplication: (id: string | number) => fetchWithAuth(`/applications/${id}`),
  createApplication: (data: any) => fetchWithAuth("/applications/", { method: "POST", body: JSON.stringify(data) }),
  updateApplication: (id: string | number, data: any) => fetchWithAuth(`/applications/${id}`, { method: "PUT", body: JSON.stringify(data) }),

  // Tasks
  getTasks: (applicationId: string | number) => fetchWithAuth(`/tasks/application/${applicationId}`),
  createTask: (data: any) => fetchWithAuth("/tasks/", { method: "POST", body: JSON.stringify(data) }),
  updateTask: (id: string | number, data: any) => fetchWithAuth(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTask: (id: string | number) => fetchWithAuth(`/tasks/${id}`, { method: "DELETE" }),
};
