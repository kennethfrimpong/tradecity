// MIDI notes in D major pentatonic. Register, harmonics and decay grow together.
// Keep the impact transient clear by holding the chord back a few milliseconds.
const rise=[62,66,69,74,78,81];
export function impactNotes(cue,step=1,finish=false){
  const i=Math.min(5,Math.max(0,Math.floor(step)-1||0));
  if(cue==='counter'){
    const n=[62,64,66,69,71,74][i];
    return [[0,n,.21,.081],[0,n+12,.083,.038,'triangle'],[0,n-12,.063,.08,'sine',45]];
  }
  if(cue==='six')return [[0,66,.16,.09],[.065,69,.21,.085],[.14,74,.36,.083]];
  if(cue==='knock')return [[0,43,.37,.21,'sine',31],[.018,89,.34,.09,'sine',51],[.27,74,.29,.073],[.33,78,.36,.067],[.39,81,.43,.066]];
  if(cue==='home')return [[0,50,.55,.15],[.02,62,.42,.11],[.094,69,.39,.097],[.165,74,.6,.096],[.24,78,.48,.068],[.32,81,.57,.063]];
  if(cue==='escape')return [[0,50,1.5,.059],[.12,57,1.26,.046]];
  if(!['seeds','streak','strike','jump-chain'].includes(cue))return;
  const n=rise[i]+(cue==='seeds'?0:cue==='jump-chain'?-5:2);
  const notes=[[0,n,.4+.048*i,.117],[0,n-12,.26,.087],[0,n+12,.105,.05,'triangle']];
  if(i>=2)notes.push([.069,n+7,.31,.05]);
  if(i>=3)notes.push([.12,n+12,.36,.04]);
  if(finish)for(const [j,k] of [50,57,69,74,81].entries())notes.push([.28+j*.044,k,.85,j<2?.084:.055]);
  return notes;
}
