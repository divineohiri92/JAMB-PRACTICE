-- JAMB 350+ initial schema. Apply to a new Supabase project with the SQL editor
-- or `supabase db push`. Application data is private by user; learning content is public.

create extension if not exists pgcrypto;

do $$ begin create type public.experience_level as enum ('beginner', 'advanced'); exception when duplicate_object then null; end $$;
do $$ begin create type public.question_difficulty as enum ('foundation', 'standard', 'advanced'); exception when duplicate_object then null; end $$;
do $$ begin create type public.question_source as enum ('verified_past', 'original_practice', 'ai_generated'); exception when duplicate_object then null; end $$;
do $$ begin create type public.verification_status as enum ('pending', 'verified', 'rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.content_status as enum ('draft', 'published'); exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role) values (new.id, 'student') on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.create_student_profile();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  course text not null default '' check (char_length(course) <= 120),
  institution text not null default '' check (char_length(institution) <= 180),
  subjects text[] not null default array['english', 'mathematics', 'physics', 'chemistry']::text[],
  target_score smallint not null default 350 check (target_score between 200 and 400),
  daily_study_minutes smallint not null default 60 check (daily_study_minutes between 15 and 240),
  experience_level public.experience_level not null default 'beginner',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_subject_count check (cardinality(subjects) = 4),
  constraint student_english_required check ('english' = any(subjects))
);

create table if not exists public.subjects (
  id text primary key,
  name text not null,
  short_name text not null,
  is_published boolean not null default true,
  display_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.topics (
  id text primary key,
  subject_id text not null references public.subjects(id) on update cascade on delete restrict,
  name text not null,
  description text not null default '',
  is_published boolean not null default true,
  display_order smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, id)
);
create index if not exists topics_subject_published_idx on public.topics (subject_id, is_published, display_order);

create table if not exists public.lessons (
  id text primary key,
  subject_id text not null references public.subjects(id) on update cascade on delete restrict,
  topic_id text not null references public.topics(id) on update cascade on delete restrict,
  title text not null check (char_length(title) between 3 and 180),
  summary text not null default '' check (char_length(summary) <= 500),
  body text not null check (char_length(body) between 1 and 30000),
  estimated_minutes smallint not null default 8 check (estimated_minutes between 1 and 180),
  level text not null default 'all' check (level in ('beginner', 'advanced', 'all')),
  status public.content_status not null default 'draft',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lessons_published_subject_updated_idx on public.lessons (subject_id, updated_at desc) where status = 'published';
create index if not exists lessons_topic_status_idx on public.lessons (topic_id, status);

drop trigger if exists lessons_set_updated_at on public.lessons;
create trigger lessons_set_updated_at before update on public.lessons for each row execute procedure public.set_updated_at();

create table if not exists public.questions (
  id text primary key default gen_random_uuid()::text,
  subject_id text not null references public.subjects(id) on update cascade on delete restrict,
  topic_id text not null references public.topics(id) on update cascade on delete restrict,
  prompt text not null check (char_length(prompt) between 4 and 3000),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_option smallint not null check (correct_option between 0 and 3),
  explanation text not null check (char_length(explanation) between 1 and 10000),
  difficulty public.question_difficulty not null default 'standard',
  exam_year smallint check (exam_year is null or exam_year between 1960 and 2100),
  source_classification public.question_source not null default 'original_practice',
  verification_status public.verification_status not null default 'pending',
  status public.content_status not null default 'draft',
  tags text[] not null default '{}',
  constraint published_question_verified check (
    status <> 'published' or verification_status = 'verified'
  ),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists questions_published_subject_difficulty_idx on public.questions (subject_id, difficulty, created_at desc) where status = 'published';
create index if not exists questions_published_topic_idx on public.questions (topic_id, created_at desc) where status = 'published';
create index if not exists questions_source_verification_idx on public.questions (source_classification, verification_status, status);
create index if not exists questions_tags_idx on public.questions using gin (tags);

drop trigger if exists questions_set_updated_at on public.questions;
create trigger questions_set_updated_at before update on public.questions for each row execute procedure public.set_updated_at();

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on update cascade on delete restrict,
  subject_id text not null references public.subjects(id) on update cascade on delete restrict,
  topic_id text not null references public.topics(id) on update cascade on delete restrict,
  selected_option smallint not null check (selected_option between 0 and 3),
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists attempts_user_answered_idx on public.attempts (user_id, answered_at desc);
create index if not exists attempts_user_topic_answered_idx on public.attempts (user_id, topic_id, answered_at desc);
create index if not exists attempts_user_subject_idx on public.attempts (user_id, subject_id, answered_at desc);

create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on update cascade on delete restrict,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index if not exists lesson_progress_user_completed_idx on public.lesson_progress (user_id, completed_at desc);

create table if not exists public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null default current_date,
  plan jsonb not null check (jsonb_typeof(plan) = 'array'),
  updated_at timestamptz not null default now(),
  unique (user_id, plan_date)
);
create index if not exists study_plans_user_date_idx on public.study_plans (user_id, plan_date desc);

create table if not exists public.question_import_batches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  filename text not null default 'question-import.csv' check (char_length(filename) <= 255),
  rows_total integer not null default 0 check (rows_total >= 0),
  rows_imported integer not null default 0 check (rows_imported >= 0),
  errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists question_import_batches_creator_idx on public.question_import_batches (created_by, created_at desc);

-- Private, service-role-only counter. The atomic RPC prevents concurrent requests
-- from bypassing the per-account AI quota.
create table if not exists public.ai_request_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);
alter table public.ai_request_usage enable row level security;
revoke all on public.ai_request_usage from public, anon, authenticated;
grant all on public.ai_request_usage to service_role;

