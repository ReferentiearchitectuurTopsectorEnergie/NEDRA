(()=>{'use strict';
const config=JSON.parse(document.getElementById('register-tree-config').textContent);
const source=JSON.parse(document.getElementById('register-tree-data').textContent);
const records=source.elements.map(x=>({...x,guid:String(x.guid).toUpperCase()}));
const byId=new Map(records.map(x=>[x.guid,x]));
const isCapabilities=config.family==='capabilities';
const hasRoleModes=config.family==='informatierollen';
// Alleen direct uitgaande, benoemde EA-associaties; geen afgeleide of omgekeerd gegokte koppelingen.
const roleLinks=[];
if(hasRoleModes){const indexed=new Map();for(const actor of records){for(const r of actor.relations||[]){if(r.type!=='ArchiMate_Association'||r.direction!=='uitgaand'||!['vervult informatierol','kan informatierol vervullen'].includes(r.name))continue;const target=byId.get(String(r.target).toUpperCase());if(!target||target.meaning!=='Informatierol')continue;const key=actor.guid+'|'+target.guid;let link=indexed.get(key);if(!link){link={actor,target,labels:new Set()};indexed.set(key,link)}link.labels.add(r.name)}}roleLinks.push(...indexed.values())}
// Generieke specialisatiegraaf: een rol kan meerdere ouders hebben, over onbeperkt veel niveaus.
// De geregistreerde ArchiMate_Specialization-relaties zijn leidend; package en naam leiden geen relaties af.
// Zowel uitgaande vermeldingen bij het kind als inkomende vermeldingen bij de ouder worden herkend.
const specializationParents=new Map(),specializationChildren=new Map(),specializationWarnings=[],specializationEvidence=new Map();
const supplementalSpecializations=hasRoleModes?JSON.parse(document.getElementById('register-specialization-overrides')?.textContent||'[]'):[];
if(hasRoleModes){
 const edges=new Map();
 const addEdge=(child,parent)=>{
  if(!byId.has(child)||!byId.has(parent)||child===parent)return;
  edges.set(child+'|'+parent,[child,parent,'ea']);
 };
 for(const actor of records)for(const r of actor.relations||[]){
  if(r.type!=='ArchiMate_Specialization'||r.targetFamily!=='informatierollen')continue;
  const target=String(r.target||'').toUpperCase();
  if(r.direction==='uitgaand')addEdge(actor.guid,target);
  else if(r.direction==='inkomend')addEdge(target,actor.guid);
 }
 // Aanvullende redactionele verbindingen zijn duidelijk als voorstel gemarkeerd.
 for(const proposal of supplementalSpecializations){
  const child=String(proposal.child||'').toUpperCase(),parent=String(proposal.parent||'').toUpperCase();
  if(!edges.has(child+'|'+parent)&&byId.has(child)&&byId.has(parent)&&child!==parent)edges.set(child+'|'+parent,[child,parent,'voorstel']);
 }
 // Detecteer een cyclus voordat een nieuwe verbinding wordt opgenomen.
 const reachable=(from,to,seen=new Set())=>{
  if(from===to)return true;if(seen.has(from))return false;seen.add(from);
  return [...(specializationParents.get(from)||[])].some(p=>reachable(p,to,seen));
 };
 for(const [child,parent,origin] of [...edges.values()].sort((a,b)=>(a[0]+'|'+a[1]).localeCompare(b[0]+'|'+b[1]))){
  if(reachable(parent,child)){
   specializationWarnings.push('Cyclische specialisatie buiten de weergave gehouden: '+byId.get(child).name+' → '+byId.get(parent).name);
   continue;
  }
  if(!specializationParents.has(child))specializationParents.set(child,new Set());
  if(!specializationChildren.has(parent))specializationChildren.set(parent,new Set());
  specializationParents.get(child).add(parent);
  specializationChildren.get(parent).add(child);
  specializationEvidence.set(child+'|'+parent,origin);
 }
}
const roleHierarchyParents=guid=>[...(specializationParents.get(guid)||[])].map(g=>byId.get(g)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'nl'));
const roleHierarchyChildren=guid=>[...(specializationChildren.get(guid)||[])].map(g=>byId.get(g)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'nl'));
const specializationAncestors=e=>{
 const result=new Map(),visited=new Set([e.guid]),queue=[e.guid];
 while(queue.length){const guid=queue.shift();for(const parent of roleHierarchyParents(guid)){
   if(visited.has(parent.guid))continue;visited.add(parent.guid);result.set(parent.guid,parent);queue.push(parent.guid);
 }}return [...result.values()];
};
// Elk weergavepad mag zijn eigen tak hebben, ook wanneer dezelfde rol meerdere generieke ouders heeft.
const buildRoleSubtree=(e,allowed,hitSet,prefix='',seen=new Set(),linkMap=null,targetGuid='')=>{
 const next=new Set(seen);next.add(e.guid);
 const kids=roleHierarchyChildren(e.guid).filter(k=>allowed.has(k.guid)&&!next.has(k.guid))
  .map(k=>buildRoleSubtree(k,allowed,hitSet,prefix?prefix+'/'+e.guid:e.guid,next,linkMap,targetGuid));
 const id=linkMap?'rolelink:'+targetGuid+':'+(prefix?prefix+'/':'')+e.guid:'item:'+e.guid;
 const link=linkMap?.get(e.guid)||null;
 const matchIds=new Set(hitSet.has(e.guid)?[e.guid]:[]);for(const kid of kids)for(const match of kid.matchIds)matchIds.add(match);
 const count=matchIds.size;
 const parentGuid=prefix?prefix.split('/').pop():null;
 return {id,name:e.name,item:e,roleLink:link,kids,count,matchIds,contextOnly:Boolean(linkMap&&!link),specializationOrigin:parentGuid?specializationEvidence.get(e.guid+'|'+parentGuid)||'ea':null};
};
const modeState={view:'individual',link:null};

