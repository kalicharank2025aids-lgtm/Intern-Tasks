const API_URL = import.meta.env.VITE_API_URL || (
  import.meta.env.PROD
    ? "https://pulsework-backend-1-bkly.onrender.com/api"
    : "/api"
);
const API_BASE = API_URL.replace(/\/+$/, "");
export const REALTIME_ORIGIN = new URL(API_URL, window.location.origin).origin;

export async function api(path, options = {}) {
  const isForm = options.body instanceof FormData;
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body && !isForm ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }
  return data;
}

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}
