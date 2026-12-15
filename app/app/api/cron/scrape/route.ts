import { dispatchRequest, isCronAuthorized, SCRAPE_WORKFLOW } from "@/lib/cron";

export const dynamic = "force-dynamic";

/**
 * Daily, Vercel Cron (app/vercel.json) calls this, and it starts the "Daily scrape" workflow on GitHub.
 * GitHub's own schedule was unreliable (one run 11.5 h late, one never started, 13–15 Dec 2026).
 * Needs CRON_SECRET and GITHUB_DISPATCH_TOKEN (fine-grained, Actions: read and write) in Vercel.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) {
    console.error("[cron/scrape] GITHUB_DISPATCH_TOKEN is not set");
    return Response.json({ ok: false, error: "GITHUB_DISPATCH_TOKEN is not set" }, { status: 500 });
  }

  const { url, init } = dispatchRequest(token);
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    console.error("[cron/scrape] could not reach GitHub:", err);
    return Response.json({ ok: false, error: "could not reach GitHub" }, { status: 502 });
  }
  if (res.status !== 204) {
    // 401: token wrong or expired. 403: token lacks Actions write. 404: wrong repo/workflow, or no access.
    const detail = (await res.text()).slice(0, 300);
    console.error(`[cron/scrape] GitHub answered ${res.status}: ${detail}`);
    return Response.json({ ok: false, githubStatus: res.status, error: detail }, { status: 502 });
  }
  console.log(`[cron/scrape] started ${SCRAPE_WORKFLOW.file} on ${SCRAPE_WORKFLOW.ref}`);
  return Response.json({ ok: true, started: SCRAPE_WORKFLOW.file });
}
