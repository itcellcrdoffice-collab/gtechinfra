const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const menu=one('.menu'), nav=one('.bar nav');
function expand(open){
 nav.classList.toggle('open',open);
 menu.setAttribute('aria-expanded',open);
 menu.textContent=open?'×':'☰';
}
menu.onclick=()=>expand(!nav.classList.contains('open'));
for(const a of all('nav a')) if(a.pathname===location.pathname || (location.pathname.endsWith('/') && a.href.endsWith('index.html'))) a.setAttribute('aria-current','page');
document.addEventListener('click',e=>{
 if(!e.target.closest('.bar')) expand(false);
 all('nav details').forEach(d=>{if(!d.contains(e.target))d.open=false});
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){expand(false);all('nav details').forEach(d=>d.open=false)}
});
one('[data-open]').onclick=()=>one('#inquiry').showModal();
all('dialog').forEach(d=>{
 d.querySelector('.closeX').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d)d.close()};
 d.onclose=()=>d.querySelector('video')?.pause();
});
function carousel(root,length,render){
 let i=0;
 all(root+' .controls button').forEach((button,n)=>button.onclick=()=>{
  i=(i+(n?1:-1)+length)%length;
  render(i);
 });
}
if(one('.scene')){
 const slides=[['crossing.png','Bridges & Structures','bridges'],['water-banner.jpg','Water & Environment','water'],['transport-banner.jpg','Transport','transport']];
 carousel('.hero',3,i=>{
  const [pic,label,path]=slides[i];
  one('.scene').src='images/'+pic;
  one('.meter b').textContent='0'+(i+1);
  one('.meter').style.setProperty('--pos',(i+1)*100/3+'%');
  one('.caption').textContent=label+' ↗';
  one('.caption').href='sectors-'+path+'.html';
 });
 carousel('.voices',all('.voices article').length,i=>all('.voices article').forEach((a,n)=>a.hidden=i!==n));
 one('.film').onclick=()=>{one('#film').showModal();one('#film video').play().catch(()=>{})};
}
if (one('.portfolio')) {
  const works = all('.work');
  const filters = all('[data-filter]');
  const search = one('#portfolio-search');
  const modal = one('#project-info');
  let sector = '-1';
  function filter() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for(const work of works) {
      const text = work.textContent.toLowerCase();
      work.hidden = (sector !== '-1' && work.dataset.group !== sector) ||
        !words.every(word => text.includes(word));
      if (!work.hidden) count++;
    }
    filters.forEach(b=>b.setAttribute('aria-pressed', b.dataset.filter === sector));
    one('#total').textContent = count + (count === 1 ? ' project' : ' projects');
    one('#empty').hidden = count > 0;
  }
  filters.forEach(b=>b.onclick=()=>{sector=b.dataset.filter; filter()});
  search.oninput=filter;
  one('#empty button').onclick=()=>{sector='-1';search.value='';filter();search.focus()};
  function openWork(work) {
    modal.querySelector('.kicker').textContent = work.querySelector('.work-label').textContent;
    one('#work-title').textContent = work.querySelector('strong').textContent;
    modal.querySelector('.full').replaceChildren(...work.querySelector('.brief').cloneNode(true).childNodes);
    modal.showModal();
    modal.scrollTop=0;
  }
  works.forEach(work=>work.querySelector('button').onclick=()=>openWork(work));
  const linked = works.find(work=>'#'+work.id === location.hash);
  if(linked)openWork(linked);
  filter();
}
// Keep the partner strip scrollable by hand, including with reduced motion.
const partners = one('.partners');
if (partners) {
  const strip = partners.lastElementChild;
  const logos = [...strip.children];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.createElement('button');
  toggle.className = 'logo-motion';
  partners.firstElementChild.append(toggle);
  strip.tabIndex = 0;
  strip.setAttribute('role', 'region');
  strip.setAttribute('aria-label', 'Client logos');
  let visible = false, paused = motion.matches, hovering = false, frame, start, position = 0;
  const copies = logos.map(logo => {
    const copy = logo.cloneNode();
    copy.setAttribute('aria-hidden', 'true');
    return copy;
  });
  function move(now) {
    if (start != null) position += Math.min(now - start, 64) * 0.045;
    start = now;
    position %= copies[0].offsetLeft - logos[0].offsetLeft;
    strip.scrollLeft = position;
    frame = requestAnimationFrame(move);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    toggle.textContent = paused ? '▶  Play' : 'Ⅱ  Pause';
    toggle.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' logo scrolling');
    if (!visible || paused || hovering || document.hidden || document.activeElement === strip) return;
    if (!copies[0].isConnected) strip.append(...copies);
    position = strip.scrollLeft;
    start = null;
    frame = requestAnimationFrame(move);
  }
  toggle.onclick = () => { paused = !paused; syncMotion(); };
  strip.onpointerenter = e => { hovering = e.pointerType === 'mouse'; syncMotion(); };
  strip.onpointerleave = () => { hovering = false; syncMotion(); };
  strip.onpointerdown = e => { if (e.pointerType !== 'mouse') { paused = true; syncMotion(); } };
  strip.onfocus = strip.onblur = syncMotion;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncMotion(); }).observe(strip);
  motion.onchange = () => { paused = motion.matches; syncMotion(); };
  document.addEventListener('visibilitychange', syncMotion);
  syncMotion();
}


