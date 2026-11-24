# Palco — design das páginas de compra

- Apliquei o cabeçalho compacto, o rodapé de compra, os cartões e a tipografia do handoff a /palco/assinar e /palco/vs.
- Usei o seletor e o cartão de Ativar como referências para os planos e /palco/assinar/obrigado, pois as três rotas não têm telas próprias no pacote.
- Preservei a retirada do ticket da URL, a consulta de preços e o checkout no Worker do Palco. Preços de reserva: R$ 19,90/mês, R$ 119,90/ano e R$ 89,90 vitalício.
- O Git mostrou arquivos preparados e apenas hooks de exemplo. A causa da ausência do commit anterior não está registrada no estado atual.
- Os 4 testes do Palco passaram sem isolamento. A suíte completa encontrou spawn EPERM e, sem isolamento, dependências ausentes.
- Lint e build ficaram bloqueados: o atalho de node_modules está sem destino e faltam ESLint e Next.
- Falta conferir o visual no navegador e validar a integração com o programa e o Mercado Pago em ambiente de teste.
- Paulo autoriza publicação e confirma a integração e a proteção dos logs. A linha do histórico ficou pendente porque o Drive está fora da área de escrita.
