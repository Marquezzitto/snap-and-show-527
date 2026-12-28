import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { produtos } from "@/data/products";
import { brl } from "@/lib/pricing";
import { precoComPromocao } from "@/lib/promocoes";
import { cotarFrete } from "./frete.server";
import { enviarEmailLoja, esc } from "./email.server";
import { documentoFiscalValido, normalizarDocumentoFiscal } from "./documento-fiscal";

import { RESERVA_CUPOM_HORAS, aplicarDescontoCupom } from "./cupom";
import { resolverCupom } from "./cupom.server";
import { cadastroParaPedidoCompleto, resolverFretePedido, ENDERECO_RETIRADA, ORIENTACAO_RETIRADA } from "./entrega";

const FRETE_GRATIS_MIN = 420;

const tamanhoOpcional = z.preprocess(
  (valor) => (typeof valor === "string" ? valor : ""),
  z.string().max(120),
);

const itensSchema = z
  .array(
    z.object({
      id: z.string().max(60),
      cor: z.string().max(40),
      tam: tamanhoOpcional,
      qtd: z.number().int().min(1).max(50),
    }),
  )
  .min(1)
  .max(60);

async function calcular(itens: z.infer<typeof itensSchema>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: ajustes, error } = await supabaseAdmin.from("product_overrides").select("product_id, nome, preco_vista, visivel").in("product_id", itens.map((i) => i.id));
  if (error) throw new Error("Não foi possível conferir os preços. Tente novamente.");
  const { data: promos, error: erroPromos } = await supabaseAdmin
    .from("promocoes")
    .select("product_id, preco_original, preco_promocional, ends_at")
    .in("product_id", itens.map((i) => i.id));
  if (erroPromos) console.error("[Promoções] não foi possível consultar:", erroPromos.message);
  const promosPorId = new Map((promos ?? []).map((r) => [r.product_id, r]));
  const ajustesPorId = new Map((ajustes ?? []).map((a) => [a.product_id, a]));
  const linhas = itens.flatMap((i) => {
    const p = produtos.find((x) => x.id === i.id);
    const ajuste = ajustesPorId.get(i.id);
    if (ajuste?.visivel === false) throw new Error("Um produto do carrinho não está mais disponível.");
    const normal = ajuste?.preco_vista == null ? p?.precoVista ?? 0 : Number(ajuste.preco_vista);
    const preco = precoComPromocao(normal, promosPorId.get(i.id));
    if (p && preco <= 0) throw new Error(`${p.nome}: preço sob consulta. Fale conosco pelo WhatsApp.`);
    return p
      ? [
          {
            nome: ajuste?.nome ?? p.nome,
            codigo: p.codigo ?? "",
            cor: i.cor,
            tam: i.tam,
            qtd: i.qtd,
            unit: preco,
            total: preco * i.qtd,
          },
        ]
      : [];
  });

  // Promoção "2 por 1": o brinde entra no pedido com valor zero, desde que haja estoque dele.
  const { data: brindes, error: erroBrindes } = await supabaseAdmin
    .from("promocoes_brinde")
    .select("product_id, brinde_product_id, brinde_cor, brinde_extra, ends_at")
    .in("product_id", itens.map((i) => i.id))
    .gt("ends_at", new Date().toISOString());
  if (erroBrindes) console.error("[Brindes] não foi possível consultar:", erroBrindes.message);
  if (brindes && brindes.length > 0) {
    const { data: estoqueBrinde } = await supabaseAdmin.rpc("public_stock");
    const disponivel = new Map((estoqueBrinde ?? []).map((e) => [e.codigo, e.quantidade]));
    for (const i of itens) {
      const b = brindes.find((x) => x.product_id === i.id);
      const presente = b && produtos.find((x) => x.id === b.brinde_product_id);
      if (!b || !presente) continue;
      const ajusteBrinde = ajustesPorId.get(b.brinde_product_id);
      const chave = b.brinde_cor && disponivel.has(`${presente.codigo}:${b.brinde_cor}`) ? `${presente.codigo}:${b.brinde_cor}` : (presente.codigo ?? "");
      const restante = disponivel.get(chave);
      if (restante !== undefined && restante < i.qtd) continue;
      if (restante !== undefined) disponivel.set(chave, restante - i.qtd);
      linhas.push({ nome: `Brinde: ${ajusteBrinde?.nome ?? presente.nome}`, codigo: presente.codigo ?? "", cor: b.brinde_cor, tam: "", qtd: i.qtd, unit: 0, total: 0 });
      if (b.brinde_extra.trim()) {
        linhas.push({ nome: `Brinde: ${b.brinde_extra.trim()}`, codigo: "", cor: "", tam: "", qtd: i.qtd, unit: 0, total: 0 });
      }
    }
  }

  const subtotal = linhas.reduce((s, l) => s + l.total, 0);
  const qtd = linhas.filter((l) => !(l.total === 0 && l.codigo === "")).reduce((s, l) => s + l.qtd, 0);

  const categorias = itens.map((i) => produtos.find((x) => x.id === i.id)?.categoria ?? "");

  return { linhas, subtotal, qtd, categorias };
}

