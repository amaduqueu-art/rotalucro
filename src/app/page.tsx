import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Check,
  Clock3,
  Crown,
  Fuel,
  MapPin,
  Mic,
  QrCode,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import { PricingCards } from '@/components/marketing/pricing-cards';
import { PublicFooter } from '@/components/marketing/public-footer';
import { PublicHeader } from '@/components/marketing/public-header';
import { buttonVariants } from '@/components/ui/button';
import { BRAND } from '@/lib/brand';
import { FREE_RIDE_LIMIT, formatPlanPrice, PLANS } from '@/lib/saas/plans';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'RotaRendaComLucro — saiba quanto você lucra em cada corrida',
  description:
    'App de gestão financeira para taxistas: registre corridas por voz, rateie o combustível, cobre por PIX e descubra o lucro líquido real. Comece grátis.',
  alternates: { canonical: '/' },
};

const FEATURES = [
  {
    icon: Mic,
    title: 'Registre falando o valor',
    description:
      'Toque no microfone e diga “oitenta e cinco reais”. O campo é preenchido na hora, sem digitar no meio do trânsito.',
  },
  {
    icon: Fuel,
    title: 'Combustível rateado de verdade',
    description:
      'Um tanque de R$ 200 é dividido entre as corridas seguintes — não desconta tudo de uma corrida só e distorce o lucro.',
  },
  {
    icon: MapPin,
    title: 'Rota no mapa',
    description:
      'Capture o trajeto com GPS e revise cada corrida no histórico. Sem chave de API paga e sem compartilhar sua localização com terceiros.',
  },
  {
    icon: QrCode,
    title: 'PIX com a sua chave',
    description:
      'Cada motorista cadastra a própria chave. O QR Code sai com o valor da corrida e o comprovante no seu nome.',
  },
  {
    icon: BarChart3,
    title: 'Lucro e rendimento por KM',
    description:
      'Faturamento, despesas, lucro líquido, R$/km e consumo. Saiba se o dia realmente valeu a pena.',
  },
  {
    icon: Sparkles,
    title: 'Assistente que responde',
    description:
      '“Quanto lucrei hoje?” O assistente consulta seus números e abre a tela certa. Disponível no plano Pro.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Crie sua conta grátis',
    description:
      'Cadastro por e-mail e senha. Você começa com 30 corridas por mês e 7 dias de teste Pro.',
    icon: ShieldCheck,
  },
  {
    step: '02',
    title: 'Registre a corrida',
    description:
      'Valor, forma de pagamento e KM. O abastecimento entra só quando você abastece, e o app calcula o lucro.',
    icon: Wallet,
  },
  {
    step: '03',
    title: 'Decida com números',
    description:
      'Acompanhe o dia, o mês e o rendimento por quilômetro. Se precisar de mais, o Pro libera tudo.',
    icon: TrendingUp,
  },
];

