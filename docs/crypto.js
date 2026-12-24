/* Decks are encrypted to a public key. The matching private key is stored encrypted with the password. */
const C = crypto.subtle, RSA = {name:'RSA-OAEP', hash:'SHA-256'}, HEAD = 384;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function unlock(password){
  const k = await (await fetch('key.json', {cache:'no-cache'})).json();
  const base = await C.importKey('raw', new TextEncoder().encode(password.trim()), 'PBKDF2', false, ['deriveKey']);
  const aes = await C.deriveKey({name:'PBKDF2', hash:'SHA-256', salt:b64(k.salt), iterations:k.iterations}, base, {name:'AES-GCM', length:256}, false, ['decrypt']);
  const pkcs8 = new Uint8Array(await C.decrypt({name:'AES-GCM', iv:b64(k.iv)}, aes, b64(k.data)));
  let s = ''; pkcs8.forEach(x => s += String.fromCharCode(x)); return btoa(s);
}
const store = {
  get: () => sessionStorage.getItem('deckkey') || localStorage.getItem('deckkey'),
  set: (k, keep) => (keep ? localStorage : sessionStorage).setItem('deckkey', k),
  clear: () => { sessionStorage.removeItem('deckkey'); localStorage.removeItem('deckkey'); }
};
const privateKey = s => C.importKey('pkcs8', b64(s), RSA, false, ['decrypt']);
async function open_(bytes, key){
  const raw = await C.decrypt(RSA, key, bytes.slice(0, HEAD));
  const aes = await C.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const gz = await C.decrypt({name:'AES-GCM', iv:bytes.slice(HEAD, HEAD + 12)}, aes, bytes.slice(HEAD + 12));
  return new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
async function loadDeck(id, key){
  if(!/^[a-z0-9]+$/.test(id)) throw new Error('Unknown presentation');
  const r = await fetch(`decks/${id}.bin`, {cache:'no-cache'});
  if(!r.ok) throw new Error('This presentation could not be loaded.');
  return open_(new Uint8Array(await r.arrayBuffer()), key);
}