const sort=(a,b)=>a.name.localeCompare(b.name,'nl');
const groupName=x=>isCapabilities?(x.package==='Clusters'?'Capabilityclusters':x.package==='Contexten'?'Ketencontexten':'Overig'):x.meaning||'Niet geclassificeerd';
const relationFacet=x=>[...new Set((x.relations||[]).map(r=>r.targetFamily).filter(Boolean))];
const groups=[...new Set(records.map(groupName))].sort((a,b)=>a.localeCompare(b,'nl'));
const relationKinds=[...new Set(records.flatMap(relationFacet))].sort((a,b)=>a.localeCompare(b,'nl'));
const $=id=>document.getElementById(id), selected={group:new Set(),rel:new Set(),status:new Set()};
const children=new Map();for(const e of records){const p=(e.parentGuid||'').toUpperCase();if(!children.has(p))children.set(p,[]);children.get(p).push(e)}for(const c of children.values())c.sort(sort);
const getAncestors=e=>{const out=[];let p=(e.parentGuid||'').toUpperCase(),limit=0;while(p&&byId.has(p)&&limit++<40){out.push(byId.get(p));p=(byId.get(p).parentGuid||'').toUpperCase()}return out};
const statuses=[...new Set(records.map(x=>x.status||'Niet vastgesteld'))].sort((a,b)=>a.localeCompare(b,'nl'));
const facetInfo=[{kind:'group',values:groups,element:'group-values',label:'Groep'},{kind:'rel',values:relationKinds,element:'relation-values',label:'Gerelateerd register'},{kind:'status',values:statuses,element:'status-values',label:'Modelstatus'}];
const state={open:new Set(),focus:null,zoom:1};
let lastForest=[];
function openAllNodes(nodes){for(const node of nodes){if(node.kids?.length){state.open.add(node.id);openAllNodes(node.kids)}}}
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleaned=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
function matches(e,except){const q=$('register-query').value.trim().toLocaleLowerCase('nl');if(q&&!`${e.name} ${e.alias} ${cleaned(e.notes)}`.toLocaleLowerCase('nl').includes(q))return false;
if(except!=='group'&&selected.group.size&&!selected.group.has(groupName(e)))return false;
if(except!=='rel'&&selected.rel.size&&!relationFacet(e).some(r=>selected.rel.has(r)))return false;
if(except!=='status'&&selected.status.size&&!selected.status.has(e.status||'Niet vastgesteld'))return false;
return true}
function fulfillmentLinkMatches(link,except){
 // Filteren per facet op één van beide expliciete eindpunten; binnen facet OF, tussen facetten EN.
 const q=$('register-query').value.trim().toLocaleLowerCase('nl');
 const both=[link.actor,link.target];
 if(q&&!both.some(e=>`${e.name} ${e.alias} ${cleaned(e.notes)}`.toLocaleLowerCase('nl').includes(q)))return false;
 if(except!=='group'&&selected.group.size&&!both.some(e=>selected.group.has(groupName(e))))return false;
 if(except!=='rel'&&selected.rel.size&&!both.some(e=>relationFacet(e).some(r=>selected.rel.has(r))))return false;
 if(except!=='status'&&selected.status.size&&!both.some(e=>selected.status.has(e.status||'Niet vastgesteld')))return false;
 return true;
}
const currentRoleLinks=except=>roleLinks.filter(link=>fulfillmentLinkMatches(link,except));
const facetValue=(e,k,v)=>k==='group'?groupName(e)===v:k==='rel'?relationFacet(e).includes(v):(e.status||'Niet vastgesteld')===v;
function makeFacets(){for(const f of facetInfo){const search=($(f.kind+'-search')?.value||'').toLocaleLowerCase('nl');const parent=$(f.element);parent.replaceChildren();let visible=0;for(const value of f.values){if(!value.toLocaleLowerCase('nl').includes(search))continue;const count=hasRoleModes&&modeState.view==='fulfillment'?new Set(currentRoleLinks(f.kind).filter(l=>facetValue(l.actor,f.kind,value)||facetValue(l.target,f.kind,value)).map(l=>l.actor.guid)).size:records.filter(e=>matches(e,f.kind)&&facetValue(e,f.kind,value)).length;const checked=selected[f.kind].has(value);if(!count&&!checked)continue;visible++;const label=document.createElement('label');label.className='facet-option'+(checked?' is-selected':'');const input=document.createElement('input');input.type='checkbox';input.checked=checked;input.addEventListener('change',()=>{if(input.checked)selected[f.kind].add(value);else selected[f.kind].delete(value);render()});const span=document.createElement('span');span.className='facet-name';span.textContent=value;const badge=document.createElement('span');badge.className='facet-count';badge.textContent=count;label.append(input,span,badge);parent.append(label)}if(!visible){const p=document.createElement('p');p.className='tree-none';p.textContent='Geen passende waarden';parent.append(p)}$(f.kind+'-count').textContent=visible+' opties'}}
function makeChips(){const parent=$('register-chips');parent.replaceChildren();let total=0;for(const f of facetInfo)for(const v of selected[f.kind]){total++;const b=document.createElement('button');b.type='button';b.className='facet-pill';b.textContent=f.label+': '+v+' ×';b.addEventListener('click',()=>{selected[f.kind].delete(v);render()});parent.append(b)}if($('register-query').value.trim()){total++;const b=document.createElement('button');b.type='button';b.className='facet-pill';b.textContent='Zoektekst: '+$('register-query').value+' ×';b.addEventListener('click',()=>{$('register-query').value='';render()});parent.append(b)}if(!total){const p=document.createElement('span');p.className='facet-none-active';p.textContent='Nog geen filters actief';parent.append(p)}$('register-reset').disabled=!total}
function showDetail(e,roleLink=null){const panel=$('register-detail');if(!e){panel.innerHTML='<h3>Selecteer een node</h3><p class="tree-secondary">Selecteer een node in de grafische boom voor de omschrijving en vastgelegde EA-relaties.</p>';return}
 const notes=cleaned(e.notes);const related=(e.relations||[]).slice().sort((a,b)=>(a.targetName||'').localeCompare(b.targetName||'','nl'));
 panel.innerHTML=`<div class="tree-detail-eyebrow">${esc(groupName(e))} · ${esc(e.meaning)}</div><h3>${esc(e.name)}</h3>${e.alias?`<p class="tree-secondary">${esc(e.alias)}</p>`:''}<p class="tree-detail-text">${esc(notes||'Geen toelichting beschikbaar.')}</p><p><strong>Modelstatus:</strong> ${esc(e.status||'Niet vastgesteld')}</p><a class="tree-button-link" href="../${config.family}/index.html?element=${encodeURIComponent(e.guid)}">Open in register</a><h4>Vastgelegde EA-relaties (${related.length})</h4>`;
 if(related.length){const list=document.createElement('div');for(const r of related){const div=document.createElement('div');div.className='tree-evidence';const text=document.createElement('strong');text.textContent=(r.name||r.type||'Relatie')+' → '+(r.targetName||'Onbekend');div.append(text);const info=document.createElement('small');info.textContent=(r.targetFamily||'')+' · '+(r.direction||'')+' · '+(r.type||'');div.append(info);if(r.target&&r.targetFamily){const a=document.createElement('a');a.textContent='Open gerelateerd element';a.href='../'+r.targetFamily+'/index.html?element='+encodeURIComponent(r.target);div.append(a)}list.append(div)}panel.append(list)}else{const p=document.createElement('p');p.className='tree-secondary';p.textContent='Geen expliciete relaties gepubliceerd voor dit element.';panel.append(p)}
 if(hasRoleModes){
  const parents=roleHierarchyParents(e.guid),descendants=roleHierarchyChildren(e.guid);
  if(parents.length||descendants.length){const hierarchy=document.createElement('section');hierarchy.className='tree-role-specializations';
    const heading=document.createElement('h4');heading.textContent='Specialisatiehiërarchie';hierarchy.append(heading);
    function makeEntry(label,role){const line=document.createElement('p');line.className='tree-role-hierarchy-link';const strong=document.createElement('strong');strong.textContent=label+': ';line.append(strong);const a=document.createElement('a');a.textContent=role.name;a.href='../informatierollen/index.html?element='+encodeURIComponent(role.guid);line.append(a);return line}
    for(const parent of parents)hierarchy.append(makeEntry(specializationEvidence.get(e.guid+'|'+parent.guid)==='voorstel'?'Voorgestelde specialisatie (niet bevestigd in EA)':'Specialiseert',parent));
    for(const child of descendants)hierarchy.append(makeEntry(specializationEvidence.get(child.guid+'|'+e.guid)==='voorstel'?'Voorgestelde specialisatie (niet bevestigd in EA)':'Specialisatie',child));
    panel.append(hierarchy);
  }
 }
 if(hasRoleModes&&modeState.view==='fulfillment'&&!roleLink){const note=document.createElement('p');note.className='tree-secondary';note.textContent='Deze rol is opgenomen om de specialisatiehiërarchie te tonen. Een directe rolvervullingsrelatie is hiermee niet vastgesteld.';panel.insertBefore(note,panel.firstChild)}
 if(hasRoleModes&&modeState.view==='fulfillment'&&roleLink){const note=document.createElement('div');note.className='role-fulfillment-detail';const relation=roleLink.labels.has('vervult informatierol')?'vervult informatierol':'kan informatierol vervullen';const secondary=roleLink.labels.size>1?' (ook “kan informatierol vervullen” vastgelegd)':'';note.textContent=roleLink.actor.name+' → '+roleLink.target.name+' · '+relation+secondary;panel.insertBefore(note,panel.firstChild)}
 }
