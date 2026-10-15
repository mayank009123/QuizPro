const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

// VITE_API_URL should include the /api suffix, for example:
// http://localhost:5000/api (local) or https://api.example.com/api (production).
export const API_URL = (configuredApiUrl || "http://localhost:5000/api").replace(/\/+$/, "");
