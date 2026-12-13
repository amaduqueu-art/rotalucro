# Relatório de correção — login e recuperação de senha (RotaLucro 3.0)

**Data:** 13/12/2026
**Projeto corrigido:** `C:\Users\user\Desktop\rotalucro` (versão 3.0 – SaaS)
**Projeto Supabase:** `rtisxlezwlueppgmiqhe`
**Conta afetada de exemplo:** `maduqueu.silva@esuda.edu.br`

---

## 1. Resumo

O login em si estava funcionando no Supabase, mas o **fluxo de recuperação de
senha e de confirmação de e-mail estava quebrado em duas camadas**:

1. **Configuração do Supabase (corrigida):** a *Site URL* do projeto estava como
   `http://localhost:3000` e a lista de *Redirect URLs* não continha o domínio de
   produção. Com isso, o Supabase **substituía o destino de todos os e-mails**
   (confirmação e recuperação) por `http://localhost:3000`.
2. **Código do app (3.0):** não existia rota para trocar o `code` (PKCE) por
   sessão, não existia tela de nova senha e o middleware apagava a query string
   ao redirecionar para o login.

A parte de **código foi corrigida e compilada com sucesso** e a
**configuração do Supabase já está aplicada e validada** (Site URL apontando
para produção; e-mail de recuperação enviado com HTTP 200).

---

## 2. Diagnóstico (evidências)

### Causa 1 — Site URL do Supabase aponta para localhost

Teste com a API de administração (`/auth/v1/admin/generate_link`), pedindo
explicitamente o destino de produção:

```
redirect_to solicitado : https://opencode-temp-4ae76916.vercel.app/redefinir-senha
redirect_to devolvido  : http://localhost:3000
action_link            : https://rtisxlezwlueppgmiqhe.supabase.co/auth/v1/verify
                         ?token=...&type=recovery&redirect_to=http://localhost:3000
```

Conclusão: o Supabase rejeitou o domínio de produção porque ele não está na
lista de *Redirect URLs* e caiu na *Site URL* (`localhost:3000`). No celular do
motorista, `localhost` é o próprio aparelho — o link abre uma página em branco
ou erro de conexão.

> O mesmo acontece com o link de **confirmação de cadastro**
> (`emailRedirectTo`), por isso contas novas também ficavam sem confirmação.

### Causa 2 — Código 3.0 sem o fluxo PKCE

No `Desktop/rotalucro` (3.0):

- não existia `src/app/auth/confirm/route.ts` (troca de `code` por sessão);
- não existia `/redefinir-senha` nem chamada a `updateUser({ password })`;
- `resetPasswordForEmail` usava `redirectTo: window.location.origin`;
- o middleware fazia `url.search = ''` ao redirecionar para `/entrar`,
  destruindo `?code=...`.

### Causa 3 — Limite de envio de e-mails do Supabase

Chamada real a `POST /auth/v1/recover` retornou:

```
429 Too Many Requests
{"error_code":"over_email_send_rate_limit","msg":"email rate limit exceeded"}
```

O SMTP embutido do Supabase envia ~2 e-mails por hora. Durante os testes o
limite foi atingido, então pedidos seguidos **não são entregues**.

### Causa 4 — Estado da conta (verificado)

```
email: maduqueu.silva@esuda.edu.br
email_confirmed_at: 2026-12-13T13:07:35Z   (confirmada)
recovery_sent_at:   2026-12-13T13:51:29Z
```

A conta **existe e está confirmada**. O problema não é a conta, é o link do
e-mail e a tela de redefinição.

---

## 3. Correções aplicadas no código (3.0)

| Arquivo | O que faz |
| --- | --- |
| `src/lib/auth-links.ts` (novo) | Centraliza URLs de confirmação/recuperação, valida `next` (evita open redirect) e guarda a intenção de recuperação em cookie |
| `src/app/auth/confirm/route.ts` (novo) | Troca `code` (PKCE) ou `token_hash` por sessão; trata erro do Supabase; envia para `/redefinir-senha` quando o link é de recuperação |
| `src/app/(auth)/redefinir-senha/page.tsx` (novo) | Tela pública de nova senha (link válido, expirado ou sessão já autenticada) |
| `src/components/reset-password-form.tsx` (novo) | Formulário de nova senha + confirmação, validação e `updateUser({ password })`; encerra as outras sessões |
| `src/components/change-password-card.tsx` (novo) | Atalho **Configurações → Alterar senha** para quem já está logado (não depende de e-mail) |
| `src/app/(app)/configuracoes/page.tsx` | Inclui o cartão “Senha de acesso” |
| `src/components/auth-form.tsx` | `signUp` e `resetPasswordForEmail` apontam para as rotas certas; botão **Reenviar e-mail de confirmação**; mensagens de limite de e-mail, link aberto em outro navegador e link expirado |
| `src/middleware.ts` | `/redefinir-senha` e `/auth/*` são públicos; **não apaga mais a query string**; se o link cair em qualquer rota (inclusive na raiz), encaminha para `/auth/confirm` preservando o `code` |

### Fluxo depois da correção

1. **Cadastro** → e-mail para `/auth/confirm?next=/painel` → sessão criada →
   painel.
2. **Esqueci minha senha** → e-mail para `/redefinir-senha` → tela “Defina uma
   nova senha” → salva → painel.
3. **Já logado** → Configurações → **Alterar senha** (sem depender de e-mail).
4. **Link caiu na raiz** (Site URL errada) → middleware encaminha para
   `/auth/confirm` sem perder o `code`.

---

## 4. Validação executada

### Build

