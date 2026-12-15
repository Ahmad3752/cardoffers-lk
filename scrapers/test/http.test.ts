import { afterEach, describe, expect, it, vi } from "vitest";
import { BlockedError, PoliteHttp, USER_AGENT } from "../src/lib/http";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; at: number; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, at: Date.now(), init });
    return handler(url, init);
  });
  return calls;
}

describe("PoliteHttp", () => {
  it("sends the honest User-Agent", async () => {
    const calls = stubFetch(() => new Response("{}"));
    await new PoliteHttp({ delayMs: 0 }).getJson("https://bank.example/a");
    expect((calls[0]!.init.headers as Record<string, string>)["user-agent"]).toBe(USER_AGENT);
  });

  it("keeps at most 2 requests in flight per host and spaces their starts", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const calls = stubFetch(async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 30));
      inFlight--;
      return new Response("{}");
    });
    const http = new PoliteHttp({ delayMs: 20 });
    await Promise.all([1, 2, 3, 4, 5].map((i) => http.getJson(`https://bank.example/${i}`)));
    expect(maxInFlight).toBeLessThanOrEqual(2);
    for (let i = 1; i < calls.length; i++) {
      expect(calls[i]!.at - calls[i - 1]!.at).toBeGreaterThanOrEqual(18);
    }
  });

  it("retries 5xx with backoff, then succeeds", async () => {
    let n = 0;
    stubFetch(() => (++n < 3 ? new Response("err", { status: 503 }) : new Response('{"ok":true}')));
    const http = new PoliteHttp({ delayMs: 0, backoffMs: 1 });
    expect(await http.getJson("https://bank.example/x")).toEqual({ ok: true });
    expect(n).toBe(3);
  });

  it("retries when the body times out after the headers arrived", async () => {
    let n = 0;
    stubFetch(() => {
      n++;
      if (n === 1) {
        const body = new ReadableStream({
          start(c) {
            c.error(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
          },
        });
        return new Response(body);
      }
      return new Response("<html>offers</html>");
    });
    expect(await new PoliteHttp({ delayMs: 0, backoffMs: 1 }).getText("https://bank.example/big")).toBe("<html>offers</html>");
    expect(n).toBe(2);
  });

  it("does not retry a page that is not JSON", async () => {
    let n = 0;
    stubFetch(() => {
      n++;
      return new Response("<html>not json</html>");
    });
    await expect(new PoliteHttp({ delayMs: 0, backoffMs: 1 }).getJson("https://bank.example/x")).rejects.toBeInstanceOf(SyntaxError);
    expect(n).toBe(1);
  });

  it("gives up after 3 retries", async () => {
    let n = 0;
    stubFetch(() => {
      n++;
      return new Response("err", { status: 500 });
    });
    await expect(new PoliteHttp({ delayMs: 0, backoffMs: 1 }).get("https://bank.example/x")).rejects.toThrow(/HTTP 500/);
    expect(n).toBe(4);
  });

  it("treats 403 as blocked and does not retry", async () => {
    let n = 0;
    stubFetch(() => {
      n++;
      return new Response("no", { status: 403 });
    });
    await expect(new PoliteHttp({ delayMs: 0 }).get("https://bank.example/x")).rejects.toBeInstanceOf(BlockedError);
    expect(n).toBe(1);
  });
});
