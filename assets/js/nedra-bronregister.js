(()=>{'use strict';
 const data=JSON.parse(document.getElementById('source-data').textContent);
 const search=document.getElementById('source-search'),filter=document.getElementById('source-filter'),list=document.getElementById('source-list'),counter=document.getElementById('source-counter');
 const originalRequested=new URLSearchParams(location.search).get('bron');const requested=originalRequested==='msra'?'mcsra':originalRequested;
 const labels={bronkandidaat:'Bronkandidaat',herkomstvermelding:'Herkomstvermelding',contextvermelding:'Vermelding in toelichting'};
 function el(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
 function render(){
  const q=search.value.trim().toLocaleLowerCase('nl');const type=filter.value;
  const selected=data.filter(x=>(type==='all'||x.mentions.some(m=>m.referenceType===type))&&(!q||[x.name,x.description,x.focus].join(' ').toLocaleLowerCase('nl').includes(q)));
  counter.textContent=selected.length+' bronnen of referentiekaders · '+selected.reduce((sum,x)=>sum+x.mentions.filter(m=>type==='all'||m.referenceType===type).length,0)+' expliciete bronverwijzingen';list.replaceChildren();
  for(const x of selected){
   const found=x.mentions.filter(m=>type==='all'||m.referenceType===type);
   const section=el('section','source-entry');section.id='bron-'+x.id;
   const header=el('button','source-entry-header');header.type='button';header.setAttribute('aria-expanded','false');
   const identity=el('span','source-entry-identity');
   const tile=el('span','source-logo-tile');tile.setAttribute('aria-hidden','true');
   const initials=el('span','source-logo-initials',x.name.replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).slice(0,2).map(w=>w.slice(0,1).toUpperCase()).join('') || x.name.slice(0,2).toUpperCase());
   tile.append(initials);
   if(x.officialLogo){
    const logo=document.createElement('img');logo.className='source-logo'+(x.logoTone==='donker'?' source-logo-dark':'');logo.src=x.officialLogo;
    logo.alt='';logo.width=90;logo.height=90;logo.loading='lazy';logo.decoding='async';
    logo.referrerPolicy='no-referrer';
    logo.addEventListener('load',()=>{tile.classList.add('has-logo')});
    logo.addEventListener('error',()=>{if(x.logoFallback&&!logo.classList.contains('source-logo-fallback')){logo.src=x.logoFallback;logo.classList.add('source-logo-fallback');}else{logo.remove();tile.classList.remove('has-logo');}});
    tile.append(logo);
   }
   identity.append(tile);
   const title=el('span','source-title');title.append(el('strong','',x.name));title.append(el('span','source-summary',x.description));title.append(el('small','',`${found.length} aanklikbare verwijzingen vanuit EA Notes`));identity.append(title);
   header.append(identity);header.append(el('span','source-entry-toggle','Toon verwijzingen +'));section.append(header);
   const body=el('div','source-entry-body');body.hidden=true;body.append(el('h3','source-detail-heading','Achtergrond, doel en focus'));body.append(el('p','source-description',x.focus));if(x.logoAttribution){body.append(el('p','source-mark-attribution','Beeldmerk: '+x.logoAttribution));}
   body.append(el('p','source-description','Alle verwijzingen zijn expliciet navigeerbaar gemaakt in de website. Dit legt geen nieuwe relatie vast in EA en bevestigt geen versie of toepasselijkheid.'));
   if(x.officialSite){const p=el('p','source-official');const a=el('a','','Website / achterliggende publicatie');a.href=x.officialSite;a.target='_blank';a.rel='noopener noreferrer';p.append(a);body.append(p);}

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