# Instruções para agentes

- `master` é produção e protegida: nunca faça push direto, force push nem reescreva o histórico dela.
- Trabalhe em branch a partir da `main` e abra pull request para a `main`. A `master` só recebe pull request vindo da `main`.
- Segredos ficam em `.env.local` e `.env.teste.local`, fora do Git. Teste no ambiente de teste, nunca no banco de produção.
- Antes de abrir pull request: `npx tsc --noEmit` e `npm run build`.
