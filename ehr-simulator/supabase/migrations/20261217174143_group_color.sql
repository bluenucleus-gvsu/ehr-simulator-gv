CREATE TYPE public.group_color AS ENUM (
  '#FFFFFF',
  '#DBEAFE',
  '#DCFCE7',
  '#FEE2E2'
);

ALTER TABLE public.groups
ADD COLUMN color public.group_color NOT NULL DEFAULT '#FFFFFF';