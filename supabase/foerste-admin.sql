-- Fil: supabase/foerste-admin.sql
-- Status: NY
-- Gør din egen bruger til administrator. Køres én gang i Supabase SQL Editor.
-- 1. Opret først brugeren under Authentication > Users > Add user.
-- 2. Ret e-mailen herunder i SQL Editor (ikke her i repoet), og tryk Run.
-- Resultatet skal vise én række. Er det tomt, passer e-mailen ikke.

insert into public.platform_admins (user_id)
select id from auth.users where email = lower('din@email.dk')
returning user_id;
