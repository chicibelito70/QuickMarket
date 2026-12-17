-- QuickMarket Role Permissions Migration
-- Run this in the Supabase SQL Editor after settings_schema.sql

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS role_permissions JSONB NOT NULL DEFAULT '{
  "supervisor": ["billing", "cash", "inventory", "purchases", "reports"],
  "cashier": ["billing", "cash"]
}'::jsonb;

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS require_cash_shift_for_billing BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS auto_print_receipt BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS enable_ncf BOOLEAN NOT NULL DEFAULT true;
