# Relatos do Palco na Gestão

A aba **Palco**, em Atendimento, lista os relatos novos e respondidos. A
Gestão mostra as datas no horário de Brasília. Os links dos anexos valem
cinco minutos e podem ser renovados na ficha do relato.

A tela usa `/api/gestao/palco`, reescrito pelo middleware para
`/api/interno/gestao/palco`. As rotas exigem a sessão da Gestão (`soAdmin`),
e os POSTs conferem a origem. A sessão normal do site vive no D1 e a entrada
do site descarta o token da Supabase. Por isso, a aba pede a senha da conta
da Gestão para obter um token da Supabase, com o mesmo limite de tentativas
da entrada do site. A confirmação vale até uma hora, limitada pela validade
do token. O cookie HttpOnly é vinculado à sessão e ao e-mail da Gestão.

O servidor repassa o token Supabase ao Worker, que também precisa autorizar
o e-mail da conta como administrador. O endereço usa `PALCO_API`, depois
`NEXT_PUBLIC_PALCO_API`, com padrão `https://palco.trilha-viva.workers.dev`.

Ao responder, o servidor lê o relato no Worker, envia o e-mail pelo remetente
e pelo modelo do site e, após a confirmação do envio, grava a resposta no
Worker. Se a gravação falhar, confira a ficha e repita a operação com o mesmo
texto em até 24 horas. O envio usa uma chave de idempotência do Resend por
relato durante essa janela. Relatos sem e-mail ficam disponíveis para
consulta, com o botão de resposta desabilitado.

[Documentação de idempotência do Resend](https://resend.com/docs/dashboard/emails/idempotency-keys)
