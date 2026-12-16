import { beforeEach, describe, expect, it } from "vitest";
import { handleRequest } from "../src/http.js";
import { isBlockedEmail, isBlockedIp } from "../src/lib/blocklist.js";
import { MemoryLimiter, defaultLimiterConfig } from "../src/lib/ratelimit.js";
import { clearRatesCache } from "../src/lib/rates.js";
import { mockFetch } from "./helpers.js";

const H = { "content-type": "application/json", accept: "application/json, text/event-stream" };
async function rpc(body: unknown, deps: any = {}, env: any = {}) {
  const res = await handleRequest(new Request("http://x/mcp", { method: "POST", headers: H, body: JSON.stringify(body) }), env, deps);
  return { status: res.status, json: (await res.json()) as any };
}
const call = (name: string, args: any, deps: any, env: any = {}) => rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, deps, env);

describe("blocklist helpers", () => {
  it("blocks probe and reserved domains, including subdomains and reserved TLDs", () => {
    for (const e of ["reggin@agginreckons.live", "x@mail.agginreckons.live", "a@example.com", "a@sub.example.org", "a@example.net", "a@foo.test", "a@foo.invalid", "a@foo.localhost", "a@foo.example", "a@EXAMPLE.COM"]) expect(isBlockedEmail(e.toLowerCase()), e).toBe(true);
    for (const e of ["buyer@gmail.com", "a@notexample.com", "a@example.co", "a@examples.com", "a@mytest.com", "a@test.com"]) expect(isBlockedEmail(e), e).toBe(false);
    expect(isBlockedEmail("a@spam.io", ["spam.io"])).toBe(true);
  });
  it("matches IPs from config (IPv6 by /64)", () => {
    expect(isBlockedIp("203.0.113.9", ["203.0.113.9"])).toBe(true);
    expect(isBlockedIp("203.0.113.10", ["203.0.113.9"])).toBe(false);
    expect(isBlockedIp("2001:db8:1:2::5", ["2001:db8:1:2::1"])).toBe(true);
    expect(isBlockedIp("1.2.3.4")).toBe(false);
  });
});

describe("blocked lead / crypto requests", () => {
  beforeEach(() => clearRatesCache());
  const btc = { BTCPAY_URL: "https://pay.test", BTCPAY_STORE_ID: "store1", BTCPAY_API_KEY: "k", GHL_API_TOKEN: "t", GHL_LOCATION_ID: "loc", GHL_API_BASE: "https://ghl.test" };
  const person = { name: "Test Person" };
  const leads: [string, any][] = [
    ["request_assisted_purchase", { product_urls: ["https://www.amazon.com/dp/B000TEST"], destination_country: "AO", ...person }],
    ["request_us_purchase", { product_urls: ["https://www.amazon.com/dp/B000TEST"], ship_to_state: "VA", ship_to_zip: "20112", ...person }],
    ["request_shipment_quote", { destination_country: "AO", contents: "Books", packages: [{ weight: 2, unit: "kg" }], ...person }],
    ["create_crypto_payment", { amount_usd: 5, description: "probe invoice" }],
  ];
  for (const [tool, args] of leads) {
    it(tool + " refuses blocked emails and IPs before the limiter, GHL or BTCPay", async () => {
      const { f, calls } = mockFetch();
      const limiter = new MemoryLimiter(defaultLimiterConfig({ leadPerIpPerHour: 1, leadPerEmailPerDay: 1, leadDailyCap: 1, ratePerIpPerHour: 30 }));
      for (const email of ["reggin@agginreckons.live", "probe@example.com", "x@foo.test"]) {
        const r = await call(tool, { ...args, email }, { fetch: f, limiter, clientKey: "9.9.9.9" }, btc);
        expect(r.json.result.isError).toBe(true);
        expect(JSON.parse(r.json.result.content[0].text).error).toMatch(/could not be validated/i);
      }
      const ipBlocked = await call(tool, { ...args, email: "buyer@mcptest.globalshopaholics.com" }, { fetch: f, limiter, clientKey: "198.51.100.7" }, { ...btc, BLOCKED_IPS: "198.51.100.7" });
      expect(ipBlocked.json.result.isError).toBe(true);
      expect(calls.length).toBe(0);
      // limiter slot (cap 1) untouched by the refused calls
      const lim = await limiter.checkLead({ ip: "fresh", email: "fresh@mcptest.globalshopaholics.com" });
      expect(lim.ok).toBe(true);
    });
  }
  it("read-only tools and tools/list work from a blocked IP", async () => {
    const { f } = mockFetch();
    const env = { BLOCKED_IPS: "198.51.100.7" };
    const deps = { fetch: f, limiter: new MemoryLimiter(defaultLimiterConfig()), clientKey: "198.51.100.7" };
    const list = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, deps, env);
    expect(list.json.result.tools.length).toBe(11);
    const rates = await call("get_shipping_rates", { country: "AO", weight: 5, unit: "kg" }, deps, env);
    expect(JSON.parse(rates.json.result.content[0].text).cheapest.price_usd).toBe(165.13);
    const fees = await call("get_services_and_fees", {}, deps, env);
    expect(fees.json.result.isError).toBeFalsy();
    const track = await call("track_shipment", { tracking_number: "1Z999AA10123456784" }, deps, env);
    expect(track.json.result.isError).toBeFalsy();
  });
});
