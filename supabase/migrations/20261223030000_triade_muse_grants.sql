-- Projetos novos do Supabase não liberam tabelas para service_role por padrão.
-- As funções do Muse rodam com a credencial de quem chama: leem entradas e gravam avaliações.
-- triade-ingest não depende disto: conecta como dona do banco.
grant select on public.triade_entries to service_role;
grant select, insert, update on public.triade_assessments to service_role;
