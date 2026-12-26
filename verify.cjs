const fs=require('fs'),vm=require('vm'),assert=require('assert');
const nodes=new Map(),sets=new Map();
function node(key){if(!nodes.has(key))nodes.set(key,{innerHTML:'',textContent:'',hidden:false,value:key==='#blog-sort'?'editorial':key==='#competition'?'live':'',style:{},dataset:{},classList:{toggle(){},remove(){}},setAttribute(k,v){this[k]=v},addEventListener(){},scrollIntoView(){},focus(){},replaceChildren(n){this.child=n},showModal(){this.open=true},close(){this.open=false},scrollTop:0,scrollHeight:1000,clientHeight:500});return nodes.get(key)}
for(const [selector,key,values] of [['[data-filter]','filter',['Tous','Haiti','International','Local','Chroniques','Favoris']],['[data-topic]','topic',['Tous','Tactique','Culture','Gestion','Terrain']],['[data-match-tab]','matchTab',['scores','live','replay']]])sets.set(selector,values.map(v=>Object.assign(node(selector+v),{dataset:{[key]:v}})));
const storage=new Map();const context=vm.createContext({document:{querySelector:node,querySelectorAll:s=>sets.get(s)||[],addEventListener(){},createElement:()=>node('iframe'),body:{style:{}}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},location:{href:'https://example.com/',hash:''},window:{addEventListener(){}},navigator:{clipboard:{writeText:async()=>{}}},URL,Date,console});
vm.runInContext(fs.readFileSync('dist/content.js','utf8')+'\n'+fs.readFileSync('dist/app-v2.js','utf8'),context);
assert.equal(node('#result-count').textContent,'14 articles');
vm.runInContext("filter('Haiti')",context);assert.equal(node('#result-count').textContent,'4 articles');
vm.runInContext("filter('Favoris')",context);assert.equal(node('#empty').hidden,false);
vm.runInContext('openArticle(10)',context);assert(node('#article-content').innerHTML.includes('reader-section-3'));node('#save-article').onclick();assert(JSON.parse(storage.get('insight360-saved')).includes(10));assert.equal(node('#empty').hidden,true);
vm.runInContext("filter('Tous');query='diaspora';render()",context);assert.equal(node('#result-count').textContent,'1 articles');
vm.runInContext("topic='Gestion';renderBlog()",context);assert.equal((node('#blog-list').innerHTML.match(/class="blog-row story-open"/g)||[]).length,2);
vm.runInContext("selectMatchTab('replay')",context);assert.equal(node('#panel-replay').hidden,false);assert.equal(node('#panel-scores').hidden,true);
assert.equal(node('#panel-scores').hidden,true);vm.runInContext("selectMatchTab('scores')",context);assert.equal(node('#panel-scores').hidden,false);
const html=fs.readFileSync('dist/index.html','utf8'),ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);for(const m of html.matchAll(/href="#([^"]+)"/g))assert(ids.includes(m[1]),m[1]);for(const m of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css))"/g))assert(fs.existsSync('dist/'+m[1]));assert(!/DC Sport|DC SPORT|>DC</.test(html));
console.log('PASS: 14 articles; category/search/blog filters; favorites; reader sections; match tabs; scores tab switching; unique IDs; internal links; local assets; Insight360 branding.');
