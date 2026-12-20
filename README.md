# ActiveLife

A app de uma vida mais ativa: o treino e a comida de cada dia, os objetivos, as receitas e a lista de compras.

- **Hoje** — o treino do dia (marcar com o círculo), a proteína do dia com as 4 refeições, a semana, o objetivo em curso e a próxima compra.
- **Treino** — o objetivo em curso (Half Marathon Barcelona, 14 fev 2027): plano semana a semana e dia da prova.
- **Comida** — proteína da semana e as 28 receitas, sem lactose, com ingredientes e passos.
- **Compras** — a lista da próxima segunda, por loja e secção, com preços do Mercadona (dez 2026).

Ficheiros:
- `index.html` — a app
- `supabase.js` — biblioteca do Supabase (v2.120.1), incluída para não depender de CDN
- `schema.sql` — todas as tabelas; `schema-comida.sql` — só a tabela nova da comida
- `manifest.webmanifest`, `icon-*.png`, `hero.jpg` — instalação no iPhone e imagem

Dados no Supabase, protegidos por Row Level Security: `marcas` (treinos feitos e checklist), `kv` (refeições por dia e compras marcadas), `widget_tokens` (código só de leitura para o widget da Scriptable).
