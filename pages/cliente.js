import { useState, useRef } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import { money, pctFmt, calcLucroAtual, spCalcPreco, cpaPctOf } from '../lib/pricing';

export default function Cliente() {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rec, setRec] = useState(null); // { code, client_name, imposto, ads_on, roas, products:[{...,variations:[...]}]}
  const [autosaveMsg, setAutosaveMsg] = useState('');
  const [selected, setSelected] = useState({}); // variationId -> true
  const [confirmMsg, setConfirmMsg] = useState('');
  const saveTimer = useRef(null);

  async function loadByCode(codeArg) {
    const code = (codeArg || codeInput).trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: err } = await supabase
        .from('clients')
        .select('*, products(*, variations(*))')
        .eq('code', code)
        .maybeSingle();
      if (err) throw err;
      if (!data) {
        setError('Código não encontrado. Confira com sua consultora se está certo.');
        setRec(null);
        return;
      }
      setRec(data);
      setSelected({});
      setConfirmMsg('');
    } catch (err) {
      setError('Não consegui buscar esse código agora. Tente de novo em instantes.');
    } finally {
      setLoading(false);
    }
  }

  function scheduleGlobalSave(fields) {
    setAutosaveMsg('salvando...');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const { error: err } = await supabase.from('clients').update(fields).eq('code', rec.code);
        if (err) throw err;
        setAutosaveMsg('salvo automaticamente ✓');
      } catch (err) {
        setAutosaveMsg('não consegui salvar agora — tente de novo em instantes.');
      }
    }, 700);
  }

  function updateGlobal(field, value) {
    setRec((prev) => ({ ...prev, [field]: value }));
    scheduleGlobalSave({ [field]: value });
  }

  function scheduleVariationSave(variationId, fields) {
    setAutosaveMsg('salvando...');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const { error: err } = await supabase.from('variations').update(fields).eq('id', variationId);
        if (err) throw err;
        setAutosaveMsg('salvo automaticamente ✓');
      } catch (err) {
        setAutosaveMsg('não consegui salvar agora — tente de novo em instantes.');
      }
    }, 700);
  }

  function updateVariationLocal(pi, vi, field, value) {
    setRec((prev) => {
      const next = { ...prev, products: prev.products.map((p) => ({ ...p, variations: [...p.variations] })) };
      next.products[pi].variations[vi] = { ...next.products[pi].variations[vi], [field]: value };
      return next;
    });
  }

  function handleVariationInput(pi, vi, field, value) {
    const num = parseFloat(value) || 0;
    updateVariationLocal(pi, vi, field, num);
    const variationId = rec.products[pi].variations[vi].id;
    scheduleVariationSave(variationId, { [field]: num });
  }

  async function applyBulk(pi, custoStr, outrosStr) {
    if (custoStr === '' && outrosStr === '') return;
    const p = rec.products[pi];
    const targetIds = p.variations.filter((v) => v.status !== 'confirmado').map((v) => v.id);
    if (targetIds.length === 0) return;
    const fields = {};
    if (custoStr !== '') fields.custo = parseFloat(custoStr) || 0;
    if (outrosStr !== '') fields.outros = parseFloat(outrosStr) || 0;

    setRec((prev) => {
      const next = { ...prev, products: prev.products.map((pp) => ({ ...pp, variations: [...pp.variations] })) };
      next.products[pi].variations = next.products[pi].variations.map((v) =>
        v.status === 'confirmado' ? v : { ...v, ...fields }
      );
      return next;
    });

    setAutosaveMsg('salvando...');
    try {
      const { error: err } = await supabase.from('variations').update(fields).in('id', targetIds);
      if (err) throw err;
      setAutosaveMsg('salvo automaticamente ✓');
    } catch (err) {
      setAutosaveMsg('não consegui salvar agora — tente de novo em instantes.');
    }
  }

  function toggleSelect(variationId) {
    setSelected((prev) => ({ ...prev, [variationId]: !prev[variationId] }));
  }

  async function confirmSelected() {
    const ids = Object.keys(selected).filter((id) => selected[id]);
    if (ids.length === 0) return;
    setConfirmMsg('Salvando...');
    const nowIso = new Date().toISOString();
    try {
      const { error: err } = await supabase
        .from('variations')
        .update({ status: 'confirmado', confirmed_at: nowIso })
        .in('id', ids);
      if (err) throw err;
      setRec((prev) => {
        const next = { ...prev, products: prev.products.map((p) => ({ ...p, variations: [...p.variations] })) };
        next.products.forEach((p) => {
          p.variations = p.variations.map((v) =>
            ids.includes(v.id) ? { ...v, status: 'confirmado', confirmed_at: nowIso } : v
          );
        });
        return next;
      });
      setSelected({});
      setConfirmMsg('Confirmado! Sua consultora já consegue ver isso no painel dela.');
    } catch (err) {
      setConfirmMsg('Não consegui salvar agora. Tente de novo em instantes.');
    }
  }

  let totalRows = 0,
    confirmedRows = 0;
  if (rec) {
    rec.products.forEach((p) => p.variations.forEach((v) => { totalRows++; if (v.status === 'confirmado') confirmedRows++; }));
  }
  const cpaPct = rec ? cpaPctOf(rec) : 0;

  return (
    <div className="wrap">
      <div className="role-switch">
        <Link href="/consultora" className="role-btn">
          <div className="r-title">Sou consultora</div>
          <div className="r-sub">Subir planilha, definir metas e gerar acesso do cliente</div>
        </Link>
        <div className="role-btn active">
          <div className="r-title">Sou cliente</div>
          <div className="r-sub">Informar meus custos, impostos e confirmar os preços novos</div>
        </div>
      </div>

      <header className="top">
        <p className="eyebrow">Revisão de preços</p>
        <h1>Preencha seus dados e confirme os preços</h1>
        <p className="sub">
          Digite o código que sua consultora te enviou. Informe imposto/Ads (uma vez só, vale pra
          tudo) e o custo de cada variação — e confirme os preços que você aceita. Pode fazer aos
          poucos, seu progresso fica salvo.
        </p>
      </header>

      <div className="panel">
        <div className="entry-box">
          <input
            type="text"
            placeholder="SEU-CÓDIGO"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadByCode()}
          />
          <button className="action primary" disabled={loading} onClick={() => loadByCode()}>
            {loading ? 'Buscando...' : 'Entrar'}
          </button>
        </div>
        {error && <div className="err">{error}</div>}
      </div>

      {rec && (
        <>
          <div className="panel">
            <div className="cc-head">
              <div>
                <div className="cc-name">{rec.client_name}</div>
                <div className="cc-id">{rec.code}</div>
              </div>
              <div className="stats">
                <span>
                  <b>{confirmedRows}</b> de <b>{totalRows}</b> confirmados
                </span>
              </div>
            </div>
          </div>

          <div className="panel">
            <h2>Parâmetros gerais</h2>
            <p className="desc">Preencha uma vez só — vale para todos os seus produtos.</p>
            <div className="global-bar">
              <div className="field">
                <label className="title">Imposto NF (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={rec.imposto}
                  onChange={(e) => updateGlobal('imposto', parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="field">
                <label className="title">Usa Ads?</label>
                <div className="toggle-wrap">
                  <div
                    className={'toggle' + (rec.ads_on ? ' on' : '')}
                    onClick={() => updateGlobal('ads_on', !rec.ads_on)}
                  >
                    <i></i>
                  </div>
                </div>
              </div>
              {rec.ads_on && (
                <div className="field">
                  <label className="title">ROAS</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={rec.roas}
                    onChange={(e) => updateGlobal('roas', parseFloat(e.target.value) || 0)}
                  />
                </div>
              )}
              {rec.ads_on && (
                <div className="field">
                  <label className="title">CPA equivalente</label>
                  <span className="cpa-hint">{cpaPct.toFixed(2)}%</span>
                </div>
              )}
            </div>
            <p className="autosave">{autosaveMsg}</p>
          </div>

          {rec.products.map((p, pi) => {
            const metaLabel =
              p.meta_type === 'VENDA'
                ? 'Margem de ' + p.meta_value + '% sobre a venda'
                : 'Lucro fixo de ' + money(p.meta_value);
            return (
              <div className="client-card" key={p.id}>
                <div className="cc-head">
                  <div className="cc-name">{p.name}</div>
                  <div className="cc-id">ID {p.shopee_id}</div>
                </div>
                <div className="product-controls" style={{ margin: '10px -16px -14px', borderRadius: 0 }}>
                  <div className="pc-group">
                    <span className="lbl">Meta definida pela consultora</span>
                    <span className="meta-readonly">{metaLabel}</span>
                  </div>
                  <BulkApply onApply={(c, o) => applyBulk(pi, c, o)} />
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Variação</th>
                        <th>SKU</th>
                        <th>Preço atual</th>
                        <th>Custo</th>
                        <th>Outros</th>
                        <th>Lucro</th>
                        <th>Preço sugerido</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.variations.map((v, vi) => {
                        const atual = calcLucroAtual(v.preco_atual, v.custo, v.outros, rec.imposto, cpaPct);
                        const sug = spCalcPreco(v.custo, v.outros, rec.imposto, cpaPct, p.meta_type, p.meta_value);
                        const isConfirmed = v.status === 'confirmado';
                        const lucroClass = atual.lucro >= 0 ? 'pos' : 'neg';
                        return (
                          <tr key={v.id}>
                            <td className="name-col">{v.var_name || '—'}</td>
                            <td>{v.sku || '—'}</td>
                            <td>{money(v.preco_atual)}</td>
                            <td>
                              {isConfirmed ? (
                                money(v.custo)
                              ) : (
                                <input
                                  className="custo-input"
                                  type="number"
                                  step="0.01"
                                  value={v.custo}
                                  onChange={(e) => handleVariationInput(pi, vi, 'custo', e.target.value)}
                                />
                              )}
                            </td>
                            <td>
                              {isConfirmed ? (
                                money(v.outros)
                              ) : (
                                <input
                                  className="outros-input"
                                  type="number"
                                  step="0.01"
                                  value={v.outros}
                                  onChange={(e) => handleVariationInput(pi, vi, 'outros', e.target.value)}
                                />
                              )}
                            </td>
                            <td className="lucro-cell">
                              <b className={lucroClass}>{money(atual.lucro)}</b>
                              <span className={'pct ' + lucroClass}>{pctFmt(atual.margem)}</span>
                            </td>
                            <td>{money(sug.preco)}</td>
                            <td>
                              {isConfirmed ? (
                                <span className="badge completo">confirmado</span>
                              ) : (
                                <input
                                  type="checkbox"
                                  checked={!!selected[v.id]}
                                  onChange={() => toggleSelect(v.id)}
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          <div className="btnrow" style={{ marginTop: 8 }}>
            <button className="action primary" onClick={confirmSelected}>
              Confirmar selecionados
            </button>
            <button className="action" onClick={() => loadByCode(rec.code)}>
              Recarregar meus dados
            </button>
          </div>
          {confirmMsg && <div className={confirmMsg.startsWith('Confirmado') ? 'ok-msg' : 'note'}>{confirmMsg}</div>}
        </>
      )}
    </div>
  );
}

function BulkApply({ onApply }) {
  const [custo, setCusto] = useState('');
  const [outros, setOutros] = useState('');
  return (
    <div className="pc-group">
      <span className="lbl">Aplicar a todas as variações</span>
      <div className="pc-row">
        <input
          className="bulkInput"
          type="number"
          step="0.01"
          placeholder="Custo"
          value={custo}
          onChange={(e) => setCusto(e.target.value)}
        />
        <input
          className="bulkInput"
          type="number"
          step="0.01"
          placeholder="Outros"
          value={outros}
          onChange={(e) => setOutros(e.target.value)}
        />
        <button
          className="action small"
          onClick={() => {
            onApply(custo, outros);
          }}
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}
