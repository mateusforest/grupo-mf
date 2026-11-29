insert into public.mf_products (slug, name, description, status)
values
  ('atenda', 'Atenda', 'Portal de agentes de atendimento com pareamento via WhatsApp.', 'development'),
  ('central-de-trading', 'Central Trading', 'Ferramenta interna da mesa de trading do Grupo MF.', 'internal'),
  ('spatial-ai', 'Spatial AI', 'Nova ferramenta de IA em desenvolvimento.', 'development'),
  ('ventra-mini', 'Ventra Mini', 'Projeto da linha Ventra em desenvolvimento.', 'development'),
  ('editormf', 'Editor MF', 'Ferramenta do grupo para edição de vídeos e materiais de marketing.', 'internal')
on conflict (slug) do nothing;

update public.mf_products set status = 'development', updated_at = now()
where slug = 'cos' and status <> 'development';
