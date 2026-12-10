const db = require('./backend/database.js');
const Product = require('./backend/models/Product.js');
const fs = require('fs');

async function run() {
  const content = fs.readFileSync('ZAM ZAM ITEM LIST 1.csv', 'utf8');
  const lines = content.split('\n');
  const items = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(',');
    if (parts.length >= 6) {
      items.push({
        name: parts[0],
        barcode: parts[1],
        stockQty: parts[2],
        sellingPrice: parts[3],
        category: parts[4],
        department: parts[5]
      });
    }
  }

  try {
    const res = await Product.bulkUpsert(items);
    console.log('Result:', res);
  } catch(e) {
    console.error('Error:', e);
  }
}
run();
