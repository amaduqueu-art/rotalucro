import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicFooter } from '@/components/marketing/public-footer';
import { PublicHeader } from '@/components/marketing/public-header';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Termos de uso',
  description:
    'Termos de uso do RotaRendaComLucro: planos, pagamentos, cancelamento, responsabilidades e contato.',
  alternates: { canonical: '/termos' },
};

export default function TermosPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="conteudo" className="container max-w-3xl flex-1 py-12 md:py-16">
        <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Termos de uso
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Última atualização: {BRAND.legalUpdatedAt}.
        </p>

        <div className="prose-legal mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-extrabold text-foreground">1. Sobre o serviço</h2>
            <p className="mt-2">
              O {BRAND.name} é um aplicativo de organização financeira para
              motoristas de táxi e aplicativos. Ele permite registrar corridas,
              abastecimentos, despesas, rotas e recebimentos por PIX, além de
              calcular lucro líquido e indicadores de rendimento.
            </p>
            <p className="mt-2">
              O app é uma ferramenta de controle pessoal. Não é instituição
              financeira, não intermedia corridas, não garante ganhos e não
              substitui a orientação de um contador.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">2. Conta e segurança</h2>
            <p className="mt-2">
              Para usar o app é necessário criar uma conta com e-mail e senha.
              Você é responsável por manter a senha em sigilo e por todas as
              atividades realizadas na sua conta. Cada conta acessa somente os
              próprios dados.
            </p>
            <p className="mt-2">
              Informe dados verdadeiros. Podemos suspender contas usadas para
              fraude, abuso, tentativa de burlar limites ou violação destes
              termos.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">3. Planos e teste</h2>
            <p className="mt-2">
              O plano gratuito permite até 30 corridas por mês e inclui os
              recursos básicos. O plano Pro libera corridas ilimitadas,
              assistente de voz, rota no mapa, exportação CSV e suporte
              prioritário.
            </p>
            <p className="mt-2">
              Contas novas recebem 7 dias de teste Pro sem cobrança. Ao final do
              teste, a conta retorna ao plano gratuito automaticamente, salvo se
              você contratar uma assinatura.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">4. Pagamentos e renovação</h2>
            <p className="mt-2">
              As assinaturas são cobradas por período (mensal ou anual) por meio
              do Mercado Pago, com PIX ou cartão. Também é possível pagar por PIX
              manual e solicitar a ativação ao suporte.
            </p>
            <p className="mt-2">
              Os preços atuais são de R$ 19,90 por mês ou R$ 149,00 por ano,
              podendo ser alterados com aviso prévio. A cobrança não é
              automática: a renovação depende de um novo pagamento aprovado.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">5. Cancelamento</h2>
            <p className="mt-2">
              Você pode cancelar quando quiser na tela{' '}
              <Link href="/assinatura" className="font-semibold text-accent hover:underline">
                Assinatura
              </Link>{' '}
              ou pelo suporte. Ao cancelar, o acesso Pro continua até o fim do
              período já pago; depois, a conta volta ao plano gratuito sem perder
              o histórico.
            </p>
            <p className="mt-2">
              Pagamentos já realizados não são reembolsáveis, exceto quando
              exigido pela legislação de defesa do consumidor.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">6. Conteúdo e dados do usuário</h2>
            <p className="mt-2">
              Os dados que você registra (corridas, valores, quilometragem,
              rotas e chave PIX) pertencem a você. Você concede apenas a licença
              necessária para que o app armazene e exiba essas informações na sua
              conta.
            </p>
            <p className="mt-2">
              O tratamento de dados pessoais é descrito na{' '}
              <Link href="/privacidade" className="font-semibold text-accent hover:underline">
                Política de privacidade
              </Link>
              , em conformidade com a LGPD (Lei 13.709/2018).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">7. Disponibilidade e limitação</h2>
            <p className="mt-2">
              Buscamos manter o serviço disponível, mas ele pode passar por
              manutenção, instabilidade de terceiros (Supabase, Mercado Pago,
              provedores de internet) ou indisponibilidade temporária. Não
              garantimos funcionamento ininterrupto.
            </p>
            <p className="mt-2">
              Na medida permitida pela lei, não nos responsabilizamos por lucros
              cessantes, decisões tomadas com base nos números do app ou falhas
              de serviços de terceiros.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">8. Propriedade intelectual</h2>
            <p className="mt-2">
              O código, a marca, o layout e os textos do {BRAND.name} pertencem a{' '}
              {BRAND.owner}. É proibido copiar, revender ou redistribuir o app sem
              autorização, ressalvadas as licenças de código aberto de
              bibliotecas utilizadas.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">9. Contato e foro</h2>
            <p className="mt-2">
              Dúvidas sobre estes termos podem ser enviadas para{' '}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="font-semibold text-accent hover:underline"
              >
                {BRAND.supportEmail}
              </a>
              .
            </p>
            <p className="mt-2">
              Estes termos são regidos pelas leis brasileiras. Eventuais
              conflitos serão resolvidos no foro do domicílio do consumidor,
              quando aplicável.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
