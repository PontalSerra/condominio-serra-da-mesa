const numero = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 6});
const temValor = valor => valor != null && valor !== '' && Number.isFinite(Number(valor));

export function metrosCubicos(leitura, divisor) {
  if (!temValor(leitura) || !temValor(divisor) || Number(divisor) <= 0) return null;
  return Number(leitura) / Number(divisor);
}

export function volumeAgua(leitura, divisor) {
  if (!temValor(leitura)) return '—';
  const volume = metrosCubicos(leitura, divisor);
  return volume === null ? 'm³ a confirmar' : numero.format(volume) + ' m³';
}

export function consumoAgua(leitura, divisor) {
  if (!temValor(leitura)) return '—';
  const volume = metrosCubicos(leitura, divisor);
  if (volume === null) return numero.format(leitura) + ' unidades do visor (conversão a confirmar)';
  return numero.format(volume * 1000) + (volume === 1 / 1000 ? ' litro' : ' litros') + ' (' + volumeAgua(leitura, divisor) + ')';
}

export function leituraAgua(leitura, divisor) {
  if (!temValor(leitura)) return '—';
  return numero.format(leitura) + ' (' + volumeAgua(leitura, divisor) + ')';
}

// O detalhe das faturas já emitidas conserva as duas leituras e o divisor da emissão.
export function detalheLeitura(item) {
  const detalhe = item?.detail || '';
  if (item?.code !== 'water') return detalhe;
  return detalhe.replace(/; ([\d.]+|—) → ([\d.]+|—); divisor ([\d.]+)$/, (_, anterior, atual, divisor) =>
    '; ' + leituraAgua(anterior, divisor) + ' → ' + leituraAgua(atual, divisor) + '; divisor ' + divisor);
}
