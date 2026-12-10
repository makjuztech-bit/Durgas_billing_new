import fs from 'fs';

function parseCSV(text) {
  const cleanText = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let currentRow = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r') {
        if (nextChar === '\n') {
          i++;
        }
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else if (char === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) return [];

  const headers = rows[0].map((h) => h.trim());
  const data = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0 || (row.length === 1 && row[0] === '')) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j] !== undefined ? row[j] : '';
    }
    data.push(obj);
  }
  return data;
}

const content = fs.readFileSync('ZAM ZAM ITEM LIST 1.csv', 'utf8');
const rows = parseCSV(content);

try {
  const formattedProducts = rows.map((row, index) => {
    const getVal = (...keys) => {
      const targetKeys = keys.map((k) => k.toLowerCase().replace(/[\s_-]+/g, ''));
      const exactKey = Object.keys(row).find((k) => {
        const cleanK = k.toLowerCase().replace(/[\s_-]+/g, '');
        return targetKeys.includes(cleanK);
      });
      return exactKey ? row[exactKey]?.trim() : '';
    };

    const name = getVal('product_name', 'name', 'productname');
    let barcode = getVal('barcode', 'code', 'product_code');
    const priceStr = getVal('price', 'selling_price', 'sellingprice', 'rate', 'mrp');
    const stockStr = getVal('stock', 'stock_qty', 'stockqty', 'qty', 'quantity');

    if (barcode.startsWith('="') && barcode.endsWith('"')) {
      barcode = barcode.substring(2, barcode.length - 1);
    } else if (barcode.startsWith("'")) {
      barcode = barcode.substring(1);
    }

    if (!name) throw new Error(`Row ${index + 1}: Product Name is required.`);
    if (!priceStr) throw new Error(`Row ${index + 1}: Price is required for ${name}.`);
    if (barcode && barcode.toUpperCase().includes('E+')) {
      throw new Error(`Row ${index + 1}: Barcode for ${name} contains scientific notation (${barcode}).`);
    }

    return {
      name,
      barcode: barcode || undefined,
      sellingPrice: parseFloat(priceStr) || 0,
      stockQty: stockStr ? parseInt(stockStr, 10) : 1,
      category: getVal('category') || 'General',
      department: getVal('department') || 'Womens',
    };
  });
  console.log('Transformed First row:', formattedProducts[0]);
} catch (e) {
  console.error('Error during transformation:', e.message);
}
console.log('Total rows:', parsed.length);