```
npm run build  →  ✓ Compiled successfully
                  ✓ Checking validity of types
                  rotas: /auth/confirm, /redefinir-senha, /entrar, /painel
```

### Login e troca de senha (teste real)

- Senha temporária definida pela API de administração do Supabase para
  `maduqueu.silva@esuda.edu.br`.
- Login testado na API (`POST /auth/v1/token?grant_type=password`): **200 OK**,
  sessão criada.
- **Teste confirmado pelo usuário (13/12/2026): entrou no sistema e conseguiu
  alterar a senha em `/redefinir-senha`, sem depender do e-mail.** ✅

Isso comprova que o fluxo de nova senha funciona quando existe sessão válida.

### E-mail de recuperação (validação de 13/12/2026)

- `POST /auth/v1/admin/generate_link` (type `recovery`, destino de produção)
  **devolveu o destino correto**:
  ```
  redirect_to: https://opencode-temp-4ae76916.vercel.app/redefinir-senha
  ```
  Antes da correção devolvia `http://localhost:3000`.
- Seguindo o link de verificação sem executá-lo: **HTTP 303** com
  `Location: https://opencode-temp-4ae76916.vercel.app/redefinir-senha...`
  — ou seja, o Supabase entrega o usuário na tela de nova senha do site.
- `POST /auth/v1/recover` para `maduqueu.silva@esuda.edu.br`:
  **HTTP 200** e `recovery_sent_at = 2026-12-13T16:16:13Z` (13:16 local).
  O e-mail de recuperação **foi enviado**.
- O `429` que aparecia antes mudou de significado: agora é apenas o
  *cooldown* de 60 segundos entre pedidos (`"you can only request this after
  NN seconds"`), não mais o limite total de e-mails.

### Versão publicada no site

O bundle em produção (`/_next/static/chunks/app/(auth)/entrar/page-*.js`)
contém `resetPasswordForEmail`, `redirectTo: buildResetPasswordUrl(origin)`,
`redefinir-senha` e `auth/confirm` — isto é, **o deploy já é a versão
corrigida**. Não é necessário publicar a 3.0 para o login funcionar.

---

## 5. Configuração do Supabase (concluída)

**Authentication → URL Configuration** (aplicado e validado):

- **Site URL:** `https://opencode-temp-4ae76916.vercel.app`
- **Redirect URLs:**
  ```
  https://opencode-temp-4ae76916.vercel.app/**
  http://localhost:3000/**
  ```

> Importante: o `service_role` **não** altera essa configuração
> (`/auth/v1/admin/settings` responde `404` e a Management API responde
> `401`). O ajuste precisa ser feito no painel ou com um Personal Access
> Token `sbp_...`.

Recomendações que **não** bloqueiam mais o acesso:

1. **SMTP próprio** (Resend, SendGrid): o serviço embutido do Supabase tem
   limite baixo de e-mails/hora. Para uso real, configure um SMTP.
2. **Confirmação de e-mail**: `mailer_autoconfirm = false`. Quem cria conta
   nova precisa confirmar pelo e-mail — o link já funciona, mas depende do
   SMTP.
3. **Domínio próprio**: ver seção 6.

### Acesso sem depender de e-mail

- **Configurações → Alterar senha** (rota `/redefinir-senha`), disponível na
  versão 3.0, troca a senha com a sessão ativa.
- Pelo painel do Supabase: **Authentication → Users →** conta
  `maduqueu.silva@esuda.edu.br` **→ definir senha**.
- Pela API de administração (service role):
  `PUT /auth/v1/admin/users/{id}` com `{ "password": "..." }`.

---

## 6. Domínio próprio (opcional)

Situação consultada em 13/12/2026:

| Domínio | Situação |
| --- | --- |
| `rotalucro.com` | Registrado, expira em 07/01/2027, DNS no GoDaddy |
| `rotarendalucro.com` | Não registrado (disponível para compra) |
| `rotarendacomlucro.com` | Não registrado (disponível) |

Para usar um domínio próprio:

1. **Vercel → projeto `opencode-temp-4ae76916` → Settings → Domains → Add**
   `rotalucro.com` (e `www.rotalucro.com`).
2. No registrador (GoDaddy), criar os registros que a Vercel indicar
   (normalmente `A @ → 76.76.21.21` e `CNAME www → cname.vercel-dns.com`).
3. **Supabase → Authentication → URL Configuration:**
   - **Site URL:** `https://rotalucro.com`
   - **Redirect URLs:**
     ```
     https://rotalucro.com/**
     https://www.rotalucro.com/**
     https://opencode-temp-4ae76916.vercel.app/**
     http://localhost:3000/**
     ```
4. **Vercel → Environment Variables:** `NEXT_PUBLIC_SITE_URL = https://rotalucro.com`.

O código não precisa mudar: os links de autenticação usam
`window.location.origin`, então acompanham automaticamente o domínio acessado.

---

## 7. Pendências importantes

1. **Não publique a 3.0 ainda:** as migrações `migration-3.0-saas.sql` e
   `migration-3.1-incidents-oil.sql` **não foram aplicadas** no Supabase.
   Hoje o banco só expõe `driver_profiles`, `rides` e `fuel_refuels`
   (verificado via `/rest/v1/`). Publicar a 3.0 sem migrar quebraria o app.
2. O deploy de produção atual é a versão **2.x**, que já contém esta correção de
   login (commit `f6aabbd`). Falta apenas a configuração de URL do Supabase.
3. O repositório local `Desktop/rotalucro` está **13 commits atrás** do
   `origin/main`; faça `git pull`/merge antes de publicar para não sobrescrever
   a correção da 2.x.
