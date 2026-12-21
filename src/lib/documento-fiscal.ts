export function normalizarDocumentoFiscal(valor: string) {
  return valor.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function digitoVerificador(base: string, pesos: number[]) {
  const soma = [...base].reduce(
    (total, caractere, indice) => total + (caractere.charCodeAt(0) - 48) * pesos[indice]!,
    0,
  );
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

function cpfValido(documento: string) {
  if (!/^\d{11}$/.test(documento) || /^(\d)\1{10}$/.test(documento)) return false;
  const primeiro = digitoVerificador(documento.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = digitoVerificador(documento.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return documento.endsWith(`${primeiro}${segundo}`);
}

function cnpjValido(documento: string) {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(documento)) return false;
  if (/^([A-Z0-9])\1{13}$/.test(documento)) return false;
  const primeiro = digitoVerificador(documento.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = digitoVerificador(
    documento.slice(0, 13),
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return documento.endsWith(`${primeiro}${segundo}`);
}

export function documentoFiscalValido(valor: string) {
  const documento = normalizarDocumentoFiscal(valor);
  return cpfValido(documento) || cnpjValido(documento);
}

export function formatarDocumentoFiscal(valor: string) {
  const documento = normalizarDocumentoFiscal(valor);
  if (/^\d{11}$/.test(documento)) {
    return documento.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  }
  if (/^[A-Z0-9]{12}\d{2}$/.test(documento)) {
    return documento.replace(/^(.{2})(.{3})(.{3})(.{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  return documento;
}
