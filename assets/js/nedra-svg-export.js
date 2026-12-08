/* NEDRA 2.0.0 – standalone SVG export of the currently displayed graphical tree.
   Reuses the rendered SVG (current filters, expansion and layout), embeds computed
   presentation styles so the file does not depend on the website stylesheets. */
(()=>{'use strict';
 const SVG_NS='http://www.w3.org/2000/svg';
 const PROPERTIES=[
  'fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray',
  'stroke-dashoffset','stroke-linecap','stroke-linejoin','opacity',
  'font-family','font-size','font-weight','font-style','letter-spacing',
  'text-anchor','dominant-baseline','paint-order','vector-effect',
  'visibility','display'
 ];
 function stylesheetSnapshot(source,copy){
  // CSS selectors from the original viewer cannot be resolved in an external SVG.
  // Use browser-computed SVG presentation properties instead.
  const originals=[source,...source.querySelectorAll('*')];
  const clones=[copy,...copy.querySelectorAll('*')];
  for(let i=0;i<originals.length;i++){
   const before=originals[i],after=clones[i];
   if(!(before instanceof SVGElement))continue;
   const computed=getComputedStyle(before);
   for(const name of PROPERTIES){
    const value=computed.getPropertyValue(name);
    if(value)after.style.setProperty(name,value);
   }
  }
 }
 function saveSvg(viewportId,filename){
  const original=document.querySelector('#'+viewportId+' > svg');
  if(!original){window.alert('Er is nog geen grafische boom om te exporteren.');return}
  const copy=original.cloneNode(true);
  copy.setAttribute('xmlns',SVG_NS);
  copy.setAttribute('xmlns:xlink','http://www.w3.org/1999/xlink');
  const vb=original.viewBox.baseVal;
  const width=vb&&vb.width?vb.width:Math.max(1,original.getBoundingClientRect().width);
  const height=vb&&vb.height?vb.height:Math.max(1,original.getBoundingClientRect().height);
  // Export at the native diagram dimensions, regardless of the viewport zoom.
  copy.setAttribute('width',String(width));
  copy.setAttribute('height',String(height));
  copy.setAttribute('viewBox',`0 0 ${width} ${height}`);
  stylesheetSnapshot(original,copy);
  // Remove browser-only interactivity; retain plus/minus glyphs and current nodes.
  for(const node of copy.querySelectorAll('[tabindex],[role="button"]')){
   node.removeAttribute('tabindex');
   if(node.getAttribute('role')==='button')node.removeAttribute('role');
  }
  const title=document.createElementNS(SVG_NS,'title');
  title.textContent='NEDRA – grafische boom';
  copy.insertBefore(title,copy.firstChild);
  const description=document.createElementNS(SVG_NS,'desc');
  description.textContent='Export van de op dit moment gefilterde en uitgeklapte grafische boom. Dit SVG-bestand is een statische afbeelding.';
  copy.insertBefore(description,title.nextSibling);
  const serialized='<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(copy);
  const blob=new Blob([serialized],{type:'image/svg+xml;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download=filename;
  document.body.append(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 function initialize(){
  const defs=[
   ['linked-tree','nedra-linked-data-boom.svg','tree-zoom-reset'],
   ['register-graph',document.getElementById('role-mode-individual')?'nedra-rollen-boom.svg':'nedra-capabilities-boom.svg','register-zoom-reset']
  ];
  for(const [viewport,file,nearId] of defs){
   if(!document.getElementById(viewport))continue;
   const near=document.getElementById(nearId);
   if(!near)continue;
   const controls=near.closest('.tree-zoom-tools, .diagramzoom') || near.parentElement;
   const button=document.createElement('button');
   button.type='button';button.className='tree-svg-export';button.textContent='Opslaan als SVG';
   button.title='Sla de huidige gefilterde en uitgeklapte boom op als zelfstandige SVG-afbeelding';
   button.addEventListener('click',()=>{
    const currentFile=file==='nedra-rollen-boom.svg'&&document.getElementById('role-mode-fulfillment')?.getAttribute('aria-pressed')==='true'
     ?'nedra-rolvervulling.svg':file;
    try{saveSvg(viewport,currentFile)}catch(err){console.error('SVG-export niet gelukt',err);window.alert('De SVG-export is niet gelukt. Controleer of de grafische boom zichtbaar is.')}
   });
   controls.insertAdjacentElement('afterend',button);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
