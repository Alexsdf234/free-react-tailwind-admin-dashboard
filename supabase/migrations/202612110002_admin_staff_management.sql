-- Human-managed administrator invitations and access control.
-- This migration is additive and can be applied after 202612110001_initial_schema.sql.

create unique index if not exists admin_users_email_lower_uidx
  on public.admin_users (lower(email));

create or replace function public.admin_create_admin(
  p_actor_auth_user_id uuid,
  p_new_auth_user_id uuid,
  p_email text,
  p_display_name text,
  p_role text,
  p_request_id text default null
)
returns public.admin_users
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.admin_users%rowtype;
  v_admin public.admin_users%rowtype;
begin
  select * into v_actor from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;

  if not found or v_actor.role <> 'owner' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_new_auth_user_id is null
     or p_email is null
     or lower(trim(p_email)) !~ '^[a-z0-9._%+ -]+@[a-z0-9.-]+\.[a-z]{2,}$'
     or length(trim(p_email)) > 254
     or p_display_name is null
     or length(trim(p_display_name)) < 2
     or length(trim(p_display_name)) > 100
     or p_role is null
     or p_role not in ('admin', 'operator', 'auditor') then
    raise exception 'invalid_admin_invitation' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_new_auth_user_id) then
    raise exception 'auth_user_not_found' using errcode = 'P0002';
  end if;

  insert into public.admin_users(auth_user_id, email, display_name, role, is_active)
  values (p_new_auth_user_id, lower(trim(p_email)), trim(p_display_name), p_role, true)
  returning * into v_admin;

  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_actor.id, 'admin_invited', 'admin_user', v_admin.id::text,
          jsonb_build_object('email', v_admin.email, 'display_name', v_admin.display_name, 'role', v_admin.role),
          p_request_id);

  return v_admin;
end;
$$;

create or replace function public.admin_update_admin_access(
  p_actor_auth_user_id uuid,
  p_target_admin_id uuid,
  p_role text,
  p_is_active boolean,
  p_reason text,
  p_request_id text default null
)
returns public.admin_users
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor public.admin_users%rowtype;
  v_target public.admin_users%rowtype;
  v_owner_count integer;
  v_previous_role text;
  v_previous_active boolean;
begin
  -- Serialize all privileged-access changes to prevent concurrent last-owner lockout.
  perform pg_advisory_xact_lock(hashtextextended('panther_admin_access_control', 0));

  select * into v_actor from public.admin_users
  where auth_user_id = p_actor_auth_user_id and is_active = true
  for share;

  if not found or v_actor.role <> 'owner' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_target_admin_id is null
     or p_target_admin_id = v_actor.id
     or p_role is null
     or p_role not in ('owner', 'admin', 'operator', 'auditor')
     or p_is_active is null
     or p_reason is null
     or length(trim(p_reason)) < 5
     or length(trim(p_reason)) > 500 then
    raise exception 'invalid_admin_access_change' using errcode = '22023';
  end if;

  select * into v_target from public.admin_users
  where id = p_target_admin_id
  for update;

  if not found then
    raise exception 'admin_not_found' using errcode = 'P0002';
  end if;

  v_previous_role := v_target.role;
  v_previous_active := v_target.is_active;

  if v_target.role = 'owner' and (p_role <> 'owner' or p_is_active = false) then
    select count(*) into v_owner_count
    from public.admin_users
    where role = 'owner' and is_active = true;

    if v_owner_count <= 1 then
      raise exception 'last_active_owner_cannot_be_removed' using errcode = '22023';
    end if;
  end if;

  update public.admin_users
  set role = p_role, is_active = p_is_active, updated_at = now()
  where id = p_target_admin_id
  returning * into v_target;

  insert into public.admin_audit_logs(actor_admin_id, action, resource_type, resource_id, metadata, request_id)
  values (v_actor.id, 'admin_access_changed', 'admin_user', v_target.id::text,
          jsonb_build_object(
            'previous_role', v_previous_role,
            'new_role', v_target.role,
            'previous_active', v_previous_active,
            'new_active', v_target.is_active,
            'reason', trim(p_reason)
          ),
          p_request_id);

  return v_target;
end;
$$;

revoke all on function public.admin_create_admin(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_update_admin_access(uuid, uuid, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.admin_create_admin(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.admin_update_admin_access(uuid, uuid, text, boolean, text, text) to service_role;

comment on table public.admin_users is 'Human administrator accounts, manually invited and governed by explicit owner-controlled roles.';