const FAQ = [
  {
    question: 'O plano gratuito expira?',
    answer: `Não. Ele continua valendo para sempre, com até ${FREE_RIDE_LIMIT} corridas por mês. Se você passar do limite, o app avisa e você pode assinar o Pro para continuar.`,
  },
  {
    question: 'Como funciona o teste de 7 dias?',
    answer:
      'Toda conta nova começa com 7 dias de acesso Pro, sem cartão. Quando o teste termina, a conta volta ao plano gratuito automaticamente — nada é cobrado sem você assinar.',
  },
  {
    question: 'Posso cancelar quando quiser?',
    answer:
      'Sim. A assinatura é mensal ou anual e não tem fidelidade. Ao cancelar, você mantém o acesso até o fim do período já pago.',
  },
  {
    question: 'Quais formas de pagamento vocês aceitam?',
    answer:
      'PIX e cartão pelo Mercado Pago. Também é possível pagar por PIX manual e pedir a ativação ao suporte.',
  },
  {
    question: 'Meus dados ficam seguros?',
    answer:
      'Cada conta enxerga somente as próprias corridas, abastecimentos e dados PIX (Row Level Security no Supabase). Ninguém do outro lado vê seus números.',
  },
  {
    question: 'O app funciona no celular?',
    answer:
      'Sim. Foi desenhado mobile-first e pode ser adicionado à tela de início como um aplicativo (PWA), com tema escuro para quem roda à noite.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />

      <main id="conteudo" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-secondary/70 via-background to-background">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(hsl(var(--primary)/0.14)_1px,transparent_1px)] [background-size:24px_24px]"
          />
          <div className="container relative grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
            <div className="space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent">
                <Crown className="size-3.5" aria-hidden="true" />
                Feito para quem vive no volante
              </span>

              <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Saiba quanto você{' '}
                <span className="text-accent">realmente lucra</span> em cada
                corrida.
              </h1>

              <p className="max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                O {BRAND.name} registra corridas por voz, divide o combustível
                entre os trajetos e mostra o lucro líquido de verdade. Sem
                planilha, sem conta de cabeça e sem surpresa no fim do dia.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/entrar"
                  className={buttonVariants({ variant: 'accent', size: 'lg' })}
                >
                  Começar grátis
                  <ArrowRight aria-hidden="true" />
                </Link>
                <Link
                  href="/precos"
                  className={buttonVariants({ variant: 'outline', size: 'lg' })}
                >
                  Ver planos
                </Link>
              </div>

              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted-foreground">
                {[
                  `${FREE_RIDE_LIMIT} corridas grátis por mês`,
                  '7 dias de Pro sem cartão',
                  'Cancele quando quiser',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check
                      className="size-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Mock do painel */}
            <div className="relative mx-auto w-full max-w-md">
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-[2rem] bg-accent/10 blur-2xl"
              />
              <div className="relative rounded-3xl border bg-card p-5 shadow-raised">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Hoje
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tracking-tight">
                      R$ 186,40
                    </p>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      lucro líquido · 8 corridas
                    </p>
                  </div>
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                    <Wallet className="size-5" aria-hidden="true" />
                  </span>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ['Faturamento', 'R$ 312,00'],
                    ['Combustível', 'R$ 87,60'],
                    ['Despesas extras', 'R$ 38,00'],
                    ['KM rodado', '142,8 km'],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border bg-background/60 p-3"
                    >
                      <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="mt-0.5 text-sm font-extrabold tabular-nums">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 p-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-accent">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    Assistente
                  </p>
                  <p className="mt-1 text-sm leading-relaxed">
                    “Você lucrou R$ 186,40 hoje. O melhor horário foi entre 18h
                    e 20h.”
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl bg-secondary/70 px-3 py-2 text-[11px] font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="size-3.5" aria-hidden="true" />
                    Registro por voz
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <QrCode className="size-3.5" aria-hidden="true" />
                    PIX na hora
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problema */}
        <section className="border-b border-border bg-card/50">
          <div className="container grid gap-8 py-14 md:grid-cols-2 md:items-center md:py-16">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
                O problema
              </p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Faturamento alto não é lucro alto.
              </h2>
            </div>
            <div className="space-y-4 text-base leading-relaxed text-muted-foreground">
              <p>
                Você roda o dia inteiro, mas no fim das contas o dinheiro some
                entre combustível, pedágio, manutenção e alimentação. Sem
                separar o que entra do que sai, é impossível saber se a corrida
                valeu a pena.
              </p>
              <p>
                O {BRAND.shortName} faz essa conta por você: cada corrida recebe
                a parcela certa do combustível, as despesas entram no lugar e o
                lucro aparece antes de você aceitar o próximo passageiro.
              </p>
            </div>
          </div>
        </section>

        {/* Recursos */}
        <section id="recursos" className="scroll-mt-20 py-14 md:py-20">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
                Recursos
              </p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Tudo o que o taxista precisa, num app só.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Sem planilhas paralelas e sem depender de conta de cabeça. O
                essencial funciona até no plano gratuito.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="rounded-2xl border bg-card p-5 shadow-card transition-transform hover:-translate-y-0.5"
                  >
                    <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary dark:text-foreground">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-extrabold">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="border-y border-border bg-secondary/40 py-14 md:py-20">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
                Simples assim
              </p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Comece em menos de dois minutos.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <article
                    key={step.step}
                    className="relative rounded-2xl border bg-card p-6 shadow-card"
                  >
                    <span className="absolute right-5 top-4 text-3xl font-extrabold text-secondary-foreground/10">
                      {step.step}
                    </span>
                    <span className="flex size-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-extrabold">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Preços */}
        <section id="precos" className="scroll-mt-20 py-14 md:py-20">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
                Planos
              </p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Comece grátis. Vire Pro quando fizer sentido.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                {formatPlanPrice(PLANS.pro_monthly.priceCents)} por mês ou{' '}
                {formatPlanPrice(PLANS.pro_annual.priceCents)} por ano. Sem
                fidelidade e sem taxa escondida.
              </p>
            </div>

            <PricingCards className="mt-10" />

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Pagamento por PIX ou cartão. Também aceitamos PIX manual com
              ativação pelo suporte.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-border bg-card/50 py-14 md:py-20">
          <div className="container grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
                Dúvidas
              </p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Perguntas frequentes
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Não achou a resposta? Fale com a gente em{' '}
                <a
                  href={`mailto:${BRAND.supportEmail}`}
                  className="font-semibold text-accent hover:underline"
                >
                  {BRAND.supportEmail}
                </a>
                .
              </p>
            </div>

            <div className="space-y-3">
              {FAQ.map((item) => (
                <details
                  key={item.question}
                  className="group rounded-2xl border bg-card p-4 shadow-card open:ring-1 open:ring-accent/30"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold marker:hidden">
                    {item.question}
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="bg-primary py-14 text-primary-foreground md:py-16">
          <div className="container flex flex-col items-center gap-5 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Crown className="size-7" aria-hidden="true" />
            </span>
            <h2 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Pare de adivinhar. Comece a lucrar com números.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
              Crie sua conta grátis, registre a primeira corrida e veja o lucro
              líquido aparecer. Leva menos de dois minutos.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/entrar"
                className={cn(
                  buttonVariants({ variant: 'accent', size: 'lg' }),
                  'min-w-[190px]',
                )}
              >
                Criar conta grátis
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href="/precos"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'lg' }),
                  'border-white/30 bg-transparent text-primary-foreground hover:bg-white/10',
                )}
              >
                Comparar planos
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
