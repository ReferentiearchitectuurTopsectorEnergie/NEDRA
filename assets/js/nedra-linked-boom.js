(()=>{'use strict';
const data=JSON.parse(document.getElementById('linked-tree-data').textContent);
const objIndex=new Map(data.objects.map(o=>[o.guid.toUpperCase(),o]));
const srcIndex=new Map(data.sources.map(s=>[s.id,s]));
const children=new Map();for(const obj of data.objects){const key=(obj.parentGuid||'').toUpperCase();if(!children.has(key))children.set(key,[]);children.get(key).push(obj)}
for(const arr of children.values())arr.sort((a,b)=>a.name.localeCompare(b.name,'nl'));
const roots=children.get('')||[];
const groupChoices=[...new Map(data.objects.filter(o=>o.parentGuid&&roots.some(r=>r.guid.toUpperCase()===o.parentGuid.toUpperCase())).map(o=>[o.guid,o])).values()];
const descendantCache=new Map();
function descendants(guid){guid=guid.toUpperCase();if(descendantCache.has(guid))return descendantCache.get(guid);let result=new Set([guid]);for(const child of children.get(guid)||[])for(const id of descendants(child.guid))result.add(id);descendantCache.set(guid,result);return result}
const $=id=>document.getElementById(id);
const sourceOptions=$('source-options'),groupOptions=$('object-options'),typeOptions=$('type-options');
const sourceSearch=$('source-filter'),objectSearch=$('object-filter'),term=$('tree-search'),mode=$('source-match'),tree=$('linked-tree'),counter=$('tree-counter'),detail=$('tree-detail'),reset=$('tree-reset'),active=$('active-facets');
const selectedSources=new Set(),selectedGroups=new Set(),selectedTypes=new Set();let focused={kind:'overview'};let openIds=new Set();
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const typeLabels={herkomstvermelding:'Herkomstvermelding',bronkandidaat:'Bronkandidaat',contextvermelding:'Vermelding in toelichting'};
const typeChoices=Object.entries(typeLabels).map(([id,name])=>({id,name}));
function getGroups(obj){const gs=[];let current=obj;let count=0;while(current&&count++<15){gs.push(current.guid.toUpperCase());current=objIndex.get((current.parentGuid||'').toUpperCase())}return gs}
function sourcesOf(obj){return new Set(obj.sources.map(x=>x.id))}
// Dynamisch aantal per facet: pas alleen de andere facetten toe. Zoekterm is altijd actief.
function objectMatches(obj,except=''){
 const termText=term.value.trim().toLocaleLowerCase('nl');
 if(termText&&![obj.name,obj.alias,obj.notes.replace(/<[^>]*>/g,'')].join(' ').toLocaleLowerCase('nl').includes(termText))return false;
 if(except!=='group'&&selectedGroups.size&&!getGroups(obj).some(id=>selectedGroups.has(id)))return false;
 if(except!=='source'&&selectedSources.size){const available=sourcesOf(obj),matches=[...selectedSources].filter(id=>available.has(id));if(mode.value==='all'&&matches.length!==selectedSources.size)return false;if(mode.value==='any'&&!matches.length)return false}
 if(except!=='type'&&selectedTypes.size&&!obj.sources.some(m=>selectedTypes.has(m.type)))return false;
 return true
}
function matchObjects(){return data.objects.filter(o=>objectMatches(o))}
function facetCount(item,kind){return data.objects.reduce((n,obj)=>{
 if(!objectMatches(obj,kind))return n;
 if(kind==='source')return n+(obj.sources.some(m=>m.id===item.id)?1:0);
 if(kind==='group')return n+(getGroups(obj).includes(item.guid.toUpperCase())?1:0);
 return n+(obj.sources.some(m=>m.type===item.id)?1:0)
},0)}
function facetList(target,items,selection,query,kind){
 target.replaceChildren();let visible=items.filter(s=>s.name.toLocaleLowerCase('nl').includes(query.toLocaleLowerCase('nl')))
 const ordered=visible.map(item=>({...item,matchCount:facetCount(item,kind)})).filter(item=>kind!=='source'||item.matchCount>0||selection.has(item.id)).sort((a,b)=>Number(selection.has(b.id||b.guid.toUpperCase()))-Number(selection.has(a.id||a.guid.toUpperCase()))||b.matchCount-a.matchCount||a.name.localeCompare(b.name,'nl'));
 for(const x of ordered){const id=x.id||x.guid.toUpperCase();const checked=selection.has(id);
  const row=make('label','facet-option'+(checked?' is-selected':'')+(x.matchCount===0&&!checked?' is-empty':''));
  const ck=make('input');ck.type='checkbox';ck.checked=checked;ck.value=id;ck.disabled=x.matchCount===0&&!checked;
  ck.addEventListener('change',()=>{if(ck.checked)selection.add(id);else selection.delete(id);render()});
  const name=make('span','facet-name',x.name);const cnt=make('span','facet-count',String(x.matchCount));cnt.title=x.matchCount+' overeenkomende informatieobjecten bij selectie';
  row.append(ck,name,cnt);target.append(row);
 }
 if(!ordered.length)target.append(make('p','tree-none','Geen facetwaarden gevonden.'));
}
function renderActive(){
 active.replaceChildren();const pills=[];
 for(const id of selectedSources){const e=srcIndex.get(id);if(e)pills.push({type:'Bron',name:e.name,remove:()=>selectedSources.delete(id)})}
 for(const id of selectedGroups){const e=objIndex.get(id);if(e)pills.push({type:'Objectgroep',name:e.name,remove:()=>selectedGroups.delete(id)})}
 for(const id of selectedTypes){pills.push({type:'Verwijzing',name:typeLabels[id]||id,remove:()=>selectedTypes.delete(id)})}
 if(term.value.trim())pills.push({type:'Zoeken',name:term.value.trim(),remove:()=>{term.value=''}});
 if(!pills.length){active.append(make('span','facet-none-active','Geen filters geselecteerd · alle informatieobjecten worden getoond.'));reset.disabled=true;return}
 reset.disabled=false;
 active.append(make('span','facet-active-label',`${pills.length} actief:`));
 for(const pill of pills){const b=make('button','facet-pill');b.type='button';b.setAttribute('aria-label',`${pill.type} ${pill.name} verwijderen`);b.append(make('span','',pill.type+': '+pill.name),make('strong','','×'));b.addEventListener('click',()=>{pill.remove();render()});active.append(b)}
}
function refreshOptions(){facetList(sourceOptions,data.sources,selectedSources,sourceSearch.value,'source');facetList(groupOptions,groupChoices.map(x=>({guid:x.guid,name:x.name})),selectedGroups,objectSearch.value,'group');facetList(typeOptions,typeChoices,selectedTypes,'','type');
 $('source-facet-count').textContent=selectedSources.size?'('+selectedSources.size+' geselecteerd)':'';
 $('object-facet-count').textContent=selectedGroups.size?'('+selectedGroups.size+' geselecteerd)':'';
 $('type-facet-count').textContent=selectedTypes.size?'('+selectedTypes.size+' geselecteerd)':'';
 renderActive();mode.disabled=selectedSources.size<2;
}
function showDetail(kind,item){focused={kind,id:item?.guid||item?.id};detail.replaceChildren();if(kind==='object'){
 detail.append(make('span','tree-detail-eyebrow','INFORMATIEOBJECT'),make('h3','',item.name));if(item.alias)detail.append(make('p','tree-secondary','Engels: '+item.alias));
 const clean=(item.notes||'').replace(/<\/?(?:b|i|u|strong|em)>/gi,'').replace(/<[^>]+>/g,'').trim();if(clean)detail.append(make('p','tree-detail-text',clean.slice(0,800)+(clean.length>800?'…':'')));
 const a=make('a','tree-button-link','Open in register');a.href='../objectinformatie/index.html?element='+encodeURIComponent(item.guid);detail.append(a);
 const bl=make('h4','','Vermelde bronnen ('+item.sources.length+')');detail.append(bl);if(!item.sources.length)detail.append(make('p','tree-secondary','Geen bronverwijzing in het gepubliceerde bronregister.'));
 for(const x of item.sources){const source=srcIndex.get(x.id);const el=make('div','tree-evidence');const a=make('a','',source?.name||x.id);a.href='../bronregister/index.html?bron='+encodeURIComponent(x.id);el.append(a,make('small','',x.type==='bronkandidaat'?'Bronkandidaat':x.type==='contextvermelding'?'Vermelding in toelichting':'Herkomstvermelding'));if(x.evidence)el.append(make('p','',x.evidence.slice(0,220)+(x.evidence.length>220?'…':'')));detail.append(el)}
 }else if(kind==='source'){
 detail.append(make('span','tree-detail-eyebrow','BRON / REFERENTIEKADER'),make('h3','',item.name),make('p','tree-detail-text',item.focus||item.description));let a=make('a','tree-button-link','Open in bronregister');a.href='../bronregister/index.html?bron='+encodeURIComponent(item.id);detail.append(a);
 const related=data.objects.filter(o=>o.sources.some(m=>m.id===item.id));detail.append(make('p','tree-secondary',related.length+' informatieobjecten met een herkende bronvermelding. De relatie is niet formeel als EA-connector vastgelegd.'));
 }else{detail.append(make('h3','','Selecteer een node'),make('p','tree-detail-text','Open een bron of objecthiërarchie en selecteer een node om de betekenis, bronverwijzingen en links naar het NEDRA-register te bekijken.'))}}
// Grafische boom: nodes zijn afzonderlijke SVG-kaarten met expliciete + / − bediening.
function treeNode({id,name,kind,item,childrenFactory,counts,depth=0}){
 return {id,name,kind,item,depth,counts,kids:childrenFactory?childrenFactory():[]};
}
const SVGNS='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs={})=>{const el=document.createElementNS(SVGNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el};
let zoom=1;
function textLines(name,max=26){const words=name.split(/\s+/),lines=[''];for(const word of words){const line=lines[lines.length-1];if((line+' '+word).trim().length>max&&line){if(lines.length===2){lines[1]=line.slice(0,max-1)+'…';return lines}lines.push(word)}else lines[lines.length-1]=(line+' '+word).trim()}return lines.map(x=>x.length>max?x.slice(0,max-1)+'…':x)}
function drawGraph(forest){
 // De lay-out wordt van de zichtbare nodes opgebouwd; gesloten takken nemen geen ruimte in.
 const nodeW=248,nodeH=70,xStep=294,rowH=91,left=25,top=34;
 let leaf=0,maxDepth=0;const points=[];
 const place=(node,depth)=>{
  maxDepth=Math.max(maxDepth,depth);const show=node.kids.length&&openIds.has(node.id);let mids=[];
  if(show)for(const kid of node.kids)mids.push(place(kid,depth+1));
  const cy=mids.length?(mids[0]+mids[mids.length-1])/2:top+nodeH/2+leaf++*rowH;
  node._x=left+depth*xStep;node._y=cy-nodeH/2;node._depth=depth;points.push(node);return cy;
 };
 forest.forEach((root,i)=>{place(root,0);if(i<forest.length-1)leaf+=.55});
 const fullW=Math.max(780,left+maxDepth*xStep+nodeW+35),fullH=Math.max(270,top+leaf*rowH+20);
 const svg=svgEl('svg',{class:'linked-graph-svg',width:fullW*zoom,height:fullH*zoom,viewBox:`0 0 ${fullW} ${fullH}`,role:'img','aria-label':'Grafische boom van bronnen en informatieobjecten. Gebruik plus en min om nodes open te klappen.'});
 const edgeLayer=svgEl('g',{class:'linked-graph-edges'}),nodeLayer=svgEl('g',{class:'linked-graph-nodes'});
 svg.append(edgeLayer,nodeLayer);
 function drawEdges(n){if(openIds.has(n.id))for(const kid of n.kids){const x1=n._x+nodeW,y1=n._y+nodeH/2,x2=kid._x,y2=kid._y+nodeH/2;const delta=Math.max(24,(x2-x1)*.52);edgeLayer.append(svgEl('path',{d:`M${x1} ${y1} C${x1+delta} ${y1},${x2-delta} ${y2},${x2} ${y2}`,class:'linked-graph-edge'}));drawEdges(kid)}}
 forest.forEach(drawEdges);
 for(const n of points){
  const group=svgEl('g',{transform:`translate(${n._x},${n._y})`,class:`linked-graph-node graph-${n.kind}${focused.kind===n.kind&&(focused.id===n.item?.guid||focused.id===n.item?.id)?' is-selected':''}`});
  const card=svgEl('rect',{x:0,y:0,width:nodeW,height:nodeH,rx:11,ry:11,class:'linked-graph-card'});group.append(card);
  group.append(svgEl('rect',{x:0,y:0,width:6,height:nodeH,rx:3,class:'linked-graph-stripe'}));
  const label=svgEl('g',{class:'linked-graph-select',tabindex:'0',role:'button','aria-label':'Toon details: '+n.name});
  const title=svgEl('title');title.textContent=n.name;label.append(title);
  const nameLines=textLines(n.name,26);let ty=nameLines.length===1?36:24;
  for(const line of nameLines){const text=svgEl('text',{x:48,y:ty,class:'linked-graph-label'});text.textContent=line;label.append(text);ty+=18}
  // Transparant hitvlak over de kaart, uitgezonderd de plustoets rechts.
  const hit=svgEl('rect',{x:40,y:3,width:nodeW-85,height:nodeH-6,fill:'transparent'});label.insertBefore(hit,label.firstChild);
  label.addEventListener('click',()=>{showDetail(n.kind,n.item);focused={kind:n.kind,id:n.item?.guid||n.item?.id};drawGraph(forest)});
  label.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();label.dispatchEvent(new Event('click'))}});
  group.append(label);
  if(n.counts!==undefined){const badge=svgEl('text',{x:nodeW-38,y:nodeH-12,'text-anchor':'middle',class:'linked-graph-count'});badge.textContent=String(n.counts);group.append(badge)}
  if(n.kids.length){const expanded=openIds.has(n.id);const tog=svgEl('g',{class:'linked-graph-expander',role:'button',tabindex:'0','aria-label':`${expanded?'Sluit':'Open'} ${n.name}`,'aria-expanded':String(expanded)});
   tog.append(svgEl('rect',{x:nodeW-30,y:8,width:23,height:23,rx:5,class:'linked-graph-togglebox'}));
   const sign=svgEl('text',{x:nodeW-18.5,y:25.5,'text-anchor':'middle',class:'linked-graph-toggletext'});sign.textContent=expanded?'−':'+';tog.append(sign);
   const toggle=()=>{if(openIds.has(n.id))openIds.delete(n.id);else openIds.add(n.id);render();};tog.addEventListener('click',toggle);tog.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});group.append(tog)
  }
  nodeLayer.append(group);
 }
 tree.replaceChildren(svg);
}
function render(){const matches=matchObjects(),matched=new Set(matches.map(o=>o.guid.toUpperCase()));const filteredCounts=new Map();
 function cnt(g){const id=g.toUpperCase();if(filteredCounts.has(id))return filteredCounts.get(id);let count=matched.has(id)?1:0;for(const k of children.get(id)||[])count+=cnt(k.guid);filteredCounts.set(id,count);return count}for(const r of roots)cnt(r.guid);
 function objectBranch(obj,depth){const filteredChildren=(children.get(obj.guid.toUpperCase())||[]).filter(o=>cnt(o.guid)>0);return treeNode({id:'obj:'+obj.guid,name:obj.name,kind:'object',item:obj,depth,counts:cnt(obj.guid),childrenFactory:filteredChildren.length?()=>filteredChildren.map(c=>objectBranch(c,depth+1)):null})}
 function objTreeFromSet(objects,sourceId,depth){const mids=new Set(objects.map(o=>o.guid.toUpperCase()));for(const o of objects){let p=o.parentGuid.toUpperCase();while(p&&objIndex.has(p)){mids.add(p);p=objIndex.get(p).parentGuid.toUpperCase()}}
 function srcBranch(o,d){const kids=(children.get(o.guid.toUpperCase())||[]).filter(x=>mids.has(x.guid.toUpperCase()));let tally=objects.filter(x=>descendants(o.guid).has(x.guid.toUpperCase())).length;return treeNode({id:'sobj:'+sourceId+':'+o.guid,name:o.name,kind:'object',item:o,depth:d,counts:tally,childrenFactory:kids.length?()=>kids.map(k=>srcBranch(k,d+1)):null})}
 return roots.filter(r=>mids.has(r.guid.toUpperCase())).map(r=>srcBranch(r,depth))}
 const filtersActive=Boolean(selectedSources.size||selectedGroups.size||selectedTypes.size||term.value.trim());
 const sourceItems=data.sources.filter(s=>!selectedSources.size||selectedSources.has(s.id)).map(s=>({s,objects:matches.filter(o=>o.sources.some(m=>m.id===s.id))})).filter(x=>x.objects.length>0);
 tree.replaceChildren();let r1=treeNode({id:'root-sources',name:'Bronhiërarchieën',kind:'overview',item:null,depth:0,counts:sourceItems.length,childrenFactory:sourceItems.length?()=>sourceItems.map(({s,objects})=>treeNode({id:'source:'+s.id,name:s.name,kind:'source',item:s,depth:1,counts:objects.length,childrenFactory:objects.length?()=>objTreeFromSet(objects,s.id,2):null})):null});
 let r2=treeNode({id:'root-objects',name:'Objectinformatie',kind:'overview',item:null,depth:0,counts:matches.length,childrenFactory:roots.filter(o=>cnt(o.guid)>0).map(o=>o).length?()=>roots.filter(o=>cnt(o.guid)>0).map(o=>objectBranch(o,1)):null});
 drawGraph(sourceItems.length?[r1,r2]:[r2]);if(!matches.length){tree.append(make('p','facet-no-results','Geen informatieobjecten gevonden. Verwijder één of meer filters om de boom weer te vullen.'))}counter.textContent=matches.length+' van '+data.objects.length+' informatieobjecten · '+sourceItems.length+' bronnen in weergave · '+matches.filter(o=>o.sources.length).length+' objecten met bronvermeldingen';
 refreshOptions();if(focused.kind==='object'){const obj=objIndex.get((focused.id||'').toUpperCase());if(obj)showDetail('object',obj)}else if(focused.kind==='source'){const src=srcIndex.get(focused.id);if(src)showDetail('source',src)}else showDetail('overview',null);
 }
