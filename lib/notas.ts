// Notas da versão. A partir da 1.0, toda atualização publicada ganha uma nota aqui, a mais nova em cima.
export type Nota = { v: string; em: string; titulo: string; resumo: string; partes: { t: string; icon: string; l: string[]; site?: string }[] };   // site: a parte só aparece quando o jogo abre por esse endereço
export const NOTAS: Nota[] = [
  { v: "1.0", em: "2027-01-01T03:00:00Z", titulo: "Temporada 1", resumo: "O playtest acabou. Todas as vilas recomeçam juntas, com prêmios para quem se destacou e poderes novos para conquistar.", partes: [
    { t: "Começo da Temporada 1", icon: "ranking", l: [
      "À meia-noite de 1º de janeiro, no horário de Brasília, todas as vilas recomeçam do zero.",
      "1 morador genérico vem com você, com toda a força que tinha. Escolha em Moradores; sem escolha, vem o mais forte.",
      "Se ele for de um clã criado por mutação, o clã continua existindo com ele.",
      "Os 3 primeiros de cada ranking da Temporada 0 ganham título e moldura para sempre. O 1º lugar leva também um fundo exclusivo.",
      "O nome, o logo e a cor da sua vila ficam guardados para você."] },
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
