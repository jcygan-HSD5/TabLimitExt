"use strict";

const crypto = require("node:crypto");

// CRX3 uses length-delimited protobuf fields for its proofs and signed header.
function fields(buffer) {
  let offset = 0;
  const result = new Map();
  function varint() {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      if (offset >= buffer.length) throw new Error("Truncated CRX protobuf.");
      const byte = buffer[offset++];
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    throw new Error("Invalid CRX protobuf integer.");
  }
  while (offset < buffer.length) {
    const tag = varint();
    if ((tag & 7) !== 2) throw new Error("Unexpected CRX protobuf wire type.");
    const length = varint();
    if (offset + length > buffer.length) throw new Error("Truncated CRX protobuf field.");
    const number = Math.floor(tag / 8);
    const values = result.get(number) || [];
    values.push(buffer.subarray(offset, offset + length));
    result.set(number, values);
    offset += length;
  }
  return result;
}

function verifyCrx(buffer, expectedPublicKey) {
  if (buffer.length < 12 || buffer.toString("ascii", 0, 4) !== "Cr24" || buffer.readUInt32LE(4) !== 3) {
    throw new Error("Expected a CRX3 package.");
  }
  const headerLength = buffer.readUInt32LE(8);
  if (12 + headerLength >= buffer.length) throw new Error("Truncated CRX3 package.");
  const header = fields(buffer.subarray(12, 12 + headerLength));
  const signedHeader = header.get(10000)?.[0];
  const proofBytes = header.get(2)?.[0];
  if (!signedHeader || !proofBytes) throw new Error("Missing CRX3 signed data or RSA proof.");
  const proof = fields(proofBytes);
  const publicKey = proof.get(1)?.[0];
  const signature = proof.get(2)?.[0];
  const signedId = fields(signedHeader).get(1)?.[0];
  if (!publicKey || !signature || !signedId) throw new Error("Missing CRX3 identity or signature.");
  if (publicKey.toString("base64") !== expectedPublicKey) throw new Error("Unexpected CRX3 package identity.");
  const hash = crypto.createHash("sha256").update(publicKey).digest().subarray(0, 16);
  if (!hash.equals(signedId)) throw new Error("CRX3 signed ID does not match its public key.");
  const length = Buffer.alloc(4);
  length.writeUInt32LE(signedHeader.length);
  const zip = buffer.subarray(12 + headerLength);
  const signed = Buffer.concat([Buffer.from("CRX3 SignedData\0"), length, signedHeader, zip]);
  const key = crypto.createPublicKey({ key: publicKey, type: "spki", format: "der" });
  if (!crypto.verify("sha256", signed, key, signature)) throw new Error("Invalid CRX3 signature.");
  const id = hash.toString("hex").replace(/[0-9a-f]/g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));
  return { id, zip };
}

module.exports = { verifyCrx };
