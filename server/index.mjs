import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 3001);
const NODE_ENV = process.env.NODE_ENV || "development";
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const WEB_ORIGIN = process.env.WEB_ORIGIN || (NODE_ENV === "production" ? "" : "http://localhost:5173");
const ACCESS_COOKIE = "panther_access";
const REFRESH_COOKIE = "panther_refresh";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const loginAttempts = new Map();

class ApiError extends Error {
  constructor(status, message, code = "request_failed") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const rolePermissions = {
  owner: new Set(["dashboard:read", "users:read", "users:write", "credits:write", "admins:read", "admins:write", "games:read", "games:write", "sessions:read", "audit:read", "settings:read", "settings:write"]),
  admin: new Set(["dashboard:read", "users:read", "users:write", "credits:write", "admins:read", "games:read", "games:write", "sessions:read", "audit:read", "settings:read", "settings:write"]),
  operator: new Set(["dashboard:read", "users:read", "users:write", "credits:write", "games:read", "sessions:read", "audit:read", "settings:read"]),
  auditor: new Set(["dashboard:read", "users:read", "games:read", "sessions:read", "audit:read", "settings:read"]),
};

function assertConfiguration() {
  const missing = [];
  if (!SUPABASE_URL) missing.push("SUPABASE_URL");
  if (!SUPABASE_ANON_KEY) missing.push("SUPABASE_ANON_KEY");
  if (!SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!WEB_ORIGIN) missing.push("WEB_ORIGIN");
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  new URL(SUPABASE_URL);
  new URL(WEB_ORIGIN);
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    ...extraHeaders,
  });
  res.end(body);
}

function parseCookies(req) {
  const result = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try { result[key] = decodeURIComponent(value); } catch { result[key] = ""; }
  }
  return result;
}

function cookie(name, value, maxAge) {
  const secure = NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${maxAge}${secure}`;
}

function clearSessionCookies() {
  const secure = NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${ACCESS_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`,
    `${REFRESH_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`,
  ];
}

function setSessionCookies(res, tokens) {
  const expires = Math.min(Number(tokens.expires_in) || 3600, 3600);
  res.setHeader("Set-Cookie", [
    cookie(ACCESS_COOKIE, tokens.access_token, expires),
    cookie(REFRESH_COOKIE, tokens.refresh_token, SESSION_MAX_AGE),
  ]);
}

async function readJson(req, maxBytes = 16 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new ApiError(413, "Request body too large", "body_too_large");
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_object");
    return value;
  } catch {
    throw new ApiError(400, "Invalid JSON body", "invalid_json");
  }
}

async function upstream(path, { method = "GET", body, accessToken, serviceRole = false, prefer, head = false } = {}) {
  const key = serviceRole ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${serviceRole ? SUPABASE_SERVICE_ROLE_KEY : (accessToken || SUPABASE_ANON_KEY)}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
  try {
    const response = await fetch(`${SUPABASE_URL}${path}`, {
      method: head ? "HEAD" : method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const text = head ? "" : await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = { message: "Unexpected upstream response" }; }
    }
    if (!response.ok) {
      const message = typeof data?.message === "string" ? data.message : "Upstream request failed";
      const mappedStatus = response.status === 401 ? 401 : response.status === 403 ? 403 : response.status === 404 ? 404 : response.status === 409 ? 409 : response.status === 400 || response.status === 422 ? 400 : 502;
      throw new ApiError(mappedStatus, message, "upstream_error");
    }
    return { data, headers: response.headers, status: response.status };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "The authentication or database service is unavailable", "upstream_unavailable");
  }
}

async function authRequest(path, body, accessToken) {
  const headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: path === "user" ? "GET" : "POST", headers, body: path === "user" ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
  return { ok: response.ok, status: response.status, data };
}

