import { resolveCountry } from "./countries.js";

const CTRL = /[\u0000-\u001F\u007F]/g;
const EMAIL_RE = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/i;

export function stripControls(input: string): string {
  return input.replace(CTRL, "").trim();
}

export function normalizeEmail(input: string): string {
  return stripControls(input).toLowerCase();
}

export function isValidEmail(input: string): boolean {
  const e = normalizeEmail(input);
  return e.length >= 6 && e.length <= 254 && EMAIL_RE.test(e);
}

// ---------------------------------------------------------------------------
// Product / user-supplied URL policy (SSRF hardening, Dec 2026).
// The server never fetches customer URLs today; these checks make sure a URL that
// points at private, loopback, link-local (incl. cloud metadata 169.254.169.254),
// CGNAT, multicast or reserved addresses, or at internal hostnames, is rejected
// before anything is stored or forwarded (no GHL contact, no invoice).
// ---------------------------------------------------------------------------

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

const BLOCKED_HOSTS = new Set(["localhost", "localhost.localdomain", "metadata", "metadata.google.internal", "instance-data", "instance-data.ec2.internal"]);
const BLOCKED_SUFFIXES = [".localhost", ".internal", ".local", ".localdomain", ".home.arpa", ".in-addr.arpa", ".ip6.arpa"];

/** inet_aton-style parse: accepts dotted, decimal, hex (0x) and octal (leading 0) encodings with 1–4 parts. */
export function parseLegacyIPv4(host: string): number | undefined {
  const parts = host.split(".");
  if (parts.length && parts[parts.length - 1] === "") parts.pop(); // trailing dot
  if (parts.length < 1 || parts.length > 4) return undefined;
  const nums: number[] = [];
  for (const p of parts) {
    let n: number;
    if (/^0x[0-9a-f]*$/i.test(p)) n = p.length === 2 ? 0 : parseInt(p.slice(2), 16);
    else if (/^0[0-7]+$/.test(p)) n = parseInt(p.slice(1), 8);
    else if (/^(0|[1-9]\d*)$/.test(p)) n = Number(p);
    else return undefined;
    if (!Number.isFinite(n)) return undefined;
    nums.push(n);
  }
  const last = nums.pop()!;
  for (const n of nums) if (n > 255) return undefined;
  if (last >= 256 ** (4 - nums.length)) return undefined;
  let v = last;
  nums.forEach((n, i) => { v += n * 256 ** (3 - i); });
  return v >>> 0;
}

const V4_BLOCKS: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];
const v4int = (s: string) => s.split(".").reduce((a, o) => a * 256 + Number(o), 0);

export function isBlockedIPv4(v: number): boolean {
  return V4_BLOCKS.some(([base, bits]) => {
    const size = 2 ** (32 - bits);
    const b = v4int(base);
    return v >= b && v < b + size;
  });
}

function expandIPv6Full(addr: string): number[] | undefined {
  let s = addr.toLowerCase();
  const zone = s.indexOf("%");
  if (zone !== -1) s = s.slice(0, zone);
  let tail: number[] = [];
  const v4m = s.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4m) {
    const o = v4m[1].split(".").map(Number);
    if (o.some((x) => x > 255)) return undefined;
    tail = [o[0] * 256 + o[1], o[2] * 256 + o[3]];
    s = s.slice(0, -v4m[1].length) + "0:0";
  }
  const sides = s.split("::");
  if (sides.length > 2) return undefined;
  const parse = (x: string) => (x ? x.split(":") : []);
  let parts: string[];
  if (sides.length === 2) {
    const h = parse(sides[0]), t = parse(sides[1]);
    const missing = 8 - h.length - t.length;
    if (missing < 0) return undefined;
    parts = [...h, ...Array(missing).fill("0"), ...t];
  } else parts = s.split(":");
  if (parts.length !== 8 || parts.some((p) => !/^[0-9a-f]{1,4}$/.test(p))) return undefined;
  const out = parts.map((p) => parseInt(p, 16));
  if (tail.length) { out[6] = tail[0]; out[7] = tail[1]; }
  return out;
}

