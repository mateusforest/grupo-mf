insert into public.mf_products (slug, name, description, status, base_url)
values
  ('faro', 'Faro', 'Mesa comercial multiempresa do Grupo MF.', 'internal', 'https://www.groupmf.com.br/faro'),
  ('trato', 'Trato', 'Parcerias entre vendedores e anunciantes.', 'development', 'https://www.groupmf.com.br/trato')
on conflict (slug) do nothing;
