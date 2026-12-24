# Assistente Mesa Android — baseado no OpenUltron

Adaptação do [OpenUltron](https://github.com/codeWithNitish01/OpenUltron) (tag Android 1.0.4 de teste), commit `2b1d5bac5a90285a9955d71aa72005b3fc90e18f`. Mantém autoria, licença Apache-2.0 e NOTICE do projeto original (disponíveis no checkout). O patch separa o aplicativo do Ultron original pelo identificador `com.giovannidev.mesaassistente`.

A interface usa o núcleo visual e as pontes nativas de fala do OpenUltron. A voz vem do mecanismo do Android, solicitado em pt-BR; qualidade depende da voz instalada, e a conversa é por turnos, não full-duplex. Ajustes de hardware, idioma e latência exigem teste no Galaxy S10e.

## Fluxo de uso

1. Configure o endereço HTTPS do Mesa e abra a página para autenticar como administrador autorizado (Cloudflare Access).
2. No app, toque no núcleo, fale ou digite. As sugestões de comando usam regras locais; opcionalmente configure uma chave individual OpenRouter e ative a interpretação por IA gratuita. O Android Keystore guarda apenas a chave de IA; nenhuma credencial do Mesa entra no app.
3. Revise o rascunho e toque em **Abrir no Mesa**. O navegador do celular recebe apenas o rascunho no fragmento da URL, não executa nada automaticamente. Se o login perder o fragmento, autentique e volte ao aplicativo para repetir.
4. No Mesa, toque em consultar e depois confirme alterações. Não há acesso a pagamentos, pedidos, outras telas, nem controle de acessibilidade/Pilot.
5. Alertas de estoque aparecem no Mesa, com rascunho WhatsApp para envio manual. O envio automático não está configurado.

Sem modelo pago de fallback; o usuário deve configurar uma chave sem compras automáticas. O serviço gratuito possui limites e pode mudar. O modelo remoto recebe o pedido textual somente após habilitação; não recebe os dados do banco. O reconhecimento de fala do Android pode recorrer à rede dependendo da configuração do aparelho. Não dite credenciais ou dados de clientes. O app não promete confirmar uma ação que ainda não ocorreu no navegador.

## Compilação

A partir deste diretório, aplique o patch a um checkout limpo e pinado do projeto original:
```bash
git clone https://github.com/codeWithNitish01/OpenUltron.git openultron
git -C openultron checkout 2b1d5bac5a90285a9955d71aa72005b3fc90e18f
git -C openultron apply /caminho/mesa-android.patch
cd openultron/frontend
npm ci
npm run build:tauri
npm test -- src/lib/mesaBridge.test.ts
cd ../android
../frontend/node_modules/.bin/tauri android build --apk --debug --target aarch64
```
Requer Node 24, JDK, Rust com target aarch64-linux-android, Android SDK platform indicada no Gradle (37) e NDK 27. O APK assinado apenas para teste estará nos outputs do Gradle se a compilação concluir. Não desative Play Protect nem instale se o artefato não corresponder à compilação validada. O teste no S10e e em staging acontece antes de qualquer uso com dados reais.
