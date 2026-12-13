import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicFooter } from '@/components/marketing/public-footer';
import { PublicHeader } from '@/components/marketing/public-header';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description:
    'Como o RotaRendaComLucro coleta, usa, protege e exclui dados pessoais, em conformidade com a LGPD.',
  alternates: { canonical: '/privacidade' },
};

export default function PrivacidadePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="conteudo" className="container max-w-3xl flex-1 py-12 md:py-16">
        <p className="text-xs font-extrabold uppercase tracking-wide text-accent">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Política de privacidade
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Última atualização: {BRAND.legalUpdatedAt}. Em conformidade com a LGPD
          (Lei 13.709/2018).
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-extrabold text-foreground">1. Quem controla seus dados</h2>
            <p className="mt-2">
              O controlador dos dados é {BRAND.owner}, responsável pelo{' '}
              {BRAND.name}. Contato para privacidade e exercício de direitos:{' '}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="font-semibold text-accent hover:underline"
              >
                {BRAND.supportEmail}
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">2. Dados que coletamos</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">Conta:</strong> e-mail, senha
                (armazenada de forma criptografada pelo Supabase Auth) e dados de
                autenticação.
              </li>
              <li>
                <strong className="text-foreground">Uso do app:</strong> corridas,
                valores, formas de pagamento, quilometragem, despesas,
                abastecimentos e anotações que você registrar.
              </li>
              <li>
                <strong className="text-foreground">Perfil PIX:</strong> tipo de
                chave, chave PIX, nome e cidade usados para gerar o QR Code de
                cobrança do passageiro.
              </li>
              <li>
                <strong className="text-foreground">Localização:</strong> pontos de
                GPS capturados apenas quando você toca em “Iniciar rota”. Sem essa
                ação, nenhuma localização é coletada.
              </li>
              <li>
                <strong className="text-foreground">Cobrança:</strong> plano,
                status da assinatura e identificadores de pagamento do Mercado
                Pago. Não armazenamos o número completo do cartão.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">3. Para que usamos</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Autenticar sua conta e proteger o acesso aos seus dados.</li>
              <li>Calcular lucro, despesas, rendimento e consumo.</li>
              <li>Gerar QR Codes PIX com a sua chave.</li>
              <li>Processar assinaturas, ativar o Pro e emitir histórico de cobrança.</li>
              <li>Responder solicitações de suporte e cumprir obrigações legais.</li>
              <li>Melhorar o produto com métricas agregadas e sem identificar você.</li>
            </ul>
            <p className="mt-2">
              A base legal é a execução do contrato (uso do app), o cumprimento de
              obrigação legal (fiscal/consumerista) e o legítimo interesse para
              segurança e melhoria do serviço.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">4. Compartilhamento</h2>
            <p className="mt-2">
              Não vendemos seus dados. Compartilhamos apenas o necessário com
              prestadores que viabilizam o serviço:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">Supabase:</strong> banco de
                dados, autenticação e armazenamento.
              </li>
              <li>
                <strong className="text-foreground">Mercado Pago:</strong>{' '}
                processamento de pagamentos por PIX/cartão.
              </li>
              <li>
                <strong className="text-foreground">Vercel:</strong> hospedagem da
                aplicação.
              </li>
              <li>
                <strong className="text-foreground">OpenStreetMap:</strong> tiles
                do mapa carregados pelo navegador quando você usa a rota.
              </li>
            </ul>
            <p className="mt-2">
              Também podemos divulgar dados se houver ordem judicial ou
              obrigação legal.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">5. Segurança</h2>
            <p className="mt-2">
              Os dados de corridas, abastecimentos e perfil PIX são protegidos por
              Row Level Security: cada usuário acessa apenas as próprias linhas.
              O acesso administrativo é restrito ao dono do serviço e usado para
              suporte, cobrança e prevenção a fraude.
            </p>
            <p className="mt-2">
              Nenhum sistema é 100% imune. Recomendamos senha forte e exclusiva,
              além de não compartilhar sua conta.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">6. Retenção e exclusão</h2>
            <p className="mt-2">
              Mantemos os dados enquanto sua conta existir e pelo prazo necessário
              para cumprir obrigações legais (por exemplo, fiscais). Você pode
              solicitar a exclusão da conta e dos dados pelo e-mail de contato; os
              registros exigidos por lei podem ser mantidos pelo prazo legal.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">7. Seus direitos</h2>
            <p className="mt-2">
              Você pode solicitar confirmação de tratamento, acesso, correção,
              anonimização, portabilidade, eliminação, informação sobre
              compartilhamento e revogação de consentimento. Envie o pedido para{' '}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="font-semibold text-accent hover:underline"
              >
                {BRAND.supportEmail}
              </a>
              . Responderemos nos prazos da LGPD.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">8. Cookies e tecnologias</h2>
            <p className="mt-2">
              Usamos cookies estritamente necessários para manter sua sessão
              autenticada e sua preferência de tema. Não usamos cookies de
              publicidade de terceiros.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-foreground">9. Alterações</h2>
            <p className="mt-2">
              Podemos atualizar esta política para refletir mudanças no produto ou
              na lei. A data no topo indica a última revisão. Mudanças relevantes
              serão comunicadas no app ou por e-mail.
            </p>
            <p className="mt-2">
              Veja também os{' '}
              <Link href="/termos" className="font-semibold text-accent hover:underline">
                Termos de uso
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