term.addEventListener('input',render);mode.addEventListener('change',render);sourceSearch.addEventListener('input',refreshOptions);objectSearch.addEventListener('input',refreshOptions);reset.addEventListener('click',()=>{selectedSources.clear();selectedGroups.clear();selectedTypes.clear();term.value='';sourceSearch.value='';objectSearch.value='';mode.value='any';openIds.clear();render()});
$('tree-expand').addEventListener('click',()=>{openIds.add('root-sources');openIds.add('root-objects');for(const s of data.sources)openIds.add('source:'+s.id);for(const o of roots)openIds.add('obj:'+o.guid);render()});$('tree-collapse').addEventListener('click',()=>{openIds.clear();render()});
$('tree-zoom-in').addEventListener('click',()=>{zoom=Math.min(1.7,Math.round((zoom+.15)*100)/100);render()});
$('tree-zoom-out').addEventListener('click',()=>{zoom=Math.max(.55,Math.round((zoom-.15)*100)/100);render()});
$('tree-zoom-reset').addEventListener('click',()=>{zoom=1;render()});
if(location.search){const p=new URLSearchParams(location.search);const source=p.get('bron');if(source&&srcIndex.has(source)){selectedSources.add(source);openIds.add('root-sources');openIds.add('source:'+source)}for(const kind of p.getAll('type'))if(typeLabels[kind])selectedTypes.add(kind);const group=p.get('groep');if(group){const found=groupChoices.find(x=>x.guid.toUpperCase()===group.toUpperCase());if(found){selectedGroups.add(found.guid.toUpperCase());openIds.add('root-objects');for(const o of roots)if(descendants(o.guid).has(found.guid.toUpperCase()))openIds.add('obj:'+o.guid)}}}
render();
})();