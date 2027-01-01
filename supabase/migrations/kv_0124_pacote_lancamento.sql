-- Pacote por R$ 11,90 já na primeira cobrança, para os primeiros apoiadores. Para voltar ao preço cheio: outro preço e outro link no Stripe, e centavos = 1990 aqui.
update kv_loja set centavos = 1190, renova = 1190 where item in ('pacote', 'pacote_pix');
