import fs from 'fs';
const src=fs.readFileSync(process.argv[2],'utf8');
const grab=(start,endRe)=>{const i=src.indexOf(start);const rest=src.slice(i);const m=rest.match(endRe);return rest.slice(0,m.index+m[0].length)};
const prodSrc=grab('const PRODUCTS=[',/\n\];/);
const metaSrc=grab('const META={',/\};/);
const catSrc=grab('const CATS=[',/\];/);
const PRODUCTS=eval(prodSrc.replace('const PRODUCTS=','(').replace(/;$/,'')+')');
const META=eval(metaSrc.replace('const META=','(').replace(/;$/,'')+')');
const CATS=eval(catSrc.replace('const CATS=','(').replace(/;$/,'')+')');
const q=s=>s==null?'null':"'"+String(s).replace(/'/g,"''")+"'";
const catNames={energy:{de:'Energy Drinks',en:'Energy drinks',ua:'Енергетики',ru:'Энергетики'},soft:{de:'Softdrinks',en:'Soft drinks',ua:'Безалкогольні напої',ru:'Безалкогольные напитки'},water:{de:'Wasser',en:'Water',ua:'Вода',ru:'Вода'},beer:{de:'Bier & Biermix',en:'Beer & beer mix',ua:'Пиво та пивні мікси',ru:'Пиво и пивные миксы'},sweet:{de:'Süßigkeiten',en:'Sweets',ua:'Солодощі',ru:'Сладости'},choco:{de:'Schokolade',en:'Chocolate',ua:'Шоколад',ru:'Шоколад'},snack:{de:'Snacks',en:'Snacks',ua:'Снеки',ru:'Снеки'},chips:{de:'Chips',en:'Crisps',ua:'Чипси',ru:'Чипсы'},intl:{de:'Internationale Produkte',en:'International',ua:'Міжнародні товари',ru:'Международные товары'},eis:{de:'Eis',en:'Ice cream',ua:'Морозиво',ru:'Мороженое'},other:{de:'Weitere',en:'More',ua:'Інше',ru:'Другое'},nuts:{de:'Nüsse',en:'Nuts',ua:'Горіхи',ru:'Орехи'},juice:{de:'Säfte',en:'Juices',ua:'Соки',ru:'Соки'},coffee:{de:'Kaffee & Tee',en:'Coffee & tea',ua:'Кава та чай',ru:'Кофе и чай'}};
let out=`-- =====================================================================
-- ZAPFZONE APP V1 · optional TEST catalog (same IDs as the app's built-in catalog)
-- Every product is marked is_test = true. Prices are TEST prices, not real ones.
-- Replace them with real data from the Control Center before going live.
-- Safe to run again: existing rows are left unchanged (on conflict do nothing).
-- =====================================================================
insert into public.categories (id, name, sort) values\n`;
const cats=CATS.filter(c=>c[0]!=='all').map(c=>c[0]);
['juice','coffee','nuts'].forEach(c=>{if(!cats.includes(c))cats.push(c)});
out+=cats.map((c,i)=>`  (${q(c)}, ${q(JSON.stringify(catNames[c]||{de:c}))}::jsonb, ${(i+1)*10})`).join(',\n')+'\non conflict (id) do nothing;\n\n';
out+='insert into public.products (id, category_id, name, brand, size_label, price_cents, old_price_cents, stock, is_test, is_alcohol, min_age, shippable, description) values\n';
out+=PRODUCTS.map(p=>{const m=META[p.id]||['Zone Basics',1];const off=m[2]||0;const base=Math.round(p.price*100);const now=off?Math.round(base*(100-off)/100):base;const alc=p.cat==='beer';const ship=p.cat!=='eis'&&!alc;
 return `  (${q(p.id)}, ${q(p.cat)}, ${q(p.name)}, ${q(m[0])}, ${q(p.size)}, ${now}, ${off?base:'null'}, ${p.stock|0}, true, ${alc}, ${alc?18:0}, ${ship}, ${q(JSON.stringify({de:p.desc}))}::jsonb)`}).join(',\n')+'\non conflict (id) do nothing;\n\n';
out+=`insert into public.coupons (code, percent_off, description, is_test) values
  ('ZONE10', 10, '{"de":"10 % auf Snacks & Getränke (Test)","en":"10% off snacks & drinks (test)","ua":"10 % на снеки та напої (тест)","ru":"10 % на снеки и напитки (тест)"}'::jsonb, true),
  ('ZONE5', 5, '{"de":"5 % Willkommensrabatt (Test)","en":"5% welcome discount (test)","ua":"5 % вітальна знижка (тест)","ru":"5 % приветственная скидка (тест)"}'::jsonb, true)
on conflict (code) do nothing;\n`;
fs.writeFileSync(process.argv[3],out);
console.log(PRODUCTS.length,'products',cats.length,'cats');
