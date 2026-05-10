const fs = require('fs');

let csv = 'iccid,first_name,expiry\n';

const maxNumberOnSamples = 1000;

for (let i = 1; i <= maxNumberOnSamples; i++) {
  const iccid = (1000000000000000000n + BigInt(i)).toString();
  const name = `User${i}`;
  const expiry = `2026-06-${String((i % 28) + 1).padStart(2, '0')}`;

  csv += `${iccid},${name},${expiry}\n`;
}

fs.writeFileSync('examples/sample.csv', csv);
console.log('CSV generated');