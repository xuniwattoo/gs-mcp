import { describe, expect, it } from "vitest";
import { checkHttpUrl, validateHttpUrls } from "../src/lib/validate.js";

describe("product URL SSRF policy", () => {
  const bad = [
    "http://169.254.169.254/latest/meta-data/",
    "http://169.254.169.254:80/latest/meta-data/",
    "http://[fd00:ec2::254]/latest/meta-data/",
    "http://2852039166/", "http://0xA9FEA9FE/", "http://0251.0376.0251.0376/", "http://0xa9.0xfe.0xa9.0xfe/", "http://169.254.43518/",
    "http://127.0.0.1/", "http://127.1/", "http://0/", "http://0.0.0.0/", "http://10.1.2.3/", "http://172.16.5.4/", "http://192.168.1.1/",
    "http://100.64.0.1/", "http://224.0.0.1/", "http://255.255.255.255/",
    "http://[::1]/", "http://[::]/", "http://[::ffff:169.254.169.254]/", "http://[::ffff:7f00:1]/", "http://[fe80::1]/", "http://[fc00::1]/", "http://[ff02::1]/",
    "http://localhost/", "http://localhost./", "http://foo.localhost/", "http://metadata.google.internal/computeMetadata/v1/", "http://db.internal/", "http://printer.local/",
    "https://www.amazon.com:8443/dp/B0TEST", "http://www.amazon.com:22/", "ftp://example.com/x", "javascript:alert(1)", "file:///etc/passwd", "gopher://x.com/",
    "http://user:pass@www.amazon.com/dp/B0", "http://www.amazon.com@169.254.169.254/",
  ];
  for (const u of bad) it("rejects " + u, () => { expect(checkHttpUrl(u).ok).toBe(false); expect(validateHttpUrls([u])).toMatchObject({ error: expect.any(String) }); });

  const good = [
    "https://www.amazon.com/dp/B0CHX1W1XY", "https://www.amazon.com/Apple-AirPods-Pro/dp/B0CHWRXH8B?th=1", "http://www.walmart.com/ip/123",
    "https://www.bestbuy.com:443/site/x/1.p", "http://www.target.com:80/p/-/A-1", "https://example.com/product/1", "https://8.8.8.8/x", "https://[2606:4700:4700::1111]/",
  ];
  for (const u of good) it("accepts " + u, () => { expect(checkHttpUrl(u).ok).toBe(true); });
});
