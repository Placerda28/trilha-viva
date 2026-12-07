# Páginas do Palco

- `/palco/assinar` oferece Mensal (R$ 19,90) e Anual (R$ 119,90), com economia de R$ 118,90 no ano pelos preços de reserva.
- `/palco/vs` oferece 2.000 VS com acesso vitalício por R$ 89,90. As duas páginas buscam os preços no Worker do Palco e abrem o Mercado Pago.
- `/palco/assinar/obrigado` mostra aprovação, recusa ou pendência conforme o retorno recebido.
- O ticket sai da URL na leitura do HTML e fica em memória. As páginas ficam fora do rastreamento e da indexação.
- Quatro testes do Palco passaram. A suíte completa encontrou `spawn EPERM`; sem isolamento, encontrou dependências ausentes.
- Lint e build bloqueados pelo link de `node_modules` sem destino, que deixou ESLint e Next indisponíveis.
- Falta validar no navegador com o programa, o Worker e o Mercado Pago em ambiente de teste.
- Paulo confirma a API, a proteção dos logs e a integração antes de autorizar a publicação. Detalhes em `tasks/todo.md`.
