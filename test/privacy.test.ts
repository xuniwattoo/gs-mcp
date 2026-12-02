import { describe, expect, it } from "vitest";
import { handleRequest } from "../src/http.js";
import { PRIVACY_EFFECTIVE, PRIVACY_URL } from "../src/privacy.js";

const BASE = "https://mcp.globalshopaholics.com";
const req = (path: string, init: RequestInit = {}) => handleRequest(new Request(`${BASE}${path}`, init));

describe("privacy policy page", () => {
  it("serves HTML at /privacy and /privacy-policy, with or without a trailing slash", async () => {
    for (const p of ["/privacy", "/privacy/", "/privacy-policy", "/privacy-policy/"]) {
      const r = await req(p);
      expect(r.status, p).toBe(200);
      expect(r.headers.get("content-type"), p).toContain("text/html");
      const h = await r.text();
      expect(h, p).toContain("<!doctype html>");
      expect(h, p).toContain(`Effective date: ${PRIVACY_EFFECTIVE}`);
      expect(h, p).toContain('rel="canonical" href="https://mcp.globalshopaholics.com/privacy"');
    }
  });

  it("covers collection, CRM, crypto, card data, usage counting and contact", async () => {
    const h = await (await req("/privacy")).text();
    for (const s of [
      "name, email address, phone number",
      "product links",
      "GoHighLevel",
      "CRM",
      "BTCPay server",
      "never take card data in chat",
      "per-day counts",
      "user-agent family",
      "We do not store IP addresses, email addresses or tool arguments",
      "120 days",
      "help@globalshopaholics.com",
      "243 Quigley Blvd, Unit E, New Castle, DE 19720",
    ])
      expect(h).toContain(s);
    expect(h).not.toMatch(/<script/i);
    expect(h).not.toMatch(/https?:\/\/(?!mcp\.globalshopaholics\.com|globalshopaholics\.com)[^\s"'<>]+/);
    expect(h).not.toContain("http://");
  });

  it("HEAD returns HTML headers with no body; POST is 404", async () => {
    const head = await req("/privacy", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toContain("text/html");
    expect(await head.text()).toBe("");
    expect((await req("/privacy", { method: "POST" })).status).toBe(404);
  });
});

describe("no-auth discovery for Claude and ChatGPT", () => {
  it("OAuth well-known documents are 404 (the server has no authentication)", async () => {
    for (const p of [
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/mcp",
      "/.well-known/oauth-authorization-server",
      "/.well-known/openid-configuration",
    ]) {
      const r = await req(p);
      expect(r.status, p).toBe(404);
      expect(r.headers.get("www-authenticate"), p).toBeNull();
    }
  });

  it("CORS preflight from Claude and ChatGPT origins is allowed", async () => {
    for (const origin of ["https://claude.ai", "https://chatgpt.com", "https://chat.openai.com"]) {
      const r = await handleRequest(new Request(`${BASE}/mcp`, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } }));
      expect(r.status, origin).toBe(204);
      expect(r.headers.get("access-control-allow-origin"), origin).toBe("*");
    }
  });
});

describe("get_started includes the privacy URL", () => {
  it("returns privacy_url and lists it in sources", async () => {
    const r = await handleRequest(
      new Request(`${BASE}/mcp`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_started", arguments: {} } }),
      }),
    );
    const out = JSON.parse(((await r.json()) as any).result.content[0].text);
    expect(out.privacy_url).toBe(PRIVACY_URL);
    expect(out.sources).toContain(PRIVACY_URL);
  });
});