const NS='http://www.w3.org/2000/svg';const svg=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el};
const lines=(s,max=26)=>{const a=[''];for(const w of String(s).split(/\s+/)){const last=a.length-1,old=a[last];if((old+' '+w).trim().length>max&&old){if(a.length===2){a[1]=a[1].slice(0,max-1)+'…';return a}a.push(w)}else a[last]=(old+' '+w).trim()}return a.map(t=>t.length>max?t.slice(0,max-1)+'…':t)};
function graph(forest){lastForest=forest;let leaf=0,depthMax=0;const points=[],W=256,H=70,xStep=298,yStep=88;
 function position(n,depth){depthMax=Math.max(depthMax,depth);let mids=[];if(n.kids.length&&state.open.has(n.id))for(const child of n.kids)mids.push(position(child,depth+1));const cy=mids.length?(mids[0]+mids[mids.length-1])/2:37+H/2+(leaf++)*yStep;n.x=24+depth*xStep;n.y=cy-H/2;points.push(n);return cy}forest.forEach((f,i)=>{position(f,0);if(i<forest.length-1)leaf+=.45});const fullW=Math.max(730,depthMax*xStep+W+60),fullH=Math.max(340,leaf*yStep+105);const draw=svg('svg',{class:'linked-graph-svg',width:fullW*state.zoom,height:fullH*state.zoom,viewBox:`0 0 ${fullW} ${fullH}`,role:'img','aria-label':'Interactieve grafische NEDRA-boom; open en sluit takken met plus en min'});const edges=svg('g',{class:'linked-graph-edges'}),cards=svg('g',{class:'linked-graph-nodes'});draw.append(edges,cards);
 for(const n of points)if(state.open.has(n.id))for(const c of n.kids){edges.append(svg('path',{class:'linked-graph-edge'+(c.specializationOrigin==='voorstel'?' linked-graph-edge-proposed':''),d:`M${n.x+W} ${n.y+H/2} C${n.x+W+28} ${n.y+H/2},${c.x-28} ${c.y+H/2},${c.x} ${c.y+H/2}`}))}
 for(const n of points){const g=svg('g',{transform:`translate(${n.x},${n.y})`,class:'linked-graph-node graph-'+(n.item?'object':'overview')+(n.item&&state.focus===n.item.guid?' is-selected':'')});g.append(svg('rect',{x:0,y:0,width:W,height:H,rx:11,class:'linked-graph-card'}),svg('rect',{x:0,y:0,width:6,height:H,rx:3,class:'linked-graph-stripe'}));const label=svg('g',{class:'linked-graph-select',tabindex:'0',role:'button','aria-label':'Toon details: '+n.name});label.append(svg('rect',{x:10,y:2,width:W-53,height:H-4,fill:'transparent'}));if(n.specializationOrigin==='voorstel'){g.setAttribute('data-specialization-status','voorstel')}if(n.contextOnly){g.setAttribute('data-role-context','true');g.setAttribute('aria-label','Generieke rol als specialisatiecontext; geen rechtstreekse rolvervulling vastgesteld')}const ll=lines(n.name);let y=ll.length===1?38:27;for(const line of ll){const t=svg('text',{x:17,y,class:'linked-graph-label'});t.textContent=line;label.append(t);y+=17}const go=()=>{if(n.item){state.focus=n.item.guid;modeState.link=n.roleLink||null;showDetail(n.item,modeState.link);graph(forest)}else if(n.kids.length){state.open.has(n.id)?state.open.delete(n.id):state.open.add(n.id);render()}};label.addEventListener('click',go);label.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});g.append(label);const count=svg('text',{x:W-42,y:H-10,'text-anchor':'middle',class:'linked-graph-count'});count.textContent=n.count;g.append(count);
 if(n.kids.length){const expanded=state.open.has(n.id),button=svg('g',{class:'linked-graph-expander',role:'button',tabindex:'0','aria-label':(expanded?'Sluit ':'Open ')+n.name,'aria-expanded':String(expanded)});button.append(svg('rect',{x:W-30,y:8,width:23,height:23,rx:5,class:'linked-graph-togglebox'}));const sign=svg('text',{x:W-18.5,y:25.5,'text-anchor':'middle',class:'linked-graph-toggletext'});sign.textContent=expanded?'−':'+';button.append(sign);const toggle=()=>{if(expanded)state.open.delete(n.id);else state.open.add(n.id);render()};button.addEventListener('click',toggle);button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});g.append(button)}cards.append(g)}$('register-graph').replaceChildren(draw)}
