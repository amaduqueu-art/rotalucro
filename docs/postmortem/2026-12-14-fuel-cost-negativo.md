# Postmortem — Falha ao salvar corrida (`rides_fuel_cost_non_negative`)

- **Sistema:** RotaRendaComLucro (RotaLucro)
- **Data do incidente:** 14/12/2026, por volta de **18:15 (horário local, UTC-3)**
- **Data do relatório:** 14/12/2026
- **Severidade:** Média/Alta (bloqueou o registro de novas corridas)
- **Status:** Causa raiz identificada; contorno disponível; correção de código pendente de publicação
- **Componente:** rateio de combustível (`src/lib/fuel-allocation.ts`) + restrição do banco (`public.rides`)

## 1. Resumo

Ao tentar salvar uma corrida por volta das **18:15 (BRT) de 14/12/2026**, o app exibiu
o erro do banco de dados:

```text
new row for relation "rides" violates check constraint "rides_fuel_cost_non_negative"
```

Nenhum dado foi perdido: as corridas anteriores do dia estavam gravadas. Apenas a
corrida que disparou o erro **não foi inserida** (o banco rejeitou a linha).

A causa foi um **bug de arredondamento no rateio de combustível**: o último
abastecimento (R$ 57,41, 03/12/2026) já estava totalmente distribuído entre as
corridas do período; ao incluir mais uma corrida, o cálculo produziu
`fuel_cost = -0,01` para a nova linha, e a restrição `CHECK (fuel_cost >= 0)` bloqueou
o `INSERT`.

## 2. Impacto

| Item | Detalhe |
| --- | --- |
| Usuário afetado (confirmado) | `maduqueu.silva@esuda.edu.br` (`85c2fca3-a3d7-4e41-ba8b-a90b1e05c8d4`) |
| Sintoma | Não era possível salvar nova corrida; mensagem de violação de constraint |
| Janela | ~18:15 BRT (14/12/2026) até registrar novo abastecimento / aplicar correção |
| Dados perdidos | Nenhum. A linha rejeitada não chegou a ser gravada |
| Corridas salvas no dia | 11 corridas em 14/12/2026 (última gravada: 18:01:36 BRT, 2 km, R$ 0,11) |

## 3. O que a mensagem significa

A mensagem vem do **PostgreSQL** (erro `23514`, `check_violation`):

- `relation "rides"` → tabela de corridas (`public.rides`).
- `check constraint "rides_fuel_cost_non_negative"` → regra de integridade que exige
  `fuel_cost >= 0` (custo de combustível não pode ser negativo).
- `new row ... violates ...` → o valor calculado para a nova corrida violou a regra,
  então o banco **recusou** o INSERT (comportamento correto do banco).

Definição da restrição (schema):

```sql
alter table public.rides
  add constraint rides_fuel_cost_non_negative check (fuel_cost >= 0);
```

Ou seja: o banco protegeu os dados; o valor inválido foi gerado pelo cálculo do app.

## 4. Linha do tempo (BRT, UTC-3)

| Horário | Evento |
| --- | --- |
| 03/12/2026 15:23 | Último abastecimento registrado: GNV, 11,74 m³, **R$ 57,41** (odômetro 4752 km) |
| 03/12/2026 16:11 → 14/12/2026 18:01 | 47 corridas registradas após o abastecimento; soma do combustível rateado = **R$ 57,41** (janela totalmente consumida) |
| 14/12/2026 18:01:36 | Última corrida salva com sucesso (2 km, `fuel_cost = 0,11`) |
| 14/12/2026 ~18:15 | Tentativa de salvar nova corrida → erro `rides_fuel_cost_non_negative` |
| 14/12/2026 (diagnóstico) | Causa raiz reproduzida por simulação com os dados reais e por INSERT de teste na API |

## 5. Diagnóstico (evidências)

### 5.1 Estado real do banco (consultado via API Supabase)

Último abastecimento do usuário:

| Campo | Valor |
| --- | --- |
| `fueled_at` | 2026-12-03T18:23:00Z (15:23 BRT) |
| `fuel_type` | GNV |
| `quantity` | 11,74 |
| `total_cost` | **57,41** |

Corridas no intervalo desse abastecimento (>= `fueled_at`, sem abastecimento seguinte):

- quantidade: **47 corridas**
- soma de `fuel_cost`: **R$ 57,41**
- sobra: **R$ 0,00** (abastecimento totalmente rateado)

Nenhuma linha com `fuel_cost < 0` existia na tabela (a que falhou não foi gravada).

### 5.2 Reprodução controlada

INSERT de teste (somente validação, linha não persistida):

```json
{"ride_at":"2026-12-14T18:15:00Z","fare":20,"fuel_cost":-0.01,"extra_expenses":0,"km_initial":5825,"km_final":5827}
```