create or replace function public.consume_ai_quota(p_user_id uuid, p_window_seconds integer default 60, p_max_requests integer default 8)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_window integer := greatest(1, least(coalesce(p_window_seconds, 60), 3600));
  v_limit integer := greatest(1, least(coalesce(p_max_requests, 8), 100));
begin
  if p_user_id is null then return false; end if;
  insert into public.ai_request_usage (user_id, window_started_at, request_count)
  values (p_user_id, clock_timestamp(), 1)
  on conflict (user_id) do update set
    request_count = case
      when public.ai_request_usage.window_started_at <= clock_timestamp() - make_interval(secs => v_window) then 1
      else public.ai_request_usage.request_count + 1
    end,
    window_started_at = case
      when public.ai_request_usage.window_started_at <= clock_timestamp() - make_interval(secs => v_window) then clock_timestamp()
      else public.ai_request_usage.window_started_at
    end
  returning request_count into v_count;
  return v_count <= v_limit;
end;
$$;
revoke all on function public.consume_ai_quota(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, integer, integer) to service_role;

-- Row level security: public may read only published curriculum; student records
-- are scoped to the authenticated owner; only the server/admin may write content.
alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.study_plans enable row level security;
alter table public.question_import_batches enable row level security;

drop policy if exists "profile owner can read role" on public.profiles;
create policy "profile owner can read role" on public.profiles for select to authenticated using (id = auth.uid());

