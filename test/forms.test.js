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
  assert.equal(pages.length,24);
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

test('Brochure sectors and project details follow the published sequence',()=>{
  const html=fs.readFileSync('public/projects.html','utf8');
  const groups=html.split('<details class="sector-group"').slice(1);
  const titles=['Blue Economy','Environment and Urban Infra Management','Tunnels, Bridges &amp; Structures','Dams, Dykes &amp; Hydraulic Structures','Telecom Infrastructure','Structural Health Monitoring','Renewable Energy','Water Resource Engineering','Structures'];
  assert.deepEqual(groups.map(g=>g.match(/<span>(.*?)<\/span>/)[1]),titles);
  const cards=[...html.matchAll(/<article class="work entry" data-group="(\d)" id="([^"]+)">([\s\S]*?)<\/article>/g)];
  const ids=new Set(cards.map(m=>m[2]));
  assert.equal(cards.length,35);
  assert.equal(ids.size,35);
  assert.deepEqual(groups.map((g,i)=>cards.filter(c=>Number(c[1])===i+1).length),[1,8,9,2,1,1,1,7,5]);
  for(const [,ref] of html.matchAll(/data-ref="([^"]+)"/g)) assert.ok(ids.has(ref));
  for(const card of cards) assert.match(card[3],/<div class="brief" hidden><h3>.+<\/h3>.*<p>.+<\/p>/);
  for(const name of ['Damanganga','Polavaram','Buckingham','Kalpasar','Mulund','BharatNet']){
    const item=cards.find(c=>c[3].split('</strong>')[0].includes(name));
    assert.ok(item[3].split('class="brief"')[1].includes(name));
  }
});

test('Resources, legal links and published staff profiles',()=>{
  const page=name=>fs.readFileSync('public/'+name+'.html','utf8');
  const resources=page('resources');
  const files=[...resources.matchAll(/href="(policies\/[^"]+\.pdf)"/g)];
  assert.equal(new Set(files.map(m=>m[1])).size,15);
  for(const [,file] of files) assert.equal(fs.readFileSync('public/'+file).toString('ascii',0,5),'%PDF-');
  assert.equal((resources.split('<main>')[1].split('</main>')[0].match(/<summary>/g)||[]).length,0);
  for(const [name,count] of Object.entries({'our-teams':15,'technical-experts':9,'core-team':6,'our-leadership':2})){
    const html=page(name);
    assert.doesNotMatch(html,/Sanjay Sharma|Madhuri Kandalkar/i);
    assert.equal(html.match(/<article>/g).length,count);
    const hasCoreTeam = name === "our-teams" || name === "core-team";
    if(hasCoreTeam) assert.match(html,/Mr[.] Ambuj Nayan[\s\S]*?<\/article><article><img src="images\/team\/director-technical.png"[^>]*><div class="identity"><h3>Mr[.] Shivendra Kumar<\/h3><div class="role">Advisor \(Technical - Tunnels\)/);
    if(name === "our-teams" || name === "technical-experts") assert.ok(html.includes("<h3>Pravin Dubey</h3>"));
    assert.equal(html.match(/<summary><span>View profile<\/span><\/summary>/g).length,count);
  }
  for(const file of fs.readdirSync('public').filter(f=>f.endsWith('.html'))){
    const html=fs.readFileSync('public/'+file,'utf8');
    for(const path of ['privacy-policy','copyright-notice','resources']) assert.ok(html.includes('href="'+path+'.html"'),file);
  }
});
test('Brochure photos, services and clients are included in the review pages',()=>{
  const read=name=>fs.readFileSync('public/'+name+'.html','utf8');
  const about=read('about-us'),projects=read('projects'),home=read('index');
  for(const page of [read("our-services"),home]){
    assert.equal(page.split('class="service-grid">')[1].split('</div></div>')[0].match(/<strong>/g).length,8);
  }
  for(const key of ['amit','manisha'])assert.ok(read('our-leadership').includes('images/brochure/'+key+'.webp'));
  assert.equal(projects.match(/class="sector-visual /g).length,9);
  assert.doesNotMatch(projects,/class="client-list"|id="clients"/);
  assert.ok(!about.includes('projects.html#clients'));
  const strip=home.split('class="wrap partners"')[1].split('</main>')[0];
  const logos=[...strip.matchAll(/<img [^>]*src="(images\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(logos.length,34);
  assert.equal(new Set(logos).size,34);
  assert.equal(logos.filter(src=>src.startsWith('images/brochure/')).length,21);
  assert.ok(logos.includes('images/dmrc.png'));
  assert.deepEqual(logos.slice(27),["images/clients/morth.png","images/clients/pwd-daman-diu.png","images/clients/uusdip.png","images/clients/gpm.jpeg","images/clients/hi-tech-agro.png","images/clients/rithwik.png","images/clients/universal-mep.png"]);
  for(const src of logos)assert.ok(fs.existsSync('public/'+src));
});

test('Home shows the complete approved milestones and Who We Are omits them',()=>{
  const home = fs.readFileSync('public/index.html','utf8');
  const who = fs.readFileSync('public/who-we-are.html','utf8');
  const section = home.match(/<ol class="journey">[\s\S]*?<\/ol>/)[0];
  assert.doesNotMatch(who,/id="milestones"|class="journey"/);
  assert.deepEqual([...section.matchAll(/datetime="(\d+)"/g)].map(m=>Number(m[1])),[2026,2025,2024,2022,2021,2020,2019,2018,2017,2016,2015]);
  for(const key of ['IIT Madras','NHIDCL','BharatNet','Blue Economy','Sudarshan Setu']) assert.ok(section.includes(key));
});
