-- TravelPro passa a enviar o relatório agregado pela API /api/grupo-mf/relatorio.
insert into public.mf_products (slug, name, description, status, base_url)
values ('travelpro', 'TravelPro', 'Sistema operacional com IA para agências de viagens.', 'active', 'https://www.usetravelpro.com')
on conflict (slug) do nothing;
