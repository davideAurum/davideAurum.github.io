// Draft Edge launcher. Keeps the host's address in this browser's localStorage and forwards to it.
// Nothing about the host is published: the page is the same for everyone, and it makes no
// network requests of its own (its CSP sets connect-src 'none').
//
//   /draftedge/           forwards to the saved address, or asks for one
//   /draftedge/#/league.html  forwards to that page of the app
//   /draftedge/?setup     shows the form even when an address is saved

const KEY = "draftedge.host";
const $ = (id) => document.getElementById(id);

function readSaved() {
  try {
    return normalize(localStorage.getItem(KEY) ?? "");
  } catch {
    return null;
  }
}

// Returns the origin (scheme, host, port) of an http(s) address, or null.
function normalize(text) {
  let value = text.trim();
  if (!value || /\s/.test(value)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    // A DNS name, an IPv4 address or a bracketed IPv6 address; nothing else.
    if (!/^([a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/i.test(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

// The app page to open, from the hash (#/league.html). Only a same-origin path, never another site.
function targetFor(origin) {
  const path = location.hash.startsWith("#/") ? location.hash.slice(1) : "/";
  const url = new URL(path, origin);
  return url.origin === origin ? url.href : origin;
}

function show(section) {
  $("opening").hidden = section !== "opening";
  $("setup").hidden = section !== "setup";
}

function showSetup(saved) {
  show("setup");
  $("host").value = saved ?? "";
  $("forget").hidden = !saved;
  $("host").focus();
}

function showOpening(origin, forward) {
  const target = targetFor(origin);
  $("opening-host").textContent = new URL(origin).host;
  $("open-link").href = target;
  show("opening");
  if (forward) location.replace(target);
}

function cameBack() {
  const [nav] = performance.getEntriesByType("navigation");
  return nav?.type === "back_forward";
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const origin = normalize($("host").value);
  const error = $("error");
  if (!origin) {
    error.textContent = "Enter a web address, like https://my-pc.my-tailnet.ts.net:8173.";
    error.hidden = false;
    return;
  }
  error.hidden = true;
  try {
    localStorage.setItem(KEY, origin);
  } catch {
    error.textContent = "This browser won't save the address (private browsing?). Opening it this once.";
    error.hidden = false;
  }
  if (location.search) history.replaceState(null, "", location.pathname + location.hash);
  showOpening(origin, true);
});

$("change").addEventListener("click", () => showSetup(readSaved()));

$("forget").addEventListener("click", () => {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  showSetup(null);
});

// Back from the app (or a failed load) shows the buttons instead of forwarding again,
// so the address can always be changed.
const saved = readSaved();
const wantsSetup = new URLSearchParams(location.search).has("setup");
if (saved && !wantsSetup) showOpening(saved, !cameBack());
else showSetup(saved);
