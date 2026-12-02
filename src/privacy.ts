/** Privacy policy page for the MCP connector. Served at /privacy and /privacy-policy. */

export const PRIVACY_PATHS = new Set(["/privacy", "/privacy/", "/privacy-policy", "/privacy-policy/"]);
export const PRIVACY_URL = "https://mcp.globalshopaholics.com/privacy";
export const PRIVACY_EFFECTIVE = "December 2, 2026";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function isPrivacyPath(pathname: string): boolean {
  return PRIVACY_PATHS.has(pathname);
}

export function privacyHtml(origin: string): string {
  const canonical = `${origin}/privacy`;
  const mcp = `${origin}/mcp`;
  const title = "Privacy Policy – Global Shopaholics AI Connector (MCP)";
  const description =
    "What the Global Shopaholics MCP connector collects, where that information goes, how long it is kept, and how to contact us.";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="#06205F">
<style>
*{box-sizing:border-box}
body{margin:0;font:17px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#152033;background:#fff}
.wrap{max-width:720px;margin:0 auto;padding:28px 20px 72px}
header{margin-bottom:28px}
.brand{font-size:14px;font-weight:650;letter-spacing:.02em;color:#06205F;text-decoration:none}
h1{font-size:clamp(26px,5.4vw,36px);line-height:1.2;margin:16px 0 8px;color:#06205F}
.updated{color:#5b6478;margin:0 0 8px}
.lead{margin:0 0 8px}
h2{font-size:1.15rem;line-height:1.3;margin:28px 0 8px;color:#06205F}
p,li{margin:0 0 12px}
ul{margin:0 0 12px;padding-left:1.25em}
a{color:#06205F}
footer{margin-top:40px;padding-top:20px;border-top:1px solid #e3e8f2;color:#5b6478;font-size:14px}
footer a{margin-right:14px}
@media (max-width:480px){body{font-size:16px;line-height:1.7}.wrap{padding:22px 16px 64px}h1{margin-top:12px}}
</style>
</head>
<body>
<div class="wrap">
<header>
<a class="brand" href="${esc(origin)}/">Global Shopaholics</a>
<h1>Privacy Policy for the Global Shopaholics AI Connector (MCP)</h1>
<p class="updated">Effective date: ${PRIVACY_EFFECTIVE}</p>
</header>
<p class="lead">Global Shopaholics ("we", "us") operates the Global Shopaholics connector for AI assistants (Model Context Protocol, "MCP") at <a href="${esc(mcp)}">${esc(mcp)}</a>. This page explains what information the connector handles when you or your AI assistant use it. It covers the MCP connector only.</p>

<h2>What the connector collects</h2>
<p><strong>Shipping rate and landed-cost questions.</strong> When your assistant asks for a rate or landed-cost estimate, it sends us package weight, dimensions, destination and item value. We use these only to calculate the answer, through our own rates service at globalshopaholics.com. We do not store personal data from these requests. Results are cached for 10 minutes and contain no personal data. Separate anonymous usage counts, described below, may record that a rate or landed-cost tool was called.</p>
<p><strong>Assisted Purchase, US buy-for-me and shipping-quote requests.</strong> If you ask your assistant to send us an Assisted Purchase request, a US buy-for-me request or a shipping-quote request, it passes us your name, email address, phone number (optional), destination country or address, product links or store, an item description and any notes you add. We use this to contact you about your request and prepare a quote. Nothing is purchased until our team confirms the total with you.</p>
<p><strong>Price searches.</strong> When your assistant asks us to look for a lower price, we send only the product search query to our search provider, Serper. No personal data is sent to it.</p>
<p><strong>Crypto checkout.</strong> If you choose to pay by crypto, we create an invoice on our BTCPay server. The invoice shows your email address and the amount due.</p>

<h2>Where the information goes</h2>
<p>Request details are saved as one contact in our customer system, GoHighLevel (GS's CRM). We tag the contact and add a note with a reference so our team can find your request. The connector itself keeps no copy of your request. Other than GoHighLevel, the only places data goes are the ones described above: our BTCPay server for crypto invoices and Serper for product queries.</p>

<h2>Anonymous usage counting</h2>
<p>To understand how the connector is used, we keep per-day counts of the MCP method, the tool name, the client name (from the client's initialize request only), the user-agent family and the country. We do not store IP addresses, email addresses or tool arguments in these counts. These records are kept for 120 days.</p>

<h2>Abuse protection</h2>
<p>To prevent abuse we record the caller's IP address and, for requests, your email address in lower case, with timestamps, for rate limiting. These records are kept for 48 hours.</p>

<h2>Hosting and logs</h2>
<p>The connector is hosted on Cloudflare. Cloudflare may keep standard technical request logs (such as IP address and request time) under its own policies.</p>

<h2>What we do not collect through the connector</h2>
<p>No cookies, no user accounts and no payment card or bank details. We never take card data in chat. Payment is by an invoice GS emails, or, if you choose crypto, on our BTCPay checkout page. Your AI assistant provider (for example Anthropic or OpenAI) handles your conversation under its own privacy policy, which we do not control.</p>

<h2>How long we keep information</h2>
<p>Rate-limit records are kept for 48 hours. Anonymous usage counts are kept for 120 days. Contact records in our customer system are kept until you ask us to delete them, or as long as needed for your request and for legal and accounting purposes.</p>

<h2>Your choices</h2>
<p>You can ask us to access, correct or delete the personal information we hold about you by emailing <a href="mailto:help@globalshopaholics.com">help@globalshopaholics.com</a>.</p>

<h2>Sharing</h2>
<p>We do not sell your personal information. We share it only with the service providers named above and as needed to fulfil your request or comply with the law.</p>

<h2>Changes</h2>
<p>We may update this policy. The date at the top shows the latest version.</p>

<h2>Contact</h2>
<p>Global Shopaholics, 243 Quigley Blvd, Unit E, New Castle, DE 19720, <a href="mailto:help@globalshopaholics.com">help@globalshopaholics.com</a>.</p>

<footer>
<a href="${esc(origin)}/">MCP home</a>
<a href="${esc(mcp)}">MCP endpoint</a>
<a href="https://globalshopaholics.com/">globalshopaholics.com</a>
</footer>
</div>
</body>
</html>`;
}

export function privacyResponse(origin: string, method: string): Response {
  const html = privacyHtml(origin);
  return new Response(method === "HEAD" ? null : html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
