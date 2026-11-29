-- =====================================================================
-- QuickMarket · Tarea 7: venta atómica con folio / NCF consecutivo
--
--   1. invoice_sequences: una secuencia por tipo de comprobante (ticket, B01, B02)
--      con rango autorizado por la DGII y fecha de vencimiento opcionales.
--   2. create_sale asigna el NCF dentro de la misma transacción que la venta,
--      con bloqueo de fila: sin huecos ni repetidos (una venta fallida no consume número).
--   3. create_sale y create_purchase solo los puede ejecutar el backend
--      (service_role). Antes cualquiera con la anon key podía llamarlos por
--      PostgREST con precios y usuario arbitrarios.
--
-- No borra datos. Las ventas anteriores conservan su NCF provisional.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Secuencias de comprobantes
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoice_sequences (
  code TEXT PRIMARY KEY,                       -- 'T' (ticket), 'B01' (crédito fiscal), 'B02' (consumidor final)
  invoice_type TEXT NOT NULL UNIQUE CHECK (invoice_type IN ('normal', 'consumidor', 'fiscal')),
  prefix TEXT NOT NULL,                        -- se antepone al número: 'T-', 'B01', 'B02'
  digits SMALLINT NOT NULL DEFAULT 8 CHECK (digits BETWEEN 1 AND 12),
  next_number BIGINT NOT NULL DEFAULT 1 CHECK (next_number >= 1),
  max_number BIGINT CHECK (max_number IS NULL OR max_number >= 1),   -- último número autorizado (DGII); NULL = sin límite
  valid_until DATE,                                                  -- vencimiento de la autorización; NULL = sin vencimiento
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.invoice_sequences ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.invoice_sequences IS
  'Numeración de comprobantes. Configura max_number y valid_until con el rango autorizado por la DGII.';

-- NCF de la DGII (serie B): 'B' + tipo de 2 dígitos + secuencia de 8 dígitos = 11 caracteres.
INSERT INTO public.invoice_sequences (code, invoice_type, prefix, digits) VALUES
  ('T',   'normal',     'T-',  8),
  ('B01', 'fiscal',     'B01', 8),
  ('B02', 'consumidor', 'B02', 8)
ON CONFLICT (code) DO NOTHING;

DROP TRIGGER IF EXISTS update_invoice_sequences_updated_at ON public.invoice_sequences;
CREATE TRIGGER update_invoice_sequences_updated_at BEFORE UPDATE ON public.invoice_sequences
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

-- Lectura para usuarios activos (para mostrar números disponibles); solo admin las modifica.
DROP POLICY IF EXISTS "Active users read invoice sequences" ON public.invoice_sequences;
CREATE POLICY "Active users read invoice sequences" ON public.invoice_sequences
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true));

DROP POLICY IF EXISTS "Admin manages invoice sequences" ON public.invoice_sequences;
CREATE POLICY "Admin manages invoice sequences" ON public.invoice_sequences
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true));

-- ---------------------------------------------------------------------
-- 2. Ventas: número de secuencia, único por tipo
-- ---------------------------------------------------------------------
ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS sequence_code TEXT REFERENCES public.invoice_sequences(code);
ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS sequence_number BIGINT;

-- Las ventas anteriores tienen NULL (NCF provisional del navegador) y no cuentan.
CREATE UNIQUE INDEX IF NOT EXISTS sales_sequence_unique_idx
  ON public.sales (sequence_code, sequence_number)
  WHERE sequence_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS sales_created_at_idx ON public.sales (created_at);

-- ---------------------------------------------------------------------
-- 3. create_sale con NCF asignado por el servidor
--    Cambia la firma (ya no recibe p_ncf y devuelve sale_id + ncf), así que se
--    elimina la versión anterior. DROP FUNCTION no toca datos.
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_sale(uuid, jsonb, numeric, numeric, numeric, text, text, text, text, text);

