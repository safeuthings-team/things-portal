"use strict";

// 이미 압축된 문서 형식은 재압축하지 않고 ZIP에 담는다.
// 한 파일씩 읽고 CRC를 계산해 전체 파일을 한 번에 배열로 복사하지 않는다.
async function documentZip(files, fetchFile, progress) {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
    table[n] = c;
  }
  const body = [], directory = [];
  const now = new Date();
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  let offset = 0, directorySize = 0;
  const tooLarge = () => new Error("ZIP 용량 한도를 초과했습니다. 형식별로 받아 주세요.");
  if (files.length >= 65535 || files.reduce((n, f) => n + (f.size || 0), 0) >= 0xffffffff) throw tooLarge();
  for (const [index, file] of files.entries()) {
    const name = new TextEncoder().encode((file.fileName || file.path.split("/").pop()).replace(/[\\/:]/g, "_"));
    const report = bytes => progress(index + 1, file, bytes);
    report(0);
    const reader = (await fetchFile(file)).body.getReader();
    const parts = [];
    let size = 0, crc = -1;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (let i = 0; i < value.length; i++) crc = table[(crc ^ value[i]) & 255] ^ (crc >>> 8);
      size += value.length;
      parts.push(value);
      report(size);
    }
    if (file.size >= 0 && file.size !== size) throw new Error("파일 크기가 변경되었습니다. 목록을 새로 고쳐 주세요.");
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true); // UTF-8 파일명
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, ~crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
    central.setUint32(42, offset, true);
    body.push(local, name, new Blob(parts));
    directory.push(central, name);
    offset += 30 + name.length + size;
    directorySize += 46 + name.length;
    if (offset + directorySize >= 0xffffffff) throw tooLarge();
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...directory, end], { type: "application/zip" });
}
