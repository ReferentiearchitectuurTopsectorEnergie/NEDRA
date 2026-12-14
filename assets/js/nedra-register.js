(()=>{'use strict';const m=JSON.parse(document.getElementById('model-data').textContent);const search=document.getElementById('search'),filter=document.getElementById('category'),list=document.getElementById('list'),counter=document.getElementById('counter');const by=new Map(m.elements.map(e=>[e.guid.toUpperCase(),e]));
// Vertaal uitsluitend het zichtbare relatielabel. Het EA-model en de JSON blijven intact.
const relatieTypen=Object.freeze({
  ArchiMate_Specialization:'Specialisatie',
  ArchiMate_Aggregation:'Aggregatie',
  ArchiMate_Flow:'Stroomrelatie',
  ArchiMate_Association:'Associatie',
  ArchiMate_Serving:'Dienende relatie',
  ArchiMate_Realization:'Realisatie',
  ArchiMate_Influence:'Beïnvloeding',
  ArchiMate_Composition:'Compositie',
  ArchiMate_Assignment:'Toewijzing',
  ArchiMate_Access:'Toegang',
  ArchiMate_Triggering:'Triggerrelatie',
  ArchiMate_UsedBy:'Gebruikt-doorrelatie',
  ArchiMate_ArchiMateRelation:'Modelrelatie',
  ArchiMate_Junction:'Knooppuntrelatie'
});
function relatieNaam(r){
  const expliciet=(r.name||'').trim();
  return expliciet||relatieTypen[r.type]||'Modelrelatie';
}
function relatieType(r){return relatieTypen[r.type]||'Modelrelatie';}
// Alle relatiecontexten zijn aanwezig in de bestaande EA Notes; presenteer ze zonder het model te muteren.
function relatieMetadata(r){
  const notes=String(r.notes||'').replace(/\r/g,'');
  const result={};
  for(const key of ['Keten','Stadium','Motivatie','Objectcontext','Toepassingsvoorwaarde','STATUS']){
    const match=notes.match(new RegExp('(?:^|\\n)'+key+':\\s*([^\\n]*)','i'));
    if(match&&match[1].trim())result[key.toLowerCase()]=match[1].trim();
  }
  return result;
}
function relatiegroepen(relations){
  const groups=new Map();
  for(const r of relations){
    const key=[r.target.toUpperCase(),relatieNaam(r)].join('|');
    if(!groups.has(key))groups.set(key,{name:relatieNaam(r),target:r.target,targetName:r.targetName,targetFamily:r.targetFamily,rels:[]});
    groups.get(key).rels.push(r);
  }
  return [...groups.values()];
}
function contextregel(r){
  const meta=relatieMetadata(r);
  const line=el('div','rel-context-instance');
  const where=[meta.keten,meta.stadium].filter(Boolean).join(' › ');
  if(where){
    line.append(el('div','rel-context-place',where));
  } else {
    line.append(el('div','rel-context-place','Algemene modelrelatie · geen afzonderlijke ketencontext vastgelegd'));
  }
  if(meta.motivatie)line.append(el('div','rel-context-explanation',meta.motivatie));
  if(meta.toepassingsvoorwaarde)line.append(el('div','rel-context-explanation','Toepassingsvoorwaarde: '+meta.toepassingsvoorwaarde));
  if(meta.status){const x=el('small','rel-context-status',meta.status);line.append(x)}
  if(meta.objectcontext&&meta.objectcontext!=='NIET TOEGEWEZEN; later per informatieobject en handeling toetsen.'){
    line.append(el('small','rel-context-note','Objectcontext: '+meta.objectcontext));
  }
  const id=el('small','rel-context-id','Relatie-GUID: '+r.guid);
  line.append(id);
  return line;
}
// Lees uitsluitend expliciete uitgaande ArchiMate-specialisaties (specialisatie → generiek).
const isRoles=String(m.family||'')==='informatierollen'||(m.elements||[]).some(e=>e.name==='Distributiesysteembeheerder voor elektriciteit');
const spParent=new Map(),spChildren=new Map();
if(isRoles){for(const e of m.elements){for(const r of e.relations||[]){if(r.type!=='ArchiMate_Specialization'||r.direction!=='uitgaand')continue;const parent=by.get(String(r.target).toUpperCase());if(!parent||parent.guid===e.guid)continue;if(spParent.has(e.guid))continue;spParent.set(e.guid,parent);if(!spChildren.has(parent.guid))spChildren.set(parent.guid,[]);spChildren.get(parent.guid).push(e)}}}
function showSpecializations(element,parent){if(!isRoles)return;const base=spParent.get(element.guid),children=(spChildren.get(element.guid)||[]).slice().sort((a,b)=>a.name.localeCompare(b.name,'nl'));
 if(!base&&!children.length)return;parent.append(el('h3','','Specialisatiehiërarchie'));
 function link(role,label){const line=el('p','metadata',label+': ');const a=el('a','',role.name);a.href='?element='+encodeURIComponent(role.guid);line.append(a);parent.append(line)}
 if(base)link(base,'Specialiseert');for(const child of children)link(child,'Heeft specialisatie');
}
function relatieOverzicht(parent,relations){
  const groups=relatiegroepen(relations);
  for(const g of groups){
    const area=el('section','rel-group');
    const main=el('div','rel-group-main');
    main.append(el('span','',g.targetName+' — '));
    const notPublished=g.rels.every(r=>r.unpublished===true);
    const a=el(notPublished?'span':'a','',g.name);
    if(!notPublished)a.href='../'+g.targetFamily+'/index.html?element='+encodeURIComponent(g.target);
    a.title='Relatietype: '+relatieType(g.rels[0]);
    main.append(a);
    if(notPublished)main.append(el('small','rel-context-status','Doelelement nog niet opgenomen in webregister'));
    const contextual=g.rels.filter(r=>relatieMetadata(r).stadium);
    const other=g.rels.length-contextual.length;
    if(g.rels.length>1){
      const subtitle=contextual.length===g.rels.length?`${contextual.length} ketenstadia`:`${g.rels.length} afzonderlijke relaties`;
      main.append(el('span','rel-group-count',subtitle));
    }
    area.append(main);
    if(g.rels.some(r=>r.newContextRelation))area.append(el('span','source-pill direct','Nieuw in EA-baseline'));
    // Meermaals dezelfde rol en relatiebetekenis: laat de keten/stadium-context meteen zien.
    if(g.rels.length>1){
      const contexts=el('div','rel-context-list');
      const sorted=[...g.rels].sort((a,b)=>{
        const am=relatieMetadata(a),bm=relatieMetadata(b);
        return [am.keten||'',am.stadium||''].join('|').localeCompare([bm.keten||'',bm.stadium||''].join('|'),'nl');
      });
      for(const r of sorted)contexts.append(contextregel(r));
      area.append(contexts);
    }else{
      const r=g.rels[0],meta=relatieMetadata(r);
      if(meta.keten||meta.stadium||meta.motivatie||meta.toepassingsvoorwaarde||meta.status){
        area.append(contextregel(r));
      }
    }
    parent.append(area);
  }
}

const opt=[...new Set(m.elements.map(e=>e.group||e.meaning))].sort((a,b)=>a.localeCompare(b,'nl'));for(let x of opt)filter.add(new Option(x,x));if(opt.length<2)filter.hidden=true;function el(t,cls,txt){let e=document.createElement(t);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}function render(){const q=search.value.toLocaleLowerCase('nl').trim(),cat=filter.value;const chosen=m.elements.filter(e=>(!cat||cat===(e.group||e.meaning))&&(!q||[e.name,e.alias,e.notes,e.group,e.parentName,e.meaning].join(' ').toLocaleLowerCase('nl').includes(q)));counter.textContent=chosen.length+' van '+m.elements.length+' elementen';list.replaceChildren();for(const e of chosen){const wrap=el('div',''),btn=el('button','item-button');btn.type='button';btn.setAttribute('aria-expanded','false');btn.append(el('strong','',e.name));btn.append(el('small','',e.meaning+' · '+(e.parentName||e.package)));const d=el('div','detail-info');d.hidden=true;d.append(el('p','metadata',`Engels: ${e.alias||'—'} · Modelstatus: ${e.status||'Niet gespecificeerd'}`));d.append(el('p','metadata','GUID: '+e.guid));d.append(el('h3','','Beschrijving'));d.append(window.NEDRANotes.render(e.notes));showSpecializations(e,d);const references=window.NEDRABronlinks.render(e.guid);if(references)d.append(references);if(e.relations.length){d.append(el('h3','','Expliciete modelrelaties ('+e.relations.length+')'));relatieOverzicht(d,e.relations)}btn.addEventListener('click',()=>{d.hidden=!d.hidden;btn.setAttribute('aria-expanded',String(!d.hidden))});wrap.append(btn,d);list.append(wrap)}if(!chosen.length)list.append(el('p','count','Geen elementen gevonden.'))}search.addEventListener('input',render);filter.addEventListener('change',render);let initial=new URLSearchParams(location.search).get('element');if(initial){const e=by.get(initial.toUpperCase());if(e){search.value=e.name;render();let b=list.querySelector('button');if(b)b.click()}}else render()})();