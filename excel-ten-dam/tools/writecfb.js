const CFB = require('cfb'), fs = require('fs');
const [src, man, dst] = process.argv.slice(2);
const m = JSON.parse(fs.readFileSync(man));
const cfb = CFB.read(fs.readFileSync(src), {type: 'buffer'});
const root = cfb.FullPaths[0];
for (const p of m.delete) CFB.utils.cfb_del(cfb, root + p);
for (const [p, f] of Object.entries(m.write)) {
  const full = root + p;
  if (CFB.find(cfb, full)) CFB.utils.cfb_del(cfb, full);
  CFB.utils.cfb_add(cfb, full, fs.readFileSync(f));
}
fs.writeFileSync(dst, CFB.write(cfb, {type: 'buffer', fileType: 'cfb'}));
const chk = CFB.read(fs.readFileSync(dst), {type: 'buffer'});
console.log(chk.FullPaths.join('\n'));
