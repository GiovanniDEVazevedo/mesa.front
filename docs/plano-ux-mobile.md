# Plano de ação — experiência do Mesa no celular

Objetivo: reduzir esforço e erros no atendimento, mantendo os perfis de acesso,
o rascunho e a confirmação de gravação pelo servidor.

As partes serão implementadas e verificadas separadamente. O backend, as
credenciais, o banco e as configurações da hospedagem não fazem parte desta mudança.

| Parte | Entrega | Critério de conclusão | Situação |
| --- | --- | --- | --- |
| 1 | Toque e legibilidade | Controles frequentes com área de 44–48 px, campos legíveis e contraste das observações corrigido. | Implementada; validação visual pendente |
| 2 | Mesas e navegação | Detalhes da mesa abrem imediatamente no celular; navegação respeita o perfil e evita rolagem horizontal no menu principal. | Implementada; validação visual pendente |
| 3 | Pedidos e comunicação | Busca no catálogo, identificação permanente da comanda, revisão acessível, troca de rascunho explícita e erros distinguíveis de sucesso. | Pendente |
| 4 | Cozinha | Dois pedidos por página no celular e quatro no monitor, leitura ampliada, somente consulta e chamada geral do garçom. | Pendente |
| 5 | Estoque e fechamento | Lista de estoque adequada ao celular e fechamento dividido em etapas, preservando as conferências. | Pendente |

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
