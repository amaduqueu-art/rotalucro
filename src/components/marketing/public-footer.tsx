import Link from 'next/link';

import { BRAND } from '@/lib/brand';

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <p className="text-lg font-extrabold tracking-tight">
            <span className="text-primary dark:text-foreground">
              {BRAND.shortName}
            </span>
            <span className="text-accent">ComLucro</span>
          </p>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {BRAND.tagline} Gestão financeira simples para quem vive no volante.
          </p>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
            Produto
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/#recursos" className="hover:text-accent">
                Recursos
              </Link>
            </li>
            <li>
              <Link href="/precos" className="hover:text-accent">
                Planos e preços
              </Link>
            </li>
            <li>
              <Link href="/entrar" className="hover:text-accent">
                Entrar / criar conta
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
            Legal
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/termos" className="hover:text-accent">
                Termos de uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" className="hover:text-accent">
                Política de privacidade
              </Link>
            </li>
            <li>
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="hover:text-accent"
              >
                Suporte
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
            Contato
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="break-all hover:text-accent"
              >
                {BRAND.supportEmail}
              </a>
            </li>
            <li className="text-muted-foreground">
              Atendimento em português, Brasil.
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container flex flex-col gap-1 py-5 text-center text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <p>
            © {BRAND.year} {BRAND.fullName}. Todos os direitos reservados.
          </p>
          <p>Feito por {BRAND.owner}.</p>
        </div>
      </div>
    </footer>
  );
}
