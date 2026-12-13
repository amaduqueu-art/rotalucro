# Relatório — correção do login e da recuperação de senha

**Data:** 13/12/2026
**App:** RotaRendaComLucro (Next.js 14 + Supabase)
**Produção:** https://opencode-temp-4ae76916.vercel.app
**Versão publicada na Vercel:** 2.3.0 (commit `abae1d0`)
**Correção publicada:** commit `f6aabbd` (deploy automático da Vercel)
**Projeto Supabase:** `rtisxlezwlueppgmiqhe`

---

## 1. Sintoma relatado

Não era possível entrar com a conta `maduqueu.silva@esuda.edu.br` nem redefinir
a senha pelo botão **"Esqueci minha senha"**. O e-mail de recuperação chegava,
mas não havia tela para escolher a nova senha.

---

## 2. Causas encontradas (diagnóstico)

O problema não era um só: eram **três falhas encadeadas** no fluxo de
autenticação, todas no código do app. Elas se somavam e deixavam a conta
inacessível.

### Causa 1 — Confirmação de e-mail obrigatória, mas o link de confirmação estava quebrado

- A configuração do projeto Supabase retornou `"mailer_autoconfirm": false`,
  ou seja, **todo cadastro precisa confirmar o e-mail antes de entrar**.
- O cadastro enviava o link apontando para `window.location.origin` (a raiz do
  site), que é uma rota protegida. O middleware redirecionava para `/entrar` e,
  no redirecionamento, **apagava a query string** (`url.search = ''`).
- Resultado: o `?code=...` do link de confirmação era destruído. A conta ficava
  **eternamente não confirmada** e o login respondia "Confirme seu e-mail" ou
  "E-mail ou senha incorretos".

> Evidência: `GET /auth/v1/settings` → `mailer_autoconfirm: false`
> Evidência: `src/middleware.ts` (versão publicada) fazia `url.search = ''`

### Causa 2 — O link de recuperação não tinha para onde ir

- `resetPasswordForEmail` também usava `redirectTo: window.location.origin`.
- **Não existia nenhuma página** em `/redefinir-senha` (ou equivalente) e
  **nenhuma chamada a `updateUser({ password })`** em todo o projeto.
- Ou seja: mesmo que o link funcionasse, o motorista caía na tela de login e
  não tinha como digitar a nova senha.

> Evidência: busca por `updateUser`, `exchangeCodeForSession` e `redefinir` no
> `src/` não retornava nenhum resultado útil (só o envio do e-mail).

### Causa 3 — O Supabase usa PKCE e o app não trocava o `code` por sessão

- O `@supabase/ssr` (v0.12) **força `flowType: 'pkce'`** no cliente do
  navegador. Nesse fluxo, os links de e-mail chegam como `?code=...` e precisam
  de `supabase.auth.exchangeCodeForSession(code)` (ou `verifyOtp` com
  `token_hash`) para virar sessão.
- O app não tinha rota `/auth/confirm` nem esse intercâmbio. Sem ele, o link era
  inútil mesmo quando a URL estava certa.

> Evidência: `node_modules/@supabase/ssr/dist/module/createBrowserClient.js`
> linha 41 → `flowType: "pkce"`

### Causa 4 — O envio de e-mails do Supabase está estourado (limite de 2/hora)

- O projeto usa o serviço de e-mail embutido do Supabase.
- No teste final, a própria API respondeu:
  `429 {"error_code":"over_email_send_rate_limit","msg":"email rate limit exceeded"}`.
- Isso significa que os pedidos de recuperação feitos em sequência **não são
  enviados** — o app recebia o erro, mas a tela antiga não explicava nada.
  Depois da correção, o app mostra uma mensagem clara pedindo para aguardar
  cerca de 1 hora (ou configurar SMTP próprio).

---

## 3. O que foi corrigido

| Arquivo | Correção |
| --- | --- |
| `src/lib/auth-links.ts` (novo) | Centraliza as URLs de confirmação/recuperação e valida o parâmetro `next` (evita open redirect) |
| `src/app/auth/confirm/route.ts` (novo) | Recebe o link do e-mail, troca `code` (PKCE) ou `token_hash` por sessão e redireciona para o destino seguro |
| `src/app/(auth)/redefinir-senha/page.tsx` (novo) | Tela pública de nova senha, com estados de "validando", "pronto" e "link expirado" |
| `src/components/reset-password-form.tsx` (novo) | Formulário de nova senha + confirmação, validação e `updateUser({ password })`; encerra as outras sessões após a troca |
| `src/components/auth-form.tsx` | `signUp` e `resetPasswordForEmail` agora apontam para as rotas certas; novo botão **"Reenviar e-mail de confirmação"**; mensagens traduzidas para limite de e-mail e link aberto em outro navegador; aviso inline de "link expirado" vindo de `/auth/confirm` |
| `src/components/email-change-card.tsx` | A troca de e-mail também passou a usar `/auth/confirm` (antes o link de confirmação do novo endereço caía na rota protegida e era descartado) |
| `src/middleware.ts` | `/redefinir-senha` e `/auth/confirm` passam a ser rotas públicas; quem já está logado não é mais expulso da tela de troca de senha |

