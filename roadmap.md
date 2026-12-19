# Gestão profissional de pedidos
- [ ] Reunir os pedidos de todos os clientes em Meus pedidos da conta administradora, com itens, cores, tamanhos e quantidades.
- [ ] Adicionar aprovação e acompanhamento de pedidos pagos: em separação, enviado, em rota e pronto para retirada; edição de status e observações.
- [ ] Permitir cancelamento administrativo com confirmação, manter aprovação/recusa de solicitações e devolução única de estoque.
- [ ] Conferir segurança, testes e apresentação em computador e celular.
- [ ] Confirmar o escopo adicional de Editar pedido com a proprietária.

# Entregas desta atualização

## Instagram e publicação
- [x] Orientar a publicação das alterações feitas com Claude pelo editor: Publicar → Publicar alterações.
- [ ] Adicionar acesso ao Instagram e compra pelo Direct com o link do produto.
- [ ] Conectar a conta do Instagram para publicações — aguarda autorização da proprietária.

## Cancelamento de pedidos
- [x] Permitir que o cliente solicite cancelamento sem cancelar diretamente, com aviso por e-mail à loja e bloqueio de novo pagamento durante a análise. Fluxo e envio de e-mail verificados com pedido temporário.
- [x] Listar todos os pedidos no acesso administrativo, com aprovação ou recusa da solicitação e devolução única do estoque ao cancelar. Aprovação elevou o estoque de teste de 5 para 7; recusa preservou o estoque e o pagamento.
- [x] Mostrar o andamento do cancelamento ao cliente e deixar claro que pagamento aprovado exige estorno separado no Mercado Pago. Desktop e celular verificados; 23 testes passaram.

## Meus pedidos
- [x] Criar área autenticada “Meus pedidos” com todos os pedidos do cliente, inclusive aguardando pagamento, status, total e acesso direto ao pagamento/acompanhamento. Abertura pela conta e pelo pedido verificada com pedidos reais em computador e celular, sem criar pedidos ou cobranças.

## Retirada
- [x] Oferecer retirada sem frete na Avenida Amador Bueno da Veiga, 1127, salvar no pedido e no aviso da loja e conferir total e pagamento. Alternância no checkout verificada em computador e celular; 11 testes passaram. Não foi criado pedido nem cobrança nesta verificação.

## Mercado Pago
- [ ] Liberar credenciais de produção no painel Mercado Pago — aguarda conferir o produto integrado na aplicação, pois a captura solicita Order ID e a loja usa Checkout Pro; pagamento MK-P3JSBB confirmado aprovado na API. Depois reconectar com a conta real e publicar.
- [ ] Integrar Checkout Pro ao pedido existente, com valores conferidos no servidor, retorno e notificação de pagamento.
- [ ] Testar o fluxo com a credencial de teste, sem movimentar dinheiro real; ativar vendas reais somente após conectar a credencial de produção.

## Preços do último portfólio
- [x] Aplicar à loja os 131 valores exatos do Marks_Imports_Portfolio_82.pdf, preservando 22 itens sob consulta, fotos, estoque e edição existente; todos os valores recebidos pela loja conferidos com o PDF, parcelas e carrinho com uma e duas unidades verificados.

## Natal e fotos do fornecedor
- [x] Deixar a logo no clima de Natal: versão com gorro, neve e azevinho criada como arquivo estático em public/, aplicada ao topo, ao rodapé e ao ícone da aba; logo original preservada e verificação visual em 1280 e 390 pixels sem transbordamento.
- [x] Ajustar a promoção para 2 relógios iguais ou diferentes com 2 pulseiras de silicone compatíveis; vitrine móvel e carrinho verificados, cinco testes aprovados.
- [x] Atualizar o flyer com o texto aprovado e GS10 Mini/GS11 Mini da loja; imagem revisada em tamanho completo e reduzido, legenda curta preparada para publicação.
- [x] Preparar visual de Natal, preservando preços, compras e edição do carrossel; verificado em 1280, 770 e 390 pixels, sem transbordamento ou erros.
- [x] Reunir todas as 2.154 fotos públicas do fornecedor, incluindo imagens exclusivas das variações; vincular as galerias dos 117 produtos correspondentes da loja, preservar fotos anteriores e opções existentes, e verificar troca por cor. Nove testes aprovados e nenhum arquivo ausente.
- [x] Incluir os 18 novos produtos do fornecedor com fotos, cores e tamanhos, todos com preço sob consulta até a proprietária informar os valores.

