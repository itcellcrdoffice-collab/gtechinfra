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
  const search = one('#portfolio-search');
  const modal = one('#project-info');
  const groups = all('.sector-group');
  const selector = one('#sector-select');
  const toggle = one('.toggle-groups');
  const visible = () => groups.filter(g => !g.hidden);
  const target = el => el.dataset.ref ? document.getElementById(el.dataset.ref) : el;
  function updateToggle() {
    const shown = visible();
    toggle.hidden = !shown.length;
    toggle.textContent = shown.every(g=>g.open) ? 'Collapse all' : 'Expand all';
  }
  function filter() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = new Set();
    for (const group of groups) {
      const selected = !selector.value || selector.value === group.dataset.number;
      const context = group.querySelector('summary').textContent+' '+group.querySelector('p').textContent;
      let matches = 0;
      for (const row of group.querySelectorAll('.work, .related')) {
        const work = target(row);
        const text = (context+' '+work.textContent).toLowerCase();
        row.hidden = !selected || !words.every(w=>text.includes(w));
        if (!row.hidden) {found.add(work); matches++}
      }
      group.hidden = !matches;
      group.open = !!matches && (!!words.length || !!selector.value || group === groups[0]);
    }
    one('#total').textContent = found.size + (found.size === 1 ? ' project' : ' projects');
    one('#empty').hidden = found.size > 0;
    updateToggle();
  }
  groups.forEach(g=>g.ontoggle=updateToggle);
  toggle.onclick=()=>{
    const open=visible().some(g=>!g.open);
    visible().forEach(g=>g.open=open);
    updateToggle();
  };
  selector.onchange=filter;
  search.oninput=filter;
  one('#empty button').onclick=()=>{selector.value='';search.value='';filter();search.focus()};
  all('.related').forEach(b=>b.onclick=()=>openWork(target(b)));
  function openWork(work) {
    modal.querySelector('.kicker').textContent = work.querySelector('.work-label').textContent;
    one('#work-title').textContent = work.querySelector('strong').textContent;
    modal.querySelector('.full').replaceChildren(...work.querySelector('.brief').cloneNode(true).childNodes);
    modal.showModal();
    modal.scrollTop=0;
  }
  works.forEach(work=>work.querySelector('button').onclick=()=>openWork(work));
  const linked = works.find(work=>'#'+work.id === location.hash);
  filter();
  if(linked){linked.closest("details").open=true;openWork(linked)}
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