export const validarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ codigo: z.string().max(60), itens: itensSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { linhas, categorias } = await calcular(data.itens);
    const cupom = await resolverCupom(supabaseAdmin, data.codigo, categorias);
    const { desconto } = aplicarDescontoCupom(linhas, cupom.percentual);
    return { codigo: cupom.codigo, percentual: cupom.percentual, desconto, expiraEm: cupom.expiraEm };
  });

export const calcularFrete = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        cep: z.string().regex(/^\d{5}-?\d{3}$/),
        itens: itensSchema,
        cupom: z.string().max(60).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const calculado = await calcular(data.itens);
    let subtotal = calculado.subtotal;

    // O frete grátis considera o valor já com o desconto do cupom.
    if (data.cupom?.trim()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const cupom = await resolverCupom(supabaseAdmin, data.cupom, calculado.categorias);
        subtotal = aplicarDescontoCupom(calculado.linhas, cupom.percentual).linhas.reduce((soma, l) => soma + l.total, 0);
      } catch {
        // cupom inválido não muda o frete; o erro aparece ao aplicar ou finalizar
      }
    }

    if (subtotal >= FRETE_GRATIS_MIN) {
      return {
        gratis: true,
        opcoes: [],
        disponivel: true,
      };
    }

    const opcoes = await cotarFrete(data.cep, calculado.qtd, subtotal);

    return {
      gratis: false,
      opcoes: opcoes ?? [],
      disponivel: opcoes !== null,
    };
  });

function gerarNumero() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));

  return (
    "MK-" +
    Array.from(bytes, (b) => chars[b % chars.length]).join("")
  );
}

