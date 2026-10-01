// AR Range admin-users Edge Function (Prompt 14 Stage 7).
//
// Moves user creation off the `create_staff` / `reset_staff_password` RPCs
// (which write directly to auth.users) onto auth.admin with the service role.
// Same request/response shapes as the two RPCs; the app flips via
// `ADMIN_FUNCTIONS` in src/lib/env.ts with no code change.

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

type RoleTemplate =
  | 'admin'
  | 'manager'
  | 'floor_manager'
  | 'picker'
  | 'supervisor'
  | 'floor'
  | 'custom';

type CreateBody = {
  action: 'create';
  p_name: string;
  p_email: string;
  p_password: string;
  p_template: RoleTemplate;
};

type ResetBody = {
  action: 'reset';
  p_user: string;
  p_password: string;
};

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'content-type': 'application/json'},
  });

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json(405, {error: 'Use POST.'});

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(500, {error: 'Server misconfigured.'});
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(401, {error: 'Not signed in'});

  // Caller identity from their own JWT (never trust a body user id).
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: {headers: {Authorization: `Bearer ${token}`}},
  });
  const {data: callerData, error: callerErr} = await callerClient.auth.getUser(token);
  const callerId = callerData?.user?.id;
  if (callerErr || !callerId) return json(401, {error: 'Not signed in'});

  const admin = createClient(supabaseUrl, serviceKey);

  // Caller profile + manage_users check via the service role.
  const {data: profile, error: profileErr} = await admin
    .from('profiles')
    .select('id, godown_id, org_id, active, role_template')
    .eq('id', callerId)
    .single();
  if (profileErr || !profile || !profile.active) {
    return json(401, {error: 'Not signed in'});
  }
  let allowed =
    (profile as {role_template: string}).role_template === 'admin';
  if (!allowed) {
    const {data: perm} = await admin
      .from('user_permissions')
      .select('granted')
      .eq('user_id', callerId)
      .eq('permission', 'manage_users')
      .maybeSingle();
    allowed = !!perm?.granted;
  }
  if (!allowed) return json(403, {error: 'Missing manage_users'});

  let body: CreateBody | ResetBody;
  try {
    body = (await req.json()) as CreateBody | ResetBody;
  } catch {
    return json(400, {error: 'Bad request body.'});
  }

  if (body.action === 'reset') {
    const p_user = (body as ResetBody).p_user;
    const p_password = (body as ResetBody).p_password;
    if (!p_password || p_password.length < 6) {
      return json(400, {error: 'Password must be at least 6 characters'});
    }
    const {data: target} = await admin
      .from('profiles')
      .select('id, godown_id')
      .eq('id', p_user)
      .maybeSingle();
    if (!target || target.godown_id !== (profile as {godown_id: string}).godown_id) {
      return json(404, {error: 'Unknown user'});
    }
    const {error: updErr} = await admin.auth.admin.updateUserById(p_user, {
      password: p_password,
    });
    if (updErr) return json(400, {error: updErr.message});
    // Same shape as reset_staff_password (void): empty success.
    return json(200, {});
  }

  if (body.action === 'create') {
    const b = body as CreateBody;
    const v_name = (b.p_name ?? '').trim();
    const v_email = (b.p_email ?? '').trim().toLowerCase();
    if (!v_name) return json(400, {error: 'Name is required'});
    if (!v_email.includes('@')) return json(400, {error: 'Email is required'});
    if (!b.p_password || b.p_password.length < 6) {
      return json(400, {error: 'Password must be at least 6 characters'});
    }
    const me = profile as {godown_id: string; org_id: string};
    const {data: dup} = await admin
      .from('profiles')
      .select('id')
      .eq('godown_id', me.godown_id)
      .eq('email', v_email)
      .maybeSingle();
    if (dup) return json(409, {error: 'That email already exists'});

    const {data: created, error: createErr} = await admin.auth.admin.createUser({
      email: v_email,
      password: b.p_password,
      email_confirm: true,
      user_metadata: {full_name: v_name},
    });
    if (createErr || !created?.user?.id) {
      return json(400, {error: createErr?.message ?? 'Could not create user.'});
    }
    const newId = created.user.id;
    const {error: profErr} = await admin.from('profiles').insert({
      id: newId,
      org_id: me.org_id,
      godown_id: me.godown_id,
      full_name: v_name,
      email: v_email,
      role_template: b.p_template,
      active: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(newId);
      return json(400, {error: 'Could not create user.'});
    }
    const {error: seedErr} = await admin.rpc('seed_permissions', {
      p_user: newId,
      p_template: b.p_template,
      p_by: callerId,
    });
    if (seedErr) {
      return json(400, {error: 'Could not create user.'});
    }
    // Same shape as create_staff (uuid): return the new id.
    return json(200, newId);
  }

  return json(400, {error: 'Unknown action.'});
});
