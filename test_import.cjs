const db = require('./backend/database.js');
const Product = require('./backend/models/Product.js');
const fs = require('fs');

async function run() {
  const content = fs.readFileSync('ZAM ZAM ITEM LIST 1.csv', 'utf8');
  // I will just mock the items array
  const items = [
    { name: "EAR STUD PANCHALOGAM", barcode: "ZZ-ED", sellingPrice: 70, stockQty: 50, category: "General", department: "Womens" },
    { name: "EAR STUD PANCHALOGAM", barcode: "ZZ-MME", sellingPrice: 155, stockQty: 50, category: "General", department: "Womens" },
    { name: "EAR STUD PANCHALOGAM", barcode: "ZZ-MME", sellingPrice: 200, stockQty: 20, category: "General", department: "Womens" }
  ];

  try {
    const res = await Product.bulkUpsert(items);
    console.log('Result:', res);
  } catch(e) {
    console.error('Error:', e);
  }
}
run();
