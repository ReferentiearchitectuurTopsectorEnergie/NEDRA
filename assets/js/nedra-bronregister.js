(()=>{'use strict';
 const data=JSON.parse(document.getElementById('source-data').textContent);
 const search=document.getElementById('source-search'),filter=document.getElementById('source-filter'),list=document.getElementById('source-list'),counter=document.getElementById('source-counter');
 const requested=new URLSearchParams(location.search).get('bron');
 const labels={bronkandidaat:'Bronkandidaat',herkomstvermelding:'Herkomstvermelding',contextvermelding:'Vermelding in toelichting'};
 function el(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
 function render(){
  const q=search.value.trim().toLocaleLowerCase('nl');const type=filter.value;
  const selected=data.filter(x=>(type==='all'||x.mentions.some(m=>m.referenceType===type))&&(!q||[x.name,x.description].join(' ').toLocaleLowerCase('nl').includes(q)));
  counter.textContent=selected.length+' bronnen of referentiekaders · '+selected.reduce((sum,x)=>sum+x.mentions.filter(m=>type==='all'||m.referenceType===type).length,0)+' expliciete bronverwijzingen';list.replaceChildren();
  for(const x of selected){
   const found=x.mentions.filter(m=>type==='all'||m.referenceType===type);
   const section=el('section','source-entry');section.id='bron-'+x.id;
   const header=el('button','source-entry-header');header.type='button';header.setAttribute('aria-expanded','false');
   const title=el('span','');title.append(el('strong','',x.name));title.append(el('small','',`${found.length} aanklikbare verwijzingen vanuit EA Notes`));header.append(title);header.append(el('span','source-entry-toggle','Toon verwijzingen +'));section.append(header);
   const body=el('div','source-entry-body');body.hidden=true;body.append(el('p','source-description',x.description));
   body.append(el('p','source-description','Alle verwijzingen zijn expliciet navigeerbaar gemaakt in de website. Dit legt geen nieuwe relatie vast in EA en bevestigt geen versie of toepasselijkheid.'));
   for(const kind of ['herkomstvermelding','bronkandidaat','contextvermelding']){
    const group=found.filter(m=>m.referenceType===kind);if(!group.length)continue;
    body.append(el('h3','',labels[kind]+' ('+group.length+')'));
    const container=el('div','source-backlinks');
    for(const entry of group){
     const row=el('div','source-backlink-row'),a=el('a','source-backlink',entry.name);
     a.href='../'+entry.family+'/index.html?element='+encodeURIComponent(entry.guid);
     row.append(a,el('small','',entry.family.replaceAll('-',' ')));
     if(entry.evidence){const quote=el('div','source-evidence',entry.evidence);row.append(quote)}
     container.append(row)
    }
    body.append(container);
   }
   section.append(body);
   header.addEventListener('click',()=>{body.hidden=!body.hidden;header.setAttribute('aria-expanded',String(!body.hidden));header.querySelector('.source-entry-toggle').textContent=body.hidden?'Toon verwijzingen +':'Verberg verwijzingen −'});
   list.append(section);
  }
  if(requested){const target=selected.find(x=>x.id===requested);if(target){const btn=document.getElementById('bron-'+requested)?.querySelector('button');if(btn){btn.click();btn.parentElement.scrollIntoView({block:'start'});}}}
 }
 search.addEventListener('input',render);filter.addEventListener('change',render);render();
})();