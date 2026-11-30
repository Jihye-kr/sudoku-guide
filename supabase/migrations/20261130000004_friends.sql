-- 친구 관계. 클라이언트는 읽지도 쓰지도 못하고, 아래 함수만 다룬다.

create table public.friendships (
  requester uuid references public.profiles on delete cascade,
  addressee uuid references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- 두 사람 사이엔 방향과 관계없이 한 줄만
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

create function public.request_friend(p_code text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  other uuid;
  fr friendships;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  select id into other from profiles where friend_code = upper(btrim(coalesce(p_code, '')));
  if other is null then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if other = uid then raise exception using errcode = 'P0001', message = 'self'; end if;

  select * into fr from friendships
  where (requester = uid and addressee = other) or (requester = other and addressee = uid)
  for update;
  if found then
    if fr.status = 'accepted' then raise exception using errcode = 'P0001', message = 'already_friends'; end if;
    if fr.requester = uid then raise exception using errcode = 'P0001', message = 'already_requested'; end if;
    update friendships set status = 'accepted' where requester = other and addressee = uid;
    return 'accepted';
  end if;

  insert into friendships (requester, addressee) values (uid, other);
  return 'sent';
exception when unique_violation then
  -- 동시에 서로 요청해 상대 줄이 먼저 커밋됐으면 그 요청을 받아들인다. 같은 방향 중복이면 already_requested.
  update friendships set status = 'accepted' where requester = other and addressee = uid and status = 'pending';
  if found then return 'accepted'; end if;
  raise exception using errcode = 'P0001', message = 'already_requested';
end $$;

create function public.respond_friend(p_from uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_accept then
    update friendships set status = 'accepted' where requester = p_from and addressee = uid and status = 'pending';
  else
    delete from friendships where requester = p_from and addressee = uid and status = 'pending';
  end if;
  if not found then raise exception using errcode = 'P0001', message = 'not_found'; end if;
end $$;

-- 내가 보낸 대기 중 요청만 지운다(그 사이 상대가 수락했으면 친구 관계는 그대로 둔다)
create function public.cancel_request(p_to uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  delete from friendships where requester = uid and addressee = p_to and status = 'pending';
  if not found then raise exception using errcode = 'P0001', message = 'not_found'; end if;
end $$;

create function public.remove_friend(p_other uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  delete from friendships where (requester = uid and addressee = p_other) or (requester = p_other and addressee = uid);
  if not found then raise exception using errcode = 'P0001', message = 'not_found'; end if;
end $$;

-- 나와 나와 줄이 있는 사람들. 친구 코드·이메일은 돌려주지 않고, 승점은 나와 친구만(요청 중엔 null).
create function public.friend_list() returns table (id uuid, nickname text, points int, state text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  return query
  select p.id, p.nickname, case when s.state in ('me', 'friend') then p.points end, s.state
  from (
    select uid as other, 'me'::text as state
    union all
    select case when f.requester = uid then f.addressee else f.requester end,
           case when f.status = 'accepted' then 'friend' when f.requester = uid then 'outgoing' else 'incoming' end
    from friendships f where f.requester = uid or f.addressee = uid
  ) s join profiles p on p.id = s.other
  order by 3 desc nulls last, 2;
end $$;

revoke all on function public.request_friend(text) from public, anon, authenticated;
revoke all on function public.respond_friend(uuid, boolean) from public, anon, authenticated;
revoke all on function public.cancel_request(uuid) from public, anon, authenticated;
revoke all on function public.remove_friend(uuid) from public, anon, authenticated;
revoke all on function public.friend_list() from public, anon, authenticated;
grant execute on function public.request_friend(text) to authenticated;
grant execute on function public.respond_friend(uuid, boolean) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.friend_list() to authenticated;
