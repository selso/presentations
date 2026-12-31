// Usage (password is read from the DECK_PASSWORD variable, never from arguments):
//   node publish.mjs init                 create the site key (once)
//   node publish.mjs add private/<name>   build, encrypt and list a deck; no password needed
//   node publish.mjs draft private/<name> build offline.html only, publish nothing
//   node publish.mjs get <id> <folder>    decrypt a deck back to editable sources
//   node publish.mjs remove <id>          take a deck off the site
//   node publish.mjs password             change password (DECK_PASSWORD old, NEW_PASSWORD new)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import {createRequire} from 'node:module';
const C = crypto.subtle, RSA = {name:'RSA-OAEP', hash:'SHA-256'}, ROOT = import.meta.dirname, at = (...p) => path.join(ROOT, ...p);
const read = f => fs.readFileSync(f, 'utf8'), json = f => JSON.parse(read(f)), save = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + '\n');
const b64 = b => Buffer.from(b).toString('base64'), un = s => Buffer.from(s, 'base64'), rnd = n => crypto.getRandomValues(new Uint8Array(n));
const INDEX = at('docs/decks/index.json'), KEY = at('docs/key.json'), PUB = at('public-key.txt');
async function pwKey(pw, salt, iterations, use){
  if(!pw || pw.length < 12) throw new Error('Set a password of at least 12 characters.');
  const k = await C.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return C.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations}, k, {name:'AES-GCM', length:256}, false, [use]);
}
async function lock(pkcs8, pw){
  const salt = rnd(16), iv = rnd(12), iterations = 600000;
  save(KEY, {iterations, salt:b64(salt), iv:b64(iv), data:b64(await C.encrypt({name:'AES-GCM', iv}, await pwKey(pw, salt, iterations, 'encrypt'), pkcs8))});
}
async function unlock(pw){ const k = json(KEY); return C.decrypt({name:'AES-GCM', iv:un(k.iv)}, await pwKey(pw, un(k.salt), k.iterations, 'decrypt'), un(k.data)); }
async function seal(text){
  const pub = await C.importKey('spki', un(read(PUB).trim()), RSA, false, ['encrypt']), raw = rnd(32), iv = rnd(12);
  const aes = await C.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return Buffer.concat([await C.encrypt(RSA, pub, raw), iv, await C.encrypt({name:'AES-GCM', iv}, aes, zlib.gzipSync(text, {level:9}))].map(x => Buffer.from(x)));
}
async function open(bytes, pkcs8){
  const key = await C.importKey('pkcs8', pkcs8, RSA, false, ['decrypt']), raw = await C.decrypt(RSA, key, bytes.subarray(0, 384));
  const aes = await C.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return zlib.gunzipSync(Buffer.from(await C.decrypt({name:'AES-GCM', iv:bytes.subarray(384, 396)}, aes, bytes.subarray(396)))).toString();
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function build(dir, meta){
  const fonts = [['Carlito','Regular',400,'normal'],['Carlito','Bold',700,'normal'],['Carlito','Italic',400,'italic'],['Caladea','Regular',400,'normal'],['Caladea','Bold',700,'normal']]
    .map(([f, s, w, i]) => `@font-face{font-family:${f};font-weight:${w};font-style:${i};src:url(data:font/woff2;base64,${b64(fs.readFileSync(at('docs/fonts', `${f}-${s}.woff2`)))})}`).join('\n');
  const extra = path.join(dir, 'deck.css'), js = path.join(dir, 'deck.js'), parts = {LANG:meta.lang, TITLE:esc(meta.title), CSS:fonts + read(at('template/style.css')) + (fs.existsSync(extra) ? '\n/*deck*/' + read(extra) : ''),
    SLIDES:read(path.join(dir, 'slides.html')), NOTES:JSON.stringify(json(path.join(dir, 'notes.json'))).replace(/</g, '\\u003c'), PLAYER:(fs.existsSync(js) ? '/*deck.js*/' + read(js) + '/*end deck.js*/\n' : '') + read(at('template/player.js'))};
  return read(at('template/deck.html')).replace(/\{\{([A-Z]+)\}\}/g, (_, k) => parts[k]);
}
async function inspect(file){   // slide count and title-slide thumbnail
  const {chromium} = createRequire('/')('playwright'), b = await chromium.launch(), p = await b.newPage({viewport:{width:1280, height:720}, deviceScaleFactor:.5});
  await p.goto('file://' + path.resolve(file)); await p.evaluate(() => { document.body.classList.add('idle'); document.querySelector('#bar').style.display = 'none'; return document.fonts.ready; }); await p.waitForTimeout(500);
  const r = {slides:await p.locator('.stage > .s').count(), thumb:'data:image/jpeg;base64,' + b64(await p.screenshot({type:'jpeg', quality:80}))}; await b.close(); return r;
}
const [cmd, a, b] = process.argv.slice(2), {DECK_PASSWORD, NEW_PASSWORD} = process.env;
if(cmd === 'init'){
  if(fs.existsSync(KEY)) throw new Error('docs/key.json already exists. A new key would make existing decks unreadable.');
  const k = await C.generateKey({...RSA, modulusLength:3072, publicExponent:new Uint8Array([1, 0, 1])}, true, ['encrypt', 'decrypt']);
  await lock(await C.exportKey('pkcs8', k.privateKey), DECK_PASSWORD); fs.writeFileSync(PUB, b64(await C.exportKey('spki', k.publicKey)) + '\n');
} else if(cmd === 'password') await lock(await unlock(DECK_PASSWORD), NEW_PASSWORD);
else if(cmd === 'draft') fs.writeFileSync(path.join(a, 'offline.html'), build(a, json(path.join(a, 'meta.json'))));
else if(cmd === 'add'){
  const mf = path.join(a, 'meta.json'), meta = json(mf);
  if(!meta.id){ meta.id = Buffer.from(rnd(5)).toString('hex'); save(mf, meta); }
  const html = build(a, meta), file = path.join(a, 'offline.html'); fs.writeFileSync(file, html);
  const info = await inspect(file), notes = json(path.join(a, 'notes.json')).length;
  if(notes !== info.slides) throw new Error(`${info.slides} slides but ${notes} notes`);
  fs.writeFileSync(at('docs/decks', meta.id + '.bin'), await seal(html));
  const {id, ...pub} = meta, ix = json(INDEX); ix[id] = b64(await seal(JSON.stringify({...pub, ...info}))); save(INDEX, ix);
  console.log(`added ${id}: ${info.slides} slides`);
} else if(cmd === 'get'){
  const k = await unlock(DECK_PASSWORD), html = await open(fs.readFileSync(at('docs/decks', a + '.bin')), k), {slides, thumb, ...meta} = JSON.parse(await open(un(json(INDEX)[a]), k));
  fs.mkdirSync(b, {recursive:true}); save(path.join(b, 'meta.json'), {id:a, ...meta});
  fs.writeFileSync(path.join(b, 'slides.html'), html.match(/<main class="stage">\n([\s\S]*?)\n<\/main>/)[1]);
  fs.writeFileSync(path.join(b, 'notes.json'), html.match(/const NOTES=(\[.*\]);\n/)[1]);
  const css = html.match(/\n\/\*deck\*\/([\s\S]*?)<\/style>/); if(css) fs.writeFileSync(path.join(b, 'deck.css'), css[1]);
  const js = html.match(/\/\*deck\.js\*\/([\s\S]*?)\/\*end deck\.js\*\//); if(js) fs.writeFileSync(path.join(b, 'deck.js'), js[1]);
} else if(cmd === 'remove'){ const ix = json(INDEX); if(!ix[a]) throw new Error('No such deck'); delete ix[a]; save(INDEX, ix); fs.rmSync(at('docs/decks', a + '.bin')); }
else console.log(read(import.meta.filename).split('\n').slice(0, 7).join('\n'));
