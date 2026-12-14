/* NEDRA — veilige weergave van opmaak uit Enterprise Architect Notes. */
(()=>{'use strict';
 const allowed=new Set(['b','strong','i','em','u','p','ul','ol','li','br','h3','h4']);
 const discard=new Set(['script','style','iframe','object','embed','svg','math','template','form']);
 function copySafe(node,parent){
   if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.nodeValue));return;}
   if(node.nodeType!==Node.ELEMENT_NODE)return;
   const tag=node.tagName.toLowerCase();
   if(discard.has(tag))return;
   const el=allowed.has(tag)?document.createElement(tag):document.createDocumentFragment();
   // Attributen (zoals onclick, style, href en src) worden nooit overgenomen.
   for(const child of node.childNodes)copySafe(child,el);
   parent.append(el);
 }
 function renderNotes(notes){
   const result=document.createElement('div');result.className='note ea-notes';
   if(!notes){result.textContent='Geen beschrijving in EA-model.';return result;}
   // De detailpagina bevat al een kop 'Beschrijving'. Schrap dezelfde
   // openingskop uit Notes, maar behoud overige rubrieken en originele brondata.
   // Alleen een eerste losse (eventueel vetgedrukte) label wordt verwijderd.
   let visible=String(notes);
   visible=visible.replace(/^\s*<(?:b|strong)>\s*Beschrijving\s*:?(?:\s*)<\/(?:b|strong)>[ \t]*(?:\r?\n[ \t]*)*/i,'');
   visible=visible.replace(/^\s*Beschrijving[ \t]*:?[ \t]*(?:\r?\n[ \t]*)+/i,'');
   // Het label kan ook als een apart eerste HTML-alinea-element voorkomen.
   visible=visible.replace(/^\s*<p(?:\s[^>]*)?>\s*(?:<(?:b|strong)>\s*)?Beschrijving\s*:?(?:\s*<\/(?:b|strong)>)?\s*<\/p>\s*/i,'');

   const doc=new DOMParser().parseFromString(visible,'text/html');
   for(const child of doc.body.childNodes)copySafe(child,result);
   return result;
 }
 
 // Maak herkenbare bronverwijzingen aanklikbaar nadat de EA-HTML veilig is ontsmet.
 // Herkomstwaarden en volledige notes blijven identiek in de ingebedde EA-data.
 const sourceLabels=[{"id": "data-x", "name": "Data-X", "pattern": "Data-X"}, {"id": "usef", "name": "USEF", "pattern": "USEF"}, {"id": "nbility", "name": "NBility", "pattern": "NBility(?:\\s*2\\.4)?"}, {"id": "sgam", "name": "SGAM", "pattern": "SGAM"}, {"id": "leap", "name": "LEAP", "pattern": "LEAP"}, {"id": "mcsra", "name": "MCSRA", "pattern": "(?:MSRA|MCSRA)"}, {"id": "gaia-x", "name": "GAIA-X", "pattern": "GAIA-X"}, {"id": "omega-x", "name": "OMEGA-X", "pattern": "OMEGA-X"}, {"id": "saref4ener", "name": "SAREF4ENER", "pattern": "SAREF4ENER"}, {"id": "saref", "name": "SAREF", "pattern": "SAREF"}, {"id": "efi-s2", "name": "EFI/S2", "pattern": "EFI/S2|\\bS2\\b"}, {"id": "openadr", "name": "OpenADR", "pattern": "OpenADR"}, {"id": "it-landschap-energiehubs", "name": "IT-landschap energiehubs", "pattern": "IT-landschap energiehubs"}, {"id": "esdl", "name": "ESDL", "pattern": "ESDL"}, {"id": "cim-cgmes", "name": "CIM/CGMES", "pattern": "CIM/CGMES|\\bCIM\\b|\\bCGMES\\b"}, {"id": "gue", "name": "GUE", "pattern": "\\bGUE\\b"}, {"id": "dlms-cosem", "name": "DLMS/COSEM", "pattern": "DLMS/COSEM"}, {"id": "energiewet", "name": "Energiewet", "pattern": "Energiewet"}];
 const sourceRegex=new RegExp('(?<![\\w/])(?:'+sourceLabels.map(v=>'('+v.pattern+')').join('|')+')(?![\\w/])','gi');
 function linkSources(root){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   const texts=[];let n;
   while((n=walker.nextNode())){
     if(!n.nodeValue||!n.nodeValue.trim())continue;
     if(n.parentElement && ['A','SCRIPT','STYLE'].includes(n.parentElement.tagName))continue;
     texts.push(n);
   }
   for(const node of texts){
     const text=node.nodeValue;sourceRegex.lastIndex=0;
     let m,last=0,replacement=null;
     while((m=sourceRegex.exec(text))!==null){
       if(!replacement)replacement=document.createDocumentFragment();
       if(m.index>last)replacement.append(document.createTextNode(text.slice(last,m.index)));
       const i=m.slice(1).findIndex(x=>x!==undefined);
       const definition=sourceLabels[i];
       const a=document.createElement('a');a.href='../bronregister/index.html?bron='+encodeURIComponent(definition.id);
       a.className='ea-source-link';a.textContent=definition.id==='mcsra'?'MCSRA':m[0];a.title='Open bronregister: '+definition.name;
       replacement.append(a);last=m.index+m[0].length;
       if(m[0].length===0)sourceRegex.lastIndex++;
     }
     if(replacement){if(last<text.length)replacement.append(document.createTextNode(text.slice(last)));node.parentNode.replaceChild(replacement,node)}
   }
 }
 const originalRender=renderNotes;
 function renderWithSources(notes){const root=originalRender(notes);linkSources(root);return root}
 
window.NEDRANotes=Object.freeze({render:renderWithSources});
})();
