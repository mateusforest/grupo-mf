insert into public.mf_products (slug, name, description, status, base_url)
values ('zupresa', 'Zupresa', 'Surpresa interativa: jogo de perguntas que revela uma mensagem. Premium por R$ 29,90.', 'active', 'https://zupresa.higgsfield.app')
on conflict (slug) do nothing;
