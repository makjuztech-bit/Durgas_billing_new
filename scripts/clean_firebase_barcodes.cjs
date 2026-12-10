const Product = require('../backend/models/Product.js');

async function cleanBarcodes() {
    console.log("Fetching all products from Firebase...");
    try {
        const products = await Product.findAll();
        console.log(`Found ${products.length} products.`);

        let updatedCount = 0;
        for (const p of products) {
            if (p.barcode && typeof p.barcode === 'string') {
                let newBarcode = p.barcode;
                
                // Clean up Excel escaping artifacts (e.g. ="ZZ-ELO")
                if (newBarcode.startsWith('="') && newBarcode.endsWith('"')) {
                    newBarcode = newBarcode.substring(2, newBarcode.length - 1);
                }
                
                // Clean up nested Excel escaping artifacts (e.g. "=""ZZ-ELO""")
                if (newBarcode.startsWith('"=""') && newBarcode.endsWith('"""')) {
                     newBarcode = newBarcode.substring(4, newBarcode.length - 3);
                }
                
                // Clean up single quote prefixes (e.g. '00123)
                if (newBarcode.startsWith("'")) {
                    newBarcode = newBarcode.substring(1);
                }

                if (newBarcode !== p.barcode) {
                    console.log(`Cleaning barcode for ${p.name}: ${p.barcode} -> ${newBarcode}`);
                    await p.update({ barcode: newBarcode });
                    updatedCount++;
                }
            }
        }
        console.log(`Finished cleaning ${updatedCount} products.`);
    } catch (err) {
        console.error("Error running script:", err);
    }
}

cleanBarcodes().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
