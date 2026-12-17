# Personal Stylish (Atelier)

Closet pessoal com IA: fotografe suas roupas, a IA cataloga cada peça e monta looks só com o que você tem, levando em conta a previsão do tempo.

## Como funciona

- **Front e servidor:** [TanStack Start](https://tanstack.com/start) (React), publicado como Worker na [Cloudflare](https://workers.cloudflare.com/).
- **Banco, login e fotos:** [Supabase](https://supabase.com/), com cada usuário isolado por RLS.
- **IA:** [Gemini](https://ai.google.dev/) (`gemini-3.5-flash-lite`, com modelo reserva).
- **Previsão do tempo:** [Open-Meteo](https://open-meteo.com/).

O app foi feito para uso pessoal: o cadastro fica fechado no Supabase, e só os e-mails de `ALLOWED_EMAILS` usam as funções de IA.

## Ambientes e branches

| Branch | Ambiente | Banco | Publicação |
|---|---|---|---|
| `master` | Produção | projeto do Supabase de produção | `scripts/publicar.sh producao` |
| `main` | Teste | outro projeto do Supabase, com dados de teste | `scripts/publicar.sh teste` |

- O trabalho do dia a dia vai para a `main`, por branch e pull request.
- A `master` é protegida: só recebe mudanças por pull request vindo da `main`, depois de testar no ambiente de teste.
- A verificação automática (tipos e build) roda em todo pull request.

## Rodar localmente

Requisitos: Node 22+ e [Bun](https://bun.sh/) (ou `npx bun@1`).

```sh
npx bun@1 install --frozen-lockfile
cp .env.example .env.teste.local   # preencha com o projeto de teste
npm run dev:teste                  # http://127.0.0.1:8080
```

`npm run dev:local` usa o `.env.local`, ou seja, o banco de **produção**.

## Banco novo

1. Crie um projeto no Supabase e rode `supabase/setup-novo-projeto.sql` no SQL Editor.
2. Crie seu usuário em **Authentication → Users**, com **Auto Confirm User**.
3. Desligue **Allow new users to sign up**.
4. Para carregar um backup: `ENV_FILE=.env.teste.local node scripts/importar-backup.mjs <backup.ndjson>`.

## Convidar amigos

Só e-mails convidados conseguem criar conta, por e-mail ou pelo Google. O dono (`ALLOWED_EMAILS`) não tem limite; cada convidado tem 30 usos de IA por dia (`LIMITE_DIARIO_CONVIDADO`, em `src/lib/owner-middleware.ts`).

1. Uma vez por projeto: rode `supabase/migrations/20261217120000_convidados.sql` no SQL Editor (já está no `setup-novo-projeto.sql`) e ative em **Authentication → Hooks** o hook **Before User Created**, tipo Postgres, função `public.permitir_cadastro`.
2. Para cada amigo, no SQL Editor:

   ```sql
   insert into public.convites (email, nome) values ('amigo@email.com', 'Nome');
   ```

3. Para tirar o acesso: `delete from public.convites where email = 'amigo@email.com';`. A conta continua existindo, mas não usa mais o app.

O e-mail gratuito do Supabase só envia para membros da equipe do projeto. Sem um SMTP próprio, deixe a confirmação de e-mail desligada e redefina senhas pelo painel.

## Licença

[MIT](LICENSE)