drop policy if exists "student reads own profile" on public.student_profiles;
drop policy if exists "student creates own profile" on public.student_profiles;
drop policy if exists "student updates own profile" on public.student_profiles;
create policy "student reads own profile" on public.student_profiles for select to authenticated using (user_id = auth.uid());
create policy "student creates own profile" on public.student_profiles for insert to authenticated with check (user_id = auth.uid());
create policy "student updates own profile" on public.student_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "published subjects are readable" on public.subjects;
create policy "published subjects are readable" on public.subjects for select to anon, authenticated using (is_published);
drop policy if exists "published topics are readable" on public.topics;
drop policy if exists "admins manage topics" on public.topics;
drop policy if exists "admins manage subjects" on public.subjects;
create policy "published topics are readable" on public.topics for select to anon, authenticated using (is_published);
create policy "admins manage topics" on public.topics for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins manage subjects" on public.subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "published lessons are readable" on public.lessons;
drop policy if exists "admins manage lessons" on public.lessons;
create policy "published lessons are readable" on public.lessons for select to anon, authenticated using (status = 'published');
create policy "admins manage lessons" on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "published questions are readable" on public.questions;
drop policy if exists "admins manage questions" on public.questions;
create policy "published questions are readable" on public.questions for select to anon, authenticated using (status = 'published');
create policy "admins manage questions" on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "students read own attempts" on public.attempts;
drop policy if exists "students add own attempts" on public.attempts;
create policy "students read own attempts" on public.attempts for select to authenticated using (user_id = auth.uid());
create policy "students add own attempts" on public.attempts for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "students manage own lesson progress" on public.lesson_progress;
create policy "students manage own lesson progress" on public.lesson_progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "students manage own study plans" on public.study_plans;
create policy "students manage own study plans" on public.study_plans for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "admins view import batches" on public.question_import_batches;
drop policy if exists "admins create import batches" on public.question_import_batches;
drop policy if exists "admins update import batches" on public.question_import_batches;
create policy "admins view import batches" on public.question_import_batches for select to authenticated using (public.is_admin());
create policy "admins create import batches" on public.question_import_batches for insert to authenticated with check (public.is_admin() and created_by = auth.uid());
create policy "admins update import batches" on public.question_import_batches for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Explicit table grants complement RLS and keep browser roles least-privileged.
revoke all on public.profiles, public.student_profiles, public.subjects, public.topics, public.lessons, public.questions, public.attempts, public.lesson_progress, public.study_plans, public.question_import_batches from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.subjects, public.topics, public.lessons, public.questions to anon, authenticated;
grant insert, update, delete on public.subjects, public.topics, public.lessons, public.questions to authenticated;
grant select, insert, update on public.student_profiles to authenticated;
grant select, insert on public.attempts to authenticated;
grant select, insert, update, delete on public.lesson_progress, public.study_plans to authenticated;
grant select, insert, update on public.question_import_batches to authenticated;
grant all on public.profiles, public.student_profiles, public.subjects, public.topics, public.lessons, public.questions, public.attempts, public.lesson_progress, public.study_plans, public.question_import_batches to service_role;

-- Private Storage bucket for optional lesson attachments. Object paths begin with
-- a published lesson id, e.g. <lesson-id>/diagram.webp. Student answer data is never stored here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-media', 'lesson-media', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf','audio/mpeg'])
on conflict (id) do update set name = excluded.name, public = false, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;

grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

drop policy if exists "published lesson media can be downloaded" on storage.objects;
drop policy if exists "admins read lesson media" on storage.objects;
drop policy if exists "admins upload lesson media" on storage.objects;
drop policy if exists "admins update lesson media" on storage.objects;
drop policy if exists "admins delete lesson media" on storage.objects;
create policy "published lesson media can be downloaded" on storage.objects for select to anon, authenticated
  using (bucket_id = 'lesson-media' and exists (
    select 1 from public.lessons l where l.id = split_part(name, '/', 1) and l.status = 'published'
  ));
create policy "admins read lesson media" on storage.objects for select to authenticated
  using (bucket_id = 'lesson-media' and public.is_admin());
create policy "admins upload lesson media" on storage.objects for insert to authenticated
  with check (bucket_id = 'lesson-media' and public.is_admin());
create policy "admins update lesson media" on storage.objects for update to authenticated
  using (bucket_id = 'lesson-media' and public.is_admin()) with check (bucket_id = 'lesson-media' and public.is_admin());
create policy "admins delete lesson media" on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-media' and public.is_admin());

-- Starter curriculum catalog. These are original practice items, not JAMB past papers.
insert into public.subjects (id, name, short_name, display_order) values
  ('english','Use of English','English',1), ('mathematics','Mathematics','Maths',2),
  ('physics','Physics','Physics',3), ('chemistry','Chemistry','Chemistry',4),
  ('biology','Biology','Biology',5), ('economics','Economics','Economics',6),
  ('government','Government','Government',7), ('literature','Literature in English','Literature',8),
  ('accounting','Financial Accounting','Accounting',9), ('geography','Geography','Geography',10),
  ('crs','Christian Religious Studies','CRS',11)
on conflict (id) do update set name = excluded.name, short_name = excluded.short_name, is_published = true;

