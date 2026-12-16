import { canonicalizeClientIp } from "./ip.js";

/**
 * Abuse blocklist for lead-creating tools and create_crypto_payment.
 * Runs before the rate limiter and before any GHL / BTCPay call.
 * Extend without a code change via the BLOCKED_EMAIL_DOMAINS and BLOCKED_IPS vars (comma-separated).
 */

/** Email domains seen in probes (matched with all subdomains). */
export const DEFAULT_BLOCKED_EMAIL_DOMAINS = [
  "agginreckons.live", // Dec 16 2026 SSRF / validation probe (reggin@agginreckons.live)
];

/** RFC 2606 / 6761 reserved test domains and TLDs: never a real customer. */
export const RESERVED_EMAIL_DOMAINS = ["example.com", "example.net", "example.org"];
export const RESERVED_TLDS = ["test", "invalid", "localhost", "example"];

/**
 * Source IPs (CF-Connecting-IP) of known probes. IPv6 entries match their /64, like the rate limiter.
 * None recorded yet: the Worker keeps no per-request logs, UsageDO stores aggregate counts only,
 * and the GHL notes do not include the caller IP. Add new ones here or in BLOCKED_IPS.
 */
export const DEFAULT_BLOCKED_IPS: string[] = [];

export const BLOCKED_MESSAGE = "This request could not be validated. Please use the customer's real email address, or contact GS directly at the email below.";

const domainMatches = (domain: string, blocked: string) => domain === blocked || domain.endsWith("." + blocked);

export function isBlockedEmail(email: string, extraDomains: string[] = []): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return true;
  const domain = email.slice(at + 1).trim().toLowerCase().replace(/\.+$/, "");
  if (!domain) return true;
  const tld = domain.split(".").pop()!;
  if (RESERVED_TLDS.includes(tld)) return true;
  const all = [...DEFAULT_BLOCKED_EMAIL_DOMAINS, ...RESERVED_EMAIL_DOMAINS, ...extraDomains.map((d) => d.trim().toLowerCase().replace(/^@/, "").replace(/^\*\./, ""))].filter(Boolean);
  return all.some((b) => domainMatches(domain, b));
}

/** clientKey is the canonical key from canonicalizeClientIp (IPv4 as-is, IPv6 folded to /64). */
export function isBlockedIp(clientKey: string | undefined, extraIps: string[] = []): boolean {
  if (!clientKey) return false;
  const key = canonicalizeClientIp(clientKey);
  return [...DEFAULT_BLOCKED_IPS, ...extraIps].some((ip) => ip.trim() && canonicalizeClientIp(ip) === key);
}
