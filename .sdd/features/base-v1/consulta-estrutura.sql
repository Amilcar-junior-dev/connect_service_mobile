-- Só leitura: mostra a estrutura do banco, sem dados de clientes.
select 'coluna' as tipo, table_name || '.' || column_name as item,
       data_type || ' | nulo: ' || is_nullable || ' | padrão: ' || coalesce(column_default, '-') as detalhe
from information_schema.columns where table_schema = 'public'
union all
select 'rls', relname, relrowsecurity::text
from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
union all
select 'regra', schemaname || '.' || tablename || ' | ' || policyname,
       cmd || ' | ' || array_to_string(roles, ',') || ' | using: ' || coalesce(qual, '-') || ' | check: ' || coalesce(with_check, '-')
from pg_policies where schemaname in ('public', 'storage')
union all
select 'restricao', conrelid::regclass::text || ' | ' || conname, pg_get_constraintdef(oid)
from pg_constraint where connamespace = 'public'::regnamespace
union all
select 'indice', tablename || ' | ' || indexname, indexdef from pg_indexes where schemaname = 'public'
union all
select 'bucket', id, 'público: ' || public::text from storage.buckets
order by 1, 2;
