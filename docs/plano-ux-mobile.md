# Plano de ação — experiência do Mesa no celular

Objetivo: reduzir esforço e erros no atendimento, mantendo os perfis de acesso,
o rascunho e a confirmação de gravação pelo servidor.

As partes serão implementadas e verificadas separadamente. O backend, as
credenciais, o banco e as configurações da hospedagem não fazem parte desta mudança.

| Parte | Entrega | Critério de conclusão | Situação |
| --- | --- | --- | --- |
| 1 | Toque e legibilidade | Controles frequentes com área de 44–48 px, campos legíveis e contraste das observações corrigido. | Implementada; validação visual pendente |
| 2 | Mesas e navegação | Detalhes da mesa abrem imediatamente no celular; navegação respeita o perfil e evita rolagem horizontal no menu principal. | Implementada; validação visual pendente |
| 3 | Pedidos e comunicação | Busca no catálogo, identificação permanente da comanda, revisão acessível, troca de rascunho explícita e erros distinguíveis de sucesso. | Implementada; validação visual pendente |
| 4 | Cozinha | Dois pedidos por página no celular e quatro no monitor, leitura ampliada, somente consulta e chamada geral do garçom. | Implementada; validação visual pendente |
| 5 | Estoque e fechamento | Lista de estoque adequada ao celular e fechamento dividido em etapas, preservando as conferências. | Implementada; validação visual pendente |

## Verificação

- Compilação TypeScript e build em cada entrega.
- Testes existentes de paginação e responsabilidades da cozinha.
- Navegador local com dados fictícios e APIs interceptadas, sem operações no restaurante real.
- Larguras de 320, 360, 390 e 412 px, além do monitor.
- Perfis garçom, cozinha e administrador.
- Pedidos longos, observações, retorno ao rascunho, falha de envio e fechamento com pendências.
- Conferência dos checks do GitHub e do deploy após publicar cada parte.
- Validação posterior com funcionários em aparelhos reais; testes locais não medem a usabilidade no salão.

## Referências da pesquisa

- https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum
- https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns
- https://www.nngroup.com/articles/mobile-ux/
- https://www.nngroup.com/articles/visibility-system-status/

## Registro de execução

Parte 1: build TypeScript/Vite aprovado e 7 cenários existentes da cozinha aprovados.
Controles de quantidade: 48 × 48 px; controles de ícone: 44 × 44 px.
Contraste das observações alterado para texto #684e19 sobre #fff7df.
A seleção de assentos será adaptada na parte 2.

Limitação do ambiente: o executável do navegador não está disponível; o download
foi recusado pela rede e a prévia local também ficou inacessível no navegador remoto.
Não houve aprovação visual de larguras de tela nem teste em aparelho real.
As verificações de navegador listadas acima permanecem pendentes.

Parte 1 publicada: checks de CI e Workers Builds concluídos com sucesso.

Parte 2: painel imediato da mesa no celular, seleção de assentos em linhas grandes,
resumo recolhível e barra do administrador com quatro destinos. Perfis mantidos.
Build aprovado; 4 cenários de navegação e 7 cenários da cozinha aprovados.

Parte 2 publicada: CI e Workers Builds concluídos com sucesso.

Parte 3: catálogo com busca, identidade da comanda sempre visível e revisão
acessível no rodapé móvel. Troca de cliente com rascunho exige confirmação.
Erros de envio permanecem na tela; rejeição explícita permite corrigir os itens.
Envio sem confirmação conserva o mesmo identificador e protege os itens;
a consulta reconhece uma gravação cuja resposta se perdeu. O rascunho é
limpo somente após confirmação, inclusive na retomada de uma sessão.
O resumo usa “aguardando retirada”, coerente com a cozinha sem etapas de preparo.

Verificação adicional: testes funcionais em DOM simulado (jsdom), com APIs
fictícias. Exercitam a implementação React, sem medir dimensões nem renderização
visual. O jsdom foi instalado à parte para os testes, sem alterar dependências
ou configurações do projeto.

Parte 3 verificada: build aprovado; 10 cenários de modelos mobile, 7 da
cozinha e 7 funcionais em DOM simulado aprovados.

Parte 4: números dos pedidos abrem a leitura completa, com todos os itens e
observações. Sem ações de preparo, pronto ou entrega para a cozinha.
Paginação mantida em 2/4. Pedido que sai da fila durante a leitura é identificado,
sem informar entrega automática. Chamado mostra estado de envio e pendência.
Telas baixas podem rolar para preservar o tamanho dos cartões.

Parte 4 verificada: build aprovado; 10 cenários de modelos mobile, 7 da
cozinha e 9 funcionais em DOM simulado aprovados.

Parte 3 publicada: CI e Workers Builds concluídos com sucesso.
Parte 4 publicada: CI e Workers Builds concluídos com sucesso.

Parte 5: estoque em cartões no celular, com saldo, mínimo, ações nomeadas e
custos expansíveis. Tabela preservada no monitor. Entrada e predefinição abrem
conferência; abrir essas telas não movimenta o saldo.

Fechamento em Contas, Caixa e Revisão no celular. Pedidos pendentes,
recebimentos não conferidos, valores inválidos e diferenças sem explicação
bloqueiam o avanço. Os valores e as anotações permanecem ao voltar entre etapas.
A conferência e a confirmação final foram preservadas. No monitor, o formulário
completo continua disponível. Resumos continuam acessíveis em painéis expansíveis.

Validação final local: build TypeScript/Vite aprovado; 13 cenários dos modelos
mobile, 13 funcionais em DOM simulado e 7 de fila/permissões aprovados (33 no total).
Nenhuma operação de teste foi enviada ao restaurante real.

## Conferência pendente em aparelhos reais

1. Em 320/360/390/412 px, conferir ausência de rolagem horizontal da página,
   áreas de toque, texto ampliado e navegação inferior.
2. Garçom: abrir mesa com oito assentos, lançar pedido, voltar do resumo,
   trocar cliente com rascunho e retomar após interrupção.
3. Confirmar que o teclado não cobre observações nem os controles de revisão.
4. Cozinha: ler pedido de oito itens e observações longas; abrir leitura completa,
   navegar páginas e testar a chamada geral, incluindo conexão interrompida.
5. Admin: abrir entradas/predefinições e conferir saldo; percorrer fechamento,
   voltar etapas, explicar diferença e revisar a confirmação final.
6. Conferir também Android e iPhone, celular baixo e monitor. Os testes em DOM
   simulado aprovam comportamento, sem certificar dimensões, teclado ou aparência.
