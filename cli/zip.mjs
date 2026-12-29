// A small zip writer. Nothing is squeezed: pictures and clips already are.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
/** @param {Uint8Array} bytes */
export const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

/** @param {{ name: string, data: string | Uint8Array }[]} files @param {Date} [when] @returns {Uint8Array<ArrayBuffer>[]} */
export const zip = (files, when = new Date()) => {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const day = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  /** @type {Uint8Array<ArrayBuffer>[]} */
  const parts = [];
  /** @type {Uint8Array<ArrayBuffer>[]} */
  const index = [];
  let at = 0;
  for (const { name, data } of files) {
    const path = new TextEncoder().encode(name);
    const bytes = new Uint8Array(typeof data === 'string' ? new TextEncoder().encode(data) : data);
    /** @param {number} mark @param {number} extra */
    const header = (mark, extra) => {
      const view = new DataView(new ArrayBuffer(30 + extra));
      const o = extra ? 2 : 0;
      view.setUint32(0, mark, true);
      if (extra) view.setUint16(4, 20, true);
      view.setUint16(4 + o, 20, true);
      view.setUint16(6 + o, 0x0800, true); // names are UTF-8
      view.setUint16(10 + o, time, true);
      view.setUint16(12 + o, day, true);
      view.setUint32(14 + o, crc32(bytes), true);
      view.setUint32(18 + o, bytes.length, true);
      view.setUint32(22 + o, bytes.length, true);
      view.setUint16(26 + o, path.length, true);
      if (extra) view.setUint32(42, at, true);
      return new Uint8Array(view.buffer);
    };
    index.push(header(0x02014b50, 16), path);
    parts.push(header(0x04034b50, 0), path, bytes);
    at += 30 + path.length + bytes.length;
  }
  const size = index.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return [...parts, ...index, new Uint8Array(end.buffer)];
};