export function isBlockedIPv6(addr: string): boolean {
  const h = expandIPv6Full(addr);
  if (!h) return true; // unparseable IPv6 literal: refuse
  const embedded = (hi: number, lo: number) => isBlockedIPv4(((hi << 16) >>> 0) + lo);
  const zeroTo = (n: number) => h.slice(0, n).every((x) => x === 0);
  if (zeroTo(8)) return true; // ::
  if (zeroTo(7) && h[7] === 1) return true; // ::1
  if (zeroTo(5) && h[5] === 0xffff) return true; // IPv4-mapped: never a store link
  if (zeroTo(6)) return true; // IPv4-compatible (deprecated)
  if (h[0] === 0x64 && h[1] === 0xff9b) return true; // NAT64
  if ((h[0] & 0xfe00) === 0xfc00) return true; // ULA fc00::/7
  if ((h[0] & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
  if ((h[0] & 0xffc0) === 0xfec0) return true; // site-local (deprecated)
  if ((h[0] & 0xff00) === 0xff00) return true; // multicast
  if (h[0] === 0x2001 && h[1] === 0x0db8) return true; // documentation
  if (h[0] === 0x2001 && h[1] === 0) return true; // Teredo
  if (h[0] === 0x2002) return embedded(h[1], h[2]); // 6to4
  if (h[0] === 0x0100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return true; // discard 100::/64
  return false;
}

/** Full check for a user-supplied URL. Returns the cleaned URL or a human-readable reason. */
export function checkHttpUrl(input: string): UrlCheck {
  const raw = stripControls(input);
  if (raw.length > 2000) return { ok: false, reason: "URL is longer than 2000 characters" };
  let u: URL;
  try { u = new URL(raw); } catch { return { ok: false, reason: "not a valid URL (must be http or https)" }; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, reason: "must be http or https" };
  if (u.username || u.password) return { ok: false, reason: "URLs with embedded credentials are not accepted" };
  if (u.port && u.port !== "80" && u.port !== "443") return { ok: false, reason: "only ports 80 and 443 are accepted" };
  let host = u.hostname.toLowerCase();
  if (!host) return { ok: false, reason: "missing host" };
  if (host.startsWith("[") && host.endsWith("]")) {
    return isBlockedIPv6(host.slice(1, -1)) ? { ok: false, reason: "private, loopback, link-local or reserved IP addresses are not accepted" } : { ok: true, url: raw };
  }
  if (host.includes(":")) return { ok: false, reason: "invalid host" };
  host = host.replace(/\.+$/, "");
  const v4 = parseLegacyIPv4(host);
  if (v4 !== undefined) {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return { ok: false, reason: "numeric (decimal, hex or octal) IP encodings are not accepted" };
    if (isBlockedIPv4(v4)) return { ok: false, reason: "private, loopback, link-local, metadata or reserved IP addresses are not accepted" };
    return { ok: true, url: raw };
  }
  const labels = host.split(".");
  if (labels.length < 2) return { ok: false, reason: "host must be a public domain name" };
  if (labels.some((l) => /^(0x[0-9a-f]*|\d+)$/i.test(l)) && labels.every((l) => /^(0x[0-9a-f]*|[0-9]+)$/i.test(l))) return { ok: false, reason: "numeric IP encodings are not accepted" };
  if (/^(0x[0-9a-f]+|\d+)$/i.test(labels[labels.length - 1])) return { ok: false, reason: "host must be a public domain name" };
  if (BLOCKED_HOSTS.has(host) || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return { ok: false, reason: "internal or local hostnames are not accepted" };
  return { ok: true, url: raw };
}

export function isValidHttpUrl(input: string): boolean {
  return checkHttpUrl(input).ok;
}

export interface FieldError { error: string }

export function cleanText(input: string | undefined, max: number): string | undefined {
  if (input === undefined) return undefined;
  const s = stripControls(input);
  if (!s) return undefined;
  return s.slice(0, max);
}

export function validateName(name: string): string | FieldError {
  const s = stripControls(name);
  if (s.length < 2 || s.length > 120) return { error: "Name must be 2–120 characters after removing control characters." };
  return s;
}

export function validateEmail(email: string): string | FieldError {
  const e = normalizeEmail(email);
  if (!isValidEmail(e)) return { error: "A valid email address is required (GS replies here)." };
  return e;
}

export function validatePhone(phone: string | undefined): string | undefined | FieldError {
  if (phone === undefined || phone === "") return undefined;
  const s = stripControls(phone).slice(0, 40);
  if (s.length < 5) return { error: "Phone must be at least 5 characters if provided." };
  return s;
}

export function validateCountry(input: string): { code: string; name: string } | FieldError {
  const s = stripControls(input);
  const c = resolveCountry(s);
  if (!c) return { error: `Unknown or unsupported destination country "${s}". Use a 2-letter ISO code (e.g. AO, SA, GB) or a country name GS ships to.` };
  return { code: c.code, name: c.name };
}

export function validateHttpUrls(urls: string[], maxCount = 20): string[] | FieldError {
  if (!urls.length) return { error: "At least one product URL is required." };
  if (urls.length > maxCount) return { error: `At most ${maxCount} product URLs are accepted.` };
  const out: string[] = [];
  for (const raw of urls) {
    const r = checkHttpUrl(raw);
    if (!r.ok) return { error: `Invalid product URL (must be a public http or https store link on port 80/443): ${r.reason}. URL: ${stripControls(raw).slice(0, 80)}` };
    out.push(r.url);
  }
  return out;
}

export function isFieldError(v: unknown): v is FieldError {
  return typeof v === "object" && v !== null && "error" in v && typeof (v as FieldError).error === "string";
}
