/**
 * Schreibt die 4-Bit-Gewichte des Handy-Modells zurück in das normale Modell. Beide rechnen danach
 * gleich, aber eine Grafikkarte ist mit normalen Gewichten rund viermal so schnell.
 * Aufruf: node scripts/erkennung/entpacken.mjs <q4.onnx> <normal.onnx> <ziel.onnx>
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , packedFile, plainFile, targetFile] = process.argv;

/** Liest die Felder einer Protobuf-Nachricht: Nummer, Wert oder Bereich in der Datei. */
function* fields(bytes, start, end) {
  let at = start;
  const varint = () => {
    let value = 0;
    let factor = 1;
    for (;;) {
      const byte = bytes[at];
      at += 1;
      value += (byte & 127) * factor;
      if (byte < 128) return value;
      factor *= 128;
    }
  };
  while (at < end) {
    const tag = varint();
    const type = tag % 8;
    const number = Math.floor(tag / 8);
    if (type === 0) yield { number, value: varint() };
    else if (type === 2) {
      const length = varint();
      yield { number, start: at, end: at + length };
      at += length;
    } else {
      yield { number, start: at, end: at + (type === 1 ? 8 : 4) };
      at += type === 1 ? 8 : 4;
    }
  }
}
const textOf = (bytes, { start, end }) => bytes.toString('utf8', start, end);
const all = (bytes, range, number) =>
  [...fields(bytes, range.start, range.end)].filter((field) => field.number === number);

/** Feldnummern aus onnx.proto: Modell.graph 7, Graph.node 1, Graph.initializer 5. */
function readGraph(file) {
  const bytes = readFileSync(file);
  const [graph] = all(bytes, { start: 0, end: bytes.length }, 7);
  const tensors = new Map(
    all(bytes, graph, 5).map((range) => {
      const parts = [...fields(bytes, range.start, range.end)];
      const name = textOf(
        bytes,
        parts.find(({ number }) => number === 8),
      );
      const dims = parts.flatMap(({ number, value, start, end }) => {
        if (number !== 1) return [];
        return value === undefined ? [...bytes.subarray(start, end)] : [value];
      });
      return [name, { dims, raw: parts.find(({ number }) => number === 9) }];
    }),
  );
  const nodes = all(bytes, graph, 1).map((range) => {
    const attributes = all(bytes, range, 5).map((attribute) => {
      const parts = [...fields(bytes, attribute.start, attribute.end)];
      const name = parts.find(({ number }) => number === 1);
      return [textOf(bytes, name), parts.find(({ number }) => number === 3)?.value];
    });
    return {
      type: textOf(bytes, all(bytes, range, 4)[0]),
      inputs: all(bytes, range, 1).map((input) => textOf(bytes, input)),
      outputs: all(bytes, range, 2).map((output) => textOf(bytes, output)),
      attributes: Object.fromEntries(attributes),
    };
  });
  return { bytes, tensors, nodes };
}

const packed = readGraph(packedFile);
const plain = readGraph(plainFile);
const plainWeights = new Map(
  plain.nodes
    .filter(({ type }) => type === 'MatMul')
    .map(({ outputs, inputs }) => [outputs[0], inputs[1]]),
);
const slice = ({ bytes }, { raw }) => bytes.subarray(raw.start, raw.end);

let count = 0;
for (const { type, inputs, outputs, attributes } of packed.nodes) {
  if (type !== 'MatMulNBits') continue;
  const { K: rows, N: columns, block_size: size, bits } = attributes;
  if (bits !== 4) throw new Error('Nur 4 Bit werden unterstützt');
  const target = plain.tensors.get(plainWeights.get(outputs[0]));
  if (!target) throw new Error(`Keine Gewichte für ${outputs[0]}`);
  const [data, scaleBytes] = [inputs[1], inputs[2]].map((name) =>
    slice(packed, packed.tensors.get(name)),
  );
  const zeroPoints = inputs[3] ? slice(packed, packed.tensors.get(inputs[3])) : null;
  const blocks = Math.ceil(rows / size);
  // Das Zielmodell rechnet mit 32 oder 16 Bit.
  const width = (target.raw.end - target.raw.start) / (rows * columns);
  if (width !== 4 && width !== 2) throw new Error(`Grösse von ${outputs[0]}`);
  const out = new DataView(new ArrayBuffer(rows * columns * width));
  const write = width === 4 ? out.setFloat32.bind(out) : out.setFloat16.bind(out);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const block = Math.floor(row / size);
      const inBlock = row % size;
      const byte = data[(column * blocks + block) * (size / 2) + (inBlock >> 1)];
      const value = inBlock % 2 ? byte >> 4 : byte & 15;
      const zeroByte = zeroPoints?.[column * Math.ceil(blocks / 2) + (block >> 1)];
      const zero = zeroByte === undefined ? 8 : block % 2 ? zeroByte >> 4 : zeroByte & 15;
      const scale = scaleBytes.readFloatLE((column * blocks + block) * 4);
      write((row * columns + column) * width, (value - zero) * scale, true);
    }
  }
  plain.bytes.set(new Uint8Array(out.buffer), target.raw.start);
  count += 1;
}
writeFileSync(targetFile, plain.bytes);
console.log(`${count} Schichten übertragen.`);
