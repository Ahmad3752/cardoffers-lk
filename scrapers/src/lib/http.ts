export const USER_AGENT = "cardoffers-lk/0.1 (+https://github.com/Ahmad3752/cardoffers-lk)";

/**
 * Step 1 of the block escalation in CLAUDE.md: a normal Chrome User-Agent, for banks whose
 * firewall rejects our own. Pass as `headers` to one bank's requests only.
 */
export const BROWSER_HEADERS: Record<string, string> = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};

export interface HttpOptions {
  /** Max requests in flight per host. */
  concurrency?: number;
  /** Min ms between request starts on the same host. */
  delayMs?: number;
  /** Attempts after the first one. */
  retries?: number;
  timeoutMs?: number;
  /** Base backoff; doubles every retry. */
  backoffMs?: number;
}

/** The bank refused us (403/401). We stop and mark the bank `blocked`; never try to get around it. */
export class BlockedError extends Error {
  constructor(public readonly url: string, public readonly status: number) {
    super(`blocked: HTTP ${status} for ${url}`);
    this.name = "BlockedError";
  }
}

export class HttpError extends Error {
  constructor(public readonly url: string, public readonly status: number) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Per-host gate: at most `concurrency` in flight, at least `delayMs` between starts. */
class HostLimiter {
  private active = 0;
  private nextStart = 0;
  private waiting: (() => void)[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly concurrency: number, private readonly delayMs: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    await new Promise<void>((resolve) => {
      this.waiting.push(resolve);
      this.pump();
    });
    try {
      return await fn();
    } finally {
      this.active--;
      this.pump();
    }
  }

  private pump(): void {
    if (this.timer) return;
    while (this.active < this.concurrency && this.waiting.length > 0) {
      const wait = this.nextStart - Date.now();
      if (wait > 0) {
        this.timer = setTimeout(() => {
          this.timer = undefined;
          this.pump();
        }, wait);
        return;
      }
      this.active++;
      this.nextStart = Date.now() + this.delayMs;
      this.waiting.shift()!();
    }
  }
}

/** Polite fetch: honest UA, 2 per host, 500ms+ apart, 3 retries with backoff, 30s timeout. */
export class PoliteHttp {
  private readonly limiters = new Map<string, HostLimiter>();
  private readonly opts: Required<HttpOptions>;
  /** Number of requests actually sent (for logs/tests). */
  requests = 0;

  constructor(opts: HttpOptions = {}) {
    this.opts = { concurrency: 2, delayMs: 500, retries: 3, timeoutMs: 30_000, backoffMs: 1_000, ...opts };
  }

  private limiter(url: string): HostLimiter {
    const host = new URL(url).host;
    let l = this.limiters.get(host);
    if (!l) {
      l = new HostLimiter(this.opts.concurrency, this.opts.delayMs);
      this.limiters.set(host, l);
    }
    return l;
  }

  async get(url: string, init: { headers?: Record<string, string> } = {}): Promise<Response> {
    return this.request(url, init, async (res) => res);
  }

  /**
   * One request with retries. `read` runs inside the retry loop and under the same timeout, so a
   * slow or broken body (e.g. People's Bank's ~340 KB pages from a US runner, 15 Dec 2026) is
   * retried like any other network error instead of failing the bank on the first try.
   */
  private async request<T>(url: string, init: { headers?: Record<string, string> }, read: (res: Response) => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.opts.retries; attempt++) {
      if (attempt > 0) await sleep(this.opts.backoffMs * 2 ** (attempt - 1));
      try {
        const res = await this.limiter(url).run(() => {
          this.requests++;
          return fetch(url, {
            headers: { "user-agent": USER_AGENT, accept: "application/json, text/html;q=0.9", ...init.headers },
            signal: AbortSignal.timeout(this.opts.timeoutMs),
          });
        });
        if (res.status === 401 || res.status === 403) throw new BlockedError(url, res.status);
        if (res.status === 429 || res.status >= 500) {
          lastError = new HttpError(url, res.status);
          // Be polite: wait as long as the server asks (seconds), capped at a minute.
          const retryAfter = Number(res.headers.get("retry-after"));
          if (res.status === 429 && retryAfter > 0 && attempt < this.opts.retries) await sleep(Math.min(retryAfter, 60) * 1000);
          continue;
        }
        if (!res.ok) throw new HttpError(url, res.status);
        return await read(res);
      } catch (err) {
        if (err instanceof BlockedError || err instanceof HttpError) throw err;
        lastError = err; // network error / timeout (headers or body): retry
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async getJson<T = unknown>(url: string, init?: { headers?: Record<string, string> }): Promise<T> {
    // Parse outside the retry loop: a page that is not JSON won't become JSON on a second try.
    return JSON.parse(await this.getText(url, init)) as T;
  }

  async getText(url: string, init: { headers?: Record<string, string> } = {}): Promise<string> {
    return this.request(url, init, (res) => res.text());
  }
}
