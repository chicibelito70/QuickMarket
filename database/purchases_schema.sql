-- 1. Tabla principal de Compras
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  supplier_name TEXT NOT NULL,
  total_cost DECIMAL(10,2) NOT NULL,
  receipt_url TEXT, -- URL de la foto del comprobante
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all access to authenticated" ON public.purchases FOR ALL TO authenticated USING (true);

-- 2. Detalles de los productos comprados (Historial de Precios de Compra)
CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  purchase_id UUID REFERENCES public.purchases(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL,
  unit_cost DECIMAL(10,2) NOT NULL,
  total_cost DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all access to authenticated" ON public.purchase_items FOR ALL TO authenticated USING (true);

-- 3. Configurar Almacenamiento (Storage) para las facturas/recibos
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO NOTHING;

-- Permitir a usuarios autenticados subir imagenes
CREATE POLICY "Authed users can upload receipts" 
ON storage.objects FOR INSERT TO authenticated 
WITH CHECK (bucket_id = 'receipts');

-- Permitir a todos ver las imagenes (para mostrarlas en la App)
CREATE POLICY "Anyone can view receipts" 
ON storage.objects FOR SELECT TO authenticated 
USING (bucket_id = 'receipts');
