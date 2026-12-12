-- Created by the project's "Enable RLS on new tables automatically" option.
-- It runs from an event trigger as its owner; nobody needs to call it via the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
