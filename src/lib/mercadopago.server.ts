const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";

export class MercadoPagoError extends Error {
  constructor(
    public readonly status: number,
    public readonly responseBody: string,
  ) {
    super(`Mercado Pago respondeu com status ${status}`);
  }
}

interface MercadoPagoOptions {
  method?: "GET" | "POST";
  body?: unknown;
  idempotencyKey?: string;
}

export async function mercadoPago<T>(
  path: string,
  init: MercadoPagoOptions = {},
): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["MERCADOPAGO_CONNECTION_KEY"];

  if (!lovableKey || !connectionKey) {
    throw new Error("Mercado Pago não está configurado");
  }

  const response = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
      ...(init.idempotencyKey
        ? { "X-Idempotency-Key": init.idempotencyKey }
        : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

  const responseText = await response.text();

  if (!response.ok) {
    console.error(`[Mercado Pago] ${path} [${response.status}]: ${responseText}`);
    throw new MercadoPagoError(response.status, responseText);
  }

  return (responseText ? JSON.parse(responseText) : undefined) as T;
}
