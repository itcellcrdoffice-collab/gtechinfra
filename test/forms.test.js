import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import handler from '../api/forms.js';

const url = 'https://example.test/api/forms';
const send = (body, path='', origin='https://example.test') =>
  handler.fetch(new Request(url+path,{method:'POST',body,headers:{origin}}));
const contact = new URLSearchParams({name:'Tester',email:'tester@example.org',comment:'Question'});

test('All public HTML pages and local links are present',()=>{
  const config = JSON.parse(fs.readFileSync('vercel.json'));
  const pages = fs.readdirSync('public').filter(f=>f.endsWith('.html'));
  assert.equal(pages.length,15);
  for(const page of pages){
    const text = fs.readFileSync('public/'+page,'utf8').replace(/<!--[\s\S]*?-->/g,'');
    assert.doesNotMatch(text,/<form [^>]*action="(?!\/api\/forms)/);
    for(const [,link] of text.matchAll(/(?:href|src)="([^"?#:]+)"/g)){
      if(link.startsWith('//')) continue;
      const rewrite=config.rewrites.find(r=>r.source==='/'+link);
      assert.ok(fs.existsSync('public/'+(rewrite?.destination||link)),page+' '+link);
    }
  }
  assert.ok(!fs.readdirSync('public',{recursive:true}).some(f=>f.endsWith('.php')));
});
test('Methods, origins, invalid email and missing secrets fail closed',async()=>{
  delete process.env.RESEND_API_KEY;
  assert.equal((await handler.fetch(new Request(url))).status,405);
  assert.equal((await send(contact,'','https://other.test')).status,403);
  assert.equal((await send(new URLSearchParams({name:'T',email:'bad'}))).status,400);
  assert.equal((await send(contact)).status,503);
});
test('Simulate provider rejection, accepted enquiries and career submissions',async t=>{
  process.env.RESEND_API_KEY='test';
  process.env.MAIL_FROM='forms@example.test';
  let mail;
  const provider=t.mock.method(globalThis,'fetch',async (endpoint,opts)=>{
    mail=JSON.parse(opts.body);
    return Response.json({id:'mock'});
  });
  provider.mock.mockImplementationOnce(async()=>new Response(null,{status:429}));
  assert.equal((await send(contact)).status,502);
  const result=await send(contact);
  assert.equal(result.status,303);
  assert.equal(result.headers.get('location'),'/thank-you.html');
  assert.deepEqual(mail.to,['info@gtechinfra.in']);
  assert.match(mail.text,/Question/);
  const form=new FormData();
  for(const [k,v] of contact) form.set(k,v);
  for(const key of ['last_name','phone','address','highest_qual','post_applied_for'])form.set(key,'sample');
  const apply=async()=> (await send(form,'?career=1')).status;
  assert.equal(await apply(),400);
  form.set('attachment',new Blob(['invalid']),'bad.pdf');
  assert.equal(await apply(),400);
  form.set('attachment',new Blob(['%PDF-1.4 sample']),'test.pdf');
  assert.equal(await apply(),303);
  assert.equal(mail.attachments[0].filename,'resume.pdf');
  assert.equal(provider.mock.callCount(),3);
});

test('Portfolio has 33 distinct project records in the correct sectors',()=>{
  const html=fs.readFileSync('public/projects.html','utf8');
  const cards=[...html.matchAll(/<article class="work [^"]+" data-group="(\d)" id="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.equal(new Set(cards.map(m=>m[2])).size,33);
  assert.deepEqual(['0','1','2','3'].map(id=>cards.filter(m=>m[1]===id).length),[18,12,1,2]);
  for(const card of cards) assert.match(card[3],/<div class="brief" hidden><h3>.+<\/h3>.*<p>.+<\/p>/);
  assert.match(cards.find(m=>m[1]==='2')[3],/Ambedkar/);
  assert.match(cards.find(m=>m[1]==='3')[3],/Smart Waste/);
});

test('Resources, legal links and published staff profiles',()=>{
  const page=name=>fs.readFileSync('public/'+name+'.html','utf8');
  const resources=page('resources');
  const files=[...resources.matchAll(/href="(policies\/[^"]+\.pdf)"/g)];
  assert.equal(new Set(files.map(m=>m[1])).size,12);
  for(const [,file] of files) assert.equal(fs.readFileSync('public/'+file).toString('ascii',0,5),'%PDF-');
  assert.equal(resources.split('<main>')[1].split('</main>')[0].match(/<summary>/g).length,3);
  assert.equal(page('about-us').match(/<article>/g).length,17);
  for(const file of fs.readdirSync('public').filter(f=>f.endsWith('.html'))){
    const html=fs.readFileSync('public/'+file,'utf8');
    for(const path of ['privacy-policy','copyright-notice','resources']) assert.ok(html.includes('href="'+path+'.html"'),file);
  }
});
