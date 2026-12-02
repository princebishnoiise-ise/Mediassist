import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

function getEncryptionKey() {
  const configured = process.env.HEALTH_RECORDS_ENCRYPTION_KEY || "";
  if (!/^[\da-f]{64}$/i.test(configured)) {
    throw new Error("HEALTH_RECORDS_ENCRYPTION_KEY must be a 32-byte hexadecimal key.");
  }
  return Buffer.from(configured, "hex");
}

export function encryptHealthRecord(data: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encryptedData = Buffer.concat([cipher.update(data), cipher.final()]);
  return { encryptedData, iv, authTag: cipher.getAuthTag() };
}

export function decryptHealthRecord(data: Buffer, iv: Buffer, authTag: Buffer) {
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}
