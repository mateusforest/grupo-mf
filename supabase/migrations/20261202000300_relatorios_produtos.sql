-- Produtos que passam a enviar o relatório agregado pela API /api/grupo-mf/relatorio.
insert into public.mf_products (slug, name, description, status, base_url)
values
  ('eme', 'EME', 'Plataforma para corretores com catálogo e assessor IA.', 'active', 'https://www.meueme.com'),
  ('pingou', 'Pingou', 'Lista diária de cobranças e retornos pelo WhatsApp para o pequeno comércio.', 'active', 'https://pingou-six.vercel.app')
on conflict (slug) do nothing;
