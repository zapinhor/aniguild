# Pagamentos com o Stripe (preparado, fora do ar)

O jogador clica em "Apoiar" ou "Abrir a trilha paga", paga na página do Stripe e o Stripe avisa a função `kv-stripe`, que libera a compra no banco. O jogo nunca vê cartão nem CPF, e a chave secreta da conta do Stripe não é usada em lugar nenhum.

**Este repositório é público. Nenhuma chave (`sk_`, `rk_`, `whsec_`) entra aqui.** Elas ficam só no painel do Stripe e nos segredos do Supabase.

## No painel do Stripe
Faça tudo primeiro no ambiente de teste e repita no real.

1. **Conta:** pessoa física com CPF ou empresa com CNPJ, conta corrente no mesmo documento. Descreva o negócio como ele é.
2. **Formas de pagamento:** cartão e Pix.
3. **Dois links de pagamento**, preço único em reais (não assinatura), sem quantidade ajustável e sem cupom:
   - Apoio, 30 dias. Depois de pagar, voltar para `https://kagevillage.com/apoie/`.
   - Trilha paga do passe. Depois de pagar, voltar para `https://kagevillage.com/passe/`.
4. **Webhook** (Workbench, aba Webhooks, criar destino de eventos):
   - Origem: a sua conta. Formato: **Snapshot** (o "Thin" não funciona aqui).
   - Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.created`.
   - Endereço: `https://wnfolecgtgafkjbhhelf.supabase.co/functions/v1/kv-stripe`

## No painel do Supabase
Edge Functions, Secrets: guardar o segredo de assinatura do webhook (`whsec_...`) com o nome `STRIPE_WEBHOOK_SECRET_TESTE` (ambiente de teste) ou `STRIPE_WEBHOOK_SECRET` (real). Apague o de teste quando a venda abrir: com ele guardado, um pagamento de teste também libera a compra.

## Ao publicar
1. Aplicar 0119, 0120 e 0121, nessa ordem.
2. Publicar a função `kv-stripe` com a verificação de JWT **desligada** (quem confere é a assinatura do Stripe).
3. Pôr link e preço por SQL, com a venda ainda fechada. Só quem está em `kv_staff` vê o botão:
   `update kv_loja set link = '<link do Stripe>', centavos = <preço em centavos> where item = 'apoio';` (e `'passe'`)
4. Testar com o cartão de teste `4242 4242 4242 4242`, conferir a entrega e devolver o valor pelo painel para conferir o estorno.
5. Trocar pelos links reais, apagar o segredo de teste e abrir: `update kv_loja set venda = true;`

O preço do link e o de `kv_loja` têm de ser iguais: valor menor vai para revisão e nada é entregue. Para parar de vender: `update kv_loja set venda = false;`

## Regras
- Aviso repetido entrega uma vez só. Pix só entrega depois de pago.
- Devolução total ou contestação desfaz a compra: tira os dias daquele pagamento ou fecha a trilha paga. O que já foi resgatado no passe fica. Devolução parcial não muda nada.
- O que não bate (sem conta, valor errado, passe repetido) fica em "Pagamentos para revisar", em `/apoie/`, só para a administração.
- `kv_pagos` guarda o número do pagamento, a conta do jogo, o valor e a situação. Não guarda nome, e-mail, CPF nem cartão.
- `node scripts/stripe/testa.mjs` confere a assinatura e a leitura dos avisos.
