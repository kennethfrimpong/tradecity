import {api,clear,h,sheet,toast} from './kit.js';
import {select,table} from './operations.js';

export async function usernames(target){
  const path='/admin/usernames';
  let {rules,me}=await api(path);
  const results=h('div'),summary=h('small',{'aria-live':'polite'});
  const filter=select('Rule type','all',[['all','All rules'],['reserved','Reserved'],['blocked','Blocked']],draw);
  const query=h('input',{type:'search',placeholder:'Find a username','aria-label':'Find a username',oninput:draw});
  const scope=r=>r.kind==='blocked'?'Nobody':!r.owner?'Held for later':r.owner===me?'My account':'Account #'+r.owner;
  function draw(){
    const term=query.value.trim().replace(/^@/,'').toLowerCase();
    const visible=rules.filter(r=>(filter.value==='all'||filter.value===r.kind)&&r.handle.includes(term));
    summary.textContent=visible.length+' of '+rules.length+' rules';
    clear(results,table('Username protections',['Username','Rule','Can claim',''],visible.map(r=>[
      h('strong','@'+r.handle),r.kind==='reserved'?'Reserved':'Blocked',scope(r),
      h('button.ops-row-link',{'aria-label':'Edit @'+r.handle,onclick:()=>editor(r)},'Edit')]),'No matching usernames.'));
  }
  function editor(rule){
    const name=h('input',{required:true,maxLength:24,pattern:'[a-zA-Z0-9_]{1,24}',autocapitalize:'none',autocomplete:'off',
      readOnly:!!rule,value:rule?.handle??'',placeholder:'e.g. tc'});
    const options=[['hold','Reserve for later'],['me','Reserve for my account'],['account','Reserve for another account'],['blocked','Block for everyone']];
    if(rule)options.push(['release','Remove this rule']);
    const initial=rule?.kind==='blocked'?'blocked':!rule?.owner?'hold':rule.owner===me?'me':'account';
    const mode=select('Action',initial,options,update);
    const owner=h('input',{type:'number',min:1,max:2147483647,value:initial==='account'?rule.owner:'',placeholder:'Account ID from People'});
    const label=h('label','Account ID',owner),hint=h('p'),error=h('p',{role:'alert'});
    const submit=h('button.primary',{type:'submit'},'Save');
    function update(){
      label.hidden=owner.disabled=mode.value!=='account';
      owner.required=!owner.disabled;
      hint.textContent={
        me:'Claim this exact spelling in Friends while signed in to this account.',
        hold:'Nobody can claim it until you assign or release it.',
        account:'Only the selected account can claim this spelling in Friends. Their current username stays unchanged.',
        blocked:'Blocks new uses, including common impersonation variants. Existing usernames stay in place.',
        release:'This removes the protection. Existing account names stay in place. The public four-character minimum still applies.'
      }[mode.value];
      submit.textContent=mode.value==='release'?'Remove protection':'Save rule';
    }
    const dialog=sheet(rule?'Edit @'+rule.handle:'Protect a username',h('form.stack.ops-name-form',{async onsubmit(e){
      e.preventDefault();
      submit.disabled=true;error.textContent='';
      try{
        const kind=mode.value==='release'||mode.value==='blocked'?mode.value:'reserved';
        await api(path,{method:'PUT',body:{handle:name.value.trim(),kind,revision:rule?.revision,
          owner:mode.value==='me'?'me':mode.value==='account'?Number(owner.value):undefined}});
        dialog.close();
        toast('Username rules updated.');
        ({rules,me}=await api(path));
        query.value='';filter.value='all';draw();
      }catch(err){if(dialog.open)error.textContent=err.message;else toast('Reload to see the new rules.','error');}
      finally{submit.disabled=false;}
    }},h('label','Username without @',name),h('label','Action',mode),label,hint,error,submit));
    update();
    (rule?mode:name).focus();
  }
  clear(target,h('section.board.stack.ops-names',
    h('div.ops-table-toolbar',h('button.primary',{onclick:()=>editor()},'Protect a username'),query,filter,summary),
    h('p','Public usernames start at four characters. Reserve shorter names for specific accounts or hold them for later. Blocking a name never bans an account.'),
    results));
  draw();
}
