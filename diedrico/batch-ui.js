'use strict';
(()=>{
  let running=false,cancelled=false,results=[],archives={},resultFormat='a4',page=0,archiveName='',previewSolution=false,resultSignature='';
  const dialog=$('batch-dialog'),t=I18n.t,downloadIds=['batch-download-svg','batch-download-png','batch-download-json','batch-print','batch-print-solutions'];
  function settings(){return{quantity:$('batch-quantity').valueAsNumber,planeSides:Batch.parsePlaneSides($('batch-plane-sides').value),connected:$('batch-connected').checked,infiniteLines:$('batch-infinite-lines').checked,avoidInteriorVertices:$('batch-outside-vertices').checked,...Object.fromEntries(['total','planes','lines','solids'].map(key=>[key,['min','max'].map(end=>$(`batch-${key}-${end}`).valueAsNumber)]))};}
  function signature(){try{return JSON.stringify([settings(),sheetOptions(),doc]);}catch{return null;}}
  function summary(){
    refreshSheetFooter();const options=sheetOptions();
    $('batch-config').textContent=[options.format.toUpperCase(),$('sheet-scale').selectedOptions[0].textContent,options.views.map(key=>t(G.VIEW_NAMES[key])).join(', ')||t('Selecciona al menos una vista.')].join(' · ');
    $('batch-selection-note').hidden=!options.onlySelected;
  }
  function rangeSummary(){try{const {min,max}=Batch.validate(settings());$('batch-range-summary').textContent=`${min===max?min:min+'–'+max} ${t('elementos por lámina')}`;$('batch-range-summary').classList.remove('error');}catch(error){$('batch-range-summary').textContent=t(error.message);$('batch-range-summary').classList.add('error');}}
  function outputSummary(){const count=results.length;$('batch-output-summary').textContent=count?`${count} ${t('láminas')} · ${count*2} ${t('páginas con soluciones')}`:t('Cada solución incluye trazos completos, ocultas y cortes.');}
  function clearResults(){results=[];archives={};$('batch-results').hidden=true;$('batch-empty').hidden=false;$('batch-draft-note').hidden=true;for(const id of downloadIds)$(id).disabled=true;for(const kind of ['exercise','solution'])$('batch-view-'+kind).disabled=true;$('batch-preview').replaceChildren();outputSummary();}
  function openBatch(){cancelGesture();if($('sheet-dialog').open)$('sheet-dialog').close();summary();rangeSummary();$('batch-error').textContent='';$('batch-draft-note').hidden=!results.length||signature()===resultSignature;dialog.showModal();}
  $('batch-btn').onclick=openBatch;$('sheet-batch-btn').onclick=openBatch;
  $('batch-settings-btn').onclick=()=>{dialog.close();openSheet();};
  function showPage(){
    if(!results.length)return;
    const result=results[page],sheet=previewSolution?solutionFor(result):result.sheet;
    $('batch-page').textContent=`${t('Lámina')} ${page+1} / ${results.length}`;
    $('batch-preview').innerHTML=sheetMarkup(sheet.svg,'batch-preview');$('batch-prev').disabled=page===0;$('batch-next').disabled=page===results.length-1;
    $('batch-page-details').textContent=[`${result.counts.planes} ${t('Planos').toLowerCase()}`,`${result.counts.lines} ${t('Rectas').toLowerCase()}`,`${result.counts.solids} ${t('Sólidos 3D').toLowerCase()}`,resultFormat.toUpperCase()].join(' · ');
    $('batch-view-exercise').setAttribute('aria-pressed',String(!previewSolution));$('batch-view-solution').setAttribute('aria-pressed',String(previewSolution));
  }
  function solutionFor(result){if(!result.solution){const solution=Sheet.createSolution(result.sheet);if(solution.error||!solution.fits)throw Error(solution.error||solution.warning);result.solution=solution;}return result.solution;}
  for(const kind of ['exercise','solution'])$('batch-view-'+kind).onclick=()=>{previewSolution=kind==='solution';try{showPage();}catch(error){$('batch-error').textContent=t(error.message);}};
  $('batch-prev').onclick=()=>{if(page>0){page--;showPage();}};
  $('batch-next').onclick=()=>{if(page<results.length-1){page++;showPage();}};
  function busy(value){
    running=value;$('batch-fields').disabled=value;$('batch-generate').disabled=value;$('batch-cancel').hidden=!value;$('batch-progress').hidden=!value;for(const id of [...downloadIds,'batch-view-exercise','batch-view-solution'])$(id).disabled=value||!results.length;dialog.setAttribute('aria-busy',String(value));
  }
  $('batch-cancel').onclick=()=>{cancelled=true;};
  dialog.addEventListener('close',()=>{if(running&&!dialog.open)cancelled=true;});
  dialog.addEventListener('cancel',()=>{if(running)cancelled=true;});
  $('batch-fields').addEventListener('input',()=>{rangeSummary();$('batch-draft-note').hidden=!results.length||signature()===resultSignature;});
  window.addEventListener('diedrico-language',()=>{if(dialog.open){summary();rangeSummary();}for(const result of results)delete result.solution;if(results.length)showPage();outputSummary();});
  $('batch-print').onclick=()=>{if(results.length&&!running)printSheets(results.map(result=>result.sheet.svg),resultFormat);};
  $('batch-print-solutions').onclick=async()=>{
    if(!results.length||running)return;
    cancelled=false;busy(true);$('batch-error').textContent='';$('batch-progress').max=results.length;$('batch-progress').value=0;
    const pages=[];
    try{
      for(let i=0;i<results.length;i++){
        $('batch-status').textContent=`${t('Preparando soluciones…')} ${i+1} / ${results.length}`;
        await new Promise(resolve=>setTimeout(resolve,0));if(cancelled)break;
        pages.push(results[i].sheet.svg,solutionFor(results[i]).svg);$('batch-progress').value=i+1;
      }
      if(cancelled){$('batch-status').textContent=t('Impresión cancelada. Las láminas siguen disponibles.');return;}
      $('batch-status').textContent=t('Cada ejercicio va seguido de su solución.');busy(false);printSheets(pages,resultFormat);
    }catch(error){$('batch-error').textContent=t(error.message);}
    finally{busy(false);}
  };
  async function png(sheet){
    const image=new Image(),url=URL.createObjectURL(new Blob([sheet.svg],{type:'image/svg+xml;charset=utf-8'}));
    try{
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error(t('No se pudo rasterizar la lámina.')));image.src=url;});
      const canvas=document.createElement('canvas');canvas.width=Math.round(sheet.paper[0]*8);canvas.height=Math.round(sheet.paper[1]*8);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=canvas.height=0;if(!blob)throw Error(t('No se pudo generar la imagen.'));return new Uint8Array(await blob.arrayBuffer());
    }finally{URL.revokeObjectURL(url);}
  }
  async function exportZip(format){
    if(!results.length||running)return;$('batch-error').textContent='';
    if(archives[format]){download(archives[format],archiveName+'-'+format+'.zip');return;}
    cancelled=false;busy(true);$('batch-progress').max=results.length;$('batch-progress').value=0;
    try{
      const files=[];
      for(let i=0;i<results.length;i++){
        $('batch-status').textContent=`${t('Preparando ZIP')} ${format.toUpperCase()} · ${i+1} / ${results.length}`;
        await new Promise(resolve=>setTimeout(resolve,0));if(cancelled)break;
        const result=results[i];
        files.push(format==='png'?{name:result.name+'.png',data:await png(result.sheet)}:format==='svg'?{name:result.name+'.svg',text:result.sheet.svg}:{name:result.name+'.diedrico.json',text:JSON.stringify(result.document,null,2)});
        $('batch-progress').value=i+1;
      }
      if(cancelled){$('batch-status').textContent=t('Descarga cancelada. Las láminas siguen disponibles.');return;}
      archives[format]=Batch.zip(files);download(archives[format],archiveName+'-'+format+'.zip');$('batch-status').textContent=`${t('ZIP descargado:')} ${format.toUpperCase()} · ${results.length} ${t('láminas')}`;
    }catch(error){$('batch-error').textContent=t(error.message);$('batch-status').textContent='';}
    finally{busy(false);}
  }
  for(const format of ['svg','png','json'])$('batch-download-'+format).onclick=()=>exportZip(format);
  $('batch-form').onsubmit=async event=>{
    event.preventDefault();if(running)return;$('batch-error').textContent='';
    let config,options,source;
    try{
      config=settings();Batch.validate(config);summary();options=clone(sheetOptions());source=clone(doc);
      if(!options.views.length)throw Error('Selecciona al menos una vista.');options.onlySelected=false;options.selected=null;
    }catch(error){$('batch-error').textContent=t(error.message);return;}
    clearResults();cancelled=false;busy(true);$('batch-progress').max=config.quantity;$('batch-progress').value=0;$('batch-status').textContent=t('Generando láminas…');
    const pending=[],base=fileName();
    try{
      for(let index=1;index<=config.quantity;index++){
        await new Promise(resolve=>setTimeout(resolve,0));if(cancelled)break;
        const generated=Batch.create(source,{...config,infiniteLines:false,prepareInfinite:config.infiniteLines,views:options.views},index,Math.random,t),original=generated.document.entities;
        if(config.infiniteLines)generated.document=G.validate({...generated.document,entities:BatchGeometry.extendLines(original,options.views)});
        const sheet=Sheet.create(generated.document,{...options,footerTitle:footerTitleCustom?options.footerTitle:generated.document.name});
        if(sheet.error||!sheet.fits)throw Error(`${t('Lámina')} ${index}: ${sheet.error||sheet.warning||t('La lámina no cabe a la escala elegida.')} ${t('Revisa la escala o las dimensiones antes de generar el lote.')}`);
        generated.document=G.validate(sheet.document);
        if(config.avoidInteriorVertices&&!BatchGeometry.verticesOutsidePlanes(generated.document.entities,options.views))throw Error(`${t('Lámina')} ${index}: ${t(BatchGeometry.vertexError)}`);
        pending.push({...generated,sheet,name:base.slice(0,80)+'-'+String(index).padStart(3,'0')});
        $('batch-progress').value=index;$('batch-status').textContent=`${t('Generando láminas…')} ${index} / ${config.quantity}`;
      }
      if(cancelled){$('batch-status').textContent=t('Generación cancelada.');return;}
      results=pending;resultFormat=options.format;archiveName=base+'-laminas';page=0;resultSignature=signature();
      $('batch-results').hidden=false;$('batch-empty').hidden=true;$('batch-draft-note').hidden=true;previewSolution=false;showPage();outputSummary();
      $('batch-status').textContent=`${t('Láminas generadas:')} ${results.length}. ${t('Elige un formato para descargar.')}`;
    }catch(error){clearResults();$('batch-status').textContent='';$('batch-error').textContent=t(error.message);}
    finally{busy(false);}
  };
})();
