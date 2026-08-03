// Shared API configuration for all frontend pages.
// Include this script BEFORE script.js / dashboard.js / auth.js in every HTML page:
//   <script src="api-config.js"></script>
//
// How it works:
// - While developing locally (opening files directly, or running on localhost),
//   it automatically points at your local backend on port 4000.
// - Once you deploy, set PRODUCTION_API_URL below to your real backend URL
//   (e.g. "https://api.uninets.com" or "https://uninets-backend.onrender.com").
//   Do NOT include a trailing slash.

const PRODUCTION_API_URL = "https://your-backend-domain-here.com"; // <-- update this when you deploy

const API_BASE_URL = (() => {
  const { hostname, protocol } = window.location;
  const isLocal =
    protocol === "file:" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "";

  return isLocal ? "http://localhost:4000" : PRODUCTION_API_URL;
})();