const SPKI_HEADER = 24; // bytes, the same for all keys of this kind

/**
 * A key that Tricount asks for but doesn't use: requests aren't signed, so the private half
 * isn't kept.
 */
export async function newPublicKey(): Promise<string> {
  const { publicKey } = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", publicKey));
  const base64 = btoa(String.fromCharCode(...spki.slice(SPKI_HEADER)));
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN RSA PUBLIC KEY-----\n${lines.join("\n")}\n-----END RSA PUBLIC KEY-----\n`;
}