- [x] Corrigir a ausência do sitemap encontrada na revisão SEO aprovada, incluindo apenas páginas públicas e produtos visíveis. XML validado com 138 URLs, 135 produtos, nenhuma página privada e três testes aprovados.

- [x] Adicionar carrossel de imagens clicáveis na página inicial com envio, troca, exclusão, ordem e seleção de produto editáveis no painel admin; preservar produtos e preços. Envio, substituição, exclusão e abertura do produto verificados com a conta administradora; celular sem transbordamento e sem erros de página.

- [x] Abrir cada produto em página própria, com seleção de opções, estoque e compra.
- [x] Incorporar fotos verificadas da pasta compartilhada aos relógios correspondentes, mantendo foto da distribuidora nos demais.
- [x] Corrigir aviso de envio de e-mail: não confirmar notificação que falhou; configurar envio quando o domínio estiver pronto.
- [x] Validar a finalização de pedidos de teste autorizados; números MK-E22NSQ e MK-77XU4A salvos com e-mail aceito, confirmação verificada em desktop e celular.
- [ ] Validar Google no domínio externo — bloqueado até cadastrar Client ID e Client Secret próprios do Google nas configurações de autenticação da Lovable Cloud.

- [x] Verificar o domínio e a conexão Resend mostrados nas capturas; ativar aviso de pedido usando a conexão segura.

- [x] Confirmar o vínculo seguro do Resend; o envio de teste foi aceito sem precisar copiar a chave abreviada da captura.
- [x] Ampliar as galerias com fotos correspondentes do Drive e trocar a imagem ao selecionar uma cor com foto identificada.

- [x] Explicar que a chave abreviada não pode ser recuperada pela captura e que a conexão atual já envia.

- [ ] Identificar com segurança qual chave está ligada à conexão antes de excluir qualquer chave do Resend — não apagar a chave antiga apenas pelo contador de usos da captura.

## Loja mobile e autonomia
- [x] Preservar a edição existente e os preços sob consulta; mostrar “Sem estoque” para estoque zerado, sem alterar preços ou quantidades. Verificado na vitrine e na página do produto com estoque simulado.
- [x] Preservar catálogo existente e permitir ao admin editar preços, informações, visibilidade e fotos, com segurança.
- [ ] Deixar no acesso da proprietária controles visíveis para adicionar, editar e excluir itens, fotos, vídeos e valores.
- [ ] Concluir os campos obrigatórios do modelo Shopee — versão revisada com 133 produtos e 378 opções, quatro preços informados aplicados, 0160/0235 excluídos só da planilha e peso/caixa reais para 126 produtos; aguarda peso/caixa de 0082, 0091, 0092, 0147, 0148, 0271 e MW-93P, lista de estoque por opção e confirmação logística/fiscal.
- [x] Aplicar preços editados no carrinho, frete e pedidos.
- [x] Melhorar navegação e uso da loja no celular sem alterar desktop.
- [ ] Instalação como aplicativo e suporte offline — adiado a pedido do usuário para outro momento.
- [x] Validar vitrine e páginas de produtos no celular e computador; fotos por cor verificadas. Pedidos reais e edição autenticada do admin ainda exigem validação com a conta proprietária.

## Repetir e excluir pedidos
- [x] Adicionar repetição pelo carrinho com atualização dos preços e conferência de estoque; excluir do histórico apenas pedidos próprios sem pagamento confirmado, preservando registros de pagamento. Repetição e confirmação verificadas no computador e celular; exclusão completa testada com pedido temporário e removido após o teste. 16 testes passaram.

## Segurança do carrossel
- [x] Restringir leitura pública ao carrossel principal, preservando leitura e edição administrativas. Leitura anônima das três imagens verificada; políticas conferidas e alerta selecionado resolvido na nova verificação básica.

## Vitrine e busca atual
- [x] Substituir banner natalino pelo carrossel com cinco fotos editáveis, preservar imagens salvas e ocultá-lo nas pesquisas. Cinco fotos e navegação verificadas na loja.
- [x] Adicionar busca por semelhantes e ordenação por preço/nome; busca, preços em ordem global, restauração após recarregar e celular sem transbordamento verificados; oito testes passaram.
