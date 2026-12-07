-- לוח ההזמנות: טבלה אחת, shipments.
-- מדביקים את כל הקובץ ב-Supabase תחת SQL Editor ולוחצים Run.
-- אפשר להריץ שוב בלי נזק.

create table if not exists public.shipments (
  id               bigint generated always as identity primary key,
  created_at       timestamptz not null default now(),
  customer         text not null,
  pickup_address   text not null,
  delivery_address text not null,
  delivery_date    date,
  reference        text,
  status           text not null default 'חדשה'
                   check (status in ('חדשה', 'שובצה', 'נמסרה')),
  notes            text
);

-- מדליקים RLS: בלי כלל מפורש, אף אחד לא רואה כלום.
alter table public.shipments enable row level security;

-- חושפים את הטבלה ל-API (מאז 30/5/2026 זה לא קורה לבד בטבלאות חדשות).
grant select, insert, update on public.shipments to anon, authenticated;

-- כללי הדמו: כל מי שמחזיק את המפתח הציבורי יכול לקרוא, להוסיף ולעדכן.
-- אין מחיקה. זה מתאים לתרגול בלבד, לא למידע אמיתי של לקוחות.
drop policy if exists "demo read" on public.shipments;
drop policy if exists "demo insert" on public.shipments;
drop policy if exists "demo update" on public.shipments;

create policy "demo read"   on public.shipments for select to anon, authenticated using (true);
create policy "demo insert" on public.shipments for insert to anon, authenticated with check (true);
create policy "demo update" on public.shipments for update to anon, authenticated using (true) with check (true);

-- כמה הזמנות לדוגמה (נכנסות רק אם הטבלה ריקה).
insert into public.shipments (customer, pickup_address, delivery_address, delivery_date, reference, status)
select * from (values
  ('רהיטי הגליל',     'אזור התעשייה כרמיאל',     'הרצל 12, חיפה',            current_date + 1, 'PO-4411', 'חדשה'),
  ('מרכז הקרמיקה',    'נמל אשדוד, שער 3',        'התעשייה 8, פתח תקווה',     current_date + 1, 'PO-4412', 'שובצה'),
  ('דפוס השרון',      'המלאכה 5, כפר סבא',       'ויצמן 40, רחובות',         current_date + 2, 'PO-4413', 'חדשה'),
  ('ציוד רפואי נגב',  'העמל 21, באר שבע',        'בן צבי 3, אשקלון',         current_date,     'PO-4409', 'נמסרה')
) as demo(customer, pickup_address, delivery_address, delivery_date, reference, status)
where not exists (select 1 from public.shipments);
