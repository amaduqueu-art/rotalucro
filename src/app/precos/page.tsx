import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Minus } from 'lucide-react';

import { PricingCards } from '@/components/marketing/pricing-cards';
import { PublicFooter } from '@/components/marketing/public-footer';
import { PublicHeader } from '@/components/marketing/public-header';
import { buttonVariants } from '@/components/ui/button';
import { BRAND } from '@/lib/brand';
import {
  annualSavingsPercent,
  formatPlanPrice,
  PLAN_FEATURES,
  PLANS,
} from '@/lib/saas/plans';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Planos e preços',
  description:
    'Compare o plano gratuito e o Pro do RotaRendaComLucro. Corridas ilimitadas, assistente de voz, rota no mapa e exportação CSV por R$ 19,90/mês ou R$ 149/ano.',
  alternates: { canonical: '/precos' },
};

const BILLING_FAQ = [
  {
    question: 'Como faço o pagamento?',
    answer:
      'O checkout online usa Mercado Pago e aceita PIX e cartão. Se preferir, também é possível pagar por PIX manual e enviar o comprovante ao suporte para ativação.',
  },
  {
    question: 'A assinatura renova sozinha?',
    answer:
      'A cobrança é feita por período (mensal ou anual). Você recebe o aviso de vencimento e pode renovar quando quiser — não há débito automático escondido.',
  },
  {
    question: 'O que acontece se eu cancelar?',
    answer:
      'Você mantém o acesso Pro até o fim do período já pago. Depois disso, a conta volta ao plano gratuito com 30 corridas por mês, sem perder o histórico.',
  },
  {
    question: 'Preciso de cartão para testar?',
    answer:
      'Não. Toda conta nova ganha 7 dias de Pro sem cartão. Quando o teste acaba, você escolhe se quer continuar no gratuito ou assinar.',
  },
];

export default function PrecosPage() {
  const savings = annualSavingsPercent();

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />

      <main id="conteudo" className="flex-1">
        <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background py-14 md:py-20">
          <div className="container text-center">
            <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
              Planos
            </p>
            <h1 className="mx-auto mt-2 max-w-3xl text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
              Um preço menor que uma corrida curta.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
              O Pro custa {formatPlanPrice(PLANS.pro_monthly.priceCents)} por
              mês ou {formatPlanPrice(PLANS.pro_annual.priceCents)} por ano
              (economia de {savings}%). O plano gratuito continua existindo para
              quem está começando.
            </p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container">
            <PricingCards />

            <div className="mt-12 overflow-hidden rounded-3xl border bg-card shadow-card">
              <div className="border-b bg-secondary/50 px-5 py-4">
                <h2 className="text-lg font-extrabold">Comparativo completo</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  O que está incluído em cada plano.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th scope="col" className="px-5 py-3 font-bold">
                        Recurso
                      </th>
                      <th scope="col" className="px-5 py-3 text-center font-bold">
                        Gratuito
                      </th>
                      <th scope="col" className="px-5 py-3 text-center font-bold text-accent">
                        Pro
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLAN_FEATURES.map((feature) => (
                      <tr key={feature.label} className="border-b last:border-0">
                        <th scope="row" className="px-5 py-3 text-left font-semibold">
                          <span className="block">{feature.label}</span>
                          <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                            {feature.detail}
                          </span>
                        </th>
                        <td className="px-5 py-3 text-center">
                          {feature.free ? (
                            <Check
                              className="mx-auto size-4 text-emerald-600"
                              aria-label="Incluído"
                            />
                          ) : (
                            <Minus
                              className="mx-auto size-4 text-muted-foreground"
                              aria-label="Não incluído"
                            />
                          )}
                        </td>
                        <td className="bg-accent/5 px-5 py-3 text-center">
                          {feature.pro ? (
                            <Check
                              className="mx-auto size-4 text-accent"
                              aria-label="Incluído"
                            />
                          ) : (
                            <Minus
                              className="mx-auto size-4 text-muted-foreground"
                              aria-label="Não incluído"
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              {BILLING_FAQ.map((item) => (
                <article
                  key={item.question}
                  className="rounded-2xl border bg-card p-5 shadow-card"
                >
                  <h3 className="text-sm font-extrabold">{item.question}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-12 flex flex-col items-center gap-4 rounded-3xl bg-primary p-8 text-center text-primary-foreground">
              <h2 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
                Pronto para ver o lucro real?
              </h2>
              <p className="max-w-xl text-sm text-primary-foreground/80">
                Crie a conta grátis e aproveite 7 dias de Pro. Sem cartão e sem
                compromisso.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/entrar"
                  className={buttonVariants({ variant: 'accent', size: 'lg' })}
                >
                  Começar grátis
                </Link>
                <a
                  href={`mailto:${BRAND.supportEmail}`}
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'border-white/30 bg-transparent text-primary-foreground hover:bg-white/10',
                  )}
                >
                  Falar com o suporte
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
