insert into public.mf_products (slug, name, description, status, base_url)
values ('spatial-pomar', 'Pomar', 'Vistoria de pomar: ferramenta do EME Spatial.', 'development', 'https://eme-spatial-pomar.vercel.app')
on conflict (slug) do nothing;