Resposta do PostgREST:

```json
{
  "code": "23514",
  "message": "new row for relation \"rides\" violates check constraint \"rides_fuel_cost_non_negative\""
}
```

### 5.3 Reprodução pela lógica de rateio (dados reais)

Simulação com `allocateFuel(refuels, rides)` usando os 7 abastecimentos e as 88
corridas reais do usuário, adicionando uma corrida às 18:15 BRT (21:15:00Z):

| km da nova corrida | `fuel_cost` calculado | Resultado |
| ---: | ---: | --- |
| 1 km | **-0,01** | viola a constraint (o caso do incidente) |
| 2 km | 0,04 | passaria |
| 5 km | 0,19 | passaria |

A soma da janela continuou **R$ 57,41** em todos os casos — o erro é de distribuição
de centavos, não de total.

## 6. Causa raiz

O rateio fica em `src/lib/fuel-allocation.ts` (`allocateFuel`):

1. Seleciona as corridas do intervalo do abastecimento (`ride_at >= fueled_at` e
   `< próximo abastecimento`).
2. Distribui o custo proporcionalmente ao km (ou igualitário sem km), arredondando
   cada parcela a 2 casas.
3. Para garantir que a soma feche com o total, atribui a **sobra** à "última" corrida
   do array de candidatos: `cost = round(total_cost - costUsed, 2)`.

Dois fatores combinaram:

- **Ordenação:** o front carrega corridas com `order('ride_at', { ascending: false })`
  (mais nova → mais antiga) e o formulário monta a prévia como `[...rides, pseudo]`.
  Assim, o candidato "último" (que recebe a sobra) acaba sendo a **corrida nova**.
- **Janela esgotada:** o abastecimento de R$ 57,41 já estava 100% distribuído. Ao
  entrar mais uma corrida, as parcelas arredondadas das anteriores somaram R$ 57,42 e
  a sobra ficou `57,41 - 57,42 = -0,01`.

O banco agiu corretamente ao recusar o valor negativo.

## 7. Correção imediata (contorno)

Para o motorista voltar a registrar corridas **agora**:

1. **Recomendado:** registrar o **abastecimento real** em *Abastecimentos* (data/hora
   do abastecimento). Isso abre uma nova janela de rateio e a corrida passa a salvar.
2. **Se ainda não abasteceu:** lançar um abastecimento temporário de **R$ 0,01** com
   data/hora **anterior** à corrida que falha (encerra a janela antiga). Quando
   abastecer de verdade, excluir esse lançamento de R$ 0,01 e registrar o real (o app
   recalcula).
3. **Não** "forçar" km diferente do real para contornar o erro.

> Nenhuma corrida anterior foi perdida. Apenas a tentativa rejeitada não foi gravada.

## 8. Correção definitiva (código)

Arquivo: `src/lib/fuel-allocation.ts`.

1. **Ordenar candidatos por `ride_at` crescente** antes de ratear, para que a sobra
   caia na corrida cronologicamente mais recente (comportamento determinístico,
   independente da ordem recebida).
2. **Proteger contra negativo por arredondamento:** limitar cada parcela ao valor
   restante (`Math.min(parcela, restante)`), e nunca emitir valor < 0. A última
   parcela recebe exatamente o restante (`>= 0`).
3. (Defesa em profundidade) No formulário, fazer `Math.max(0, round(previewAllocation.cost, 2))`
   antes de enviar.

Critério de aceite:
- Reexecutar a simulação com os dados deste incidente (1 km às 18:15 BRT) e obter
  `fuel_cost >= 0` e soma da janela == `total_cost` do abastecimento.
- Manter o teste existente de soma (`soma das parcelas == custo do abastecimento`).
- `npm run build` sem erros.

## 9. Prevenção

- Teste unitário de rateio cobrindo: janela esgotada + nova corrida pequena (1 km),
  muitas corridas (>= 50) com arredondamento, e ordem de entrada desc/asc.
- Considerar rateio incremental por "tanque aberto" (abastecimento sem próximo)
  com recálculo determinístico, em vez de depender da ordem da lista.
- Exibir aviso na UI quando a janela do último abastecimento estiver totalmente
  rateada ("registre um novo abastecimento").
- Monitorar erros de `check_violation` no cliente (toast já mostra; registrar métrica).

## 10. Referências

- Restrição: `supabase/schema.sql` (`rides_fuel_cost_non_negative`, `fuel_cost >= 0`)
- Rateio: `src/lib/fuel-allocation.ts` (`allocateFuel`)
- Formulário: `src/components/ride-form.tsx` (prévia/envio de `fuel_cost`)
- Reprocessamento: `src/hooks/use-rides.ts` (recalcula e atualiza parcelas)
- Migração de contexto: `supabase/migration-2.1-fuel-route.sql`