### Fluxo depois da correção

1. **Cadastro** → e-mail aponta para `/auth/confirm?next=/` → o servidor troca o
   `code` por sessão → abre o painel já logado.
2. **Esqueci minha senha** → e-mail aponta para
   `/auth/confirm?next=/redefinir-senha` → sessão de recuperação criada →
   `/redefinir-senha` → o motorista digita e salva a nova senha →
   volta para o painel.
3. **Conta não confirmada** → o erro de login agora mostra o botão
   **"Reenviar e-mail de confirmação"**, que envia um link válido.

---

## 4. Validação executada

- `npm run build` → **compilou com sucesso** (rotas novas listadas:
  `/auth/confirm` e `/redefinir-senha`).
- Servidor local (`next start`):
  - `GET /redefinir-senha` → **200** (rota pública, tela de recuperação)
  - `GET /auth/confirm` → **307** para `/entrar?erro=link-invalido`
  - `GET /auth/confirm?code=abc` → **307** para `/entrar?erro=link-expirado`
  - `GET /` sem sessão → **307** para `/entrar`
- `POST /auth/v1/recover` (API do Supabase) com o e-mail
  `maduqueu.silva@esuda.edu.br` e o novo `redirect_to` → **200** (aceito).

---

## 5. Como recuperar o acesso agora

### Caminho normal (app)

1. Abra https://opencode-temp-4ae76916.vercel.app/entrar
2. Digite `maduqueu.silva@esuda.edu.br` e clique em **Esqueci minha senha**.
3. Abra o e-mail **no mesmo navegador** em que fez o pedido (o fluxo PKCE usa um
   cookie do navegador) e clique no link.
4. Na tela **"Defina uma nova senha"**, escolha a nova senha e salve.
5. Se o login disser que o e-mail não foi confirmado, clique em
   **Reenviar e-mail de confirmação** e repita a abertura do link.

> Se aparecer "Limite de e-mails do projeto atingido", aguarde cerca de 1 hora
> desde o último envio. O limite do SMTP embutido do Supabase é de ~2 e-mails
> por hora e foi atingido durante os testes.

### Acesso imediato (sem depender de e-mail)

No dashboard do Supabase (**Authentication → Users**), encontre a conta
`maduqueu.silva@esuda.edu.br`, abra o menu da linha e use a opção de definir
uma senha temporária / resetar a senha. Isso grava a senha direto no banco e
não passa pelo SMTP. Se o usuário não existir, crie a conta por lá (com e-mail
já confirmado) e depois entre no app.

---

## 6. Pendências e recomendações

1. **URL Configuration do Supabase (obrigatório)** — a *Site URL* está
   atualmente em `http://localhost:3000`. Troque para
   `https://opencode-temp-4ae76916.vercel.app` e adicione em *Redirect URLs*:
   `https://opencode-temp-4ae76916.vercel.app/**` e
   `http://localhost:3000/**`. Sem isso o Supabase reescreve todo link de
   recuperação para `http://localhost:3000` e o fluxo por e-mail não funciona
   em produção.
2. **SMTP próprio** (Authentication → SMTP): o serviço embutido limita envios
   (cerca de 2 por hora) e frequentemente cai no spam. Recomendado configurar
   Resend/SendGrid para o app em produção.
3. **Versão 3.0 (SaaS)**: o deploy em produção ainda é a versão 2.x. O trabalho
   da 3.0 está no seu repositório local (`Desktop/rotalucro`) e **não** contém
   esta correção. Antes de publicar a 3.0, é preciso portar/mergear estes
   arquivos para lá — o fluxo de login da 3.0 tem o mesmo defeito.
   **Atenção:** o `main` do GitHub agora está 9 commits à frente do seu repositório
   local (`f6aabbd`). Faça `git pull`/merge antes do próximo push para não
   sobrescrever esta correção.
