import { useState, useRef } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import { readFileToGroups } from '../lib/parseSheet';
import { money, fmtDate, genCode, calcLucroAtual, spCalcPreco, cpaPctOf } from '../lib/pricing';

export default function Consultora() {
  const [groups, setGroups] = useState([]);
  const [openIdx, setOpenIdx] = useState({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const fileInputRef = useRef(null);

  const [clientName, setClientName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState(null);
  const [genError, setGenError] = useState('');

  const [panelRecords, setPanelRecords] = useState(null);
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [detailCode, setDetailCode] = useState(null);

  async function handleFile(file) {
    setError('');
    const result = await readFileToGroups(file);
    if (result.error) {
      setError(result.error);
      return;
    }
    setGroups(result.groups);
    setOpenIdx({});
  }

  function updateMeta(gi, field, value) {
    setGroups((prev) => {
      const next = [...prev];
      next[gi] = { ...next[gi], [field]: value };
      return next;
    });
  }

  const filteredIndexes = groups
    .map((g, gi) => gi)
    .filter((gi) => {
      if (!search.trim()) return true;
      const g = groups[gi];
      const hay = (g.name + ' ' + g.id + ' ' + g.rows.map((r) => r.sku).join(' ')).toLowerCase();
      return hay.includes(search.trim().toLowerCase());
    });

  const totalVariations = groups.reduce((s, g) => s + g.rows.length, 0);

  async function generateCode() {
    if (!groups.length) return;
    setGenerating(true);
    setGenError('');
    setGeneratedCode(null);
    try {
      const code = genCode();
      const name = clientName.trim() || 'Cliente sem nome';

      const { error: clientErr } = await supabase.from('clients').insert({
        code,
        client_name: name,
        imposto: 0,
        ads_on: false,
        roas: 0,
      });
      if (clientErr) throw clientErr;

      const productsPayload = groups.map((g) => ({
        client_code: code,
        shopee_id: g.id,
        name: g.name,
        meta_type: g.metaType,
        meta_value: g.metaValue,
      }));
      const { data: prodRows, error: prodErr } = await supabase
        .from('products')
        .insert(productsPayload)
        .select();
      if (prodErr) throw prodErr;

      const idByShopeeId = {};
      prodRows.forEach((p) => {
        idByShopeeId[p.shopee_id] = p.id;
      });

      const variationsPayload = groups.flatMap((g) =>
        g.rows.map((r) => ({
          product_id: idByShopeeId[g.id],
          var_id: String(r.varId || ''),
          var_name: r.varName,
          sku: r.sku,
          preco_atual: r.price,
          custo: 0,
          outros: 0,
          status: 'pendente',
        }))
      );
      const { error: varErr } = await supabase.from('variations').insert(variationsPayload);
      if (varErr) throw varErr;

      setGeneratedCode(code);
    } catch (err) {
      setGenError('Não consegui gerar o acesso agora. (' + (err.message || err) + ')');
    } finally {
      setGenerating(false);
    }
  }

  async function loadPanel() {
    setPanelLoading(true);
    setPanelError('');
    setDetailCode(null);
    try {
      const { data, error: err } = await supabase
        .from('clients')
        .select('*, products(*, variations(*))')
        .order('created_at', { ascending: false });
      if (err) throw err;
      setPanelRecords(data);
    } catch (err) {
      setPanelError('Não consegui carregar o painel agora. (' + (err.message || err) + ')');
    } finally {
      setPanelLoading(false);
    }
  }

  function statusOf(rec) {
    let total = 0,
      confirmados = 0,
      preenchidos = 0;
    rec.products.forEach((p) =>
      p.variations.forEach((v) => {
        total++;
        if (v.status === 'confirmado') confirmados++;
        if (v.custo > 0) preenchidos++;
      })
    );
    if (confirmados > 0 && confirmados < total)
      return { cls: 'parcial', text: confirmados + ' de ' + total + ' confirmados' };
    if (confirmados === total && total > 0) return { cls: 'completo', text: 'Tudo confirmado' };
    if (preenchidos > 0) return { cls: 'parcial', text: 'preenchendo dados...' };
    return { cls: 'pendente', text: 'Aguardando cliente' };
  }

  const detailRec = panelRecords && detailCode ? panelRecords.find((r) => r.code === detailCode) : null;

  return (
    <div className="wrap">
      <div className="role-switch">
        <div className="role-btn active">
          <div className="r-title">Sou consultora</div>
          <div className="r-sub">Subir planilha, definir metas e gerar acesso do cliente</div>
        </div>
        <Link href="/cliente" className="role-btn">
          <div className="r-title">Sou cliente</div>
          <div className="r-sub">Informar meus custos, impostos e confirmar os preços novos</div>
        </Link>
      </div>

      <header className="top">
        <p className="eyebrow">Precificação Shopee</p>
        <h1>Organize os produtos e defina as metas</h1>
        <p className="sub">
          Suba a planilha e defina, por produto, a meta de margem ou lucro. Custo, imposto e Ads
          quem preenche é o próprio cliente, na revisão dele.
        </p>
      </header>

      <div className="panel">
        <h2>1. Subir planilha</h2>
        <p className="desc">Modelo &quot;Informações de vendas&quot; exportado do Seller Center.</p>
        <div
          className={'dropzone' + (drag ? ' drag' : '')}
          onClick={() => fileInputRef.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
          }}
        >
          <div className="dz-icon">↑</div>
          <div className="dz-title">Arraste a planilha aqui</div>
          <p>ou clique para escolher um arquivo .xlsx / .xls / .csv</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              if (e.target.files.length) handleFile(e.target.files[0]);
            }}
          />
        </div>
        {error && <div className="err">{error}</div>}
      </div>

      {groups.length > 0 && (
        <>
          <div className="panel">
            <h2>2. Produtos e meta de lucro</h2>
            <p className="desc">
              Custo, imposto e Ads são preenchidos pelo cliente depois. Aqui você só define, por
              produto, qual margem % ou lucro fixo em R$ ele deve buscar.
            </p>
            <div className="stats">
              <span>
                <b>{groups.length}</b> produtos
              </span>
              <span>
                <b>{totalVariations}</b> variações
              </span>
            </div>
            <div className="toolbar">
              <input
                type="text"
                className="search"
                placeholder="Buscar por nome, ID ou SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="btnrow">
                <button
                  className="action"
                  onClick={() => setOpenIdx(Object.fromEntries(groups.map((_, i) => [i, true])))}
                >
                  Expandir tudo
                </button>
                <button className="action" onClick={() => setOpenIdx({})}>
                  Recolher tudo
                </button>
              </div>
            </div>

            {filteredIndexes.map((gi) => {
              const g = groups[gi];
              const prices = g.rows.map((r) => r.price).filter((p) => p > 0);
              const min = prices.length ? Math.min(...prices) : 0;
              const max = prices.length ? Math.max(...prices) : 0;
              const priceLabel =
                prices.length === 0 ? '—' : min === max ? money(min) : money(min) + ' – ' + money(max);
              const isOpen = !!openIdx[gi];
              return (
                <div className={'product' + (isOpen ? ' open' : '')} key={g.id}>
                  <div
                    className="product-head"
                    onClick={() => setOpenIdx((prev) => ({ ...prev, [gi]: !prev[gi] }))}
                  >
                    <span className="chev">▶</span>
                    <div className="p-name">
                      <span className="id">{g.id}</span>
                      <span className="name">{g.name}</span>
                    </div>
                    <span className="p-count">{g.rows.length} variações</span>
                    <span className="p-price">{priceLabel}</span>
                  </div>
                  {isOpen && (
                    <div className="variations">
                      <div className="product-controls">
                        <div className="pc-group">
                          <span className="lbl">Meta que o cliente deve buscar</span>
                          <div className="pc-row">
                            <select
                              className="metaType"
                              value={g.metaType}
                              onChange={(e) => updateMeta(gi, 'metaType', e.target.value)}
                            >
                              <option value="VENDA">Margem % sobre venda</option>
                              <option value="LUCRO">Lucro fixo em R$</option>
                            </select>
                            <input
                              className="metaValue"
                              type="number"
                              step="0.01"
                              value={g.metaValue}
                              onChange={(e) => updateMeta(gi, 'metaValue', parseFloat(e.target.value) || 0)}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Variação</th>
                              <th>SKU</th>
                              <th>Preço atual</th>
                              <th>Estoque</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.rows.map((r, ri) => (
                              <tr key={ri}>
                                <td className="name-col">{r.varName || '—'}</td>
                                <td>{r.sku || '—'}</td>
                                <td>{money(r.price)}</td>
                                <td>{r.stock || '0'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="panel">
            <h2>3. Gerar acesso do cliente</h2>
            <p className="desc">
              O cliente vai poder ver o preço atual, preencher custo/imposto/Ads e ver na hora o
              preço sugerido e o próprio lucro.
            </p>
            <div className="gen-box">
              <input
                type="text"
                placeholder="Nome do cliente / loja"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
              <button className="action primary" disabled={generating} onClick={generateCode}>
                {generating ? 'Gerando...' : 'Gerar código e liberar acesso'}
              </button>
            </div>
            {genError && <div className="err">{genError}</div>}
            {generatedCode && (
              <div className="code-display">
                <span className="code">{generatedCode}</span>
                <button
                  className="action small"
                  onClick={() => navigator.clipboard.writeText(generatedCode).catch(() => {})}
                >
                  Copiar código
                </button>
              </div>
            )}
            <p className="note">
              Qualquer pessoa com esse código consegue ver e preencher os dados — trate-o como uma
              senha simples e envie só pro cliente correto (WhatsApp, e-mail, etc).
            </p>
          </div>
        </>
      )}

      <div className="panel">
        <h2>Painel de clientes</h2>
        <p className="desc">Status de preenchimento e confirmação de cada cliente que já recebeu acesso.</p>
        <div className="toolbar">
          <span></span>
          <button className="action" onClick={loadPanel} disabled={panelLoading}>
            {panelLoading ? 'Carregando...' : 'Atualizar painel'}
          </button>
        </div>
        {panelError && <div className="err">{panelError}</div>}
        {!panelRecords && !panelLoading && (
          <p className="empty">Clique em &quot;Atualizar painel&quot; para carregar.</p>
        )}
        {panelRecords && panelRecords.length === 0 && (
          <p className="empty">Nenhum cliente com acesso gerado ainda.</p>
        )}
        {panelRecords &&
          panelRecords.map((rec) => {
            const st = statusOf(rec);
            return (
              <div className="client-row" key={rec.code} onClick={() => setDetailCode(rec.code)}>
                <div>
                  <div className="cname">{rec.client_name}</div>
                  <div className="ccode">{rec.code}</div>
                  <div className="cmeta">gerado em {fmtDate(rec.created_at)}</div>
                </div>
                <span className={'badge ' + st.cls}>{st.text}</span>
              </div>
            );
          })}

        {detailRec && (
          <div className="panel" style={{ marginTop: 14 }}>
            <h2>
              {detailRec.client_name} — {detailRec.code}
            </h2>
            <p className="desc">
              Imposto informado: {detailRec.imposto || 0}% · Ads:{' '}
              {detailRec.ads_on ? 'sim, ROAS ' + detailRec.roas : 'não'}
            </p>
            {detailRec.products.map((p) => {
              const filled = p.variations.filter((v) => v.custo > 0 || v.status === 'confirmado');
              if (filled.length === 0) return null;
              const cpaPct = cpaPctOf(detailRec);
              return (
                <div key={p.id} style={{ marginTop: 14 }}>
                  <p className="desc" style={{ color: 'var(--ink)', fontWeight: 600 }}>
                    {p.name} (ID {p.shopee_id})
                  </p>
                  {filled.map((v) => {
                    const atual = calcLucroAtual(v.preco_atual, v.custo, v.outros, detailRec.imposto, cpaPct);
                    const sug = spCalcPreco(v.custo, v.outros, detailRec.imposto, cpaPct, p.meta_type, p.meta_value);
                    return (
                      <div className="toolbar" key={v.id} style={{ margin: '4px 0' }}>
                        <span>
                          {v.var_name || v.sku || '—'} — custo {money(v.custo)} + outros {money(v.outros)}
                        </span>
                        <span>
                          {money(v.preco_atual)} → sugerido {money(sug.preco)} · lucro atual{' '}
                          <b className={atual.lucro >= 0 ? 'pos' : 'neg'}>{money(atual.lucro)}</b>{' '}
                          {v.status === 'confirmado' ? (
                            <span className="badge completo">confirmado {fmtDate(v.confirmed_at)}</span>
                          ) : (
                            <span className="badge pendente">não confirmado</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {!detailRec.products.some((p) => p.variations.some((v) => v.custo > 0 || v.status === 'confirmado')) && (
              <p className="empty">Esse cliente ainda não preencheu nenhum custo.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
