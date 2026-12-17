// Token offsets always point into the displayed text, even when the search
// key has lost accents or punctuation. Only the public snapshot is indexed.
const fold=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'');
const terms=s=>Array.from(s.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu),m=>({
  key:fold(m[0]),start:m.index,end:m.index+m[0].length
}));
const aliases=[['kubernetes','k8s'],['ai','llms','llm'],['js','javascript'],['golang','go'],['ml','machinelearning'],['postgresql','postgres']];
const filler=new Set('a an and or the on to of for by in my how what with i does do is'.split(' '));

function parse(input){
  const parts=[],years=new Set();
  for(const [,quote,bare] of input.matchAll(/["“]([^"”]*)["”]?|([^\s"“”]+)/gu)){
    const words=terms(quote??bare).map(t=>t.key);
    if(quote!==undefined){
      if(words.length)parts.push({phrase:words});
    }else for(const key of words){
      if(/^20\d\d$/.test(key))years.add(key);
      else if(!parts.some(p=>p.key===key))parts.push({key});
    }
  }
  const important=parts.filter(p=>!filler.has(p.key));
  return {parts:important.length?important:parts,years};
}
// A missing, substituted, extra or transposed character. Two edits are
// allowed for long words, where a slip is less likely to change the topic.
function distance(a,b,limit){
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let i=0;
  while(a[i]===b[i]&&i<a.length)i++;
  if(i===a.length||i===b.length)return Math.abs(a.length-b.length);
  if(limit===0)return 1;
  const x=a.slice(i),y=b.slice(i);
  if(x[0]===y[1]&&x[1]===y[0]&&distance(x.slice(2),y.slice(2),limit-1)<limit)return 1;
  return 1+Math.min(distance(x.slice(1),y,limit-1),distance(x,y.slice(1),limit-1),distance(x.slice(1),y.slice(1),limit-1));
}

