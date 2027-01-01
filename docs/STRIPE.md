# Pagamentos com o Stripe (no ar, com a venda fechada)

O jogador paga na página do Stripe e o Stripe avisa a função `kv-stripe`, que libera a compra no banco. O jogo nunca vê cartão nem CPF, e a chave secreta da conta do Stripe não é usada em lugar nenhum.

**Este repositório é público. Nenhuma chave (`sk_`, `rk_`, `whsec_`) entra aqui.** Elas ficam só no painel do Stripe e nos segredos do Supabase.

| Item | Primeira cobrança | Depois | Entrega |
|---|---|---|---|
| `apoio` | R$ 15,00 | R$ 15,00 por mês | apoiador enquanto a assinatura estiver paga |
| `passe` | R$ 10,00 | nada | trilha paga até o fim da temporada |
| `pacote` | R$ 11,90 | R$ 11,90 por mês | os dois; os meses seguintes renovam só o apoio |
| `apoio_pix` | R$ 15,00 | nada | 1 mês de apoio |
| `pacote_pix` | R$ 11,90 | nada | 1 mês de apoio e a trilha paga |
| `mes_pix` | R$ 11,90 | nada | mais 1 mês, para quem veio do pacote e não deixou o apoio acabar |

`apoio` e `pacote` são assinaturas, só no cartão. O Stripe não oferece Pix recorrente para contas do Brasil, então no Pix a pessoa paga um mês por vez (itens com `_pix`) e o jogo avisa quando faltam até 3 dias. O passe avulso aceita os dois.

**Preço de lançamento:** desde 01/01/2027 (migração 0124) o pacote começa em R$ 11,90, e não em R$ 19,90, e a tela mostra "R$ 11,90 para os primeiros apoiadores". A frase aparece sozinha enquanto a primeira cobrança é igual à mensalidade e menor que o apoio avulso. Para acabar com o lançamento: criar outro preço e outro link no Stripe, trocar `link` e `centavos` em `kv_loja` e desativar o link antigo. Quem já assina continua em R$ 11,90.

## No painel do Stripe
O ambiente de teste (ainda com o pacote a R$ 19,90) e a conta real já têm produtos, preços, os seis links e a página de cancelamento. Na conta real o webhook também está pronto, com o segredo no Supabase. O que foi montado:

1. **Conta:** pessoa física com CPF ou empresa com CNPJ, conta corrente no mesmo documento. Descreva o negócio como ele é.
2. **Formas de pagamento:** cartão e Pix. Na conta real os dois estão ativos desde 01/01/2027. Se o Pix sair do ar, deixe os três itens com `_pix` com a venda fechada, e a tela mostra só o cartão.
3. **Produtos e preços**, em reais: apoiador 15,00 por mês; trilha paga 10,00 avulsa; pacote 11,90 por mês; 1 mês de apoio 15,00 avulso; 1 mês de apoio pelo preço do pacote 11,90 avulso; pacote por 1 mês 11,90 avulso.
4. **Seis links de pagamento**, sem quantidade ajustável e sem cupom. Cada um leva o metadado `jogo` com o nome do item:
   - `apoio`: 15,00 por mês. Volta para `https://kagevillage.com/apoie/`.
   - `passe`: 10,00 avulso. Volta para `https://kagevillage.com/passe/`.
   - `pacote`: 11,90 por mês. Volta para `https://kagevillage.com/apoie/`.
   - `apoio_pix`: 15,00 avulso. `mes_pix`: 11,90 avulso. `pacote_pix`: 11,90 avulso. Os três aceitam **só Pix** e voltam para `https://kagevillage.com/apoie/`.
