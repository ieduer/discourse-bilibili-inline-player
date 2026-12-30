import { CFB } from "xlsx";
import { PreviewError } from "./errors.mjs";

function requireValid(condition, code = "CORRUPT") {
  if (!condition) throw new PreviewError(code);
}

function stream(file, name) {
  const data = CFB.find(file, "/" + name)?.content;
  requireValid(data?.length, "FORMAT_MISMATCH");
  return new DataView(Uint8Array.from(data).buffer);
}

// Read only the main story selected by the Word 97+ FIB and its active
// piece table. Scanning the compound file would expose stale edits/metadata.
function readStory(file, limits, checkDeadline) {
  const word = stream(file, "WordDocument");
  const flags = word.getUint16(10, true);
  requireValid(word.getUint16(0, true) === 0xa5ec && word.getUint16(2, true) >= 193, "FORMAT_MISMATCH");
  requireValid(!(flags & 0x8100), "ENCRYPTED");
  requireValid(word.getUint16(32, true) === 14 && word.getUint16(62, true) === 22);
  const length = word.getUint32(76, true);
  requireValid(length <= limits.maxHtmlChars, "TOO_LARGE");
  const table = stream(file, flags & 512 ? "1Table" : "0Table");
  let pos = word.getUint32(418, true);
  const end = pos + word.getUint32(422, true);
  requireValid(end <= table.byteLength);
  while (pos < end && table.getUint8(pos) === 1) {
    checkDeadline();
    pos += 3 + table.getUint16(pos + 1, true);
  }
  requireValid(pos + 5 <= end && table.getUint8(pos) === 2);
  const size = table.getUint32(pos + 1, true);
  pos += 5;
  const count = (size - 4) / 12;
  requireValid(pos + size === end && Number.isInteger(count) && count > 0);
  requireValid(count <= limits.maxEntries, "TOO_MANY_PARTS");
  const chunks = [];
  let cp = 0;
  for (let i = 0; i < count && cp < length; i++) {
    checkDeadline();
    requireValid(table.getUint32(pos + i * 4, true) === cp);
    const next = Math.min(length, table.getUint32(pos + i * 4 + 4, true));
    const fc = table.getUint32(pos + (count + 1) * 4 + i * 8 + 2, true);
    const compressed = Boolean(fc & 0x40000000);
    const start = (fc & 0x3fffffff) / (compressed ? 2 : 1);
    const bytes = (next - cp) * (compressed ? 1 : 2);
    requireValid(next > cp && Number.isInteger(start) && start + bytes <= word.byteLength);
    const data = new Uint8Array(word.buffer, word.byteOffset + start, bytes);
    chunks.push(new TextDecoder(compressed ? "windows-1252" : "utf-16le").decode(data));
    cp = next;
  }
  requireValid(cp === length);
  return chunks.join("");
}

export function readWps(bytes, limits, checkDeadline, slides = false) {
  const file = CFB.read(bytes, { type: "array" });
  requireValid(!file.FileIndex.some(e => /^(EncryptedPackage|EncryptionInfo)$/i.test(e.name)), "ENCRYPTED");
  requireValid(!file.FileIndex.some(e => /^(VBA|Macros|_VBA_PROJECT_CUR)$/i.test(e.name)), "MACRO_ENABLED");
  if (slides) return { format: "text", text: readOutline(file, limits, checkDeadline), outline: true };
  const story = readStory(file, limits, checkDeadline);
  // Keep field results, never the underlying instructions.
  let hidden = 0;
  const fields = [];
  const text = story.replace(/[\x00-\x1f]|[^\x00-\x1f]+/gu, token => {
    if (token === "\x13") {
      fields.push(true);
      hidden++;
    } else if (token === "\x14" && fields.at(-1)) {
      fields[fields.length - 1] = false;
      hidden--;
    } else if (token === "\x15") {
      if (fields.pop()) hidden--;
    } else if (!hidden) {
      if ("\r\n\v\f".includes(token)) return "\n";
      if ("\t\x07".includes(token)) return "\t";
      if (token.charCodeAt(0) >= 32) return token;
    }
    return "";
  }).trim();
  requireValid(text.length, "PARSE_FAILED");
  return { format: "text", text };
}

// Binary presentations store multiple edits. Resolve the current document
// through the persist directory, then read only its slide outline (instance
// zero), excluding masters, speaker notes and deleted slides.
function readOutline(file, limits, checkDeadline) {
  const user = stream(file, "Current User");
  requireValid(user.getUint32(12, true) === 0xe391c05f, "ENCRYPTED");
  const data = stream(file, "PowerPoint Document");
  const uint = offset => data.getUint32(offset, true);
  let remaining = limits.maxEntries;
  function record(at, end = data.byteLength) {
    checkDeadline();
    requireValid(--remaining >= 0, "TOO_MANY_PARTS");
    const next = at + 8 + uint(at + 4);
    requireValid(next <= end);
    return { type: data.getUint16(at + 2, true), instance: data.getUint16(at, true) >>> 4, start: at + 8, next };
  }
  function* children(parent) {
    for (let at = parent.start; at < parent.next;) {
      const item = record(at, parent.next);
      yield item;
      at = item.next;
    }
  }
  let edit = user.getUint32(16, true);
  let docId;
  let document;
  while (edit && !document) {
    const entry = record(edit);
    requireValid(entry.type === 4085 && entry.next >= entry.start + 28);
    docId ??= uint(entry.start + 16);
    const directory = record(uint(entry.start + 12));
    requireValid(directory.type === 6002);
    for (let p = directory.start; p < directory.next;) {
      const first = uint(p) & 0xfffff;
      const count = uint(p) >>> 20;
      p += 4;
      requireValid(count && p + count * 4 <= directory.next);
      if (docId >= first && docId < first + count) {
        document = record(uint(p + (docId - first) * 4));
        break;
      }
      p += count * 4;
    }
    const previous = uint(entry.start + 8);
    requireValid(previous < edit);
    edit = previous;
  }
  requireValid(document?.type === 1000);
  const slides = [];
  let chars = 0;
  for (const list of children(document)) {
    if (list.type !== 4080 || list.instance !== 0) continue;
    for (const item of children(list)) {
      if (item.type === 1011) {
        requireValid(slides.length < limits.maxSlides, "TOO_MANY_SLIDES");
        slides.push([]);
      } else if (item.type === 4000 || item.type === 4008) {
        requireValid(slides.length);
        const bytes = new Uint8Array(data.buffer, item.start, item.next - item.start);
        const text = new TextDecoder(item.type === 4000 ? "utf-16le" : "windows-1252").decode(bytes).trim();
        chars += text.length;
        requireValid(chars <= limits.maxHtmlChars, "TOO_LARGE");
        if (text) slides.at(-1).push(text);
      }
    }
  }
  requireValid(chars, "PARSE_FAILED");
  return slides.map((lines, i) => [String(i + 1), ...lines].join("\n")).join("\n\n");
}