insert into public.topics (id, subject_id, name, description, display_order) values
  ('concord','english','Subject–verb agreement','Concord, including proximity and indefinite pronouns.',1),
  ('vocabulary','english','Vocabulary in context','Word meaning, synonyms and context clues.',2),
  ('linear-equations','mathematics','Linear equations','Equations in one variable and inverse operations.',1),
  ('area','mathematics','Area and measurement','Area of plane shapes and measurement units.',2),
  ('uniform-acceleration','physics','Uniform acceleration','Equations and graphs of uniformly accelerated motion.',1),
  ('ohms-law','physics','Ohm’s law','Voltage, current and resistance.',2),
  ('atomic-structure','chemistry','Atomic structure','Atomic number, mass number and isotopes.',1),
  ('chemical-equations','chemistry','Chemical equations','Balancing equations and mole ratios.',2),
  ('osmosis','biology','Osmosis','Water potential and selectively permeable membranes.',1),
  ('cell-biology','biology','Cell biology','Cell structures and their functions.',2),
  ('demand','economics','Demand','Quantity demanded, movements and shifts.',1),
  ('elasticity','economics','Price elasticity','Responsiveness of demand to price changes.',2),
  ('separation-of-powers','government','Separation of powers','Functions of the legislative, executive and judicial branches.',1),
  ('federalism','government','Federalism','Constitutional division of powers between levels of government.',2),
  ('figures-of-speech','literature','Figures of speech','Metaphor, simile, personification and related devices.',1),
  ('dramatic-techniques','literature','Drama techniques','Soliloquy, aside, dialogue and dramatic irony.',2),
  ('accounting-equation','accounting','Accounting equation','Assets, capital and liabilities.',1),
  ('map-reading','geography','Map reading','Scale, distance and basic map skills.',1),
  ('new-testament','crs','New Testament','Teachings and parables in the New Testament.',1)
on conflict (id) do update set subject_id = excluded.subject_id, name = excluded.name, description = excluded.description, is_published = true;

