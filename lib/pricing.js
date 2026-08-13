export function spGetTaxas(p) {
  if (p < 80) return { comissao: 20, fixa: 4, faixa: 'ATÉ R$ 79,99' };
  if (p < 100) return { comissao: 14, fixa: 16, faixa: 'R$ 80 – R$ 99,99' };
  if (p < 200) return { comissao: 14, fixa: 20, faixa: 'R$ 100 – R$ 199,99' };
  return { comissao: 14, fixa: 26, faixa: 'ACIMA DE R$ 200' };
}

export function spCalcPreco(custo, outros, imposto, cpaPct, tipo, meta) {
  let tx = spGetTaxas(0);
  let preco = 0;
  for (let i = 0; i < 6; i++) {
    const pct = tx.comissao + imposto + cpaPct;
    const fixos = custo + outros + tx.fixa;
    if (tipo === 'VENDA') {
      const d = 1 - (pct + meta) / 100;
      preco = d <= 0 ? 0 : fixos / d;
    } else {
      const d = 1 - pct / 100;
      preco = d <= 0 ? 0 : (fixos + meta) / d;
    }
    const n = spGetTaxas(preco);
    if (n.fixa === tx.fixa) break;
    tx = n;
  }
  return { preco, taxas: spGetTaxas(preco) };
}

export function calcLucroAtual(preco, custo, outros, imposto, cpaPct) {
  const tx = spGetTaxas(preco);
  const pCom = preco * (tx.comissao / 100);
  const pImp = preco * (imposto / 100);
  const pAds = preco * (cpaPct / 100);
  const lucro = preco - custo - outros - tx.fixa - pCom - pImp - pAds;
  const margem = preco > 0 ? (lucro / preco) * 100 : 0;
  return { lucro, margem, taxas: tx };
}

export function cpaPctOf(client) {
  return client.ads_on && client.roas > 0 ? 100 / client.roas : 0;
}

export function money(v) {
  const n = Number(v) || 0;
  const sign = n < 0 ? '-' : '';
  return sign + 'R$ ' + Math.abs(n).toFixed(2).replace('.', ',');
}

export function pctFmt(v) {
  return (Number(v) || 0).toFixed(1) + '%';
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return (
    d.toLocaleDateString('pt-BR') +
    ' ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );
}

export function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
