const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

// The API uses the same generated hostname as this tab. Cookies are host-only,
// so tab-a.localhost and tab-b.localhost receive different HttpOnly cookies.
const apiUrl = new URL(configuredApiUrl || "http://localhost:5000/api");
if (
  typeof window !== "undefined" &&
  window.location.hostname.endsWith(".localhost") &&
  (apiUrl.hostname === "localhost" || apiUrl.hostname === "127.0.0.1")
) {
  apiUrl.hostname = window.location.hostname;
}

export const API_URL = apiUrl.toString().replace(/\/$/, "");
