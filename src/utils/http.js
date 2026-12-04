/**
 * Central fetch wrapper for QuizPro API requests.
 *
 * Authentication uses a host-only HttpOnly cookie. Each local tab is redirected
 * to a unique *.localhost hostname, which gives that tab a separate cookie jar.
 * The JWT is never read or stored by frontend JavaScript.
 */
export function apiFetch(input, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("X-Requested-With", "QuizPro");
  headers.delete("Authorization");

  return fetch(input, {
    ...options,
    headers,
    credentials: "include",
  });
}
