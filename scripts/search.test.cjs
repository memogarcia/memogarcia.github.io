const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const {runInNewContext} = require('node:vm');
const {join} = require('node:path');

const bundle = buildSync({
  entryPoints: [join(__dirname, '../assets/blog/search.js')],
  loader: {'.html':'text'}, bundle:true, write:false, target:'es2020',
}).outputFiles[0].text;

const pages = [
  {kind:'Post', title:'<b>Focus</b>', url:'/posts/focus/', date:'2025-08-11', blocks:[['Just say no.']]},
  {kind:'Lab', title:'Kubernetes', url:'/posts/lab/', date:'2026-04-12', blocks:[
    ['A cluster with Istio.', 'config', ''], ['An Istio demo with a local cluster.', 'demo', ''],
  ]},
  {kind:'Story', title:'A story', url:'/stories/page/', date:'2025-08-01', blocks:[['Memo García on Kubernetes.']]},
  {kind:'Project', title:'Istio by Example', url:'https://istiobyexample.midflight.dev/', date:'', blocks:[['Change how traffic flows and watch where requests go.']]},
];

function mount(inline=false) {
  const nodes = new Map();
  const part = key => {
    if(!nodes.has(key)) nodes.set(key,element());
    return nodes.get(key);
  };
  function element() {
    return {
      children:[],dataset:{},value:'',classList:{remove(){},toggle(){}},
      replaceChildren(...items){this.children=items},
      append(item){if(item.fragment)this.children.push(...item.children);else this.children.push(item)},
      addEventListener(key,fn){this['on'+key]=fn},
      setAttribute(key,v){this[key]=v}, removeAttribute(key){delete this[key]},
      focus(){}, select(){}, showModal(){this.open=true},
      querySelector:part, querySelectorAll:()=>[],
      get textContent(){return this.children.map(c=>typeof c==='string'?c:c.textContent).join('')},
      set textContent(value){this.children=[value]},
    };
  }
  const state={requests:0,fail:false,part};
  const doc=Object.assign(element(),{
    body:element(),createElement:element,
    createDocumentFragment:()=>({...element(),fragment:true}),
    querySelector:key=>{
      if(key==='.site-header'||(key==='#search-page'&&!inline))return null;
      return part(key);
    },
  });
  runInNewContext(bundle,{
    URL,URLSearchParams,document:doc,matchMedia:()=>({matches:false}),
    location:new URL(inline?'https://memo.mx/search/?q=focus':'https://memo.mx/'),
    history:{replaceState(){}},
    fetch:async path=>{
      assert.equal(path,'/search/index.json');
      state.requests++;
      return {ok:!state.fail,json:async()=>pages};
    },
  });
  return state;
}
const turn = () => new Promise(resolve=>setImmediate(resolve));

(async()=>{
  const app=mount(), {part}=app;
  const input=part('#query'), open=()=>part('.site-header .search').onclick({preventDefault(){}});
  const type=q=>{input.value=q;input.oninput({})};
  const status=()=>part('.total').textContent;
  assert.equal(app.requests,0);
  app.fail=true;open();await turn();
  assert.match(part('.loading p').textContent,/could not load/);
  assert.equal(part('.loading div').hidden,false);
  assert.match(bundle,/href=["']?\/archives\//);
  app.fail=false;part('.retry').onclick();await turn();
  assert.equal(status(),'4 results');
  type('focus');
  assert.equal(status(),'1 result');
  assert.equal(part('.preview-title').textContent,'<b>Focus</b>');
  assert.equal(part('.preview-title').innerHTML,undefined);
  assert.equal(part('.go').href,'/posts/focus/');
  type('JUST SAY');
  assert.equal(status(),'1 result');
  assert.match(part('.go').href,/#:~:text=Just%20say%20no/);
  type('absent');
  assert.equal(part('#matches').children.length,0);
  assert.equal(status(),'0 results');
  type('kubernets');assert.equal(status(),'2 results');
  assert.equal(part('.preview-title').textContent,'Kubernetes');
  type('garcia k8s 2025');assert.equal(status(),'1 result');
  assert.equal(part('.preview-title').textContent,'A story');
  type('cluster istio');
  assert.match(part('.go').href,/#config:~:text=/);
  part('.hit-next').onclick();
  assert.match(part('.go').href,/#demo:~:text=/);
  type('"cluster istio"');assert.equal(status(),'0 results');
  type('istio');assert.equal(part('.go').href,'https://istiobyexample.midflight.dev/');
  assert.equal(app.requests,2);
  const direct=mount(true);await turn();
  assert.equal(direct.part('#query').value,'focus');
  assert.equal(direct.part('.total').textContent,'1 result');
  console.log('Search retry, safe titles, links, dates, matching, ranking, passages and query URLs passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
