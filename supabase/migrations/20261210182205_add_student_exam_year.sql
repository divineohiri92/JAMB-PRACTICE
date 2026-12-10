-- Keep each learner's study plan, syllabus coverage and offline pack tied to a UTME cycle.
alter table public.student_profiles
  add column if not exists exam_year smallint not null default 2027
  check (exam_year between 2026 and 2100);
