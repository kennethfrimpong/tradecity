// Offline recording review. No requests, clip generation or manifest changes.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const folder=process.argv[2];
if(!folder)throw Error('Provide the review folder');
const plan=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./make-sounds.mjs',import.meta.url)),'--inventory'],{encoding:'utf8',maxBuffer:8_000_000}));
const cue={
  'sport-kart-engine':'On track under load. Blend pitch with RPM.',
  'sport-kart-scrub':'Tyres losing lateral grip. Cool down between contacts.',
  'sport-kart-bump':'First collision impulse. Scale volume with impact.',
  'sport-lane-roll':'On lane after release. Fade on gutter, pit or rack.',
  'sport-lane-release':'First lane contact.',
  'sport-lane-strike':'First ball clears the rack.',
  'sport-lane-spare':'Second ball clears remaining pins.',
  'sport-lane-sweep':'Lane reset.'
};
for(const item of plan){
  item.trigger=cue[item.clip]??(item.type==='Voice'?'Match the existing dialogue subtitle.':'Use the existing event mapping.');
}
const propose=(area,clip,trigger,script,seconds,speaker='',loop=false,takes=1)=>{
  plan.push({area,status:'Proposed',type:speaker?'Voice':'Effect',speaker,clip,script,seconds,trigger,loop,take:takes});
};
for(const [area,voice,lines] of [
  ['Nkuto Haven','Adwoa',[['counter-intro','Counter attendant (replaces old Nhyira introduction)','[friendly] Akwaaba. I’m Adwoa. Are you looking for a jar, an oil, or something to give someone?']]],
  ['Nkuto Haven','nkuto',[
    ['welcome','Store entry, once per visit','[warm] May I bring a cart and walk with you?'],
    ['accept','Cart accepted','[lightly] I’ll stay close. Take your time.'],
    ['decline','Shopper declines assistance','[casual] I’ll be by the shelves if you need me.'],
    ['park','Park cart','[friendly] I’ll park the cart. Your things will stay in the bag.'],
    ['recall','Call Nhyira','[bright] Coming over.'],
    ['first-add','Only the first successful add','[softly] I’ve put that in your cart.'],
    ['unavailable','First unavailable item, once only','[gently] That one’s sold out. You can still have a look.'],
    ['handoff','First bag review','[clearly] You can check the final price and delivery on Nkuto Haven’s website.'],
    ['leave','Exit after browsing','[warm] Thanks for visiting. See you next time.']]],
  ['East Beach','harbour attendant',[
    ['departure','First launch, before engine rises','[casual] The water’s open. Watch the wake.'],
    ['course','Race countdown','[focused] Through the gates. Ready? Go!'],
    ['fin','First visible fin, spatial','[urgent] Fin in the water!'],
    ['break','Acquisition lost, alternate with silence','[relieved] It’s turning away.'],
    ['recovery','Fall recovery screen','[reassuring] Back at the beach. Take a breath.']]],
  ['City Hunter','host',[
    ['teaser','Multiplayer introduction only','[whisper] You have fifty-five seconds. [pause] Then the walls start crawling.'],
    ['hide','Hiding team receives control','[hushed] Find cover. The city’s yours.'],
    ['seek','Seekers released','[low] The hunt is on.'],
    ['stretch','Octopus power telegraph','[urgent whisper] Watch those arms.'],
    ['last','One hider left, no position hints','[tense] One still out there.'],
    ['out','Tag confirmed, tagged player only','[quiet] You’re out. Stay and watch.'],
    ['safe','Hiders win','[relieved] You made it to daylight.']]],
  ['Sports','fiifi',[
    ['last-lap','Kart, final lap only','[excited] Last lap!'],
    ['finish','Kart, after crossing the line','[excited] Across the line!'],
    ['strike','Bowling after final pin settles','[delighted] All ten!'],
    ['spare','Bowling second roll clears the rack','[impressed] Picked up the spare!'],
    ['photo','Close race, official result ready','[delighted] That was close!'],
    ['hoop','First moving basket','[upbeat] The hoop’s moving.'],
    ['dart','Double finish on a valid visit','[impressed] What a finish!'],
    ['golf','Ball settles close to the pin','[quietly] Right beside the cup.'],
    ['putt','Long putt drops','[delighted] All the way in.'],
    ['new-distance','Next outdoor target stage','[encouraging] Next distance.'],
    ['match','Deciding point','[focused] Match point.']]],
  ['City','shop assistant',[
    ['market','Market counter first interaction','[welcoming] Would you like to see the collection?'],
    ['reach','Delivery coverage opened','[helpfully] Check the delivery area before you order.'],
    ['goodbye','End conversation','[casually] Enjoy the city.']]]
]){
  for(const [id,when,line] of lines)propose(area,area.toLowerCase().replaceAll(' ','-')+'-'+id,when,line,'',voice);
}

