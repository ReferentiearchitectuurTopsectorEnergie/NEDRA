/* Expliciete, uit EA Notes afgeleide bronverwijzingen. Oorspronkelijke EA Notes blijven intact. */
(()=>{'use strict';
 const script=document.getElementById('bronlink-data');
 const index=script?JSON.parse(script.textContent):{};
 const names={bronkandidaat:'Bronkandidaat',herkomstvermelding:'Herkomstvermelding',contextvermelding:'Vermeld in toelichting'};
 function render(guid){
  const links=index[String(guid||'').toUpperCase()]||[];
  if(!links.length)return null;
  const section=document.createElement('section');section.className='explicit-source-section';
  const title=document.createElement('h3');title.textContent='Bronverwijzingen ('+links.length+')';section.append(title);
  const description=document.createElement('p');description.className='explicit-source-intro';
  description.textContent='Aanklikbare bronverwijzingen, afgeleid uit de EA Notes. Herkomst, mogelijke bron en overige vermelding worden afzonderlijk aangeduid; dit zijn geen nieuwe EA-modelrelaties.';
  section.append(description);
  const list=document.createElement('div');list.className='explicit-source-list';
  for(const entry of links){
   const row=document.createElement('div');row.className='explicit-source-item';
   const a=document.createElement('a');a.textContent=entry.name;
   a.href='../bronregister/index.html?bron='+encodeURIComponent(entry.id);
   const label=document.createElement('span');label.className='explicit-source-type';label.textContent=names[entry.type]||'Vermelding';
   row.append(a,label);list.append(row);
  }
  section.append(list);return section;
 }
 window.NEDRABronlinks=Object.freeze({render});
})();