import * as XLSX from 'xlsx';

// Parses the "Informações de vendas" export from Shopee Seller Center
// (Editar em Massa > Baixar) into a list of products with variations.
export function parseWorkbookRows(rows) {
  let headerIdx = -1;
  const colMap = {};
  const wanted = {
    id: ['ID do Produto', 'ID do produto'],
    name: ['Nome do Produto', 'Nome do produto'],
    varId: ['Variante Identificador'],
    varName: ['Nome'],
    sku: ['SKU'],
    price: ['Preço'],
    stock: ['Estoque'],
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].map((c) => String(c || '').trim());
    if (row.includes('ID do Produto') || row.includes('ID do produto')) {
      headerIdx = i;
      row.forEach((cell, idx) => {
        for (const key in wanted) {
          if (wanted[key].includes(cell) && !(key in colMap)) colMap[key] = idx;
        }
      });
      break;
    }
  }

  if (headerIdx === -1 || colMap.id === undefined) {
    return { error: 'Não encontrei a coluna "ID do Produto" nessa planilha. Confirme se exportou o modelo "Informações de vendas" no Editar em Massa.' };
  }

  const dataRows = rows.slice(headerIdx + 1);
  const map = {};
  const orderedIds = [];

  dataRows.forEach((row) => {
    const id = String(row[colMap.id] || '').trim();
    if (!id || !/^[0-9]+$/.test(id)) return;
    if (!map[id]) {
      map[id] = {
        id,
        name: colMap.name !== undefined ? row[colMap.name] : '',
        metaType: 'VENDA',
        metaValue: 20,
        rows: [],
      };
      orderedIds.push(id);
    }
    map[id].rows.push({
      varId: colMap.varId !== undefined ? row[colMap.varId] : '',
      varName: colMap.varName !== undefined ? row[colMap.varName] : '',
      sku: colMap.sku !== undefined ? row[colMap.sku] : '',
      price:
        colMap.price !== undefined
          ? parseFloat(String(row[colMap.price]).replace(',', '.')) || 0
          : 0,
      stock: colMap.stock !== undefined ? row[colMap.stock] : '',
    });
  });

  const groups = orderedIds.map((id) => map[id]);
  if (groups.length === 0) {
    return { error: 'A planilha foi lida, mas nenhuma linha de produto válida foi encontrada.' };
  }
  return { groups };
}

export function readFileToGroups(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
        resolve(parseWorkbookRows(rows));
      } catch (err) {
        resolve({ error: 'Não consegui ler esse arquivo. Confirme se é o .xlsx exportado do Seller Center. (' + err.message + ')' });
      }
    };
    reader.readAsArrayBuffer(file);
  });
}