4. **Confirmação de e-mail**: se quiser facilitar o cadastro, o dashboard
   permite desmarcar *"Confirm email"* (Authentication → Providers → Email).
   Isso elimina a etapa de confirmação, mas exige e-mails válidos para
   recuperação de senha.

---

## 7. Atualização — causa raiz definitiva e correção do redirecionamento

**Data:** 13/12/2026 (continuação do diagnóstico)

### 7.1 O que ainda estava quebrado

Mesmo com as rotas `/auth/confirm` e `/redefinir-senha` publicadas, o e-mail
de recuperação continuava inutilizável por dois motivos:

1. **Site URL do Supabase em `http://localhost:3000`.**
   Testes com `POST /auth/v1/admin/generate_link` mostraram que:
   - `redirect_to = https://opencode-temp-4ae76916.vercel.app/redefinir-senha`
     era substituído por `http://localhost:3000`;
   - `redirect_to = http://localhost:3000/redefinir-senha` era preservado.
   Ou seja: o domínio de produção não está na allowlist, então o Supabase
   ignora o destino pedido pelo app e manda o motorista para localhost.

2. **O link real do e-mail chega como `?code=...` (PKCE).**
   Capturei um e-mail real em uma caixa temporária e confirmei que o
   `Location` do `/auth/v1/verify` é `...?code=...` (sem `type=recovery`).
   O código antigo do `/auth/confirm` trocava o `code` por sessão, mas
   redirecionava para `next`; como `safeNextPath` bloqueia
   `/redefinir-senha`, o motorista caía no painel (`/`) e não via o
   formulário de nova senha.

### 7.2 Correções aplicadas

| Arquivo | Correção |
| --- | --- |
| `src/lib/auth-links.ts` | `buildResetPasswordUrl` agora aponta direto para `${origin}/redefinir-senha`, sem `?next=...`. O caminho é preservado mesmo quando o Supabase descarta a query string. |
| `src/app/auth/confirm/route.ts` | No ramo do `code`, links de recuperação (inclusive os antigos com `?next=/redefinir-senha`) redirecionam para `/redefinir-senha` em vez de `/`. |
| `src/components/change-password-card.tsx` (novo) | Cartão **“Senha de acesso”** em `/configuracoes`, com botão **“Alterar senha”** para `/redefinir-senha`. Permite trocar a senha já logado, sem depender de e-mail. |
| `src/app/(app)/configuracoes/page.tsx` | Inclui o cartão acima. |

### 7.3 Validação executada

- `npm run build` → **sucesso** (rotas `/auth/confirm` e `/redefinir-senha`
  compiladas).
- Servidor local (`next start` em `http://localhost:3000`):
  - `GET /redefinir-senha` → **200**, título “Redefinir senha” e formulário
    “Defina uma nova senha”.
  - Com sessão de teste, `GET /configuracoes` → **200** e o cartão
    “Senha de acesso / Alterar senha” presente.
- Fluxo PKCE completo com usuário descartável:
  - `/auth/v1/recover` → **200**;
  - link do e-mail → `/auth/v1/verify` → `?code=...`;
  - troca do `code` por sessão (`grant_type=pkce`) → **OK**;
  - `PUT /auth/v1/user` com a nova senha → **200**;
  - login com a nova senha → **200**.
- Limite de e-mail do Supabase: em determinado momento a API respondeu
  `429 over_email_send_rate_limit` (SMTP embutido, ~2 envios/hora).

### 7.4 O que falta (ação no dashboard)

A correção do código já está publicada. Para o botão **“Esqueci minha senha”**
voltar a enviar links para o site certo, é obrigatório ajustar no Supabase:

1. **Authentication → URL Configuration**
   - *Site URL*: `https://opencode-temp-4ae76916.vercel.app`
   - *Redirect URLs*: adicionar
     `https://opencode-temp-4ae76916.vercel.app/**` e
     `http://localhost:3000/**` (para desenvolvimento).
2. **Authentication → SMTP** (recomendado): configurar Resend/SendGrid para
   eliminar o limite de ~2 e-mails/hora.
3. Se preferir, um *Personal Access Token* do Supabase (`sbp_...`) permite
   aplicar o item 1 via API sem abrir o dashboard.

### 7.5 Acesso imediato

Enquanto a URL não é corrigida, o acesso pode ser liberado por um link direto
de recuperação gerado com a Admin API, apontando para `/auth/confirm` com
`token_hash` (esse formato não depende da Site URL). O link é de uso único e
expira em cerca de 1 hora — foi entregue no chat, não deve ser gravado no
repositório.
