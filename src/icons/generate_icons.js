const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function createChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lengthBuf, typeBuf, data, crcBuf]);
}

function createPNG(size, color) {
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  
  const r = size / 2;
  const cx = r, cy = r;
  const innerR = r * 0.65;
  const outerR = r * 0.85;
  
  const rawData = [];
  for (let y = 0; y < size; y++) {
    rawData.push(0);
    for (let x = 0; x < size; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      let red, green, blue, alpha;
      
      if (dist <= innerR) {
        red = color[0]; green = color[1]; blue = color[2]; alpha = 255;
      } else if (dist <= outerR) {
        const t = (dist - innerR) / (outerR - innerR);
        red = Math.round(color[0] * (1 - t));
        green = Math.round(color[1] * (1 - t));
        blue = Math.round(color[2] * (1 - t));
        alpha = Math.round(255 * (1 - t));
      } else {
        red = 0; green = 0; blue = 0; alpha = 0;
      }
      
      rawData.push(red, green, blue, alpha);
    }
  }
  
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  
  return Buffer.concat([
    signature,
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressed),
    createChunk('IEND', Buffer.alloc(0))
  ]);
}

const iconDir = path.join(__dirname, '..', '..', 'public', 'icons');
if (!fs.existsSync(iconDir)) {
  fs.mkdirSync(iconDir, { recursive: true });
}

const color = [66, 133, 244];

[16, 48, 128].forEach(size => {
  const png = createPNG(size, color);
  fs.writeFileSync(path.join(iconDir, `icon${size}.png`), png);
  console.log(`Created icon${size}.png (${png.length} bytes)`);
});