export function indexPages(pages){
  const index=new Map(),cache=new Map();
  function record(doc,text,type,section='',format=''){
    const tokens=terms(text);
    const row={doc,text,type,tokens,section,format};
    tokens.forEach(({key},i)=>{
      if(!index.has(key))index.set(key,[]);
      index.get(key).push({row,i});
    });
    return row;
  }
  for(const d of pages){
    record(d,d.title,'title');
    if(d.tags)record(d,d.tags,'tags');
    d.lead=d.blocks.find(b=>!b[2])?.[0]||d.blocks[0]?.[0]||'Video';
    d.headings=new Map();
    for(const [text,section,format] of d.blocks){
      if(format==='heading')d.headings.set(section,text);
      record(d,text,'body',section,format);
    }
  }
  function matches(key){
    if(cache.has(key))return cache.get(key);
    const found=[];
    const related=aliases.find(g=>g.includes(key));
    if(index.has(key))found.push([key,1]);
    if(related)for(const word of related)if(word!==key&&index.has(word))found.push([word,.86]);
    for(const word of index.keys()){
      if(word===key)continue;
      if(key.length>2&&(word===key+'s'||key===word+'s'))found.push([word,.97]);
      else if(key.length>=2&&word.startsWith(key)&&!/^\d+$/.test(key))found.push([word,.77]);
    }
    if(!found.length&&key.length>=4&&!/\d/.test(key)){
      const limit=key.length>=9?2:1;
      for(const word of index.keys()){
        if(word.length<4)continue;
        const dist=distance(key,word,limit);
        if(dist<=limit)found.push([word,dist===1?.67:.43]);
      }
    }
    if(cache.size>160)cache.clear();
    cache.set(key,found);
    return found;
  }
  function find(input,category=''){
    const {parts,years}=parse(input);
    const accepts=d=>(!category||category===d.kind)&&(!years.size||years.has(d.date.slice(0,4)));
    if(!parts.length)return pages.filter(accepts).map(doc=>({doc,title:[],passages:[]}));
    const docs=new Map();
    for(const [n,{key,phrase}] of parts.entries()){
      const variations=phrase?[[phrase[0],1]]:matches(key);
      if(!variations.length)return [];
      for(const [word,strength] of variations){
        for(const {row,i} of index.get(word)||[]){
          const {doc,tokens}=row;
          if(!accepts(doc))continue;
          if(phrase&&!phrase.every((term,k)=>tokens[i+k]?.key===term))continue;
          if(!docs.has(doc))docs.set(doc,{doc,rows:new Map(),weights:new Map()});
          const {rows,weights}=docs.get(doc);
          if(!rows.has(row))rows.set(row,{text:row.text,type:row.type,section:row.section,format:row.format,ranges:[],parts:new Set()});
          const hit=rows.get(row);
          hit.parts.add(n);
          hit.ranges.push([tokens[i].start,tokens[i+(phrase?.length||1)-1].end,n]);
          const boost=row.type==='title'?5.7:row.type==='tags'?2:1;
          weights.set(n,Math.max(weights.get(n)||0,strength*boost));
        }
      }
    }
    const results=[];
    for(const {doc,rows,weights} of docs.values()){
      if(weights.size!==parts.length)continue;
      let title=[];
      const passages=[];
      for(const hit of rows.values()){
        hit.ranges.sort((a,b)=>a[0]-b[0]);
        if(hit.type==='title'){title=hit.ranges;continue}
        if(hit.type!=='body')continue;
        // Locate the shortest span covering every different term on this
        // line. Repetition in a code block cannot swamp a good prose match.
        let left=0,width=Infinity;
        const counts=new Map();
        for(const [,end,n] of hit.ranges){
          counts.set(n,(counts.get(n)||0)+1);
          while(counts.size===hit.parts.size){
            const [start,,key]=hit.ranges[left++];
            if(end-start<width){hit.anchor=start;width=end-start}
            if(counts.get(key)===1)counts.delete(key);
            else counts.set(key,counts.get(key)-1);
          }
        }
        const quality=hit.format==='code'?-.9:hit.format==='cell'?-.55:hit.format==='heading'?-.22:.18;
        hit.score=hit.parts.size*2.4+1.6/(1+width/75)+quality+Math.min(.37,hit.ranges.length*.06);
        passages.push(hit);
      }
      passages.sort((a,b)=>b.score-a.score);
      const relevance=[...weights.values()].reduce((a,b)=>a+b,0);
      const exact=fold(doc.title)===fold(input.trim())?15:0;
      const score=exact+relevance*2+(passages[0]?.score||0)+Math.min(1,Math.log(1+passages.length)*.34);
      results.push({doc,title,passages,score});
    }
    return results.sort((a,b)=>b.score-a.score);
  }
  return find;
}

// Choose a word-aligned excerpt, retaining the matching text in a long line.
export function excerpt(hit,size){
  const {text,ranges=[],anchor=0}=hit;
  let start=Math.max(0,Math.min(text.length-size,anchor-Math.floor(size*.35)));
  const next=text.indexOf(' ',start);
  if(start>0&&next>=0&&next<anchor)start=next+1;
  let end=Math.min(text.length,start+size);
  const last=text.lastIndexOf(' ',end);
  if(end<text.length && last>anchor+12 && last>start+size*.65)end=last;
  const marks=ranges.filter(([i,j])=>j>start&&i<end).map(([i,j])=>[Math.max(i,start)-start,Math.min(j,end)-start]);
  return {before:start>0,after:end<text.length,text:text.slice(start,end),marks};
}
export function destination(result,i=0){
  const {doc,passages}=result,hit=passages[i];
  if(!hit||['Project','Tool'].includes(doc.kind))return doc.url;
  const section=hit.section?'#'+encodeURIComponent(hit.section):'';
  const span=hit.format==='code'?hit.text.slice(0,hit.anchor).split('\n').pop()+hit.text.slice(hit.anchor).split('\n')[0]:null;
  const text=(span&&span.length<=142?span:excerpt(hit,94).text).trim().replace(/\s+/g,' ');
  if(text.length<6||hit.format==='cell'||hit.format==='heading')return doc.url+section;
  return doc.url+(section||'#')+':~:text='+encodeURIComponent(text).replace(/-/g,'%2D');
}
