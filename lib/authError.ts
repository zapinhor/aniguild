// Mensagens de erro do login em português. O Supabase responde em inglês.
export function authError(e: { message: string; code?: string; status?: number }): string {
  const m = e.message, wait = m.match(/after (\d+) seconds?/)?.[1];
  if (wait) return `Espere ${wait} segundos para pedir de novo.`;
  if (e.code === "over_email_send_rate_limit" || /email rate limit/i.test(m)) return "Muitos e-mails foram pedidos agora há pouco. Tente de novo daqui a uma hora.";
  if (e.status === 429) return "Muitas tentativas seguidas. Espere alguns minutos.";
  if (e.code === "email_address_not_authorized" || /not authorized/i.test(m)) return "O jogo não conseguiu enviar para esse e-mail. Fale com quem cuida do jogo.";
  if (/error sending/i.test(m)) return "Não foi possível enviar o e-mail agora. Tente de novo mais tarde.";
  if (e.code === "invalid_credentials" || /invalid login/i.test(m)) return "E-mail ou senha incorretos.";
  if (e.code === "email_not_confirmed") return "Confirme o e-mail pelo link que enviamos antes de entrar.";
  if (e.code === "user_already_exists" || /already registered/i.test(m)) return "Já existe uma conta com esse e-mail.";
  if (e.code === "same_password" || /different from the old/i.test(m)) return "A senha nova precisa ser diferente da antiga.";
  if (e.code === "weak_password" || /password should/i.test(m)) return "Senha fraca. Use pelo menos 6 caracteres, com letras e números.";
  if (e.code === "email_address_invalid" || /validate email|invalid format/i.test(m)) return "Esse e-mail não parece válido.";
  if (e.code === "session_not_found" || /session missing|jwt expired/i.test(m)) return "O link expirou. Peça um novo.";
  if (/failed to fetch|network|load failed/i.test(m)) return "Sem resposta do servidor. Confira sua internet e tente de novo.";
  return m;
}
