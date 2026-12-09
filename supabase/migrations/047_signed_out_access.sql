-- 047: before launch, signed-out visitors can only call the three functions the public pages use
-- (find_clubs, get_public_profile, team_invite_info). Every other function below already refuses a
-- visitor who isn't signed in; this closes the door at the API as well (Supabase security advisor 0028).
revoke execute on function public.apply_to_opp(uuid, uuid, text) from anon;
revoke execute on function public.can_manage_opp(uuid) from anon;
revoke execute on function public.decide_application(uuid, text, text) from anon;
revoke execute on function public.delete_my_account() from anon;
revoke execute on function public.is_blocked_by(uuid) from anon;
revoke execute on function public.is_networker(uuid) from anon;
revoke execute on function public.network_mark_read(uuid) from anon;
revoke execute on function public.network_people(text, uuid[]) from anon;
revoke execute on function public.opp_applicants(uuid) from anon;
revoke execute on function public.profile_is_public(uuid) from anon;
revoke execute on function public.withdraw_application(uuid) from anon;
revoke execute on function public.apply_to_opp(uuid, uuid, text) from public;
revoke execute on function public.can_manage_opp(uuid) from public;
revoke execute on function public.decide_application(uuid, text, text) from public;
revoke execute on function public.delete_my_account() from public;
revoke execute on function public.is_blocked_by(uuid) from public;
revoke execute on function public.is_networker(uuid) from public;
revoke execute on function public.network_mark_read(uuid) from public;
revoke execute on function public.network_people(text, uuid[]) from public;
revoke execute on function public.opp_applicants(uuid) from public;
revoke execute on function public.profile_is_public(uuid) from public;
revoke execute on function public.withdraw_application(uuid) from public;
grant execute on function public.apply_to_opp(uuid, uuid, text) to authenticated;
grant execute on function public.can_manage_opp(uuid) to authenticated;
grant execute on function public.decide_application(uuid, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.is_blocked_by(uuid) to authenticated;
grant execute on function public.is_networker(uuid) to authenticated;
grant execute on function public.network_mark_read(uuid) to authenticated;
grant execute on function public.network_people(text, uuid[]) to authenticated;
grant execute on function public.opp_applicants(uuid) to authenticated;
grant execute on function public.profile_is_public(uuid) to authenticated;
grant execute on function public.withdraw_application(uuid) to authenticated;
