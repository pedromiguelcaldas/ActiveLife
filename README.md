# Half Marathon Barcelona

Plano de treino de 7 semanas (1 jan → 14 fev 2027) para a meia maratona de Barcelona.

- `index.html` — a app (plano, marcações, conta)
- `supabase.js` — biblioteca do Supabase (v2.120.1), incluída para não depender de CDN
- `schema.sql` — tabelas e regras de segurança para colar no SQL Editor do Supabase
- `manifest.webmanifest`, `icon-*.png` — para instalar no ecrã principal do iPhone

As marcações ficam no Supabase, protegidas por Row Level Security: cada conta só vê as suas.
O widget da Scriptable lê apenas a lista de treinos feitos, através de um código secreto
(gerado na secção Conta da app) e da função `widget_marcas`.
