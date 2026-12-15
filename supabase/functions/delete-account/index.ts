// Deletes the calling account and its stored files. The app clears its
// local copy afterwards and signs out.
//
// The caller is authenticated here with their access token instead of
// relying on the gateway, so the same code works with legacy JWT keys
// and the newer publishable/secret API keys.

import { createClient } from "npm:@supabase/supabase-js@2";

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
    console.error("delete-account: missing environment");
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

  const userId = userData.user.id;
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Stored files are not covered by the auth.users cascade.
  const { data: objects } = await admin.storage
    .from("avatars")
    .list(userId);

  if (objects?.length) {
    await admin.storage
      .from("avatars")
      .remove(objects.map((object) => `${userId}/${object.name}`));
  }

  const { error } = await admin.auth.admin.deleteUser(userId);

  if (error) {
    console.error("delete-account: auth delete failed", error);
    return json({ error: "delete_failed" }, 500);
  }

  return json({ deleted: true });
});
