'use client';

import { KeyRound, Loader2, Lock, MailWarning, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { clearRecoveryIntent } from '@/lib/auth-links';
import { PASSWORD_MIN_LENGTH } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { cn, getErrorMessage } from '@/lib/utils';

type Status = 'checking' | 'ready' | 'invalid';

export type ResetPasswordFormProps = {
  /** Código PKCE do link do e-mail, quando a página é o próprio destino. */
  code?: string | null;
  /** Sessão já validada pela rota /auth/confirm. */
  hasSession?: boolean;
  /** Mensagem de erro devolvida pelo Supabase no link (ex.: link expirado). */
  linkError?: string | null;
};

const LINK_ERROR_MESSAGES: ReadonlyArray<{ match: string; message: string }> = [
  {
    match: 'expired',
    message: 'Este link de recuperação expirou.',
  },
  {
    match: 'invalid',
    message: 'Este link de recuperação não é válido.',
  },
  {
    match: 'code verifier',
    message:
      'O link foi aberto em outro navegador ou aparelho. Peça um novo link e abra no mesmo navegador em que fez o pedido.',
  },
];

function describeLinkError(message: string | null | undefined): string {
  if (!message) {
    return 'Não encontramos uma sessão de recuperação válida. O link pode ter expirado ou já ter sido usado.';
  }

  const normalized = message.toLowerCase();
  const found = LINK_ERROR_MESSAGES.find((item) => normalized.includes(item.match));

  return found?.message ?? message;
}

function translateUpdateError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('should be different')) {
    return 'A nova senha precisa ser diferente da senha atual.';
  }

  if (normalized.includes('at least')) {
    return `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }

  if (normalized.includes('weak')) {
    return 'Senha muito fraca. Use letras, números e pelo menos 8 caracteres.';
  }

  if (normalized.includes('session')) {
    return 'Sua sessão de recuperação expirou. Peça um novo link.';
  }

  return message;
}

export function ResetPasswordForm({
  code = null,
  hasSession = false,
  linkError = null,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(hasSession ? 'ready' : 'checking');
  const [statusDetail, setStatusDetail] = useState<string | null>(() =>
    describeLinkError(linkError),
  );
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (hasSession) return;

    let cancelled = false;

    async function resolveSession() {
      let supabase;

      try {
        supabase = createClient();
      } catch (clientError) {
        if (cancelled) return;
        setStatus('invalid');
        setStatusDetail(
          getErrorMessage(
            clientError,
            'Supabase não configurado neste ambiente. Avise o administrador.',
          ),
        );
        return;
      }

      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

        if (cancelled) return;

        if (exchangeError) {
          setStatus('invalid');
          setStatusDetail(describeLinkError(exchangeError.message));
          return;
        }

        window.history.replaceState(null, '', '/redefinir-senha');
        setStatus('ready');
        return;
      }

      const { data } = await supabase.auth.getSession();

      if (cancelled) return;

      if (data.session) {
        // Links antigos chegam com #access_token=... na URL; remover da barra
        // de endereço evita deixar o token no histórico do navegador.
        window.history.replaceState(null, '', '/redefinir-senha');
        setStatus('ready');
        return;
      }

      setStatus('invalid');
    }

    void resolveSession();

    return () => {
      cancelled = true;
    };
  }, [code, hasSession]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);

    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }

    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }

    setSubmitting(true);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) throw updateError;

      // Boa prática: encerra as outras sessões do motorista após trocar a senha.
      await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
      clearRecoveryIntent();

      toast.success('Senha atualizada!', {
        description: 'Entre com a nova senha. Se esquecer de novo, use "Esqueci minha senha".',
      });

      router.replace('/painel');
      router.refresh();
    } catch (submitError) {
      const message = translateUpdateError(
        getErrorMessage(submitError, 'Não foi possível salvar a nova senha.'),
      );
      setError(message);
      toast.error('Não foi possível atualizar a senha', { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'checking') {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
        <Loader2 className="mx-auto size-6 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold">Validando o link de recuperação...</p>
        <p className="mt-1 text-xs text-muted-foreground">Isso leva só um instante.</p>
      </div>
    );
  }

  if (status === 'invalid') {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-card">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
            <MailWarning className="size-6" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-extrabold">Link expirado ou inválido</h2>
          <p role="alert" className="text-sm leading-relaxed text-muted-foreground">
            {statusDetail}
          </p>
        </div>

        <div className="mt-5 space-y-3">
          <p className="rounded-xl border bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
            Peça um novo link em <strong>Entrar → Esqueci minha senha</strong>. Abra o
            e-mail no <strong>mesmo navegador</strong> em que fez o pedido e confira
            também a pasta de spam.
          </p>
          <Link
            href="/entrar"
            className={buttonVariants({
              variant: 'accent',
              size: 'lg',
              className: 'w-full',
            })}
          >
            Pedir novo link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-raised">
          <KeyRound className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-lg font-extrabold">Defina uma nova senha</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Escolha uma senha com pelo menos {PASSWORD_MIN_LENGTH} caracteres.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-red-50 p-3 text-sm text-red-950 dark:bg-red-950/40 dark:text-red-100"
        >
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-password">Nova senha</Label>
          <Input
            id="new-password"
            name="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Nova senha"
            minLength={PASSWORD_MIN_LENGTH}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            aria-required="true"
            className={cn(error && 'border-destructive')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-password">Confirmar nova senha</Label>
          <Input
            id="confirm-password"
            name="confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repita a nova senha"
            minLength={PASSWORD_MIN_LENGTH}
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              setError(null);
            }}
            aria-required="true"
          />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(event) => setShowPassword(event.target.checked)}
            className="size-4 rounded border-input"
          />
          Mostrar senhas
        </label>

        <Button
          type="submit"
          variant="accent"
          size="lg"
          disabled={submitting}
          className="w-full"
        >
          {submitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck aria-hidden="true" />
          )}
          {submitting ? 'Salvando...' : 'Salvar nova senha'}
        </Button>
      </form>

      <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        O link de recuperação vale só para este navegador e expira após o uso.
      </p>
    </div>
  );
}
