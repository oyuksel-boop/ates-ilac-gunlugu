const ITER = 600_000
const te = new TextEncoder()
type Bytes = Uint8Array<ArrayBuffer>
export function toB64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
export const fromB64 = (s: string): Bytes => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))
const base = (secret: string, use: KeyUsage) => crypto.subtle.importKey('raw', te.encode(secret.normalize('NFC')), 'PBKDF2', false, [use])
const aesKey = async (secret: string, salt: Bytes, iterations: number) =>
  crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await base(secret, 'deriveKey'), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

// File layout: 4-byte magic, 4-byte header length, JSON header (authenticated), ciphertext.
const MAGIC = 'AIGY'
export async function encryptFile(plain: string, password: string): Promise<Bytes> {
  const salt = random(16)
  const iv = random(12)
  const header = te.encode(JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: toB64(salt), iv: toB64(iv) }))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, await aesKey(password, salt, ITER), te.encode(plain)))
  const out = new Uint8Array(8 + header.length + ct.length)
  out.set(te.encode(MAGIC))
  new DataView(out.buffer).setUint32(4, header.length)
  out.set(header, 8)
  out.set(ct, 8 + header.length)
  return out
}
export class BackupError extends Error { constructor(public kind: 'format' | 'version' | 'password') { super(kind) } }
export async function decryptFile(file: ArrayBuffer, password: string): Promise<string> {
  const b = new Uint8Array(file)
  if (b.length < 8 || new TextDecoder().decode(b.subarray(0, 4)) !== MAGIC) throw new BackupError('format')
  const n = new DataView(file).getUint32(4)
  let h: { v: number; iter: number; salt: string; iv: string }
  const header = b.slice(8, 8 + n)
  try { h = JSON.parse(new TextDecoder().decode(header)) } catch { throw new BackupError('format') }
  if (h.v !== 1) throw new BackupError('version')
  if (!(h.iter > 0 && h.iter <= 5_000_000)) throw new BackupError('format')
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(h.iv), additionalData: header }, await aesKey(password, fromB64(h.salt), h.iter), b.slice(8 + n))
    return new TextDecoder().decode(pt)
  } catch { throw new BackupError('password') }
}

async function hash(secret: string, salt: Bytes) {
  return toB64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 300_000 }, await base(secret, 'deriveBits'), 256)))
}
export async function makePin(pin: string) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const recovery = [...random(10)].map(x => alphabet[x % alphabet.length]).join('')
  const s1 = random(16)
  const s2 = random(16)
  return { recovery, pin: { salt: toB64(s1), hash: await hash(pin, s1), recoverySalt: toB64(s2), recoveryHash: await hash(recovery, s2) } }
}
export const checkSecret = async (secret: string, salt: string, expected: string) => (await hash(secret, fromB64(salt))) === expected
