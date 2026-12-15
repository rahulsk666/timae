// Sends a push notification to the caller's registered devices.
// Used by the app's test button and available as a relay for
// server-side dispatch later.
//
// Auth is checked here with the caller's access token (same approach as
// delete-account), so it works with legacy JWT keys and the newer
// publishable/secret API keys.

import { createClient } from "npm:@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type ExpoTicket = {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey =
    Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !anonKey || !serviceKey) {
    console.error("send-push: missing environment");
    return json({ error: "server_misconfigured" }, 500);
  }

  const token = req.headers
    .get("Authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return json({ error: "unauthorized" }, 401);
  }

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } =
    await authClient.auth.getUser(token);

  if (userError || !userData.user) {
    return json({ error: "unauthorized" }, 401);
  }

  let payload: { title?: unknown; body?: unknown; url?: unknown } = {};

  try {
    payload = await req.json();
  } catch {
    // Empty body: fall back to generic copy below.
  }

  const title =
    typeof payload.title === "string"
      ? payload.title.slice(0, 120)
      : "Timae";
  const body =
    typeof payload.body === "string" ? payload.body.slice(0, 400) : "";
  const route =
    typeof payload.url === "string" ? payload.url.slice(0, 200) : null;

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: rows, error } = await admin
    .from("notification_tokens")
    .select("id, token")
    .eq("user_id", userData.user.id);

  if (error) {
    console.error("send-push: token lookup failed", error);
    return json({ error: "lookup_failed" }, 500);
  }

  if (!rows?.length) {
    return json({ sent: 0, pruned: 0 });
  }

  const messages = rows.map((row) => ({
    to: row.token,
    title,
    body,
    sound: "default",
    data: route ? { url: route } : {},
  }));

  const response = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    console.error("send-push: expo api failed", response.status);
    return json({ error: "push_failed" }, 502);
  }

  const result = (await response.json()) as { data?: ExpoTicket[] };
  const tickets = result.data ?? [];

  // Expo reports uninstalled apps per ticket; drop those rows so the
  // next send does not keep retrying them.
  const dead = tickets
    .map((ticket, index) =>
      ticket.status === "error" &&
      ticket.details?.error === "DeviceNotRegistered"
        ? rows[index]?.id
        : null,
    )
    .filter((id): id is string => Boolean(id));

  if (dead.length) {
    await admin.from("notification_tokens").delete().in("id", dead);
  }

  return json({
    sent: tickets.filter((ticket) => ticket.status === "ok").length,
    pruned: dead.length,
  });
});
