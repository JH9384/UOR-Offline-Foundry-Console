#!/usr/bin/env node
/**
 * Minimal local read-only acceptance test runner for SurfSense Community Local
 * (`surfsense_local` v2.4.0 @ http://127.0.0.1:8000, workspace `uor-offline-foundry`).
 *
 * Uses built-in Node.js APIs only (zero additional dependencies).
 * Never prints, logs, or commits SURFSENSE_API_TOKEN.
 */

const DEFAULT_BASE_URL = 'http://127.0.0.1:8000';
const REQUIRED_WORKSPACE = 'uor-offline-foundry';

function redact(text, token) {
  const raw = String(text ?? '');
  if (!token) return raw;
  return raw.split(token).join('[REDACTED_SURFSENSE_TOKEN]');
}

function assertLoopback(baseUrl) {
  const parsed = new URL(baseUrl);
  if (
    parsed.protocol !== 'http:' ||
    (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost')
  ) {
    throw new Error(
      `Refused non-loopback SurfSense endpoint "${baseUrl}". Only http://127.0.0.1:8000 or http://localhost:8000 is allowed.`
    );
  }
  return parsed.origin;
}

async function main() {
  const rawBaseUrl = (process.env.SURFSENSE_LOCAL_URL || DEFAULT_BASE_URL).trim();
  const token = (process.env.SURFSENSE_API_TOKEN || '').trim();
  const results = [];

  const record = (name, ok, detail) => {
    results.push({ name, ok, detail: redact(detail, token) });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${redact(detail, token)}`);
  };

  let origin;
  try {
    origin = assertLoopback(rawBaseUrl);
    record('loopback-origin-guard', true, `Accepted loopback origin ${origin}`);
  } catch (err) {
    record('loopback-origin-guard', false, err instanceof Error ? err.message : String(err));
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\nSummary: ${results.length - failed} PASS / ${failed} FAIL`);
    process.exit(1);
  }

  // Negative check: non-loopback origin must be refused
  try {
    assertLoopback('https://example.com:8000');
    record('negative-non-loopback-refusal', false, 'Expected non-loopback origin to be rejected');
  } catch {
    record('negative-non-loopback-refusal', true, 'Rejected non-loopback origin');
  }

  const headers = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const getJson = async (pathname) => {
    const res = await fetch(`${origin}${pathname}`, {
      method: 'GET',
      redirect: 'error',
      headers,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Leave null for non-JSON reporting
    }
    return { status: res.status, ok: res.ok, json, text: redact(text, token) };
  };

  try {
    const health = await getJson('/health');
    record('get-health', health.ok, `HTTP ${health.status}`);

    const workspaces = await getJson('/workspaces');
    const list = Array.isArray(workspaces.json)
      ? workspaces.json
      : Array.isArray(workspaces.json?.workspaces)
        ? workspaces.json.workspaces
        : [];
    const hasFoundryWs = list.some(
      (ws) => ws && (ws.id === REQUIRED_WORKSPACE || ws.name === REQUIRED_WORKSPACE)
    );
    record(
      'get-workspaces',
      workspaces.ok && hasFoundryWs,
      workspaces.ok
        ? hasFoundryWs
          ? `Found workspace "${REQUIRED_WORKSPACE}" among ${list.length}`
          : `Missing required workspace "${REQUIRED_WORKSPACE}" (found ${list.length})`
        : `HTTP ${workspaces.status}`
    );

    const docs = await getJson(`/workspaces/${encodeURIComponent(REQUIRED_WORKSPACE)}/documents`);
    record('get-documents', docs.ok, `HTTP ${docs.status}`);

    const jobRuns = await getJson(`/workspaces/${encodeURIComponent(REQUIRED_WORKSPACE)}/job-runs`);
    record('get-job-runs', jobRuns.ok, `HTTP ${jobRuns.status}`);

    const egress = await getJson('/egress');
    record('get-egress', egress.ok, `HTTP ${egress.status}`);
  } catch (err) {
    record(
      'local-surfsense-connectivity',
      false,
      `Unreachable at ${origin}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\nSummary: ${passed} PASS / ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`Fatal error: ${redact(err instanceof Error ? err.message : String(err), process.env.SURFSENSE_API_TOKEN)}`);
  process.exit(1);
});
