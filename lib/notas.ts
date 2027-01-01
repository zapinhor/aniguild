// Notas da versão. A partir da 1.0, toda atualização publicada ganha uma nota aqui, a mais nova em cima.
export type Nota = { v: string; em: string; titulo: string; resumo: string; partes: { t: string; icon: string; l: string[]; site?: string }[] };   // site: a parte só aparece quando o jogo abre por esse endereço
export const NOTAS: Nota[] = [
  { v: "1.5.4", em: "2027-01-01T05:30:00Z", titulo: "O povo cresce mais devagar", resumo: "Nascem menos bebês por dia, e os viajantes chegam à vila a cada 2 horas.", partes: [
    { t: "Nascimentos", icon: "baby", l: [
      "A chance de gravidez de cada casal caiu de 85% para 40% por dia. Em média, um casal tem um filho a cada 2 dias, e não mais a cada 19 horas.",
      "O limite de 4 filhos por casal e as 6 horas de gestação continuam iguais. Quem já está grávida não é afetada."] },
    { t: "Viajantes", icon: "traveler", l: [
      "As levas de 2 a 5 viajantes agora chegam a cada 2 horas, em toda vila e em qualquer dia. Antes eram 30 minutos no primeiro dia, e o intervalo crescia até 3 horas."] }] },
  { v: "1.5.3", em: "2027-01-01T04:48:00Z", titulo: "Personalização grátis no Perfil", resumo: "São 39 itens que todo jogador já pode usar, sem passe nem apoio. E o cartão de visitas agora também é montado no Perfil.", partes: [
    { t: "De graça para todos", icon: "lendario", l: [
      "Cor do nome da vila: 8 cores, que aparecem no ranking, no mapa, na visita à vila e no seu perfil.",
      "Foto de perfil: 6 bordas, 4 auras de chakra e 3 efeitos.",
      "Também entraram 6 fundos, 8 títulos e 4 molduras para a logo da vila.",
      "Tudo fica em Perfil, na área Personalizar, com a etiqueta De graça."] },
    { t: "Cartão de visitas", icon: "scroll", l: [
      "Em Personalizar, a aba Cartão de visitas tem capa, foto, títulos, ninja e ranking em destaque e as informações, com a prévia junto.",
      "Qualquer jogador pode montar e ver como fica. Salvar e mostrar aos outros continua sendo de quem apoia."] }] },
  { v: "1.5.2", em: "2027-01-01T04:25:00Z", titulo: "A venda do passe e do apoio abriu", resumo: "Agora dá para abrir a trilha paga do passe e apoiar o jogo com cartão ou Pix, sem precisar de código.", partes: [
    { t: "Preços", icon: "ryo", l: [
      "Trilha paga do passe: R$ 10,00 uma vez, e vale até o fim da Temporada 1.",
      "Apoio ao jogo: R$ 15,00 por mês. No cartão renova sozinho até você cancelar. No Pix você paga um mês por vez.",
      "Os dois juntos: R$ 11,90 por mês para os primeiros apoiadores, com a trilha paga desta temporada já incluída."] },
    { t: "Pagamento e entrega", icon: "lendario", l: [
      "O pagamento é feito na página do Stripe. O KageVillage não recebe nem guarda os dados do seu cartão.",
      "A entrega é automática e aparece nos eventos da vila assim que o Stripe confirma. Para cancelar a assinatura, use o botão em Apoie aqui."] }] },
  { v: "1.5.1", em: "2027-01-01T04:05:00Z", titulo: "Personalizar direto no Perfil", resumo: "Os cosméticos de ranking, do passe e do apoio agora ficam juntos no Perfil, e os olhos especiais funcionam em mais formatos.", partes: [
    { t: "Perfil", icon: "lendario", l: [
      "Nome da vila, foto, fundo, título, logo, Kage e cena: tudo o que você pode usar está em Personalizar, com a origem de cada item.",
      "O que ainda não é seu também aparece ali. Toque para experimentar: só você vê a prévia."] },
    { t: "Olhos do Kage", icon: "olho", l: [
      "Os olhos do passe e do apoio não apareciam para quem usa o formato Raposa, Cansado ou Fechado. Agora a lista aparece sempre.",
      "No Raposa e no Cansado, o olho especial acompanha a pálpebra. No Fechado, escolher um olho abre os olhos do Kage."] }] },
  { v: "1.5.0", em: "2027-01-01T03:30:00Z", titulo: "Passe de batalha e apoio ao jogo", resumo: "A Temporada 1 ganhou um passe com 125 níveis, e agora dá para apoiar o KageVillage.", partes: [
    { t: "Passe de batalha", icon: "passe", l: [
      "O passe vale até o fim da Temporada 1. Você sobe de nível recebendo as metas do dia e completando os 7 desafios da semana.",
      "A trilha gratuita dá recompensa a cada 3 níveis. A trilha paga dá em todos, e quem abre no meio da temporada leva também o que já passou.",
      "Tem ryō, pergaminhos, recursos, relíquias, cosméticos do Kage e da vila e 127 skins de personagens do anime. Skin não muda a força.",
      "No nível 125 está uma metade de Kurama, que dá força a um ninja seu. Ela é dividida por igual entre todos que chegarem lá."] },
    { t: "Apoie aqui", icon: "lendario", l: [
      "Quem apoia leva 20% menos tempo em missões, expedições, obras, treinos e viagens, e os ninjas descansam na metade do tempo.",
      "Exames, raids, invasões, leilões e a Grande Guerra têm hora marcada e não mudam para ninguém.",
      "O apoio também libera o selo ao lado do nome da vila, o cartão de visitas, os 28 olhos do Kage e 50 cosméticos próprios. Dá para experimentar todos antes."] },
    { t: "Como abrir", icon: "codigo", l: [
      "A venda da trilha paga e do apoio ainda não começou. Por enquanto, os dois só abrem com um código."] },
    { t: "Para todos", icon: "camera", l: [
      "Cada vila pode ter até 5 moradores com foto escolhida, ou 10 se for apoiadora. Quem já passou disso não perde nenhuma foto."] }] },
  { v: "1.4.1", em: "2026-12-29T09:48:00Z", titulo: "Voltar mais rápido de uma queda", resumo: "Se o servidor não responder, o jogo não fica mais parado esperando.", partes: [
    { t: "Conexão", icon: "clock", l: [
      "Quando um pedido se perde no caminho até o servidor, o jogo desiste dele em 20 segundos e tenta de novo.",
      "A tela de espera ganhou o botão Tentar agora e volta sozinha quando a sua internet retorna."] }] },
  { v: "1.4.0", em: "2026-12-29T06:07:00Z", titulo: "A história de cada clã", resumo: "Toque no nome de qualquer clã para conhecer a origem dele.", partes: [
    { t: "Clãs", icon: "lendario", l: [
      "O nome do clã agora abre a ficha dele em qualquer tela: moradores, notícias, rankings, negócios, casamentos, exames e avisos.",
      "A ficha conta de onde o clã vem no anime, mostra um personagem conhecido e diz o que ele tem de diferente. São 83 clãs.",
      "Nos clãs criados por mutação, a ficha mostra a mistura e a primeira pessoa. Toque num dos clãs de origem para ver a história dele."] }] },
  { v: "1.3.9", em: "2026-12-28T18:39:00Z", titulo: "Força nas missões", resumo: "Quanto mais forte a equipe, maior a chance, até o sucesso certo.", partes: [
    { t: "Missões", icon: "missoes", l: [
      "Saiu o limite de 85%. Com o poder igual à dificuldade a chance continua em 75%; com 1,5 vez a dificuldade vai a 94%, e com 2,5 vezes o sucesso é certo.",
      "Quando uma missão falha, o risco de ferimento e de morte depende do poder de cada ninja. Os mais fortes quase não se machucam.",
      "O bônus da obra do país agora soma 5% na chance.",
      "O relatório da missão mostra quantas vezes a equipe era mais forte que a dificuldade."] }] },
  { v: "1.3.8", em: "2026-12-28T03:05:00Z", titulo: "Missões sem idade mínima", resumo: "Ninjas de qualquer idade podem ir em missões de todos os ranks.", partes: [
    { t: "Missões", icon: "missoes", l: [
      "Saiu a regra que deixava menores de 16 anos só nas missões rank D e C.",
      "As exigências de patente e de líder continuam as mesmas, e o risco de morte nas missões rank B, A e S também."] }] },
  { v: "1.3.7", em: "2026-12-28T02:11:00Z", titulo: "Sem mortes entre ninjas da mesma vila", resumo: "No Exame Chunin, companheiros de vila não se matam mais.", partes: [
    { t: "Exame Chunin", icon: "scroll", l: [
      "Quando dois ninjas da mesma vila se enfrentam, o perdedor pode sair ferido, mas não morre. Vale para a Floresta da Morte, as preliminares e a final.",
      "Contra ninjas de outras vilas, nada mudou: o risco de morte continua.",
      "A regra já valeu para a final do exame de 27/12."] }] },
  { v: "1.3.6", em: "2026-12-28T01:50:00Z", titulo: "Matrícula em lote na Academia", resumo: "Veja todas as crianças que já podem entrar e matricule várias de uma vez.", partes: [
    { t: "Academia", icon: "academia", l: [
      "A Academia mostra as crianças de 12 a 15 anos que já podem ser matriculadas, da mais forte para a mais fraca.",
      "Dá para matricular todas, só as 5, 10 ou 15 mais fortes, ou um clã inteiro.",
      "O painel também avisa quantas ainda não têm 12 anos e quando a próxima pode entrar."] }] },
  { v: "1.3.5", em: "2026-12-27T23:20:00Z", titulo: "Prova Jounin externa com 10 aprovados", resumo: "Os 10 primeiros passam sempre, mesmo quando entra pouca gente.", partes: [
    { t: "Prova Jounin externa", icon: "sword", l: [
      "Saiu o limite de metade dos participantes: agora os 10 primeiros sempre viram jounin.",
      "A prova de 27/12 foi corrigida: do 7º ao 10º lugar também viraram jounin, com os mesmos ganhos dos outros aprovados."] }] },
  { v: "1.3.4", em: "2026-12-26T17:01:00Z", titulo: "Reserva natural de cara nova", resumo: "Cenas do anime em cada país e tudo mais fácil de ler.", partes: [
    { t: "Reserva natural", icon: "reserva", l: [
      "Cada país tem a sua paisagem do anime, na estação, nos lotes para alugar e na sua reserva.",
      "A estação mostra quanto já juntou, quanto rende por hora e em quanto tempo enche.",
      "Os trabalhadores aparecem com rosto e rendimento. Toque em uma vaga livre para mandar mais gente.",
      "Ao enviar a carga, a chance de chegar inteira muda na hora conforme os guardas que você escolhe."] }] },
  { v: "1.3.3", em: "2026-12-26T16:41:00Z", titulo: "Clãs e países sorteados na Temporada 1", resumo: "Vale a partir do recomeço de 1º de janeiro. Na Temporada 0 nada muda.", partes: [
    { t: "Sorteio da temporada", icon: "mapa", l: [
      "Os clãs do anime são sorteados entre os 5 países. Cada país recebe o mesmo número de clãs lendários, raros, incomuns e comuns.",
      "Os clãs que sobram na divisão por 5 são nômades: aparecem em todos os países.",
      "O país da sua vila também é sorteado quando você a funda, entre os que têm menos vilas.",
      "Os clãs são sorteados de novo a cada temporada. A divisão vai aparecer em Clãs, na aba Raridade."] }] },
  { v: "1.3.2", em: "2026-12-26T16:31:00Z", titulo: "Raid ao vivo", resumo: "Todas as vilas batem no mesmo chefe, ao mesmo tempo.", partes: [
    { t: "Raids", icon: "lendario", l: [
      "O raid agora dura até 2 horas, e todas as vilas lutam juntas, ao vivo. A sala de espera abre 1 hora antes.",
      "Seu time bate sozinho. Quando você toca em um jutsu, o ninja solta um golpe a mais, e cada jutsu tem seu tempo de recarga.",
      "Cada ninja leva até 4 jutsus, e você escolhe quais. O elemento que o chefe teme bate mais forte.",
      "O ranking mostra a % de dano de cada vila. Toque em uma vila para ver o dano de cada ninja.",
      "Não vai estar no jogo na hora? Na aba Raids, deixe seu time entrar sozinho."] }] },
  { v: "1.3.1", em: "2026-12-26T15:53:00Z", titulo: "Mesma mistura, mesmo clã", resumo: "Repetir uma mutação que já existe dá o clã que já existe.", partes: [
    { t: "Clãs por mutação", icon: "conselho", l: [
      "A primeira mutação entre dois clãs cria um clã novo. Depois disso, a mesma mistura dá sempre esse clã, com a mesma kekkei genkai, em qualquer vila.",
      "Os clãs repetidos que ainda não tinham nome viraram o clã original. A vila de quem mudou recebeu um aviso.",
      "Os clãs repetidos que já tinham sido batizados continuam como estão."] }] },
  { v: "1.3", em: "2026-12-26T15:45:00Z", titulo: "Invasões, terras raras e a Grande Guerra", resumo: "As vilas ganham motivos para lutar, e um inimigo que só cai com todas juntas.", partes: [
    { t: "Invasões com objetivo", icon: "guerra", l: [
      "A guerra entre vilas mudou: agora o grupo sai para buscar algo certo. Pode ser alguém de um clã, um lendário, o jinchuuriki, uma relíquia ou um ninja seu que está preso.",
      "Em silêncio vão de 1 a 4 ninjas, e contam velocidade, carisma e inteligência. Demora mais, é mais seguro e tem mais chance. Chegar lutando é rápido, perigoso e alerta a outra vila.",
      "Antes de sair você vê a chance de cada passo. Nunca é garantido: quem falha pode se ferir, morrer ou ficar preso.",
      "Para se defender, escale ninjas inteligentes e rápidos e dobre a guarda na aba Defesa e vigilância."] },
    { t: "Terras raras", icon: "mapa", l: [
      "São 18 lugares do anime sem dono, cada um com um recurso novo. Vença quem mora lá e monte um posto com trabalhadores, guardas e médicos.",
      "O que é extraído fica no posto até você mandar a carga para casa, com ou sem escolta. Bandidos podem atacar na estrada.",
      "Quem morava lá tenta voltar, e outras vilas também podem tomar a terra.",
      "Os recursos novos servem para a forja e também para a vila: curam feridos, aumentam a produção, ajudam a academia e os exames, alegram o povo. O botão fica em Recursos."] },
    { t: "Forja", icon: "martelo", l: [
      "Escolha a arma, entregue os materiais e diga para quem ela vai. São mais de 30 peças, da kunai de aço à Espada de Totsuka.",
      "Dá para reforçar uma arma até +5 e fundir nela uma relíquia guardada. As lendárias e míticas são únicas no mundo."] },
    { t: "Raids", icon: "lendario", l: [
      "Um chefe por vez desafia o mundo inteiro, da Akatsuki aos vilões de Boruto. São 48 horas para derrubar, e só jounin ou acima pode lutar.",
      "Quanto mais dano a sua vila causar, melhores os prêmios, de comum a mítico: fragmentos, recursos e pergaminhos proibidos. O chefe nunca vira morador.",
      "Um pergaminho proibido ensina o jutsu a poucos ninjas, que você escolhe. Dá para negociar, e outra vila pode tentar roubar."] },
    { t: "A Grande Guerra", icon: "alert", l: [
      "No último fim de semana de cada temporada, a Akatsuki volta com força total e todas as vilas lutam juntas por 3 dias. O aviso chega 7 dias antes.",
      "São 12 turnos de 6 horas. Em cada um você escolhe a frente e o jeito de lutar. Ninjas podem morrer, e quem cai fica no memorial.",
      "Guerras entre vilas alimentam a Árvore Divina. Se ela chegar cheia, o último inimigo deixa de ser Obito e passa a ser Madara dos Seis Caminhos."] }] },
  { v: "1.2", em: "2026-12-24T22:15:00Z", titulo: "O poder do seu clã", resumo: "Quem criou um clã agora monta o poder dele: olho, corpo, jutsu, arma, manto ou transformação.", partes: [
    { t: "Monte o poder", icon: "lendario", l: [
      "Quem fundou um clã por mutação escolhe entre 6 tipos: dōjutsu, poder físico, poder de jutsu, arma do clã, manto gigante e transformação. Vale também para os clãs que já existem.",
      "O desenho do olho ou da marca é seu: monte com peças, camadas e cores, sorteie ou envie uma imagem.",
      "Você dá nome a 2 técnicas e escreve a descrição do poder. O dōjutsu pede a essência do olhar no sangue do clã."] },
    { t: "Benefícios e malefícios", icon: "diplomacia", l: [
      "São 18 benefícios e 12 malefícios. Benefício gasta pontos, malefício devolve, e o saldo não pode ficar negativo.",
      "O manto de chakra, no estilo do Susanoo, aparece gigante nas lutas, em 5 formas, e corta pela metade 4 golpes recebidos."] },
    { t: "Como desperta", icon: "olho", l: [
      "São 9 jeitos de despertar. Quanto mais difícil, mais pontos: nascer com o poder não dá nenhum, despertar ao perder alguém dá 6.",
      "Ao despertar, os traços valem pela metade. Com o que a pessoa vive, ela chega à forma plena e tudo vale inteiro.",
      "Os filhos herdam o poder. A ficha mostra o nível, a barra e o que falta. Quando ele desperta, vem aviso no sino e uma janela na tela."] },
    { t: "Onde montar", icon: "clock", l: [
      "Em Moradores, abra Clãs e linhagens. Na primeira hora você muda tudo à vontade.",
      "Depois disso, tipo, despertar e traços só mudam de 7 em 7 dias, e a mudança faz todos do clã voltarem ao começo."] }] },
  { v: "1.1", em: "2026-12-24T21:00:00Z", titulo: "Selo e portões", resumo: "Dois poderes do anime que qualquer vila pode buscar, sem depender de clã raro.", partes: [
    { t: "Selo Byakugou", icon: "selo", l: [
      "Ninja médico de plantão no hospital, com 105 de controle de chakra, passa a guardar chakra na testa. Controle é a média de inteligência e chakra.",
      "Um genin leva 10 dias para formar o selo. Patente e controle maiores enchem antes.",
      "Cheio, ele dá +15% de HP, +8% de poder, cura em dobro no hospital e o jutsu Cem Curas nas lutas. Quem forma também ganha chakra, inteligência e genes.",
      "Se a pessoa for morrer em missão, expedição, emboscada, guerra, exame ou ataque de besta, o selo se abre e salva a vida. Depois enche de novo no dobro do ritmo."] },
    { t: "Oito Portões", icon: "portao", l: [
      "Quem tem corpo forte abre um portão por vez no Campo de Treino, que tem 2 vagas por nível. Um genin leva 15 dias até o 7º.",
      "Cada portão dá +5% de poder, mais ataque, defesa e velocidade, genes maiores e golpe novo. Em troca, o descanso depois das missões cresce 5%.",
      "O 8º é o Portão da Morte: o poder triplica por 3 horas e depois a pessoa morre. É uma escolha sua, na ficha de quem abriu os 7.",
      "Nos rankings e nos prêmios vale a força de sempre, sem o triplo do 8º portão."] },
    { t: "Onde ver", icon: "academia", l: [
      "A tela nova Selo e portões, dentro de Academia, mostra quem tem, quem está treinando e quem já pode começar.",
      "A ficha de cada ninja mostra a barra, quanto falta e quantos dias leva. Quando o selo se forma ou um portão se abre, vem aviso no sino e uma janela na tela.",
      "Personagens do anime chegam com o que têm no anime: Sakura, Tsunade e Mito com o selo; Guy, Duy, Lee e Kakashi com portões abertos."] }] },
  { v: "1.0", em: "2027-01-01T03:00:00Z", titulo: "Temporada 1", resumo: "O playtest acabou. Todas as vilas recomeçam juntas, com prêmios para quem se destacou e poderes novos para conquistar.", partes: [
    { t: "Começo da Temporada 1", icon: "ranking", l: [
      "À meia-noite de 1º de janeiro, no horário de Brasília, todas as vilas recomeçam do zero.",
      "1 morador genérico vem com você, com toda a força que tinha. Escolha em Moradores; sem escolha, vem o mais forte.",
      "Se ele for de um clã criado por mutação, o clã continua existindo com ele.",
      "Os 3 primeiros de cada ranking da Temporada 0 ganham título e moldura para sempre. O 1º lugar leva também um fundo exclusivo.",
      "O nome, o logo e a cor da sua vila ficam guardados para você.",
      "O país de cada vila e os clãs de cada país passam a ser sorteados."] },
    { t: "Sharingan", icon: "olho", l: [
      "Uchiha não nasce mais com o Sharingan aberto. Ele desperta com o que a pessoa vive: missões, exames, guerras, ferimentos, casamento, filhos e festivais.",
      "O olho evolui de 1 a 3 tomoe, depois Mangekyō, Mangekyō Eterno e Rinnegan. Cada nível aumenta os atributos, os genes e tudo o que a pessoa ganha treinando.",
      "O Mangekyō vem da dor de perder alguém da família ou da equipe. O Eterno pede os olhos de um parente com Mangekyō.",
      "O Rinnegan pede as linhagens Uchiha e Senju no mesmo corpo e chegar à beira da morte.",
      "Quem já tinha o Sharingan começa com 1 tomoe. A ficha mostra o nível, o que falta e a história do olho."] },
    { t: "Treino sannin", icon: "sabio", l: [
      "Quem aprende o Modo Sábio, perfeito ou imperfeito, ganha uma barra própria, separada do treino da patente.",
      "Completa, a forma perfeita luta com a força da patente Sannin e a imperfeita com a de um jounin, mesmo que a pessoa ainda seja genin.",
      "Um genin leva 7 dias na perfeita e 10 dias e meio na imperfeita. Cada patente acima treina mais rápido."] },
    { t: "Inglês e português", icon: "globo", l: [
      "O jogo agora existe em inglês e em português e abre no idioma do seu aparelho.",
      "Para trocar, use o botão com o globo no menu. A escolha fica salva neste aparelho.",
      "Os enigmas dos lendários aceitam a resposta nas duas línguas. O chat e os nomes ficam como cada jogador escreveu."] },
    { t: "Endereço novo: kagevillage.com", icon: "mapa", site: "kagevillage.com", l: [
      "O jogo passa a morar em kagevillage.com. O endereço antigo leva você para lá.",
      "No primeiro acesso, entre de novo com a sua conta. Se você usa os avisos do celular, ligue outra vez no Perfil."] },
    { t: "Notas da versão", icon: "scroll", l: ["Toda atualização do jogo passa a ter uma nota nesta página."] }] },
];
const KEY = "kv-notas";
export const lerNota = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return NOTAS[0].v; } };
export const marcarLida = () => { try { localStorage.setItem(KEY, NOTAS[0].v); } catch { /* sem armazenamento, sem selo */ } };
export const temNota = () => typeof window !== "undefined" && lerNota() !== NOTAS[0].v;
