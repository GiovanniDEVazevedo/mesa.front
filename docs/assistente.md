# Assistente administrativo — primeira versão

Acesse **Mais → Assistente** no celular ou **Assistente** no menu lateral. Para o S10e dedicado, acesse diretamente `/assistente` no domínio do Mesa após a publicação de uma versão validada. No Chrome Android toque em ⋮ → Adicionar à tela inicial (ou Instalar app, se oferecido). O atalho abre a interface exclusiva, mantendo o login e o controle de acesso. Não há cache offline de dados operacionais nem APK nativo. Requer a conta administrativa existente. Não é um chatbot generativo: interpreta um conjunto limitado de comandos em português, sem custo de inferência. É possível ditar pelo teclado Android.

- Consultar: Organizar estoque; O que falta; Cardápio; Itens pausados.
- Alterar: Pausar filé de frango; Ligar filé de frango; Adicionar 5 kg de arroz custo 30; Baixar 2 kg de arroz; Mínimo de arroz para 3 kg; Mover arroz para Mercearia. Os nomes acima são exemplos, use os cadastrados.
- Revisão: cada alteração mostra nome, operação e valores; use Confirmar alteração ou Cancelar. Versão do cadastro é conferida novamente antes do envio. As APIs atuais verificam autorização, origem, quantidade, idempotência e versões. Nada é enviado quando o pedido é ambíguo. Uma resposta sem confirmação exige conferir novamente antes de repetir.
- Alertas: lista de insumos zerados e no/abaixo do mínimo configurado; copiar ou abrir rascunho no WhatsApp. Não usa automação do WhatsApp Web, não envia mensagens automaticamente, não faz compras nem altera pagamentos.
- O banco remoto e a autenticação atual não devem ser alterados durante o teste. Testar com dados fictícios e conta administrativa de staging; garantir acesso negado a garçom/cozinha, alterações visíveis no cardápio e estoque e ausência de duplicação. Não publicar antes dos testes integrados.

## Próxima etapa — alertas automáticos autorizados

Usar [WhatsApp Business Platform Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/) no backend do Mesa, sem depender do S10e ligado. Requer conta empresarial Meta, número remetente aprovado, credenciais guardadas em secrets do Worker, destinatário autorizado, opt-in da pessoa que receberá e eventual aprovação de modelos de mensagens. Confirmar tarifa aplicável e orçamento antes de ativar; envio iniciado pelo sistema pode ser cobrado. Nenhuma credencial no frontend.

Planejar rotina agendada (Worker Cron) que consulta insumos no/abaixo do mínimo, envia um resumo apenas quando houver itens novos em situação crítica, registra estado/entrega e impede duplicações. Reposição normaliza o estado; falhas deixam registro sem reenvio cego. Opção de desativar, horário comercial e limite de frequência. Mensagens somente operacionais, sem dados de clientes. Em staging usar um destinatário de teste autorizado e transporte simulado. Não executar mensagens reais nem configurar cobrança automaticamente.

## Testes locais

`npm run build`, `node tests/assistant-model.mjs`, `node tests/mobile-models.mjs` e `node tests/kitchen-queue.mjs`. O teste de navegador usa Python Playwright e Chromium, com dados fictícios interceptados, não o backend real. Inicie Vite com `npm run dev -- --port 5182` e execute `CHROMIUM_PATH=/caminho/chromium python tests/assistant-browser.py`. Não use dados nem credenciais reais.

## Integração com assistente de voz (projeto separado)

O assistente de voz instalado no Termux (ou cliente Android dedicado) pode abrir `/assistente#mesa-draft=<comando codificado>` no navegador. O Mesa preenche o campo após autenticação de administrador, sem enviar consulta ou alteração automaticamente. O usuário revisa o comando, toca em consultar, e confirma a alteração no Mesa. O fragmento é removido da URL após o consumo; não é transmitido ao servidor HTTP. Não inclua dados pessoais, chaves, credenciais ou senhas no pedido. Se o login limpar o fragmento, abra o assistente novamente após autenticar.
