# Pixel Perfect

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://snap-and-show-527.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f20210aa-bc2c-4ea8-b181-b3423aef3cab).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Mercado Pago em ambiente de teste

O checkout usa o gateway Mercado Pago no servidor. No Lovable, abra **More →
Connectors**, confirme que a conexão de teste **Marks Imports SP Mercado Pago**
está vinculada a este projeto e mantenha o token de acesso dentro dessa conexão.
O app não precisa de uma variável `MERCADOPAGO_ACCESS_TOKEN`.

O código do servidor chama o gateway com `LOVABLE_API_KEY` e
`MERCADOPAGO_CONNECTION_KEY`. Esses são os nomes de configuração do gateway em
runtime; `MERCADOPAGO_CONNECTION_KEY` não é o Access Token do painel Mercado Pago.
Em execuções fora do Lovable, configure os valores fornecidos para a conexão como
segredos server-side (por exemplo em `.env.local`, ignorado pelo Git). Nunca use
prefixo `VITE_`, exponha-os no navegador ou os envie em mensagens/commits. Sem as
variáveis de runtime e a conexão vinculada, o app continua compilando, mas não abre
um checkout real.

Depois de criar o pedido, use **Pagar com Mercado Pago** na página de confirmação.
O pagamento só fica disponível quando o frete do pedido estiver definido. A conexão
de produção deve ser configurada separadamente no Lovable com credenciais próprias;
não altere a conexão de teste durante essa validação.

