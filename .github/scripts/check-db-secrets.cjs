// Checks the DATABASE_URL / DATABASE_AUTH_TOKEN secrets before a scrape, fixes common paste
// mistakes (spaces or newlines, quotes, "NAME=" pasted along with the value), and tests the
// connection. Never prints a value: only lengths and what was fixed. The cleaned values go to
// $GITHUB_ENV for the next steps, masked in the logs.
const fs = require("node:fs");
const { createClient } = require("@libsql/client");

function clean(name) {
  let value = process.env[name] ?? "";
  const fixed = [];
  const trimmed = value.trim();
  if (trimmed !== value) fixed.push("spaces or line breaks around it");
  value = trimmed;
  if (/^(["']).*\1$/s.test(value)) {
    value = value.slice(1, -1).trim();
    fixed.push("quotes around it");
  }
  if (value.startsWith(`${name}=`)) {
    value = value.slice(name.length + 1).trim();
    fixed.push(`"${name}=" pasted in front`);
  }
  // Every JWT starts with "eyJ" (base64 of '{"'). A token pasted without its first "e" is
  // repaired only if the restored header is valid JSON; the connection test below confirms it.
  if (name === "DATABASE_AUTH_TOKEN" && value.startsWith("yJ") && value.split(".").length === 3) {
    try {
      JSON.parse(Buffer.from(`e${value.split(".")[0]}`, "base64url").toString("utf8"));
      value = `e${value}`;
      fixed.push('its first character "e" was missing');
      console.log(`::warning::DATABASE_AUTH_TOKEN was pasted without its first character "e"; repaired for this run. Paste it again in Settings > Secrets and variables > Actions to remove this warning.`);
    } catch {}
  }
  return { value, fixed };
}

function fail(message) {
  console.log(`::error::${message}`);
  process.exit(1);
}

async function main() {
  const url = clean("DATABASE_URL");
  const token = clean("DATABASE_AUTH_TOKEN");

  for (const [name, s] of [["DATABASE_URL", url], ["DATABASE_AUTH_TOKEN", token]]) {
    if (s.value) console.log(`::add-mask::${s.value}`);
    console.log(`${name}: ${s.value.length} characters${s.fixed.length ? ` (fixed: ${s.fixed.join(", ")})` : ""}`);
  }

  const settings = "Settings > Secrets and variables > Actions";
  if (!url.value || !token.value) fail(`Set DATABASE_URL and DATABASE_AUTH_TOKEN in ${settings}`);
  if (!url.value.startsWith("libsql://")) fail(`DATABASE_URL must start with libsql:// (fix it in ${settings})`);
  if (/\s/.test(url.value)) fail(`DATABASE_URL has a space or line break inside it (fix it in ${settings})`);
  if (/\s/.test(token.value)) fail(`DATABASE_AUTH_TOKEN has a space or line break inside it (fix it in ${settings})`);
  if (!/^eyJ[\w-]*\.[\w-]+\.[\w-]+$/.test(token.value)) {
    // Structure only (segment lengths and the JWT header, which is public), never the signature.
    const parts = token.value.split(".");
    let header = "unreadable";
    try { header = Buffer.from(parts[0], "base64url").toString("utf8"); } catch {}
    const bad = [...new Set(token.value.replace(/[\w.-]/g, ""))].map((c) => JSON.stringify(c)).join(" ");
    console.log(`token shape: ${parts.length} parts, lengths ${parts.map((p) => p.length).join("/")}, header ${JSON.stringify(header.slice(0, 40))}${bad ? `, unexpected characters ${bad}` : ""}`);
    fail(`DATABASE_AUTH_TOKEN does not look like a Turso token (it should start with eyJ). Fix it in ${settings}`);
  }
  if (!/^libsql:\/\/[a-z0-9-]+\.[a-z0-9-]+\.turso\.io$/.test(url.value)) {
    console.log("::warning::DATABASE_URL is not in the usual libsql://<db>-<org>.<region>.turso.io form");
  }

  const client = createClient({ url: url.value, authToken: token.value });
  try {
    const r = await client.execute("select count(*) as n from offers");
    console.log(`Connected to Turso: ${r.rows[0].n} offers in the database`);
  } catch (err) {
    fail(`Could not query Turso: ${err instanceof Error ? err.message : String(err)}. Check both secrets in ${settings}`);
  } finally {
    client.close();
  }

  fs.appendFileSync(process.env.GITHUB_ENV, `DATABASE_URL=${url.value}\nDATABASE_AUTH_TOKEN=${token.value}\n`);
}

main();