insert into public.lessons (id, subject_id, topic_id, title, summary, body, estimated_minutes, level, status) values
('lesson-english-agreement','english','concord','Concord: making subjects and verbs agree','Learn the patterns JAMB often tests, including neither/nor and each/every.','## The basic rule
A singular subject takes a singular verb; a plural subject takes a plural verb.

## Watch the nearest subject
With either…or and neither…nor, the verb usually agrees with the subject nearest to it. “Neither the coach nor the players are ready.”

## Indefinite pronouns
Each, every, everybody and someone are grammatically singular. Find the true subject before choosing a verb.',8,'beginner','published'),
('lesson-maths-linear','mathematics','linear-equations','Linear equations in one variable','Solve one-step and two-step equations while keeping both sides balanced.','## Keep the equation balanced
Whatever operation you perform on one side, perform on the other. Isolate the unknown.

Example: 2x + 5 = 17. Subtract 5 from both sides to get 2x = 12; divide by 2, so x = 6.

## Check your answer
Substitute the result into the original equation. Showing inverse operations helps avoid sign errors.',7,'beginner','published'),
('lesson-physics-motion','physics','uniform-acceleration','Uniform acceleration and motion graphs','Connect change in velocity, time and the gradient of a velocity–time graph.','## Acceleration
a = (v − u) / t. Use metres per second squared when velocity is in m/s and time is in seconds.

If speed changes from 2 m/s to 14 m/s in 4 s, a = (14 − 2) / 4 = 3 m/s².

## Graph connection
The gradient of a velocity–time graph gives acceleration; the area beneath it gives displacement.',9,'beginner','published'),
('lesson-chem-atomic','chemistry','atomic-structure','Atomic number, mass number and isotopes','Read particle numbers from nuclide notation and distinguish isotopes.','## The key numbers
Atomic number (Z) is the number of protons. Mass number (A) is protons plus neutrons, so neutrons = A − Z.

## Isotopes
Isotopes are atoms of the same element with the same number of protons but different numbers of neutrons. Their atomic numbers match; their mass numbers differ.',8,'beginner','published'),
('lesson-bio-osmosis','biology','osmosis','Osmosis and water potential','Predict the direction of water movement across a selectively permeable membrane.','## Definition
Osmosis is the net movement of water from higher water potential (more dilute) to lower water potential (more concentrated) through a selectively permeable membrane.

## In plant cells
A cell in a dilute solution may gain water and become turgid. In a concentrated solution it may lose water; plasmolysis can occur.

## Do not confuse
Diffusion describes net particle movement down a concentration gradient. Osmosis specifically concerns water and a selectively permeable membrane.',8,'beginner','published'),
('lesson-econ-demand','economics','demand','Demand: movement versus shift','Separate a change in quantity demanded from a shift of the whole demand curve.','## Movement along the curve
A change in a good’s own price causes a change in quantity demanded: a price fall usually extends demand; a rise contracts it.

## Shift of the curve
Income, tastes, population, expectations or the price of a related good can change demand at every price and shift the whole curve.',7,'beginner','published'),
('lesson-government-powers','government','separation-of-powers','Separation of powers and checks','Identify the core roles of the legislative, executive and judicial branches.','## Three branches
The legislature makes laws, the executive implements laws and directs public administration, and the judiciary interprets laws and settles disputes.

## Why separate them?
Separating state powers limits concentrated authority. Do not confuse this with federalism, which shares powers between levels of government.',8,'beginner','published'),
('lesson-literature-metaphor','literature','figures-of-speech','Metaphor, simile and personification','Recognise three common figures of speech by how they make comparisons.','## Metaphor
A metaphor makes an implied comparison: “Time is a thief.”

## Simile
A simile makes an explicit comparison, often using like or as.

## Personification
Personification gives a non-human thing human qualities: “The wind whispered.” Read the surrounding lines to identify the effect.',6,'beginner','published')
on conflict (id) do nothing;

insert into public.questions (id,subject_id,topic_id,prompt,options,correct_option,explanation,difficulty,source_classification,verification_status,status,tags) values
('q-eng-concord-1','english','concord','Neither the teacher nor the students ___ aware of the change in venue.',jsonb_build_array('was','were','is','has been'),1,'With neither…nor, the verb normally agrees with the nearer subject. “Students” is plural, so “were” is correct.','standard','original_practice','verified','published',array['concord']),
('q-eng-vocabulary-1','english','vocabulary','Choose the word nearest in meaning to “concise”.',jsonb_build_array('Brief','Confusing','Careless','Repeated'),0,'Concise means brief but clear, using few words.','foundation','original_practice','verified','published',array['vocabulary']),
('q-maths-linear-1','mathematics','linear-equations','Solve for x: 2x + 5 = 17.',jsonb_build_array('5','6','11','12'),1,'Subtract 5 from both sides to get 2x = 12, then divide by 2. Therefore x = 6.','foundation','original_practice','verified','published',array['linear-equations']),
('q-maths-area-1','mathematics','area','A rectangle is 12 cm long and 5 cm wide. What is its area?',jsonb_build_array('17 cm²','34 cm²','60 cm²','120 cm²'),2,'Area of a rectangle = length × width = 12 × 5 = 60 cm².','foundation','original_practice','verified','published',array['area']),
('q-physics-motion-1','physics','uniform-acceleration','A car increases its speed from 2 m/s to 14 m/s in 4 s. What is its average acceleration?',jsonb_build_array('2 m/s²','3 m/s²','4 m/s²','6 m/s²'),1,'Use a = (v − u) / t = (14 − 2) / 4 = 3 m/s².','standard','original_practice','verified','published',array['uniform-acceleration']),
('q-physics-electricity-1','physics','ohms-law','A 4 Ω resistor is connected across a 12 V supply. What current flows through it?',jsonb_build_array('0.33 A','3 A','8 A','48 A'),1,'Ohm’s law gives I = V/R = 12/4 = 3 A.','foundation','original_practice','verified','published',array['ohms-law']),
('q-chem-atomic-1','chemistry','atomic-structure','The atomic number of an element is equal to the number of its…',jsonb_build_array('Neutrons','Protons','Protons and neutrons','Electron shells'),1,'Atomic number is defined as the number of protons in the nucleus. In a neutral atom it also equals the number of electrons.','foundation','original_practice','verified','published',array['atomic-structure']),
('q-chem-mole-1','chemistry','chemical-equations','In the balanced equation 2H₂ + O₂ → 2H₂O, what is the mole ratio of hydrogen to oxygen?',jsonb_build_array('1:2','2:1','2:3','1:1'),1,'The coefficients show that 2 moles of hydrogen react with 1 mole of oxygen, so the ratio is 2:1.','standard','original_practice','verified','published',array['chemical-equations']),
('q-bio-osmosis-1','biology','osmosis','Osmosis is the net movement of water molecules across a selectively permeable membrane from…',jsonb_build_array('Lower to higher water potential','Higher to lower water potential','Higher to lower temperature','Lower to higher pressure only'),1,'Water moves down its water-potential gradient, from higher water potential (more dilute) to lower water potential (more concentrated), through a selectively permeable membrane.','standard','original_practice','verified','published',array['osmosis']),
('q-bio-cell-1','biology','cell-biology','Which organelle is the principal site of aerobic respiration in a eukaryotic cell?',jsonb_build_array('Ribosome','Mitochondrion','Golgi apparatus','Lysosome'),1,'Most stages of aerobic respiration in eukaryotic cells occur in mitochondria, where ATP is produced.','foundation','original_practice','verified','published',array['cell-biology']),
('q-econ-demand-1','economics','demand','A change in the price of a good itself causes which of the following, other things being equal?',jsonb_build_array('A shift of the demand curve','A movement along the demand curve','A shift of the supply curve','A change in consumer income'),1,'A change in the good’s own price changes quantity demanded and produces movement along the existing demand curve.','standard','original_practice','verified','published',array['demand']),
('q-econ-elasticity-1','economics','elasticity','Price elasticity of demand measures the responsiveness of quantity demanded to a change in…',jsonb_build_array('Consumer income','The good’s own price','The number of firms','Production cost'),1,'Price elasticity of demand is the percentage change in quantity demanded divided by the percentage change in the good’s own price.','foundation','original_practice','verified','published',array['elasticity']),
('q-gov-powers-1','government','separation-of-powers','Which branch of government is primarily responsible for interpreting laws?',jsonb_build_array('Legislature','Executive','Judiciary','Civil service'),2,'The judiciary interprets laws and adjudicates disputes. The legislature makes laws; the executive implements them.','foundation','original_practice','verified','published',array['separation-of-powers']),
('q-gov-federalism-1','government','federalism','The defining feature of a federal system is the constitutional sharing of power between…',jsonb_build_array('Political parties','Levels of government','Courts and voters','The military and police'),1,'Federalism constitutionally distributes governmental powers between a central authority and constituent units, such as states.','standard','original_practice','verified','published',array['federalism']),
('q-lit-figures-1','literature','figures-of-speech','“The old house groaned in the storm” is an example of…',jsonb_build_array('Personification','Hyperbole','Euphemism','Onomatopoeia'),0,'The house is given a human action—groaning—so the line uses personification.','standard','original_practice','verified','published',array['figures-of-speech']),
('q-lit-drama-1','literature','dramatic-techniques','A speech in which a character, alone on stage, reveals private thoughts is a…',jsonb_build_array('Dialogue','Soliloquy','Aside','Chorus'),1,'A soliloquy is an extended speech delivered by a character alone on stage, revealing thoughts to the audience.','standard','original_practice','verified','published',array['dramatic-techniques']),
('q-acc-equation-1','accounting','accounting-equation','Which equation expresses the basic accounting relationship?',jsonb_build_array('Assets = Capital − Liabilities','Assets = Capital + Liabilities','Capital = Assets + Liabilities','Liabilities = Assets + Capital'),1,'The basic accounting equation is Assets = Capital (or equity) + Liabilities.','foundation','original_practice','verified','published',array['accounting-equation']),
('q-geo-map-1','geography','map-reading','On a map with scale 1:50,000, what ground distance is represented by 2 cm?',jsonb_build_array('0.1 km','0.5 km','1 km','10 km'),2,'At 1:50,000, 1 cm represents 50,000 cm = 0.5 km. Therefore 2 cm represents 1 km.','standard','original_practice','verified','published',array['map-reading']),
('q-crs-parable-1','crs','new-testament','In the parable of the Good Samaritan, the neighbour is chiefly identified by…',jsonb_build_array('Tribe or nationality','An act of compassion','Social rank','Religious office'),1,'The parable emphasises compassionate action toward a person in need, rather than identity or status.','foundation','original_practice','verified','published',array['new-testament'])
on conflict (id) do nothing;
