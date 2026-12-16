(()=>{
  const root=document.getElementById('tc-studio');
  if(!root)return;
  const $=id=>document.getElementById('tc-'+id),form=$('catalog'),field=form.elements;
  const draft=JSON.parse(field.collection.value),items=draft.items,ids=new Set(draft.ids);
  let page=1,selected=false,serial=0,timer;
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  function sync(){
    const scope=field.scope.value;
    $('categories').hidden=scope!=='category';
    $('empty').hidden=scope!=='manual'||ids.size>0;
    $('selected').hidden=scope!=='manual';
    $('selected').textContent=selected?'Show all':'Selected ('+ids.size+')';
    $('explain').textContent={manual:'Tick a product to include it. Selecting a variable product includes its eligible variations.',
      category:'New items in these categories are included automatically.',all:'New eligible products are included automatically.'}[scope];
    $('eta').hidden=!field.allow.checked;
    field.eta.required=field.allow.checked;
    field.collection.value=JSON.stringify({ids:Array.from(ids),items});
    $('save').disabled=false;
  }
  function select(label,options,value,cb){
    const menu=el('select');
    menu.setAttribute('aria-label',label);
    for(const [key,text] of options)menu.add(new Option(text,key));
    menu.value=String(value);
    menu.onchange=()=>{cb(menu);sync();};
    return menu;
  }
  function row(p){
    const line=el('div',null,'tc-row');
    const label=el('label',null,'tc-product');
    if(field.scope.value==='manual'){
      const box=el('input');box.type='checkbox';box.checked=ids.has(p.id);
      box.onchange=()=>{if(box.checked)ids.add(p.id);else ids.delete(p.id);sync();};
      label.append(box);
    }
    if(p.image){
      const image=el('img');image.src=p.image;image.alt='';image.loading='lazy';label.append(image);
    }
    const info=el('span');
    const state={outofstock:'Sold out',onbackorder:'Backorder',instock:'In stock'}[p.stock]||'Check stock';
    info.append(el('b',p.name),el('small',p.price+' · '+state));
    label.append(info);line.append(label);
    const current=items[p.id]??{form:'photo',shelf:0};
    const display=el('div',null,'tc-display');
    const save=()=>{if(!current.shelf&&current.form==='photo')delete items[p.id];else items[p.id]=current;};
    display.append(select('Display for '+p.name,[['photo','Photo'],['jar','Jar'],['bottle','Bottle'],['box','Box'],['pouch','Pouch']],current.form,
      menu=>{current.form=menu.value;save();}));
    if(p.type!=='variable'){
      const ranks=[['0','Arrivals'],...Array.from({length:10},(_,i)=>[i+1,'Slot '+(i+1)])];
      display.append(select('Position for '+p.name,ranks,current.shelf,menu=>{
        const rank=Number(menu.value);
        if(rank&&Object.entries(items).some(([id,item])=>Number(id)!==p.id&&item.shelf===rank)){
          menu.value=String(current.shelf);menu.setCustomValidity('That position is already used. Choose another or free it first.');menu.reportValidity();menu.setCustomValidity('');return;
        }
        current.shelf=rank;save();
      }));
    }else display.append(el('small','All options'));
    line.append(display);return line;
  }
  async function load(){
    const request=++serial;
    const data=new URLSearchParams({action:'tc_store_search',nonce:root.dataset.search,page_no:String(page),q:$('search').value});
    if(selected)data.set('chosen',Array.from(ids).join(',')||'0');
    $('results').setAttribute('aria-busy','true');
    $('prev').disabled=$('next').disabled=true;
    try{
      const r=await fetch(window.ajaxurl,{method:'POST',credentials:'same-origin',body:data});
      const response=await r.json();
      if(request!==serial)return;
      if(!r.ok||!response.success)throw new Error();
      const {rows,more}=response.data;
      $('results').replaceChildren(...(rows.length?rows.map(row):[el('p',selected?'No matching selections.':'No eligible items on this page. Check published products and visibility.')]));
      $('page').textContent='Page '+page;
      $('prev').disabled=page===1;$('next').disabled=!more;
    }catch{
      if(request!==serial)return;
      const retry=el('button','Reload products','tc-btn');retry.type='button';retry.onclick=load;
      $('results').replaceChildren(el('p','The product list could not load. Check your session.'),retry);
    }finally{if(request===serial)$('results').removeAttribute('aria-busy');}
  }
  $('search').oninput=()=>{clearTimeout(timer);page=1;timer=setTimeout(load,280);};
  $('search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();page=1;load();}};
  $('selected').onclick=()=>{selected=!selected;page=1;sync();load();};
  $('next').onclick=()=>{page++;load();};
  $('prev').onclick=()=>{page--;load();};
  for(const radio of form.querySelectorAll('[name=scope]'))radio.onchange=()=>{page=1;selected=false;sync();load();};
  field.allow.onchange=sync;
  form.onsubmit=sync;
  sync();load();
})();