function render(){
 if(hasRoleModes&&modeState.view==='fulfillment')return renderFulfillment();
 const hits=records.filter(e=>matches(e));const visible=new Set(hits.map(e=>e.guid));const grand=new Map();for(const e of hits)for(const a of getAncestors(e))visible.add(a.guid);
 const byGroup=new Map();for(const g of groups)byGroup.set(g,[]);
 const makeRecord=(e)=>{const kids=(children.get(e.guid)||[]).filter(k=>visible.has(k.guid)).map(makeRecord);let direct=hits.some(x=>x.guid===e.guid)?1:0;return {id:'item:'+e.guid,name:e.name,item:e,kids,count:direct+kids.reduce((n,k)=>n+k.count,0)}};
 if(isCapabilities){const roots=records.filter(e=>!e.parentGuid||!byId.has(String(e.parentGuid).toUpperCase())).filter(e=>visible.has(e.guid));for(const root of roots){const g=groupName(root);if(!byGroup.has(g))byGroup.set(g,[]);byGroup.get(g).push(makeRecord(root))}}
 else {
   // Toon ook voor een gefilterd kind de generieke rol en alle tussenliggende specialisaties.
   for(const e of hits)for(const a of specializationAncestors(e))visible.add(a.guid);
   for(const e of records){if(!visible.has(e.guid))continue;
     // Bovenliggende specialisaties, ook bij meerdere ouders, bepalen de wortels.
     if(roleHierarchyParents(e.guid).some(p=>visible.has(p.guid)))continue;
     const g=groupName(e);if(!byGroup.has(g))byGroup.set(g,[]);
     byGroup.get(g).push(buildRoleSubtree(e,visible,new Set(hits.map(x=>x.guid))));
   }

 }
 const groupBranches=[...byGroup.entries()].filter(([,items])=>items.length).map(([name,items])=>({id:'group:'+name,name,kids:items.sort((a,b)=>a.name.localeCompare(b.name,'nl')),count:hasRoleModes?new Set(items.flatMap(x=>[...(x.matchIds||[])])).size:items.reduce((n,x)=>n+x.count,0)}));
 const forest=[{id:'viewer-root',name:config.title,kids:groupBranches,count:hits.length}];graph(forest);$('register-count').textContent=`${hits.length} van ${records.length} ${config.title.toLowerCase()} · ${groupBranches.length} zichtbare groepen`;
 if(!hits.length){const p=document.createElement('p');p.className='facet-no-results';p.textContent='Geen resultaten. Verwijder één of meer filters.';$('register-graph').append(p)}makeFacets();makeChips();if(state.focus&&byId.has(state.focus))showDetail(byId.get(state.focus),modeState.link);else showDetail(null)}

