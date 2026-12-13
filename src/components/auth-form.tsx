'use client';

import { Eye, EyeOff, Loader2, Lock, LogIn, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  buildConfirmEmailUrl,
  buildResetPasswordUrl,
  currentOrigin,
  markRecoveryIntent,
} from '@/lib/auth-links';
import { PASSWORD_MIN_LENGTH } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { cn, getErrorMessage } from '@/lib/utils';

type Mode = 'signin' | 'signup';

type FieldErrors = Partial<Record<'email' | 'password' | 'confirm', string>>;

const AUTH_ERROR_TRANSLATIONS: ReadonlyArray<{ match: string; message: string }> =
  [
    {
      match: 'invalid login credentials',
      message: 'E-mail ou senha incorretos.',
    },
    {
      match: 'email not confirmed',
      message:
        'Confirme seu e-mail antes de entrar (procure na caixa de entrada e no spam).',
    },
    {
      match: 'user already registered',
      message: 'Este e-mail já possui conta. Faça login com sua senha.',
    },
    {
      match: 'password should be at least 6 characters',
      message: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
    },
    {
      match: 'email address is invalid',
      message: 'Informe um e-mail válido.',
    },
    {
      match: 'over_email_send_rate_limit',
      message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
    },
    {
      match: 'email rate limit exceeded',
      message:
        'Limite de e-mails do projeto atingido. Aguarde cerca de 1 hora e tente de novo (o Supabase limita os envios gratuitos).',
    },
    {
      match: 'for security purposes',
      message:
        'Por segurança, aguarde alguns segundos antes de pedir outro e-mail.',
    },
    {
      match: 'code verifier',
      message:
        'Este link foi aberto em outro navegador ou aparelho. Peça um novo link e abra no mesmo navegador.',
    },
  ];