CREATE OR REPLACE FUNCTION public.create_sale(
  p_user_id uuid,
  p_items jsonb,
  p_subtotal numeric,
  p_tax_amount numeric,
  p_total_amount numeric,
  p_payment_method text,
  p_invoice_type text,
  p_customer_name text,
  p_customer_rnc text
) RETURNS TABLE (sale_id uuid, ncf text, sequence_number bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale_id uuid;
  v_seq public.invoice_sequences%ROWTYPE;
  v_number bigint;
  v_ncf text;
  item record;
  current_stock integer;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La venta no tiene productos';
  END IF;

  -- 1. Stock. Los productos se bloquean ordenados por id: dos ventas simultáneas
  --    siempre bloquean en el mismo orden y no pueden quedar en deadlock.
  FOR item IN
    SELECT t.product_id, sum(t.quantity)::integer AS quantity
    FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer)
    GROUP BY t.product_id
    ORDER BY t.product_id
  LOOP
    IF item.quantity IS NULL OR item.quantity <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para %', item.product_id;
    END IF;

    SELECT stock INTO current_stock FROM public.products WHERE id = item.product_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;

    IF current_stock < item.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para %', item.product_id;
    END IF;
  END LOOP;

  -- 2. Siguiente número del comprobante (bloqueo de fila: uno a la vez por tipo).
  SELECT * INTO v_seq FROM public.invoice_sequences
  WHERE invoice_type = coalesce(p_invoice_type, 'normal')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No hay secuencia de comprobantes para el tipo %', p_invoice_type;
  END IF;
  IF NOT v_seq.is_active THEN
    RAISE EXCEPTION 'La secuencia de comprobantes % está desactivada', v_seq.code;
  END IF;
  IF v_seq.valid_until IS NOT NULL AND v_seq.valid_until < current_date THEN
    RAISE EXCEPTION 'La secuencia de comprobantes % venció el %', v_seq.code, v_seq.valid_until;
  END IF;
  IF v_seq.max_number IS NOT NULL AND v_seq.next_number > v_seq.max_number THEN
    RAISE EXCEPTION 'Se agotaron los comprobantes autorizados para %', v_seq.code;
  END IF;

  v_number := v_seq.next_number;
  v_ncf := v_seq.prefix || lpad(v_number::text, v_seq.digits, '0');
  UPDATE public.invoice_sequences SET next_number = next_number + 1 WHERE code = v_seq.code;

  -- 3. Venta, líneas y descuento de stock.
  INSERT INTO public.sales (
    user_id, subtotal, tax_amount, total_amount, payment_method,
    ncf, invoice_type, customer_name, customer_rnc, sequence_code, sequence_number
  ) VALUES (
    p_user_id, p_subtotal, p_tax_amount, p_total_amount, p_payment_method,
    v_ncf, coalesce(p_invoice_type, 'normal'), p_customer_name, p_customer_rnc, v_seq.code, v_number
  ) RETURNING id INTO v_sale_id;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, total_price)
  SELECT v_sale_id, t.product_id, t.quantity, t.unit_price, t.total_price
  FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer, unit_price numeric, total_price numeric);

  UPDATE public.products p
  SET stock = p.stock - s.quantity
  FROM (
    SELECT t.product_id, sum(t.quantity)::integer AS quantity
    FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer)
    GROUP BY t.product_id
  ) s
  WHERE p.id = s.product_id;

  -- Si cualquier paso falla, PostgreSQL revierte todo: venta, líneas, stock y número.
  RETURN QUERY SELECT v_sale_id, v_ncf, v_number;
END;
$$;

-- ---------------------------------------------------------------------
-- 4. Solo el backend (service_role) puede registrar ventas y compras.
--    Por defecto PostgreSQL da EXECUTE a PUBLIC y Supabase a anon/authenticated.
-- ---------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.create_sale(uuid, jsonb, numeric, numeric, numeric, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_sale(uuid, jsonb, numeric, numeric, numeric, text, text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.create_purchase(uuid, text, jsonb, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_purchase(uuid, text, jsonb, numeric, text) TO service_role;

-- Las ventas solo se crean con create_sale: se quita el INSERT directo desde el navegador.
DROP POLICY IF EXISTS "Authenticated users can create sales" ON public.sales;
DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
