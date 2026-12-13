import Link from 'next/link';

import { BRAND } from '@/lib/brand';

const FOOTER_LINKS = [
  { href: '/precos', label: 'Planos e preços' },
  { href: '/termos', label: 'Termos de uso' },
  { href: '/privacidade', label: 'Privacidade' },
  { href: '/entrar', label: 'Entrar' },
] as const;

export function SiteFooter() {
  return (
    <footer className="mb-14 border-t border-border bg-card py-8 text-center text-xs text-muted-foreground md:mb-0">
      <nav
        aria-label="Links do site"
        className="mb-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold text-foreground"
      >
        {FOOTER_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-md underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <p>
        <strong className="text-foreground">{BRAND.name}</strong> · por{' '}
        {BRAND.owner} · {BRAND.tagline}
      </p>
      <p className="mt-1">
        Seus dados ficam protegidos na sua conta (Row Level Security).
      </p>
      <p className="mt-3">
        © {BRAND.year} {BRAND.owner}. Todos os direitos reservados.
      </p>
    </footer>
  );
}