// Group by recording environment, then one clip per event. A tilde indicates a loop.
const sets=[
  ['Nkuto Haven','Warm, quiet skincare store with stone flooring and timber shelves',[
    ['entry-bed',12,'~Subdued mall air behind a glass door, no door strike'],
    ['caster',4,'~Soft rubber casters rolling evenly on polished stone, slight basket creak'],
    ['stop',.8,'Trolley easing to rest, subtle wheel swivel and handle creak'],
    ['lift-jar',.65,'Lidded jar lifted from wood with a soft seal release'],
    ['lift-oil',.65,'Small glass bottle picked up, one delicate fingernail touch'],
    ['lift-lip',.55,'Two light balm tubes brushing together'],
    ['lift-gift',.85,'Small wooden gift tray lifted, dry paper filling rustles'],
    ['bag-jar',.78,'One closed skincare tub settles into a lined wicker cart'],
    ['bag-oil',.72,'Single dropper bottle nestled in soft tissue'],
    ['bag-remove',.62,'Tissue and cane rustle as an item leaves the trolley'],
    ['inspect',.56,'Soft finger grip on a glossy lid at inspection start, no repeated rotation sound'],
    ['shelf-arrive',.59,'A muted wooden touch at the end of guided walking'],
    ['gallery',.54,'Single soft page brush at photo change']]],
  ['East Beach','Open sea, close onboard perspective',[
    ['surf',12,'~Broad low shore wash on sand'],['wind',8,'~Clean steady ocean breeze over the bow'],
    ['idle',5,'~Outboard idle, gentle irregular exhaust burble'],['low',5,'~Steady outboard at low load'],
    ['mid',5,'~Steady engine under medium load'],['high',5,'~Steady engine at maximum load without clipping'],
    ['prop',6,'~Rolling white propeller foam'],['spray',4,'~Fine side spray when banking'],
    ['slap',.8,'One hollow hull impact after a swell'],['lift',1.1,'Motor unloads over the crest'],
    ['gate',.85,'Buoy bell passed at speed'],['impact',1.2,'Hull scrapes a sandbar and comes free'],
    ['fin',2.5,'~Distinctive cutting ripple travelling past one side'],
    ['charge',1.6,'Fast approaching underwater pressure swell and surface rush'],
    ['miss',1.25,'Close pass and retreating bubbles'],['ram',1.2,'Solid underwater bump with hull vibration'],
    ['grip',.7,'Wet gloved hand slips on the wheel'],['fall',2,'Large body splash into open water'],
    ['submerge',3,'~Brief muffled bubbles after a fall'],['return',1.1,'Water breaking over the surface, recovery']]],
  ['City Hunter','Quiet night exterior, subtle tension',[
    ['web',.6,'Spider strands unfurl and tack onto fabric'],['arms',.5,'Octopus reach with damp suction pop'],
    ['evade',.4,'Soft rush of air passing the ear after a dodge'],['claw',.38,'Two quick dry crab shell snaps'],
    ['rally',.88,'Short answering call heard by allied seekers'],['wall',1.4,'Rapid claws on brick, fading to a landing'],
    ['shrink',.65,'Soft folding shell as a giant squeezes indoors'],['scent',.62,'Two close heartbeats, soft and low'],
    ['night',12,'~Distant empty streets and breeze'],['ironclaw',.85,'Heavy crab shell clack on pavement'],
    ['nightweaver',1.1,'Rapid uneven spider foot taps on stone'],['undertow',1.25,'Octopus arms uncoil with a wet, heavy slap on concrete'],
    ['suckers',1.13,'Two staggered rows of suction cups peeling off pavement'],['pincer',1.1,'Sharp warning rattle followed by one heavy claw snap'],
    ['hide',.72,'Clothing settling into a crouch'],['pulse',1.55,'~Two low heartbeats, fade with danger'],
    ['warning',.83,'Soft building spectral rustle'],['tag',.84,'Short hollow shutter clap'],['survive',1.6,'First morning birds and a soft exhale']]],
  ['Palm Motor Park','Outdoor rental kart track',[
    ['idle',4,'~Light motor idle'],['coast',3,'~Off-throttle engine overrun'],
    ['kerb',.8,'Rubber wheel over three track kerbs'],['flag',1.2,'Chequered flag whipping overhead']]],
  ['Sunset Arena','Dry close sports hall',[
    ['approach',.77,'Bowling shoe slide at the line'],['gutter',1.36,'Ball drops into side channel and rolls away'],
    ['pin',.56,'Single loose wooden pin falls'],['puck',.55,'Plastic mallet hits air hockey puck'],
    ['rail',.55,'Puck rebounding off alloy rail'],['goal',.75,'Puck rattles through goal chute'],
    ['air',5,'~Low vent hum beneath an air hockey table'],['rubber',.55,'Small plastic ball and table tennis paddle'],
    ['table',.59,'Hollow table tennis bounce on wood'],['net',.56,'Small ball catches net cord'],
    ['rod',.79,'Foosball rod sliding through its bearing'],['foot',.54,'Table football figure strikes a small hard ball'],
    ['foos-goal',.83,'Small ball in a wooden scoring box'],['rim',.81,'Basketball clips a metal rim'],
    ['board',.74,'Basketball on acrylic backboard'],['swish',.8,'Ball passing through a nylon net'],
    ['bounce',.73,'Basketball bounce on hard flooring'],['dart-bed',.57,'Dartboard sisal impact'],
    ['wire',.56,'Small metallic wire ping'],['pulse-good',.55,'Bright soft rhythm pad click'],
    ['pulse-miss',.55,'Muted rhythm pad click'],['target',.64,'Distant outdoor target thump']]],
  ['Lakeside','Quiet outdoor course',[
    ['drive',.92,'Golf driver contact and short tail'],['iron',.75,'Golf iron crisp impact'],['wedge',.68,'Wedge on turf'],
    ['putt',.56,'Quiet putter tap'],['bunker',.89,'Ball landing in loose sand'],['green',.55,'Ball touching down on damp grass'],
    ['cup',.73,'Ball dropping into a lined golf cup'],['pin',.71,'Flagstick rattle'],['pond',1.08,'Small pond splash'],
    ['cart',6,'~Electric cart motor at steady speed'],['reverse',.73,'Soft electric reversing chime']]],
  ['City and tables','Short distinct interactions in a social city',[
    ['seed-lift',.9,'Hand lifting a cluster of dry oware seeds'],['seed-single',.53,'One seed landing in an empty wooden pit'],
    ['seed-pile',.7,'Seed knocking into a group in a pit'],['cards',.6,'Single playing card sliding on felt'],
    ['dots',.53,'Pencil line across paper'],['box',.55,'Short two-stroke pencil flourish'],
    ['maze',.64,'Hedge leaves and a small marker knock'],['flag',1.14,'Small cloth flag fluttering'],
    ['pilolo',.91,'Small collection of sticks returned to a tray'],['rest',6,'~Light natural sleeping breath'],
    ['lights',.7,'Quiet click of a shop sign powering on'],['handoff',.86,'Kraft package changing hands'],
    ['cafe',10,'~Low coffee counter ambience with distant crockery'],['crowd',10,'~Muffled pedestrian group chatter'],
    ['entrance',1.1,'Silk ribbon swoosh with a paper lantern flutter'],['win',2.1,'Nearby friends cheering and scattered claps'],
    ['loss',1.37,'Brief disappointed crowd exhale, no booing'],['draw',1.29,'Warm small applause after a tied match'],
    ['again',.62,'Clean short rematch button sound']]]
];
for(const [area,room,events] of sets)for(const [event,seconds,description] of events){
  const loop=description.startsWith('~'),sound=description.replace(/^~/,'');
  propose(area,area.toLowerCase().replaceAll(' ','-')+'-'+event,sound,room+'. '+sound+'. '+(loop?'Steady seamless loop. ':'One isolated event. ')+'No music or intelligible speech.',seconds,'',loop,loop?1:3);
}
const csvCell=value=>'"'+String(value??'').replaceAll('"','""')+'"';
const cols=['status','area','type','speaker','clip','take','seconds','loop','trigger','script','subtitle'];
for(const [filename,list] of [['Audio-inventory',plan],['Recording-list',plan.filter(x=>x.status!=='Recorded')]]){
  const records=[cols,...list.map(x=>cols.map(k=>x[k]))];
  writeFileSync(join(folder,filename+'.csv'),'\ufeff'+records.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n');
}
for(const status of ['Recorded','Missing','Proposed']){
  const rows=plan.filter(x=>x.status===status);
  console.log(status,rows.filter(x=>x.type==='Voice').length,'voices',rows.filter(x=>x.type==='Effect').length,'effects');
}
