
ALTER TABLE public.products
ADD COLUMN quantity integer NOT NULL DEFAULT 0,
ADD COLUMN mrp numeric NOT NULL DEFAULT 0,
ADD COLUMN expiry_date date;