async function findAdmin(authUserId) {
  const params = new URLSearchParams({
    select: "id,auth_user_id,email,display_name,role,is_active",
    auth_user_id: `eq.${authUserId}`,
    is_active: "eq.true",
    limit: "1",
  });
  const result = await upstream(`/rest/v1/admin_users?${params}`, { serviceRole: true });
  const admin = result.data?.[0];
  if (!admin || !rolePermissions[admin.role]) throw new ApiError(403, "This account is not authorized for the PANTHER admin panel", "admin_access_denied");
  return admin;
}

async function refreshTokens(refreshToken) {
  if (!refreshToken) return null;
  const result = await authRequest("token?grant_type=refresh_token", { refresh_token: refreshToken });
  return result.ok ? result.data : null;
}

async function resolveAdmin(req, res) {
  const cookies = parseCookies(req);
  let accessToken = cookies[ACCESS_COOKIE];
  let userResult = accessToken
    ? await authRequest("user", {}, accessToken)
    : { ok: false, data: {} };

  if (!userResult.ok) {
    const tokens = await refreshTokens(cookies[REFRESH_COOKIE]);
    if (!tokens?.access_token || !tokens?.refresh_token) {
      res.setHeader("Set-Cookie", clearSessionCookies());
      throw new ApiError(401, "Please sign in again", "not_authenticated");
    }
    setSessionCookies(res, tokens);
    accessToken = tokens.access_token;
    userResult = { ok: true, data: tokens.user };
  }

  if (!userResult.data?.id) {
    res.setHeader("Set-Cookie", clearSessionCookies());
    throw new ApiError(401, "Please sign in again", "not_authenticated");
  }
  let admin;
  try { admin = await findAdmin(userResult.data.id); }
  catch (error) {
    if (error instanceof ApiError && error.status === 403) res.setHeader("Set-Cookie", clearSessionCookies());
    throw error;
  }
  return { authUser: userResult.data, admin, accessToken };
}

function requirePermission(session, permission) {
  if (!rolePermissions[session.admin.role]?.has(permission)) {
    throw new ApiError(403, "You do not have permission to perform this action", "insufficient_permissions");
  }
}

function requestId() { return randomUUID(); }

async function callRpc(name, params) {
  const result = await upstream(`/rest/v1/rpc/${name}`, {
    method: "POST", body: params, serviceRole: true,
  });
  return result.data;
}

async function getCount(table, filters = "") {
  const response = await upstream(`/rest/v1/${table}?select=id${filters}`, {
    serviceRole: true, head: true, prefer: "count=exact",
  });
  const range = response.headers.get("content-range") || "";
  const total = Number(range.split("/").at(-1));
  return Number.isFinite(total) ? total : 0;
}

function checkOrigin(req) {
  const origin = req.headers.origin;
  if (origin && origin !== WEB_ORIGIN) throw new ApiError(403, "Origin not allowed", "origin_not_allowed");
  if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method) && origin !== WEB_ORIGIN) {
    throw new ApiError(403, "A valid same-origin request is required", "csrf_check_failed");
  }
}

function rateLimitLogin(req) {
  const key = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const existing = loginAttempts.get(key);
  if (!existing || now - existing.startedAt > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { startedAt: now, count: 1 });
    return;
  }
  existing.count += 1;
  if (existing.count > LOGIN_MAX_ATTEMPTS) throw new ApiError(429, "Too many sign-in attempts. Try again later.", "rate_limited");
}

function resetLoginLimit(req) {
  loginAttempts.delete(req.socket.remoteAddress || "unknown");
}

function validEmail(value) {
  if (typeof value !== "string" || value.length > 254) return false;
  const at = value.indexOf("@");
  if (at <= 0 || at !== value.lastIndexOf("@")) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  return local.length <= 64 && domain.length <= 253 && domain.includes(".")
    && !domain.startsWith(".") && !domain.endsWith(".")
    && !value.includes(" ") && !/[<>(),;]/.test(value);
}

function validUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function route(req, res) {
  const url = new URL(req.url || "/", "http://localhost");
  const path = url.pathname;
  const method = req.method || "GET";
  const id = requestId();

  if (path === "/api/health" && method === "GET") {
    return sendJson(res, 200, { status: "ok", service: "panther-admin-api", request_id: id });
  }

  if (path === "/api/auth/login" && method === "POST") {
    rateLimitLogin(req);
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 256) {
      throw new ApiError(400, "Enter a valid administrator email and password", "invalid_credentials_format");
    }
    const login = await authRequest("token?grant_type=password", { email, password });
    if (!login.ok || !login.data?.access_token || !login.data?.user?.id) {
      throw new ApiError(401, "Email or password is incorrect", "invalid_credentials");
    }
    let admin;
    try { admin = await findAdmin(login.data.user.id); }
    catch {
      await authRequest("logout", {}, login.data.access_token).catch(() => {});
      throw new ApiError(403, "This account has not been provisioned as a PANTHER administrator", "admin_not_provisioned");
    }
    resetLoginLimit(req);
    setSessionCookies(res, login.data);
    return sendJson(res, 200, {
      user: { id: admin.id, email: admin.email, display_name: admin.display_name, role: admin.role },
      permissions: [...rolePermissions[admin.role]],
      request_id: id,
    });
  }

  if (path === "/api/auth/logout" && method === "POST") {
    const cookies = parseCookies(req);
    if (cookies[ACCESS_COOKIE]) await authRequest("logout", {}, cookies[ACCESS_COOKIE]).catch(() => {});
    res.setHeader("Set-Cookie", clearSessionCookies());
    return sendJson(res, 200, { success: true, request_id: id });
  }

  const session = await resolveAdmin(req, res);

  if (path === "/api/auth/me" && method === "GET") {
    return sendJson(res, 200, {
      user: { id: session.admin.id, email: session.admin.email, display_name: session.admin.display_name, role: session.admin.role },
      permissions: [...rolePermissions[session.admin.role]],
      request_id: id,
    });
  }

  if (path === "/api/admins" && method === "GET") {
    requirePermission(session, "admins:read");
    const params = new URLSearchParams({
      select: "id,email,display_name,role,is_active,created_at,updated_at",
      order: "created_at.desc",
      limit: "200",
    });
    const result = await upstream(`/rest/v1/admin_users?${params}`, { serviceRole: true });
    return sendJson(res, 200, { admins: result.data || [], request_id: id });
  }

  if (path === "/api/admins" && method === "POST") {
    requirePermission(session, "admins:write");
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
    const role = body.role;
    if (!validEmail(email) || email.length > 254
        || displayName.length < 2 || displayName.length > 100
        || !["admin", "operator", "auditor"].includes(role)) {
      throw new ApiError(400, "Enter a valid email, display name and administrator role", "invalid_admin_invitation");
    }

    const invitation = await upstream("/auth/v1/invite", {
      method: "POST",
      body: { email, data: { display_name: displayName } },
      serviceRole: true,
    });
    const invitedAuthUserId = invitation.data?.id || invitation.data?.user?.id;
    if (!validUuid(invitedAuthUserId)) {
      throw new ApiError(502, "The identity provider did not return an invitation user identifier", "invite_response_invalid");
    }

    try {
      const admin = await callRpc("admin_create_admin", {
        p_actor_auth_user_id: session.authUser.id,
        p_new_auth_user_id: invitedAuthUserId,
        p_email: email,
        p_display_name: displayName,
        p_role: role,
        p_request_id: id,
      });
      return sendJson(res, 201, { admin, invitation_sent: true, request_id: id });
    } catch (error) {
      await upstream(`/auth/v1/admin/users/${invitedAuthUserId}`, {
        method: "DELETE",
        serviceRole: true,
      }).catch(() => {});
      throw error;
    }
  }

  const adminAccessMatch = path.match(/^\/api\/admins\/([^/]+)$/);
  if (adminAccessMatch && method === "PATCH") {
    requirePermission(session, "admins:write");
    if (!validUuid(adminAccessMatch[1])) throw new ApiError(400, "Invalid administrator identifier", "invalid_id");
    const body = await readJson(req);
    if (!["owner", "admin", "operator", "auditor"].includes(body.role)
        || typeof body.is_active !== "boolean"
        || typeof body.reason !== "string"
        || body.reason.trim().length < 5 || body.reason.length > 500) {
      throw new ApiError(400, "A valid role, active state and reason are required", "invalid_admin_access_change");
    }
    const admin = await callRpc("admin_update_admin_access", {
      p_actor_auth_user_id: session.authUser.id,
      p_target_admin_id: adminAccessMatch[1],
      p_role: body.role,
      p_is_active: body.is_active,
      p_reason: body.reason.trim(),
      p_request_id: id,
    });
    return sendJson(res, 200, { admin, request_id: id });
  }

  if (path === "/api/dashboard" && method === "GET") {
    requirePermission(session, "dashboard:read");
    const [users, activeSessions, games, audit] = await Promise.all([
      getCount("demo_users"),
      getCount("game_sessions", "&status=eq.active"),
      getCount("games"),
      getCount("admin_audit_logs"),
    ]);
    return sendJson(res, 200, { users, active_sessions: activeSessions, games, audit_events: audit, demo_only: true, request_id: id });
  }

  if (path === "/api/users" && method === "GET") {
    requirePermission(session, "users:read");
    const requestedPage = Number.parseInt(url.searchParams.get("page") || "1", 10);
    const page = Number.isFinite(requestedPage) ? Math.min(100000, Math.max(1, requestedPage)) : 1;
    const perPage = 50;
    const params = new URLSearchParams({
      select: "id,display_name,email,status,created_at,demo_credit_accounts(balance)",
      order: "created_at.desc",
      limit: String(perPage),
      offset: String((page - 1) * perPage),
    });
    const status = url.searchParams.get("status") || "all";
    if (["active", "review", "suspended"].includes(status)) params.set("status", `eq.${status}`);
    const search = (url.searchParams.get("search") || "").trim().slice(0, 100);
    const searchTerm = search.replace(/[\\\\,*()]/g, " ").trim();
    if (searchTerm) {
      if (validUuid(search)) {
        params.set("or", `(id.eq.${search},display_name.ilike.*${searchTerm}*,email.ilike.*${searchTerm}*)`);
      } else {
        params.set("or", `(display_name.ilike.*${searchTerm}*,email.ilike.*${searchTerm}*)`);
      }
    }
    const result = await upstream(`/rest/v1/demo_users?${params}`, { serviceRole: true, prefer: "count=exact" });
    const contentRange = result.headers.get("content-range") || "";
    const parsedTotal = Number(contentRange.split("/").at(-1));
    const total = Number.isFinite(parsedTotal) ? parsedTotal : 0;
    return sendJson(res, 200, { users: result.data || [], total, page, per_page: perPage, request_id: id });
  }

  if (path === "/api/users" && method === "POST") {
    requirePermission(session, "users:write");
    const body = await readJson(req);
    const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!validEmail(email) || email.length > 254
        || displayName.length < 2 || displayName.length > 100) {
      throw new ApiError(400, "A valid display name and email are required", "invalid_user");
    }
    const created = await callRpc("admin_create_demo_user", {
      p_actor_auth_user_id: session.authUser.id,
      p_display_name: displayName,
      p_email: email,
      p_request_id: id,
    });
    return sendJson(res, 201, { user: created, request_id: id });
  }

  const userStatusMatch = path.match(/^\/api\/users\/([^/]+)\/status$/);
  if (userStatusMatch && method === "PATCH") {
    requirePermission(session, "users:write");
    if (!validUuid(userStatusMatch[1])) throw new ApiError(400, "Invalid user identifier", "invalid_id");
    const body = await readJson(req);
    const allowed = { active: "active", review: "review", suspended: "suspended" };
    if (!allowed[body.status]) throw new ApiError(400, "Invalid user status", "invalid_status");
    const user = await callRpc("admin_update_demo_user_status", {
      p_actor_auth_user_id: session.authUser.id,
      p_user_id: userStatusMatch[1],
      p_status: body.status,
      p_reason: typeof body.reason === "string" ? body.reason.slice(0, 500) : null,
      p_request_id: id,
    });
    return sendJson(res, 200, { user, request_id: id });
  }

  const creditsMatch = path.match(/^\/api\/users\/([^/]+)\/credits$/);
  if (creditsMatch && method === "POST") {
    requirePermission(session, "credits:write");
    if (!validUuid(creditsMatch[1])) throw new ApiError(400, "Invalid user identifier", "invalid_id");
    const body = await readJson(req);
    const idempotencyKey = req.headers["idempotency-key"];
    if (typeof idempotencyKey !== "string" || !validUuid(idempotencyKey)) {
      throw new ApiError(400, "A valid Idempotency-Key UUID header is required", "idempotency_key_required");
    }
    if (!["grant", "revoke"].includes(body.direction) || !Number.isSafeInteger(body.amount) || body.amount < 1 || body.amount > 1000000) {
      throw new ApiError(400, "Choose grant or revoke and an integer amount between 1 and 1,000,000", "invalid_credit_adjustment");
    }
    if (typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.length > 500) {
      throw new ApiError(400, "A reason of at least five characters is required", "reason_required");
    }
    const confirmationSetting = await upstream("/rest/v1/platform_settings?setting_key=eq.confirm_sensitive_actions&select=value&limit=1", { serviceRole: true });
    if (confirmationSetting.data?.[0]?.value === true && body.confirmation !== true) {
      throw new ApiError(400, "Confirm this virtual-credit adjustment before submitting", "confirmation_required");
    }
    const result = await callRpc("admin_adjust_demo_credits", {
      p_actor_auth_user_id: session.authUser.id,
      p_user_id: creditsMatch[1],
      p_direction: body.direction,
      p_amount: body.amount,
      p_reason: body.reason.trim(),
      p_request_id: idempotencyKey,
    });
    return sendJson(res, 200, { adjustment: result?.[0] || result, request_id: id, idempotency_key: idempotencyKey });
  }

  const ledgerMatch = path.match(/^\/api\/users\/([^/]+)\/ledger$/);
  if (ledgerMatch && method === "GET") {
    requirePermission(session, "users:read");
    if (!validUuid(ledgerMatch[1])) throw new ApiError(400, "Invalid user identifier", "invalid_id");
    const params = new URLSearchParams({
      select: "id,entry_type,amount,balance_after,reason,created_at,admin_users(display_name,email)",
      user_id: `eq.${ledgerMatch[1]}`,
      order: "created_at.desc",
      limit: "100",
    });
    const result = await upstream(`/rest/v1/credit_ledger?${params}`, { serviceRole: true });
    return sendJson(res, 200, { ledger: result.data || [], request_id: id });
  }

  if (path === "/api/games" && method === "GET") {
    requirePermission(session, "games:read");
    const params = new URLSearchParams({ select: "id,slug,name,category,status,rtp_percent,rules_version,updated_at", order: "name.asc" });
    const result = await upstream(`/rest/v1/games?${params}`, { serviceRole: true });
    return sendJson(res, 200, { games: result.data || [], request_id: id });
  }

  if (path === "/api/games" && method === "POST") {
    requirePermission(session, "games:write");
    const body = await readJson(req);
    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const rtp = body.rtp_percent === null || body.rtp_percent === undefined || body.rtp_percent === ""
      ? null : Number(body.rtp_percent);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || name.length < 2 || name.length > 100
        || category.length < 2 || category.length > 40
        || (rtp !== null && (!Number.isFinite(rtp) || rtp <= 0 || rtp > 100))) {
      throw new ApiError(400, "Enter a valid game slug, name, category and optional RTP between 0 and 100", "invalid_game");
    }
    const game = await callRpc("admin_create_game", {
      p_actor_auth_user_id: session.authUser.id,
      p_slug: slug,
      p_name: name,
      p_category: category,
      p_rtp_percent: rtp,
      p_request_id: id,
    });
    return sendJson(res, 201, { game, request_id: id });
  }

  const gameMatch = path.match(/^\/api\/games\/([^/]+)\/status$/);
  if (gameMatch && method === "PATCH") {
    requirePermission(session, "games:write");
    if (!validUuid(gameMatch[1])) throw new ApiError(400, "Invalid game identifier", "invalid_id");
    const body = await readJson(req);
    if (!["available", "paused", "testing"].includes(body.status)) throw new ApiError(400, "Invalid game status", "invalid_status");
    const game = await callRpc("admin_update_game_status", {
      p_actor_auth_user_id: session.authUser.id,
      p_game_id: gameMatch[1],
      p_status: body.status,
      p_request_id: id,
    });
    return sendJson(res, 200, { game, request_id: id });
  }

  if (path === "/api/sessions" && method === "GET") {
    requirePermission(session, "sessions:read");
    const params = new URLSearchParams({
      select: "id,status,started_at,ended_at,demo_users(display_name,email),games(name,slug)",
      order: "started_at.desc",
      limit: "200",
    });
    const result = await upstream(`/rest/v1/game_sessions?${params}`, { serviceRole: true });
    return sendJson(res, 200, { sessions: result.data || [], request_id: id });
  }

  if (path === "/api/audit" && method === "GET") {
    requirePermission(session, "audit:read");
    const params = new URLSearchParams({
      select: "id,action,resource_type,resource_id,metadata,request_id,created_at,admin_users(display_name,email)",
      order: "created_at.desc",
      limit: "200",
    });
    const result = await upstream(`/rest/v1/admin_audit_logs?${params}`, { serviceRole: true });
    return sendJson(res, 200, { events: result.data || [], request_id: id });
  }

  if (path === "/api/settings" && method === "GET") {
    requirePermission(session, "settings:read");
    const params = new URLSearchParams({ select: "setting_key,value,updated_at,admin_users(display_name)", order: "setting_key.asc" });
    const result = await upstream(`/rest/v1/platform_settings?${params}`, { serviceRole: true });
    return sendJson(res, 200, { settings: result.data || [], request_id: id });
  }

  const settingMatch = path.match(/^\/api\/settings\/([a-z_]+)$/);
  if (settingMatch && method === "PATCH") {
    requirePermission(session, "settings:write");
    const body = await readJson(req);
    if (typeof body.value !== "boolean") throw new ApiError(400, "Setting value must be boolean", "invalid_setting");
    const setting = await callRpc("admin_update_platform_setting", {
      p_actor_auth_user_id: session.authUser.id,
      p_setting_key: settingMatch[1],
      p_value: body.value,
      p_request_id: id,
    });
    return sendJson(res, 200, { setting, request_id: id });
  }

  throw new ApiError(404, "Route not found", "not_found");
}

function handle(req, res) {
  const origin = req.headers.origin;
  if (origin === WEB_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", WEB_ORIGIN);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  if (origin && origin !== WEB_ORIGIN) return sendJson(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": WEB_ORIGIN,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Idempotency-Key",
      "Vary": "Origin",
    });
    return res.end();
  }

  Promise.resolve()
    .then(() => checkOrigin(req))
    .then(() => route(req, res))
    .catch((error) => {
      const status = error instanceof ApiError ? error.status : 500;
      const code = error instanceof ApiError ? error.code : "internal_error";
      if (!(error instanceof ApiError)) console.error("PANTHER API error", error);
      if (!res.headersSent) sendJson(res, status, {
        error: error instanceof ApiError && status < 500 ? error.message : "An unexpected server error occurred",
        code,
        request_id: requestId(),
      });
      else res.end();
    });
}

try {
  assertConfiguration();
  const server = createServer(handle);
  server.headersTimeout = 10000;
  server.requestTimeout = 20000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`PANTHER admin API listening on port ${PORT} (${NODE_ENV})`);
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