function translateAuthMessage(message: string): string {
  const normalized = message.toLowerCase();
  const found = AUTH_ERROR_TRANSLATIONS.find((item) =>
    normalized.includes(item.match),
  );
  return found?.message ?? message;
}

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Mensagens vindas de /auth/confirm (link expirado, inválido etc.).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('erro');

    if (!reason) return;

    const messages: Record<string, string> = {
      'link-expirado':
        'O link do e-mail expirou ou já foi usado. Peça um novo em "Esqueci minha senha".',
      'link-invalido':
        'O link do e-mail não é válido. Peça um novo em "Esqueci minha senha".',
      config:
        'O app está sem as variáveis do Supabase neste ambiente. Avise o administrador.',
    };

    setNotice(messages[reason] ?? 'Não foi possível validar o link do e-mail.');

    params.delete('erro');
    const query = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}`,
    );
  }, []);

  function clearError(field: keyof FieldErrors) {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function switchMode(nextMode: Mode) {
    if (submitting || nextMode === mode) return;
    setMode(nextMode);
    setErrors({});
    setFormError(null);
    setNotice(null);
    setNeedsConfirmation(false);
  }

  function validate(): boolean {
    const nextErrors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Informe um e-mail válido.';
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      nextErrors.password = `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
    }

    if (mode === 'signup' && confirm !== password) {
      nextErrors.confirm = 'As senhas não coincidem.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    setNotice(null);
    setNeedsConfirmation(false);

    if (!validate()) return;

    setSubmitting(true);

    try {
      const supabase = createClient();
      const trimmedEmail = email.trim();

      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) throw error;
        if (!data.session) {
          throw new Error('Não foi possível iniciar sua sessão. Tente de novo.');
        }

        toast.success('Bem-vindo de volta!');
        router.replace('/painel');
        router.refresh();
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          // O link do e-mail precisa passar por /auth/confirm para trocar o
          // `code` (PKCE) por uma sessão antes de abrir o painel.
          emailRedirectTo: buildConfirmEmailUrl(currentOrigin()),
        },
      });

      if (error) throw error;

      if (data.session) {
        // Projeto com confirmação de e-mail desativada.
        toast.success('Conta criada!', {
          description: 'Boa estrada — comece registrando sua primeira corrida.',
        });
        router.replace('/painel');
        router.refresh();
        return;
      }

      setNotice(
        'Conta criada! Confirme seu e-mail (veja também o spam) e depois faça login.',
      );
      setMode('signin');
      setConfirm('');
    } catch (error) {
      const rawMessage = getErrorMessage(
        error,
        'Não foi possível concluir. Tente novamente.',
      );
      const message = translateAuthMessage(rawMessage);

      setNeedsConfirmation(
        mode === 'signin' &&
          rawMessage.toLowerCase().includes('email not confirmed'),
      );
      setFormError(message);
      toast.error(
        mode === 'signin'
          ? 'Não foi possível entrar'
          : 'Não foi possível criar a conta',
        { description: message },
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    const trimmedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrors((previous) => ({
        ...previous,
        email: 'Informe seu e-mail acima para recuperar a senha.',
      }));
      return;
    }

    setFormError(null);
    setNotice(null);

    try {
      const supabase = createClient();

      // Guarda a intenção: se o Supabase trocar o destino do link pela Site
      // URL, o `?code=...` chega sem `type` e o app ainda saberá que deve
      // abrir a tela de nova senha.
      markRecoveryIntent();

      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        // O e-mail abre direto a página de nova senha.
        redirectTo: buildResetPasswordUrl(currentOrigin()),
      });

      if (error) throw error;

      setNotice(
        `Se ${trimmedEmail} tiver conta, o link de recuperação chegará em instantes. ` +
          'Abra o e-mail no mesmo navegador em que fez o pedido e confira o spam. ' +
          'O link vale por 1 hora e só pode ser usado uma vez.',
      );
      toast.success('E-mail de recuperação enviado', {
        description: 'Verifique sua caixa de entrada (e o spam).',
      });
    } catch (error) {
      const message = translateAuthMessage(
        getErrorMessage(error, 'Tente novamente em instantes.'),
      );
      setFormError(message);
      toast.error('Não foi possível enviar o e-mail', { description: message });
    }
  }

  async function handleResendConfirmation() {
    const trimmedEmail = email.trim();
    if (resending) return;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrors((previous) => ({
        ...previous,
        email: 'Informe o e-mail da conta para reenviar a confirmação.',
      }));
      return;
    }

    setResending(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
        options: { emailRedirectTo: buildConfirmEmailUrl(currentOrigin()) },
      });

      if (error) throw error;

      setNeedsConfirmation(false);
      setNotice(
        `Confirmação reenviada para ${trimmedEmail}. Abra o e-mail no mesmo navegador e confira o spam.`,
      );
      toast.success('Confirmação reenviada', {
        description: 'Confira sua caixa de entrada e o spam.',
      });
    } catch (error) {
      const message = translateAuthMessage(
        getErrorMessage(error, 'Não foi possível reenviar a confirmação agora.'),
      );
      toast.error('Não foi possível reenviar', { description: message });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
      <div
        role="tablist"
        aria-label="Escolha entrar ou criar conta"
        className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-1"
      >
        {(
          [
            { value: 'signin', label: 'Entrar' },
            { value: 'signup', label: 'Criar conta' },
          ] as const
        ).map((tab) => {
          const active = mode === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchMode(tab.value)}
              className={cn(
                'flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-card text-primary shadow-sm dark:text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.value === 'signin' ? (
                <LogIn className="size-4" aria-hidden="true" />
              ) : (
                <UserRound className="size-4" aria-hidden="true" />
              )}
              {tab.label}
            </button>
          );
        })}
      </div>

      {formError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-red-50 p-3 text-sm text-red-950 dark:bg-red-950/40 dark:text-red-100"
        >
          <p>{formError}</p>
          {needsConfirmation ? (
            <button
              type="button"
              onClick={handleResendConfirmation}
              disabled={resending}
              className="mt-2 min-h-[44px] w-full rounded-lg border border-red-300 px-3 text-sm font-bold text-red-950 transition-colors hover:bg-red-100 disabled:opacity-60 dark:border-red-700 dark:text-red-100 dark:hover:bg-red-900/40"
            >
              {resending ? 'Reenviando...' : 'Reenviar e-mail de confirmação'}
            </button>
          ) : null}
        </div>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          {notice}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError('email');
            }}
            aria-required="true"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={cn(errors.email && 'border-destructive')}
          />
          {errors.email ? (
            <p id="email-error" className="field-error">
              {errors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder="Sua senha"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError('password');
              }}
              aria-required="true"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              className={cn('pr-12', errors.password && 'border-destructive')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              className="absolute right-1 top-1 flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="field-error">
              {errors.password}
            </p>
          ) : null}
        </div>

        {mode === 'signup' ? (
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirmar senha</Label>
            <Input
              id="confirm"
              name="confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repita a senha"
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
                clearError('confirm');
              }}
              aria-required="true"
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={errors.confirm ? 'confirm-error' : undefined}
              className={cn(errors.confirm && 'border-destructive')}
            />
            {errors.confirm ? (
              <p id="confirm-error" className="field-error">
                {errors.confirm}
              </p>
            ) : null}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="accent"
          size="lg"
          disabled={submitting}
          className="w-full"
        >
          {submitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : mode === 'signin' ? (
            <LogIn aria-hidden="true" />
          ) : (
            <UserRound aria-hidden="true" />
          )}
          {submitting
            ? 'Aguarde...'
            : mode === 'signin'
              ? 'Entrar'
              : 'Criar conta'}
        </Button>

        {mode === 'signin' ? (
          <button
            type="button"
            onClick={handleResetPassword}
            className="block w-full min-h-[44px] text-center text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Esqueci minha senha
          </button>
        ) : null}
      </form>

      <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Acesso individual: cada motorista vê apenas as próprias corridas
        (Row Level Security).
      </p>
    </div>
  );
}
