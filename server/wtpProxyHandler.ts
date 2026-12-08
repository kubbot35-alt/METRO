/**
 * Optional lightweight CORS Proxy handler for Warsaw WTP Open Data (`/api/wtp`).
 * Ready to mount in Express/Node on Render or local Vite dev server without
 * impacting static builds (e.g., itch.io) which fall back seamlessly to direct/offline mode.
 *
 * Security:
 * - Strictly allowlists only `api.um.warszawa.pl` and `www.wtp.waw.pl` (blocks SSRF).
 * - Validates query parameters strictly (digits/alphanumerics only).
 * - Reads `WTP_API_KEY` from server-side `process.env` when not passed by caller.
 * - Enforces 4.5s AbortController timeout and in-memory 60s/120s cache.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

const UM_TIMETABLE_URL = 'https://api.um.warszawa.pl/api/action/dbtimetable_get/';
const UM_TIMETABLE_RESOURCE_ID = 'e923fa0e-d96c-43f9-ae6e-60518c9f3238';
const WTP_ALERTS_RSS_URL = 'https://www.wtp.waw.pl/utrudnienia/feed/';
const FETCH_TIMEOUT_MS = 4500;
const TIMETABLE_TTL_MS = 60_000;
const ALERTS_TTL_MS = 120_000;

interface ICacheEntry {
  readonly expiresAt: number;
  readonly contentType: string;
  readonly body: string;
}

const responseCache = new Map<string, ICacheEntry>();

function isSafeDigits(value: string, maxLen: number): boolean {
  return value.length >= 1 && value.length <= maxLen && /^\d+$/.test(value);
}

function isSafeLineCode(value: string): boolean {
  return value.length >= 1 && value.length <= 6 && /^[A-Za-z0-9-]+$/.test(value);
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=30');
  res.end(JSON.stringify(payload));
}

async function fetchUpstreamWithTimeout(targetUrl: string): Promise<{ readonly ok: boolean; readonly status: number; readonly contentType: string; readonly body: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'WarsawMetroSim-WtpProxy/1.0' },
    });
    const body = await upstream.text();
    return {
      ok: upstream.ok,
      status: upstream.status,
      contentType: upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      body,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleWtpProxyRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  const parsedUrl = new URL(req.url ?? '/api/wtp', 'http://localhost');
  const action = parsedUrl.searchParams.get('action') ?? 'timetable';

  if (action === 'alerts') {
    const cacheKey = 'alerts:wtp';
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.statusCode = 200;
      res.setHeader('Content-Type', cached.contentType);
      res.end(cached.body);
      return;
    }
    try {
      const upstream = await fetchUpstreamWithTimeout(WTP_ALERTS_RSS_URL);
      if (!upstream.ok) {
        sendJson(res, 502, { error: 'upstream_alerts_unavailable', status: upstream.status });
        return;
      }
      responseCache.set(cacheKey, {
        expiresAt: Date.now() + ALERTS_TTL_MS,
        contentType: 'application/xml; charset=utf-8',
        body: upstream.body,
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.end(upstream.body);
    } catch {
      sendJson(res, 504, { error: 'upstream_alerts_timeout' });
    }
    return;
  }

  if (action !== 'timetable') {
    sendJson(res, 400, { error: 'invalid_action' });
    return;
  }

  const busstopId = parsedUrl.searchParams.get('busstopId') ?? '';
  const busstopNr = parsedUrl.searchParams.get('busstopNr') ?? '';
  const line = parsedUrl.searchParams.get('line') ?? '';
  const apiKey = (parsedUrl.searchParams.get('apikey') || process.env.WTP_API_KEY || '').trim();

  if (!isSafeDigits(busstopId, 6) || !isSafeDigits(busstopNr, 3) || !isSafeLineCode(line)) {
    sendJson(res, 400, { error: 'invalid_timetable_params' });
    return;
  }
  if (!apiKey || apiKey.length > 128) {
    sendJson(res, 400, { error: 'missing_api_key' });
    return;
  }

  const cacheKey = `tt:${busstopId}:${busstopNr}:${line}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.statusCode = 200;
    res.setHeader('Content-Type', cached.contentType);
    res.end(cached.body);
    return;
  }

  const upstreamUrl = `${UM_TIMETABLE_URL}?id=${UM_TIMETABLE_RESOURCE_ID}&busstopId=${encodeURIComponent(busstopId)}&busstopNr=${encodeURIComponent(busstopNr)}&line=${encodeURIComponent(line)}&apikey=${encodeURIComponent(apiKey)}`;
  try {
    const upstream = await fetchUpstreamWithTimeout(upstreamUrl);
    if (!upstream.ok) {
      sendJson(res, 502, { error: 'upstream_timetable_error', status: upstream.status });
      return;
    }
    responseCache.set(cacheKey, {
      expiresAt: Date.now() + TIMETABLE_TTL_MS,
      contentType: 'application/json; charset=utf-8',
      body: upstream.body,
    });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(upstream.body);
  } catch {
    sendJson(res, 504, { error: 'upstream_timetable_timeout' });
  }
}