function renderFulfillment(){
 const links=currentRoleLinks();
 const targetMap=new Map();
 for(const link of links){let arr=targetMap.get(link.target.guid);if(!arr){arr=[];targetMap.set(link.target.guid,arr)}arr.push(link)}
 const targetBranches=[...targetMap.entries()].map(([guid,ls])=>{
   const target=byId.get(guid),cats=new Map();
   for(const link of ls){const g=groupName(link.actor);if(!cats.has(g))cats.set(g,[]);cats.get(g).push(link)}
   const catBranches=[...cats.entries()].sort((a,b)=>a[0].localeCompare(b[0],'nl')).map(([name,groupLinks])=>{
     const linkByActor=new Map(groupLinks.map(l=>[l.actor.guid,l]));
     const allowed=new Set(linkByActor.keys());
     // Tussenliggende generieke rollen als context, zonder daaraan een niet-bestaande
     // 'vervult'-relatie toe te kennen. Ook recursief bij meerdere specialisatieouders.
     for(const link of groupLinks)for(const a of specializationAncestors(link.actor))allowed.add(a.guid);
     const roots=[...allowed].map(k=>byId.get(k)).filter(e=>e&&!roleHierarchyParents(e.guid).some(p=>allowed.has(p.guid))).sort(sort);
     return {id:'rolecat:'+guid+':'+name,name,
       kids:roots.map(e=>buildRoleSubtree(e,allowed,new Set(linkByActor.keys()),'',new Set(),linkByActor,guid)),
       count:groupLinks.length};
   });
   return {id:'roletarget:'+guid,name:target.name,item:target,kids:catBranches,count:ls.length};
 }).sort((a,b)=>a.name.localeCompare(b.name,'nl'));
 const forest=[{id:'viewer-root',name:'Rolvervulling',kids:targetBranches,count:links.length}];
 graph(forest);
 const actors=new Set(links.map(l=>l.actor.guid));
 $('register-count').textContent=`${links.length} expliciete rolvervullingsparen · ${actors.size} mogelijke vervullende rollen · ${targetBranches.length} informatierollen`;
 if(!links.length){const p=document.createElement('p');p.className='facet-no-results';p.textContent='Geen rolvervullingsrelaties voor deze selectie. Pas de filters aan.';$('register-graph').append(p)}
 makeFacets();makeChips();
 if(state.focus&&byId.has(state.focus))showDetail(byId.get(state.focus),modeState.link);else showDetail(null);
}
function setRoleMode(mode){if(!hasRoleModes)return;
 modeState.view=mode==='fulfillment'?'fulfillment':'individual';modeState.link=null;
 state.open.clear();state.focus=null;
 const a=$('role-mode-individual'),b=$('role-mode-fulfillment');
 a.classList.toggle('is-active',modeState.view==='individual');b.classList.toggle('is-active',modeState.view==='fulfillment');
 a.setAttribute('aria-pressed',String(modeState.view==='individual'));b.setAttribute('aria-pressed',String(modeState.view==='fulfillment'));
 const info=$('role-view-context');info.textContent=modeState.view==='fulfillment'?
 'Rolvervulling: informatierol → categorie → vervullende rollen, met eventuele EA-specialisaties onder hun generieke rol. Relaties ‘vervult’ en ‘kan vervullen’ blijven onderscheiden; specialisatie betekent niet automatisch rolvervulling.':
 'Afzonderlijke rollen: bestaande NEDRA-classificatie met expliciete EA-specialisaties als onderliggende rollen. De groepsindeling is navigatie; de specialisatielijnen zijn vastgelegde modelrelaties en kunnen meerdere ouders hebben.';
 render();
}
if(hasRoleModes){$('role-mode-individual').addEventListener('click',()=>setRoleMode('individual'));$('role-mode-fulfillment').addEventListener('click',()=>setRoleMode('fulfillment'))}
$('register-query').addEventListener('input',render);for(const f of facetInfo)$(f.kind+'-search').addEventListener('input',makeFacets);
$('register-reset').addEventListener('click',()=>{Object.values(selected).forEach(s=>s.clear());$('register-query').value='';facetInfo.forEach(f=>$(f.kind+'-search').value='');state.open.clear();state.focus=null;render()});
$('register-expand').addEventListener('click',()=>{openAllNodes(lastForest);render()});
$('register-collapse').addEventListener('click',()=>{state.open.clear();render()});
$('register-zoom-in').addEventListener('click',()=>{state.zoom=Math.min(1.7,Math.round((state.zoom+.15)*100)/100);render()});
$('register-zoom-out').addEventListener('click',()=>{state.zoom=Math.max(.55,Math.round((state.zoom-.15)*100)/100);render()});
$('register-zoom-reset').addEventListener('click',()=>{state.zoom=1;render()});
const query=new URLSearchParams(location.search);const guid=(query.get('element')||'').toUpperCase();if(guid&&byId.has(guid)){const e=byId.get(guid);state.open.add('viewer-root');state.open.add('group:'+groupName(e));for(const a of getAncestors(e))state.open.add('item:'+a.guid);if(hasRoleModes)for(const a of specializationAncestors(e))state.open.add('item:'+a.guid);state.focus=guid}if(hasRoleModes){setRoleMode('individual');if(guid&&byId.has(guid)){state.open.add('viewer-root');state.open.add('group:'+groupName(byId.get(guid)));for(const a of specializationAncestors(byId.get(guid)))state.open.add('item:'+a.guid);state.focus=guid;render()}}else render();
})();