5. **Portal do cliente** com link de entrada: cancelar no fim do período, trocar o cartão e ver faturas. Sem troca de plano.
6. **Webhook** (Workbench, aba Webhooks, criar destino de eventos):
   - Origem: a sua conta. Formato: **Snapshot** (o "Thin" não funciona aqui).
   - Endereço: `https://wnfolecgtgafkjbhhelf.supabase.co/functions/v1/kv-stripe`
   - Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `invoice_payment.paid`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`, `charge.dispute.created`. O da conta real tem também `product.updated`, que o servidor ignora: serve para testar a assinatura sem compra (mudar um metadado de um produto e ver resposta 200).

## No painel do Supabase
Edge Functions, Secrets: guardar o segredo de assinatura do webhook (`whsec_...`) com o nome `STRIPE_WEBHOOK_SECRET_TESTE` (ambiente de teste) ou `STRIPE_WEBHOOK_SECRET` (real). Apague o de teste quando a venda abrir: com ele guardado, um pagamento de teste também libera a compra.

## Para abrir a venda
1. Feito em 01/01/2027: migrações 0119, 0120 e 0121 aplicadas, com os preços preenchidos e a venda fechada.
2. Feito em 01/01/2027: função `kv-stripe` publicada com a verificação de JWT **desligada** (quem confere é a assinatura do Stripe).
3. Feito em 01/01/2027: links reais em `kv_loja`, webhook com os eventos da lista acima e venda aberta. Os passos abaixo valem para um ambiente novo ou para trocar os links. Pôr os links por SQL, com a venda ainda fechada. Só quem está em `kv_staff` vê os botões:
   `update kv_loja set link = '<link>' where item = 'apoio';` (e `'passe'`, `'pacote'`, `'apoio_pix'`, `'mes_pix'`, `'pacote_pix'`, `'portal'`)
4. Testar com o cartão `4242 4242 4242 4242`, conferir a entrega, cancelar pelo portal e devolver o valor pelo painel.
5. Apagar as compras de teste (`delete from kv_pagos where not real; delete from kv_assinas where not real;`), trocar pelos links reais, apagar o segredo de teste e abrir: `update kv_loja set venda = true where item <> 'portal';` (sem Pix na conta: `where item in ('apoio', 'passe', 'pacote')`)

O preço do link e o de `kv_loja` têm de ser iguais (`centavos` é a primeira cobrança, `renova` a dos meses seguintes): valor menor vai para revisão e nada é entregue. Para parar de vender: `update kv_loja set venda = false;` (as assinaturas que já existem continuam até cada um cancelar).

## Regras
- Aviso repetido entrega uma vez só. Pix só entrega depois de pago.
- No Pix, cada pagamento vale 1 mês, que soma aos dias que a pessoa já tem. O preço de R$ 11,90 só aparece enquanto o apoio está valendo, e um Pix pago até 1 dia depois ainda é aceito. Com assinatura ativa, os botões de Pix somem; quem cancelou pode seguir no Pix.
- Uma vez por dia, `kv_apoio_avisa` avisa na vila quem não tem assinatura e está a até 3 dias do fim do apoio, uma vez por prazo.
- Na assinatura, cada mês pago vale o mês mais 2 dias de folga na primeira compra, para o apoio não piscar enquanto o Stripe cobra a renovação.
- Quem cancela segue apoiador até o fim do mês pago. Cartão recusado avisa na vila e em `/apoie/`; o Stripe tenta de novo sozinho.
- Uma assinatura por conta. O pacote só aparece para quem não tem assinatura nem a trilha paga da temporada.
- Devolução total ou contestação desfaz aquele pagamento: tira os dias dele e, no passe e no pacote, fecha a trilha paga. O que já foi resgatado no passe fica. Devolução parcial não muda nada. **Devolver não cancela a assinatura: cancele também no painel.**
- O que não bate (sem conta, valor errado, compra repetida) fica em "Pagamentos para revisar", em `/apoie/`, só para a administração. Se for assinatura, devolva e cancele.
- O banco guarda os números do Stripe, a conta do jogo, o valor e a situação. Não guarda nome, e-mail, CPF nem cartão.
- `node scripts/stripe/testa.mjs` confere a assinatura e a leitura dos avisos.
