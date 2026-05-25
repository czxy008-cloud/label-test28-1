const fs = require('fs');
const path = require('path');

function createPNG(size) {
  const r = size / 2;
  const header = Buffer.alloc(67);
  
  header[0] = 0x89; header[1] = 0x50; header[2] = 0x4E; header[3] = 0x47;
  header[4] = 0x0D; header[5] = 0x0A; header[6] = 0x1A; header[7] = 0x0A;
  
  const headerData = Buffer.alloc(13);
  headerData.writeUInt32BE(size, 0);
  headerData.writeUInt32BE(size, 4);
  headerData[8] = 8;
  headerData[9] = 6;
  headerData[10] = 0;
  headerData[11] = 0;
  headerData[12] = 0;
  
  let offset = 8;
  header.writeUInt32BE(13, offset); offset += 4;
  header.write('IHDR', offset); offset += 4;
  headerData.copy(header, offset); offset += 13;
  header.writeUInt32BE(0, offset); offset += 4;
  
  const rawData = [];
  for (let y = 0; y < size; y++) {
    rawData.push(0);
    for (let x = 0; x < size; x++) {
      const dx = x - r;
      const dy = y - r;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      let r_val, g_val, b_val, a_val;
      
      if (dist < r * 0.3) {
        r_val = 255; g_val = 255; b_val = 255; a_val = 255;
      } else if (dist < r) {
        r_val = 66; g_val = 133; b_val = 244; a_val = 255;
      } else {
        r_val = 0; g_val = 0; b_val = 0; a_val = 0;
      }
      
      rawData.push(r_val, g_val, b_val, a_val);
    }
  }
  
  const raw = Buffer.from(rawData);
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(raw);
  
  const idatCrc = Buffer.alloc(4);
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(compressed.length, 0);
  
  const crc = require('buffer').crc32 ? null : null;
  
  let finalBuffer = Buffer.concat([header, idatLen, Buffer.from('IDAT'), compressed]);
  
  const iend = Buffer.alloc(12);
  iend.writeUInt32BE(0, 0);
  iend.write('IEND', 4);
  iend.writeUInt32BE(0, 8);
  
  finalBuffer = Buffer.concat([finalBuffer, iend]);
  
  return finalBuffer;
}

const iconDir = path.join(__dirname, '..', '..', 'public', 'icons');
if (!fs.existsSync(iconDir)) {
  fs.mkdirSync(iconDir, { recursive: true });
}

[16, 48, 128].forEach(size => {
  const png = createPNG(size);
  fs.writeFileSync(path.join(iconDir, `icon${size}.png`), png);
  console.log(`Created icon${size}.png`);
});
