/**
 * Erros conhecidos da camada SaaS. O banco levanta `RIDE_LIMIT_REACHED`
 * quando o plano gratuito passa de 30 corridas no mês.
 */
export const RIDE_LIMIT_ERROR = 'RIDE_LIMIT_REACHED';

export function isRideLimitError(error: unknown): boolean {
  if (typeof error === 'string') {
    return error.includes(RIDE_LIMIT_ERROR);
  }

  if (error instanceof Error) {
    return error.message.includes(RIDE_LIMIT_ERROR);
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message.includes(RIDE_LIMIT_ERROR);
  }

  return false;
}

export const RIDE_LIMIT_MESSAGE =
  'Você atingiu o limite de 30 corridas do plano gratuito neste mês. Assine o Pro para continuar registrando sem limites.';

export const BILLING_NOT_CONFIGURED_MESSAGE =
  'O pagamento online ainda não está configurado. Use o PIX manual ou fale com o suporte para ativar o Pro.';

export const SERVICE_ROLE_MISSING_MESSAGE =
  'Configure SUPABASE_SERVICE_ROLE_KEY no servidor para usar cobrança e administração.';
