// AR Range push fan-out (Prompt 11).
//
// Chain: notifications INSERT → DB webhook → here → FCM HTTP v1 → device.
// Returns 200 after processing so the webhook never retries forever;
// 5xx only for server misconfiguration. Reads/writes with the service role.

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

interface ServiceAccount {
  project_id: string;
  private_key: string;
  client_email: string;
}

interface TokenCache {
  token: string;
  exp: number;
}

let cachedToken: TokenCache | null = null;

const b64url = (bytes: Uint8Array): string => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const pemToDer = (pem: string): ArrayBuffer => {
  const b64 = pem
    .replace(/-----[^-]+-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer as ArrayBuffer;
};

const mintAccessToken = async (sa: ServiceAccount): Promise<string> => {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.exp - 60 > now) return cachedToken.token;
  const header = b64url(new TextEncoder().encode(JSON.stringify({alg: 'RS256', typ: 'JWT'})));
  const claims = b64url(
    new TextEncoder().encode(
      JSON.stringify({
        iss: sa.client_email,
        scope: FCM_SCOPE,
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ),
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  const assertion = `${header}.${claims}.${b64url(new Uint8Array(sig))}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) throw new Error(`oauth ${res.status}`);
  const json = (await res.json()) as {access_token?: string};
  if (!json.access_token) throw new Error('oauth: no access_token');
  cachedToken = {token: json.access_token, exp: now + 3600};
  return json.access_token;
};

const fcmErrorCode = (body: unknown): string | null => {
  try {
    const details = (body as {error?: {details?: Array<{errorCode?: string}>}})
      .error?.details;
    if (Array.isArray(details)) {
      for (const d of details) {
        if (d && typeof d.errorCode === 'string') return d.errorCode;
      }
    }
  } catch {
    // fall through
  }
  return null;
};

interface WebhookRecord {
  id: number;
  user_id: string;
  kind: string;
  title: string;
  body: string | null;
  sheet_id: string | null;
  line_id: string | null;
  issue_id: string | null;
  request_id: string | null;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({error: 'method not allowed'}), {
      status: 405,
      headers: {'Content-Type': 'application/json'},
    });
  }
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const saRaw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  if (!secret || !url || !serviceKey || !saRaw) {
    return new Response(JSON.stringify({error: 'push not configured'}), {
      status: 500,
      headers: {'Content-Type': 'application/json'},
    });
  }
  if (req.headers.get('x-webhook-secret') !== secret) {
    return new Response(JSON.stringify({error: 'unauthorized'}), {
      status: 401,
      headers: {'Content-Type': 'application/json'},
    });
  }

  let payload: {type?: string; table?: string; record?: WebhookRecord};
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return new Response(JSON.stringify({ok: true, skipped: 'bad json'}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  }
  const record = payload.record;
  if (payload.type !== 'INSERT' || payload.table !== 'notifications' || !record) {
    return new Response(JSON.stringify({ok: true, skipped: true}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  }

  let sa: ServiceAccount;
  try {
    sa = JSON.parse(saRaw) as ServiceAccount;
    if (!sa.project_id || !sa.private_key || !sa.client_email) {
      throw new Error('bad service account');
    }
  } catch {
    return new Response(JSON.stringify({error: 'bad FCM_SERVICE_ACCOUNT'}), {
      status: 500,
      headers: {'Content-Type': 'application/json'},
    });
  }

  const supabase = createClient(url, serviceKey, {
    auth: {persistSession: false},
  });
  const {data: tokens, error: tokenErr} = await supabase
    .from('device_tokens')
    .select('token')
    .eq('user_id', record.user_id)
    .eq('platform', 'android');
  if (tokenErr) {
    console.error(`push: token lookup failed for notif ${record.id}`);
    return new Response(JSON.stringify({ok: true, delivered: 0}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  }
  const list: string[] = (tokens ?? [])
    .map((r: {token?: unknown}) => r.token)
    .filter((t: unknown): t is string => typeof t === 'string' && t.length > 0);
  if (list.length === 0) {
    console.log(`notif ${record.id} → 0 tokens, 0/0`);
    return new Response(JSON.stringify({ok: true, delivered: 0}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  }

  let access: string;
  try {
    access = await mintAccessToken(sa);
  } catch (e) {
    console.error(`push: oauth failed for notif ${record.id}: ${e}`);
    return new Response(JSON.stringify({ok: true, delivered: 0}), {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    });
  }

  let ok = 0;
  let fail = 0;
  for (const token of list) {
    const message = {
      message: {
        token,
        notification: {
          title: record.title,
          body: record.body ?? '',
        },
        data: {
          kind: record.kind ?? '',
          sheetId: record.sheet_id ?? '',
          lineId: record.line_id ?? '',
          issueId: record.issue_id ?? '',
          requestId: record.request_id ?? '',
        },
        android: {
          priority: 'HIGH',
          notification: {channel_id: 'arrange-default'},
        },
      },
    };
    try {
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(message),
        },
      );
      if (res.ok) {
        ok++;
        continue;
      }
      const code = fcmErrorCode(await res.json().catch(() => null));
      if (code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT') {
        await supabase.from('device_tokens').delete().eq('token', token);
      }
      fail++;
    } catch {
      fail++;
    }
  }
  console.log(`notif ${record.id} → ${list.length} tokens, ${ok}/${fail}`);
  return new Response(JSON.stringify({ok: true, delivered: ok}), {
    status: 200,
    headers: {'Content-Type': 'application/json'},
  });
});
