/** Strip metadata (EXIF, GPS, XMP, text chunks) from JPEG/PNG without re-encoding. */
export interface Cleaned { buf: Buffer; mime: string; marker: string | null }
export function cleanImage(input: Buffer): Cleaned | null {
  if (input.length > 8 && input.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return cleanPng(input);
  if (input[0] === 0xff && input[1] === 0xd8) return cleanJpeg(input);
  return null;
}
function cleanPng(b: Buffer): Cleaned {
  const out: Buffer[] = [b.subarray(0, 8)]; let i = 8; let marker: string | null = null;
  const drop = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);
  while (i + 8 <= b.length) {
    const len = b.readUInt32BE(i); const type = b.toString('latin1', i + 4, i + 8); const end = i + 12 + len;
    if (end > b.length) break;
    if (type === 'tEXt') { const body = b.subarray(i + 8, i + 8 + len); const z = body.indexOf(0); if (body.toString('latin1', 0, z) === 'plsample') marker = body.toString('utf8', z + 1); }
    if (!drop.has(type)) out.push(b.subarray(i, end));
    i = end; if (type === 'IEND') break;
  }
  return { buf: Buffer.concat(out), mime: 'image/png', marker };
}
function cleanJpeg(b: Buffer): Cleaned {
  const out: Buffer[] = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) break;
    const m = b[i + 1];
    if (m === 0xda) { out.push(b.subarray(i)); i = b.length; break; } // start of scan: copy the rest
    const len = b.readUInt16BE(i + 2); const end = i + 2 + len;
    const strip = m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe2 && m <= 0xef && m !== 0xe2);
    if (!strip) out.push(b.subarray(i, end));
    i = end;
  }
  return { buf: Buffer.concat(out), mime: 'image/jpeg', marker: null };
}

/** 256-bit difference hash (16x16 grid, 17x16 samples) as 64 hex chars. Null if the image cannot be decoded. */
export async function perceptualHash(buf: Buffer): Promise<string | null> {
  try {
    const sharp = (await import('sharp')).default;
    const { data } = await sharp(buf, { failOn: 'none' }).greyscale().resize(17, 16, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
    let bits = '';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) bits += data[y * 17 + x] > data[y * 17 + x + 1] ? '1' : '0';
    let hex = ''; for (let i = 0; i < 256; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    return hex;
  } catch { return null; }
}
