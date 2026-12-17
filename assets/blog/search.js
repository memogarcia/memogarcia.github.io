import markup from './finder.html';
import {indexPages,excerpt,destination} from './find.js';

function marked(node,hit){
  node.replaceChildren();
  let start=0;
  if(hit.before)node.append('…');
  for(const [a,b] of hit.marks){
    if(b<=start)continue;
    if(a>start)node.append(hit.text.slice(start,a));
    const mark=document.createElement('mark');
    mark.textContent=hit.text.slice(Math.max(a,start),b);
    node.append(mark);
    start=b;
  }
  node.append(hit.text.slice(start));
  if(hit.after)node.append('…');
}
function part(parent,tag,cls,text){
  const el=document.createElement(tag);
  el.className=cls;
  if(text)el.textContent=text;
  parent.append(el);
  return el;
}
const dateFormat=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
const meta=(d,full=false)=>d.kind+(d.date?'  ·  '+(full?dateFormat.format(new Date(d.date)):d.date.slice(0,4)):'');
const snippet=(item,index,size)=>excerpt(item.passages[index]||{text:item.doc.lead},size);

export function setupSearch(){
  const trigger=document.querySelector('.site-header .search');
  const inline=document.querySelector('#search-page');
  const panel=document.createElement(inline?'section':'dialog');
  if(!trigger||(!inline&&!panel.showModal))return;
  panel.id='finder';
  panel.setAttribute('aria-label','Search Memo García’s site');
  // Static, bundled markup. Results and all query text use textContent.
  panel.innerHTML=markup;
  if(inline)inline.replaceChildren(panel);
  else {
    document.body.append(panel);
    trigger.setAttribute('aria-haspopup','dialog');
  }
  trigger.setAttribute('aria-controls','finder');
  const one=s=>panel.querySelector(s),all=s=>Array.from(panel.querySelectorAll(s));
  const input=one('#query'),list=one('#matches'),facets=all('[data-kind]'),total=one('.total');
  const small=matchMedia('(max-width:740px)');
  let find,results=[],active=-1,cursor=0,category='',newest=false,resetKind=false;
  function showHit(){
    const entry=results[active];
    if(!entry)return;
    const {passages,doc}=entry;
    const link=destination(entry,cursor);
    one('.preview-title').href=doc.url;
    one('.go').href=link;
    const label=doc.kind==='Project'?doc.title==='Birb'?'Open on GitHub':'Visit project':
      doc.kind==='Tool'?'Open tool':link!==doc.url?'Open passage':'Open '+doc.kind.toLowerCase();
    one('.go span').textContent=label;
    one('.hit-nav').hidden=!passages.length;
    one('.hit-counter').textContent=passages.length===1?'Matching passage':'Passage '+(cursor+1)+' of '+passages.length;
    one('.hit-prev').hidden=one('.hit-next').hidden=passages.length<2;
    const hit=passages[cursor],heading=doc.headings.get(hit?.section);
    one('.hit-heading').hidden=!heading||hit?.format==='heading';
    one('.hit-heading').textContent=heading||'';
    one('.passage').classList.toggle('code',hit?.format==='code');
    marked(one('.passage'),snippet(entry,cursor,hit?.format==='code'?284:460));
    one('.preview-scroll').scrollTop=0;
    list.children[active].href=link;
  }
  function select(index,scroll=false){
    if(!results.length)return;
    if(active!==index){
      const old=list.children[active];
      if(old){
        old.setAttribute('aria-selected','false');
        old.href=destination(results[active]);
      }
      cursor=0;active=index;
      const entry=results[active],el=list.children[active];
      el.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',el.id);
      one('.metadata').textContent=meta(entry.doc,true);
      marked(one('.preview-title'),{text:entry.doc.title,marks:entry.title});
      showHit();
    }
    if(scroll)list.children[active].scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function changeHit(dir){
    const count=results[active]?.passages.length;
    if(!count)return;
    cursor=(cursor+dir+count)%count;showHit();
  }
  function update(){
    const q=input.value.trim();
    if(inline){
      const url=new URL(location.href);
      if(q)url.searchParams.set('q',q);else url.searchParams.delete('q');
      if(url.href!==location.href)history.replaceState(null,'',url);
    }
    panel.classList.remove('reading');
    one('.erase').hidden=!input.value;
    facets.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===category)));
    if(!find)return;
    results=find(q,category);
    if(newest&&q)results.sort((a,b)=>b.doc.date.localeCompare(a.doc.date));
    const n=results.length;
    one('.order').hidden=!q||n<2;
    one('.order').textContent=newest?'Best match':'Newest first';
    one('.order').title='Sort by '+one('.order').textContent.toLowerCase();
    total.textContent=n+(n===1?' result':' results');
    one('.suggest').hidden=!!category||!!q;
    input.removeAttribute('aria-activedescendant');
    active=-1;cursor=0;
    one('.matches-col').hidden=one('.preview-col').hidden=n===0;
    one('.no-hits').hidden=n>0;
    list.replaceChildren();
    if(!n){
      const anywhere=category?find(q).length:0;
      resetKind=anywhere>0;
      one('.no-hits p').textContent=anywhere?'There are matches in other sections.':'Try fewer words or remove the quotes.';
      one('.reset-search').textContent=anywhere?'Show all results ('+anywhere+')':'Clear search';
      return;
    }
    const fragment=document.createDocumentFragment();
    results.forEach((entry,i)=>{
      const {doc,title}=entry;
      const el=part(fragment,'a','result');
      el.href=destination(entry);el.tabIndex=-1;
      el.id='result-'+i;el.dataset.index=i;
      el.setAttribute('role','option');el.setAttribute('aria-selected','false');
      part(el,'span','row-meta',meta(doc));
      marked(part(el,'span','result-title'),{text:doc.title,marks:title});
      marked(part(el,'span','summary'),snippet(entry,0,132));
      if(entry.passages.length>1)part(el,'span','passages-link',entry.passages.length+' passages →');
    });
    list.append(fragment);
    list.scrollTop=0;select(0);
  }
  function searchFor(value,kind=''){
    category=kind;input.value=value;newest=false;update();
    input.focus({preventScroll:true});
  }
  let pending=false;
  async function load(){
    if(find||pending)return;
    pending=true;
    const loading=one('.loading');
    loading.hidden=false;
    one('.loading p').textContent='Loading search…';
    one('.loading div').hidden=true;
    try{
      const response=await fetch('/search/index.json');
      if(!response.ok)throw Error('Search unavailable');
      const pages=await response.json();
      if(!pages.length||pages.some(({url})=>!/^\/(?![\/\\])|^https:\/\//.test(url)))throw Error('Invalid index');
      find=indexPages(pages);
      update();
      loading.hidden=true;
      one('.find-main').hidden=false;
    }catch{
      find=null;
      one('.loading p').textContent='Search could not load.';
      one('.loading div').hidden=false;
    }finally{
      pending=false;
    }
  }
  one('.retry').onclick=()=>{input.focus();load()};
  function open(prefill){
    if(!inline)panel.showModal();
    load();
    if(prefill!==undefined)searchFor(prefill.slice(0,140));
    else {update();input.focus({preventScroll:true});input.select()}
  }
  trigger.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();open();
  });
  panel.addEventListener('click',e=>{if(!inline&&e.target===panel)panel.close()});
  one('.dismiss').onclick=()=>{if(!inline)panel.close()};
  one('.erase').onclick=()=>searchFor('',category);
  one('.reset-search').onclick=()=>searchFor(resetKind?input.value:'');
  one('.order').onclick=()=>{newest=!newest;update()};
  one('.hit-prev').onclick=()=>changeHit(-1);
  one('.hit-next').onclick=()=>changeHit(1);
  one('.return-list').onclick=()=>{
    panel.classList.remove('reading');
    list.children[active].focus({preventScroll:true});select(active,true);
  };
  for(const btn of facets)btn.onclick=()=>{
    category=btn.dataset.kind;update();
    if(!small.matches)input.focus({preventScroll:true});
  };
  for(const btn of all('.suggest button'))btn.onclick=()=>searchFor(btn.textContent);
  input.addEventListener('input',e=>{
    if(e.isComposing)return;
    update();
  });
  input.addEventListener('compositionend',update);
  list.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||small.matches||!(e.movementX||e.movementY))return;
    const el=e.target.closest('.result');
    if(el)select(Number(el.dataset.index));
  });
  list.addEventListener('click',e=>{
    const el=e.target.closest('.result');
    if(!el||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    select(Number(el.dataset.index));
    if(small.matches&&e.target.closest('.passages-link')){
      e.preventDefault();panel.classList.add('reading');
      one('.return-list').focus({preventScroll:true});
    }
  });
  panel.addEventListener('cancel',e=>{
    if(panel.classList.contains('reading')&&small.matches){
      e.preventDefault();one('.return-list').click();
    }
  });
  panel.addEventListener('close',()=>{
    const url=new URL(location.href);
    if(document.querySelector('.cover')&&url.searchParams.has('q')&&url.protocol!=='file:'){
      url.searchParams.delete('q');history.replaceState(null,'',url);
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.defaultPrevented)return;
    const shortcut=(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k';
    const slash=e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.closest('input:not([type=range]),textarea,[contenteditable=true]');
    if(shortcut||slash){
      e.preventDefault();
      if(inline||!panel.open)open();
      else if(shortcut)panel.close();
      else input.focus();
      return;
    }
    if(inline&&e.key==='Escape'){
      if(panel.classList.contains('reading'))one('.return-list').click();
      else input.focus();
    }
    if((!inline&&!panel.open)||(inline&&!panel.contains(e.target))||!results.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      select((active+(e.key==='ArrowUp'?-1:1)+results.length)%results.length,true);
    }else if(e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
      e.preventDefault();changeHit(e.key==='ArrowLeft'?-1:1);
    }else if(e.key==='Enter'&&e.target===input){
      e.preventDefault();
      if(e.metaKey||e.ctrlKey)window.open(one('.go').href,'_blank','noopener');
      else one('.go').click();
    }
  });
  const direct=new URLSearchParams(location.search).get('q');
  if(inline||(direct!==null&&document.querySelector('.cover')))open(direct||'');
}

// The same navigation is used by the homepage, articles and tools directory.
function setupMenu(){
  const header=document.querySelector('.site-header'),menu=header?.querySelector('.menu');
  if(!menu)return;
  const nav=header.querySelector('.nav-links');
  function toggle(open){
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('path').setAttribute('d',open?'M5 5l14 14M5 19L19 5':'M2 8h20M2 16h20');
  }
  header.classList.add('js-menu');menu.hidden=false;
  menu.addEventListener('click',()=>toggle(!nav.classList.contains('open')));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('open')){toggle(false);menu.focus()}
  });
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
  document.addEventListener('focusin',e=>{if(!header.contains(e.target))toggle(false)});
}
setupMenu();
setupSearch();
