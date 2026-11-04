'use strict';
(()=>{
  const t=AxoI18n.t,dialog=$('batch-dialog'),outputs=['batch-print','batch-svg','batch-json'];let running=false,cancelled=false,results=[],page=0,showSolution=false,settings=null,archives={},batchName='';
  function summary(){try{const o=sheetOptions();$('batch-config-summary').textContent=[t({views:'Solo vistas',axes:'Axonometría con ejes',change:'Cambio de plano'}[o.mode]),o.views.map(k=>t(R.viewNames[k])).join(', '),...(o.mode==='change'?[t('Proyectar hacia')+': '+t(o.side==='left'?'Izquierda':'Derecha')]:[]),t(o.header?'Con encabezado':'Sin encabezado'),t(o.footer?'Con pie':'Sin pie'),t(o.labels?'Con nombres de vistas':'Sin nombres de vistas')].join(' · ');$('batch-random-wrap').hidden=o.mode!=='change';}catch(error){$('batch-config-summary').textContent=t(error.message);}}
  const stale=document.createElement('p');stale.className='field-note';stale.id='batch-stale-note';stale.hidden=true;document.querySelector('.batch-output').prepend(stale);
  function openBatch(){if($('sheet-dialog').open)$('sheet-dialog').close();summary();$('batch-error').textContent='';try{stale.hidden=!results.length||JSON.stringify(sheetOptions())===JSON.stringify(settings);}catch{stale.hidden=!results.length;}stale.textContent=t('Opciones modificadas. Genera de nuevo para aplicarlas.');dialog.showModal();}
  $('batch-btn').onclick=openBatch;$('sheet-batch-btn').onclick=openBatch;
  $('batch-settings-btn').onclick=()=>{dialog.close();openSheet();};
  function busy(value){running=value;$('batch-fields').disabled=value;$('batch-generate').disabled=value;$('batch-settings-btn').disabled=value;$('batch-cancel').hidden=!value;$('batch-progress').hidden=!value;for(const id of [...outputs,'batch-view-base','batch-view-solution','batch-solutions'])$(id).disabled=value||!results.length;dialog.setAttribute('aria-busy',String(value));if(!value)refreshOverhangs('batch');}
  function includeSolutions(){return !!settings&&settings.mode!=='views'&&$('batch-solutions').checked;}
  function pageCount(){return results.length*(includeSolutions()?2:1);}
  function pagesSummary(){$('batch-pages').textContent=results.length?`${results.length} ${t('láminas')} · ${pageCount()} ${t('páginas')}`:'';}
  function svg(result,solution=false){const key=solution?'solution':'base';if(!result[key])result[key]=R.sheet(result.document,{...settings,angles:result.angles,solution});return result[key];}
  function showPage(){if(!results.length)return;$('batch-page').textContent=`${t('Lámina')} ${page+1} / ${results.length}`;$('batch-preview').innerHTML=svg(results[page],showSolution);$('batch-prev').disabled=page===0;$('batch-next').disabled=page===results.length-1;$('batch-view-base').setAttribute('aria-pressed',String(!showSolution));$('batch-view-solution').setAttribute('aria-pressed',String(showSolution));pagesSummary();}
  $('batch-prev').onclick=()=>{if(page>0){page--;showPage();}};$('batch-next').onclick=()=>{if(page<results.length-1){page++;showPage();}};
  $('batch-view-base').onclick=()=>{showSolution=false;showPage();};$('batch-view-solution').onclick=()=>{showSolution=true;showPage();};$('batch-solutions').onchange=()=>{archives={};pagesSummary();};
  $('batch-cancel').onclick=()=>cancelled=true;dialog.addEventListener('close',()=>{if(running)cancelled=true;});dialog.addEventListener('cancel',()=>{if(running)cancelled=true;});
  $('batch-form').onsubmit=async event=>{
    event.preventDefault();if(running)return;$('batch-error').textContent='';let quantity,geometry,source;
    try{quantity=$('batch-quantity').valueAsNumber;geometry=geometryOptions('batch');AxoBatch.validate(quantity,geometry);settings=clone(sheetOptions());source=clone(doc);}catch(error){$('batch-error').textContent=t(error.message);return;}
    results=[];archives={};showSolution=false;page=0;cancelled=false;stale.hidden=true;$('batch-results').hidden=true;$('batch-empty').hidden=false;$('batch-solutions-wrap').hidden=settings.mode==='views';$('batch-view-solution').hidden=settings.mode==='views';busy(true);pagesSummary();$('batch-progress').max=quantity;$('batch-progress').value=0;
    const pending=[],baseSeed=geometry.seed||Date.now().toString(36),randomDirections=settings.mode==='change'&&$('batch-random-directions').checked;batchName=filename()+'-laminas';
    try{
      for(let index=1;index<=quantity;index++){
        $('batch-status').textContent=`${t('Generando láminas…')} ${index} / ${quantity}`;await new Promise(resolve=>setTimeout(resolve,0));if(cancelled)break;
        const result=AxoBatch.create(source,geometry,index,baseSeed,{randomDirections,angles:settings.angles});svg(result);pending.push(result);$('batch-progress').value=index;
      }
      if(cancelled){$('batch-status').textContent=t('Generación cancelada.');return;}
      results=pending;$('batch-results').hidden=false;$('batch-empty').hidden=true;showPage();$('batch-status').textContent=t('Lote preparado.');
    }catch(error){results=[];$('batch-error').textContent=t(error.message);$('batch-status').textContent='';}
    finally{busy(false);}
  };
  async function prepare(kind){
    if(running||!results.length)return;$('batch-error').textContent='';const withSolutions=includeSolutions(),cacheKey=kind+(withSolutions?'-solutions':'');if(archives[cacheKey]){download(archives[cacheKey],batchName+'-'+kind+'.zip');return;}
    cancelled=false;busy(true);$('batch-progress').max=results.length;$('batch-progress').value=0;const pages=[],files=[];
    try{
      for(let i=0;i<results.length;i++){
        $('batch-status').textContent=`${t(kind==='print'?'Preparando impresión…':'Preparando ZIP…')} ${i+1} / ${results.length}`;await new Promise(resolve=>setTimeout(resolve,0));if(cancelled)break;
        const result=results[i],name=String(i+1).padStart(3,'0');
        if(kind==='print'){pages.push(svg(result));if(withSolutions)pages.push(svg(result,true));}
        else if(kind==='svg'){files.push({name:name+'-lamina.svg',text:svg(result)});if(withSolutions)files.push({name:name+'-solucion.svg',text:svg(result,true)});}
        else files.push({name:name+'.axonometria.json',text:JSON.stringify(result.document,null,2)});
        $('batch-progress').value=i+1;
      }
      if(cancelled){$('batch-status').textContent=t('Preparación cancelada. Las láminas se conservan.');return;}
      busy(false);if(kind==='print')printSheets(pages);else{archives[cacheKey]=AxoBatch.zip(files);download(archives[cacheKey],batchName+'-'+kind+'.zip');}$('batch-status').textContent=t('Lote preparado.');
    }catch(error){$('batch-error').textContent=t(error.message);}finally{busy(false);}
  }
  $('batch-print').onclick=()=>prepare('print');$('batch-svg').onclick=()=>prepare('svg');$('batch-json').onclick=()=>prepare('json');
  window.addEventListener('axonometria-language',()=>{for(const result of results){delete result.base;delete result.solution;}archives={};if(dialog.open)summary();showPage();});
})();
