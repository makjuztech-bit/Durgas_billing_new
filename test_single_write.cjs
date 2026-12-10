const db = require('./backend/database.js');
const { doc, setDoc } = require('firebase/firestore');

async function run() {
  try {
    const testDoc = doc(db, 'Products', 'TEST_DOC_123');
    await setDoc(testDoc, { name: 'Test Product', price: 100 });
    console.log('SUCCESS!');
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err);
    process.exit(1);
  }
}
run();