export const criarPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        itens: itensSchema,
        freteId: z.string().max(20).nullable(),
        modalidade: z.enum(["entrega", "retirada"]).default("entrega"),
        cupom: z.string().max(60).optional(),
        documentoFiscal: z.string().trim().min(11).max(14).refine(documentoFiscalValido, "Informe um CPF ou CNPJ válido."),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: perfil, error: pe } = await context.supabase
      .from("profiles")
      .select("*")
      .eq("id", context.userId)
      .maybeSingle();

    if (pe || !perfil) {
      throw new Error("Cadastro não encontrado");
    }

    if (!cadastroParaPedidoCompleto(perfil, data.modalidade)) {
      throw new Error(data.modalidade === "retirada" ? "Preencha nome, e-mail e telefone antes de finalizar" : "Complete seu cadastro antes de finalizar");
    }

    const calculado = await calcular(data.itens);
    const qtd = calculado.qtd;
    let linhas = calculado.linhas;

    if (!linhas.length) {
      throw new Error("Carrinho vazio");
    }

    // O estoque pode ser geral ou separado por cor; produto sem registro não é limitado.
    const pedidoPorCodigo = new Map<string, number>();
    const pedidoPorCor = new Map<string, number>();

    for (const l of linhas) {
      if (l.codigo) {
        pedidoPorCodigo.set(
          l.codigo,
          (pedidoPorCodigo.get(l.codigo) ?? 0) + l.qtd,
        );
        if (l.cor) {
          const chave = `${l.codigo}:${l.cor}`;
          pedidoPorCor.set(chave, (pedidoPorCor.get(chave) ?? 0) + l.qtd);
        }
      }
    }

    const chaves = [...new Set([...pedidoPorCodigo.keys(), ...pedidoPorCor.keys()])];
    const { data: est, error: erroEstoque } = chaves.length
      ? await context.supabase.rpc("public_stock").in("codigo", chaves)
      : { data: [], error: null };
    if (erroEstoque) throw new Error("Não foi possível conferir o estoque. Tente novamente.");
    const codigosComCor = new Set((est ?? []).filter((e) => pedidoPorCor.has(e.codigo)).map((e) => e.codigo.split(":")[0]));

    for (const e of est ?? []) {
      const necessario = pedidoPorCor.get(e.codigo) ?? (codigosComCor.has(e.codigo) ? 0 : pedidoPorCodigo.get(e.codigo) ?? 0);
      if (necessario > e.quantidade) {
        const nome =
          linhas.find((l) => e.codigo === l.codigo || e.codigo === `${l.codigo}:${l.cor}`)?.nome ?? e.codigo;

        throw new Error(
          e.quantidade > 0
            ? `${nome}: só temos ${e.quantidade} em estoque`
            : `${nome} está esgotado`,
        );
      }
    }

    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    let cupomCodigo: string | null = null;
    let desconto = 0;
    if (data.cupom?.trim()) {
      const cupom = await resolverCupom(supabaseAdmin, data.cupom, calculado.categorias);
      const aplicado = aplicarDescontoCupom(linhas, cupom.percentual);
      linhas = aplicado.linhas;
      desconto = aplicado.desconto;
      cupomCodigo = cupom.codigo;
    }
    const subtotal = linhas.reduce((soma, l) => soma + l.total, 0);

    const { frete, servico: freteServico } = await resolverFretePedido(
      data.modalidade, subtotal, data.freteId,
      () => cotarFrete(perfil.cep, qtd, subtotal),
    );

    const total = subtotal + (frete ?? 0);

    const cliente = {
      nome: perfil.nome,
      email: perfil.email,
      telefone: perfil.telefone,
      endereco: data.modalidade === "retirada" ? `${ENDERECO_RETIRADA}. ${ORIENTACAO_RETIRADA}` : `${perfil.rua}, ${perfil.numero}${
        perfil.complemento ? " - " + perfil.complemento : ""
      }, ${perfil.bairro}, ${perfil.cidade}/${perfil.estado} - CEP ${
        perfil.cep
      }`,
    };

    let numero = "";

    for (let t = 0; t < 5; t++) {
      numero = gerarNumero();

      const { error } = await supabaseAdmin.from("orders").insert({
        numero,
        user_id: context.userId,
        cliente,
        customer_document: normalizarDocumentoFiscal(data.documentoFiscal),
        itens: linhas,
        subtotal,
        frete,
        frete_servico: freteServico,
        total,
        cupom_codigo: cupomCodigo,
        desconto,
      });

      if (!error) break;

      if (!error.message.includes("duplicate")) {
        throw new Error("Não foi possível salvar o pedido");
      }

      numero = "";
    }

    if (!numero) {
      throw new Error("Não foi possível gerar o número do orçamento");
    }

    if (cupomCodigo) {
      const reserva = new Date(Date.now() - RESERVA_CUPOM_HORAS * 3_600_000).toISOString();
      const { data: disputa } = await supabaseAdmin
        .from("orders")
        .select("numero, created_at, paid_at, payment_status")
        .eq("cupom_codigo", cupomCodigo)
        .neq("cancellation_status", "cancelled")
        .order("created_at", { ascending: true })
        .order("numero", { ascending: true });
      const ativos = (disputa ?? []).filter((o) => o.paid_at !== null || o.payment_status === "paid" || o.created_at > reserva);
      if (ativos.length > 1 && ativos[0]?.numero !== numero) {
        await supabaseAdmin.from("orders").delete().eq("numero", numero);
        throw new Error("Este cupom já foi utilizado.");
      }
    }

    for (const e of est ?? []) {
      const reservado = pedidoPorCor.get(e.codigo) ?? (codigosComCor.has(e.codigo) ? 0 : pedidoPorCodigo.get(e.codigo) ?? 0);
      if (!reservado) continue;
      const nova = Math.max(
        0,
        e.quantidade - reservado,
      );

      await supabaseAdmin
        .from("estoque")
        .update({
          quantidade: nova,
          updated_at: new Date().toISOString(),
        })
        .eq("codigo", e.codigo);
    }

    const html = `
      <h2>Novo pedido ${numero}</h2>

      <p>
        <b>Cliente:</b> ${esc(cliente.nome)}<br>
        <b>E-mail:</b> ${esc(cliente.email)}<br>
        <b>Telefone:</b> ${esc(cliente.telefone)}<br>
        <b>CPF/CNPJ:</b> ${esc(normalizarDocumentoFiscal(data.documentoFiscal))}<br>
        <b>${data.modalidade === "retirada" ? "Local de retirada" : "Endereço"}:</b> ${esc(cliente.endereco)}
      </p>

      <table
        border="1"
        cellpadding="6"
        style="border-collapse: collapse"
      >
        <tr>
          <th>Produto</th>
          <th>Cor</th>
          <th>Tamanho</th>
          <th>Qtd</th>
          <th>Unit.</th>
          <th>Total</th>
        </tr>

        ${linhas
          .map(
            (l) => `
              <tr>
                <td>${esc(l.nome)} ${esc(l.codigo)}</td>
                <td>${esc(l.cor)}</td>
                <td>${l.tam ? esc(l.tam) : "Não se aplica"}</td>
                <td>${l.qtd}</td>
                <td>${brl(l.unit)}</td>
                <td>${brl(l.total)}</td>
              </tr>
            `,
          )
          .join("")}
      </table>

      <p>
        Subtotal: ${brl(subtotal)}<br>
        ${cupomCodigo ? `Cupom ${esc(cupomCodigo)}: desconto de ${brl(desconto)} já aplicado nos itens<br>` : ""}
        Frete: ${frete === null ? "A calcular" : brl(frete)}
        — ${esc(freteServico ?? "")}<br>
        <b>Total: ${brl(total)}</b>
      </p>
    `;

    const enviado = await enviarEmailLoja(
      `Novo pedido ${numero} - ${cliente.nome}`,
      html,
    );

    if (enviado) {
      await supabaseAdmin
        .from("orders")
        .update({ email_enviado: true })
        .eq("numero", numero);
    }

    return { numero, emailEnviado: enviado };
  });

export const enviarContato = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        nome: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(255),
        telefone: z.string().trim().max(30),
        assunto: z.enum([
          "Dúvida",
          "Orçamento",
          "Troca e devolução",
          "Pedido",
          "Outro",
        ]),
        mensagem: z.string().trim().min(5).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { error } = await supabaseAdmin
      .from("contact_messages")
      .insert(data);

    if (error) {
      throw new Error("Não foi possível enviar sua mensagem");
    }

    const emailEnviado = await enviarEmailLoja(
      `Fale Conosco: ${data.assunto} - ${data.nome}`,
      `
        <h2>${esc(data.assunto)}</h2>
        <p>
          <b>${esc(data.nome)}</b><br>
          ${esc(data.email)}<br>
          ${esc(data.telefone)}
        </p>
        <p>${esc(data.mensagem).replace(/\n/g, "<br>")}</p>
      `,
      data.email,
    );

    return { ok: true, emailEnviado };
  });
