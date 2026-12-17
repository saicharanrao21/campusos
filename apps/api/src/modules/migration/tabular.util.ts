import { BadRequestException } from '@nestjs/common';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const MAX_XML_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function encodeXmlEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseCsvRecords(csvRaw: string): { headers: string[]; rows: Record<string, string>[] } {
  const clean = csvRaw.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!;
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) matrix.push(row);
      row = [];
      cell = '';
      if (matrix.length > MAX_ROWS + 1) {
        throw new BadRequestException(`CSV exceeds maximum row limit of ${MAX_ROWS}`);
      }
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) matrix.push(row);

  if (matrix.length < 2) {
    throw new BadRequestException('Tabular file must contain a header row and at least one data row');
  }

  const headers = matrix[0]!.map((h, idx) => (h.trim() ? h.trim() : `col_${idx + 1}`));
  const rows = matrix.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function indexToColLetters(idx: number): string {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function extractZipEntries(zipBuf: Buffer): Map<string, string> {
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i -= 1) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new BadRequestException('Invalid XLSX archive: missing ZIP end-of-central-directory');
  }

  const entryCount = zipBuf.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const files = new Map<string, string>();

  for (let i = 0; i < entryCount; i += 1) {
    if (cdOffset + 46 > zipBuf.length || zipBuf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(cdOffset + 10);
    const compSize = zipBuf.readUInt32LE(cdOffset + 20);
    const uncompSize = zipBuf.readUInt32LE(cdOffset + 24);
    const nameLen = zipBuf.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuf.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuf.readUInt16LE(cdOffset + 32);
    const localHdrOffset = zipBuf.readUInt32LE(cdOffset + 42);
    const name = zipBuf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (name !== 'xl/sharedStrings.xml' && !name.startsWith('xl/worksheets/sheet1')) {
      continue;
    }
    if (uncompSize > MAX_XML_BYTES || compSize > MAX_XML_BYTES) {
      throw new BadRequestException('XLSX entry exceeds maximum safety size limit');
    }

    const lfhNameLen = zipBuf.readUInt16LE(localHdrOffset + 26);
    const lfhExtraLen = zipBuf.readUInt16LE(localHdrOffset + 28);
    const dataStart = localHdrOffset + 30 + lfhNameLen + lfhExtraLen;
    const rawSlice = zipBuf.subarray(dataStart, dataStart + compSize);

    let outBuf: Buffer;
    if (method === 0) {
      outBuf = rawSlice;
    } else if (method === 8) {
      outBuf = inflateRawSync(rawSlice, { maxOutputLength: MAX_XML_BYTES });
    } else {
      throw new BadRequestException(`Unsupported XLSX compression method ${method}`);
    }
    files.set(name, outBuf.toString('utf8'));
  }

  return files;
}

export function parseXlsxBase64(base64Raw: string): { headers: string[]; rows: Record<string, string>[] } {
  const cleanB64 = base64Raw.replace(/^data:[^;]+;base64,/, '').trim();
  const buf = Buffer.from(cleanB64, 'base64');
  const entries = extractZipEntries(buf);

  const sharedStringsXml = entries.get('xl/sharedStrings.xml') ?? '';
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    const siMatches = sharedStringsXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) ?? [];
    for (const si of siMatches) {
      const tMatches = [...si.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
        decodeXmlEntities(m[1] ?? ''),
      );
      sharedStrings.push(tMatches.join(''));
    }
  }

  const sheetXml = entries.get('xl/worksheets/sheet1.xml');
  if (!sheetXml) {
    throw new BadRequestException('XLSX workbook is missing xl/worksheets/sheet1.xml');
  }

  const matrix: string[][] = [];
  const rowMatches = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) ?? [];
  for (const rXml of rowMatches) {
    const rowCells: string[] = [];
    const cellMatches = rXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g);
    for (const cMatch of cellMatches) {
      const attrs = cMatch[1] ?? '';
      const inner = cMatch[2] ?? '';
      const refMatch = attrs.match(/\br="([A-Z0-9]+)"/);
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const colIdx = refMatch?.[1] ? colRefToIndex(refMatch[1]) : rowCells.length;

      let value: string;
      if (typeMatch?.[1] === 'inlineStr') {
        const t = inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        value = decodeXmlEntities(t?.[1] ?? '');
      } else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/);
        const rawVal = v?.[1] ?? '';
        if (typeMatch?.[1] === 's') {
          const sIdx = Number.parseInt(rawVal, 10);
          value = Number.isFinite(sIdx) ? (sharedStrings[sIdx] ?? '') : '';
        } else {
          value = decodeXmlEntities(rawVal);
        }
      }
      rowCells[colIdx] = value.trim();
    }
    if (rowCells.some((c) => c && c.length > 0)) {
      matrix.push(rowCells);
    }
    if (matrix.length > MAX_ROWS + 1) {
      throw new BadRequestException(`XLSX exceeds maximum row limit of ${MAX_ROWS}`);
    }
  }

  if (matrix.length < 2) {
    throw new BadRequestException('XLSX worksheet must contain a header row and at least one data row');
  }

  const headers = matrix[0]!.map((h, idx) => (h?.trim() ? h.trim() : `col_${idx + 1}`));
  const rows = matrix.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });

  return { headers, rows };
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildXlsxBase64(headers: string[], records: Record<string, unknown>[]): string {
  const allRows: string[][] = [
    headers,
    ...records.map((rec) => headers.map((h) => String(rec[h] ?? ''))),
  ];

  const rowsXml = allRows
    .map((cells, rIdx) => {
      const cellsXml = cells
        .map((val, cIdx) => {
          const ref = `${indexToColLetters(cIdx)}${rIdx + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t>${encodeXmlEntities(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  const files: { name: string; content: string }[] = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`,
    },
  ];

  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const rawBuf = Buffer.from(f.content, 'utf8');
    const compBuf = deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(8, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0, 8);
    cdh.writeUInt16LE(8, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compBuf.length, 20);
    cdh.writeUInt32LE(rawBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    localParts.push(lfh, nameBuf, compBuf);
    cdParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, cdBuf, eocd]).toString('base64');
}

export function buildCsvString(headers: string[], records: Record<string, unknown>[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.map(esc).join(','),
    ...records.map((r) => headers.map((h) => esc(r[h])).join(',')),
  ];
  return lines.join('\n');
}
