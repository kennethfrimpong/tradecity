// Original TradeCity programming. Sports and market reports describe its fictional district.
export const stations = [
  { id:'rhythm', name:'Kasa Rhythm', frequency:'96.2', style:'Percussion & grooves', color:'#f3ac5c', show:'The Junction Session',
    tracks:['kumasi-groove','accralate','artifact','balzan-groove','bassa-island-game-loop','big-drumming','kumasi-groove-plus-flugelhorn'],
    hosts:['Adjoa','Fiifi'] },
  { id:'city', name:'Junction FM', frequency:'101.4', style:'City grooves, talk & sport', color:'#b6da8c', show:'Street Side',
    tracks:['urban-theme','groove-grove','hard-boiled','beach-bum','local-forecast-elevator','samba-isobel','modern-jazz-samba'],
    hosts:['Kojo','Esi'] },
  { id:'night', name:'Lantern Radio', frequency:'88.6', style:'Late-night jazz & bossa', color:'#c9a8f6', show:'The Late Table',
    tracks:['cool-vibes','george-street-shuffle','night-on-the-docks-trumpet','chill-wave','bossa-antigua','casa-bossa-nova','backbay-lounge','jazz-brunch','lobby-time'],
    hosts:['Naa','Kweku'] },
];

const programmes = {
  rhythm:{
    ident:[ [0,'Kasa Rhythm, ninety-six point two. Adjoa here, with Fiifi in the studio.'],[1,'And I’ve brought a little percussion for your walk through the Junction.'] ],
    shows:[
      ['The Junction Session',[[0,'Fiifi, when you play at the court, what makes the crowd stick around?'],[1,'When somebody starts clapping between the beats. Then I know they’re listening to each other as much as to me.'],[0,'Listen for that space in this next tune. The shaker sits right in it.']]],
      ['Market Break',[[1,'I took a shortcut through Market Lane and came back with enough plantain to feed the studio.'],[0,'That’s the most expensive shortcut in Mango Junction. Save me the ripe one, please.'],[1,'Done. Now, a little marimba before we get back outside.']]],
    ],
  },
  city:{
    ident:[[0,'Junction FM, one-oh-one point four. Kojo at the desk.'],[1,'I’m Esi. Street news, good music and a little football when the kettle’s on.']],
    shows:[
      ['Courtside',[[0,'Time for Courtside. Esi, what changed the game between the Junction Strikers and Palm Court?'],[1,'Palm Court stopped chasing the ball. They held the middle and made the Strikers go the long way around.'],[0,'One each at the whistle, then. Which side would you back in a rematch?'],[1,'The Strikers, if they bring someone who can finish. All that running deserves a goal.']]],
      ['Street Side',[[1,'The best advice from the trotro queue today? Ask where the bus stops before you get in.'],[0,'My advice is to leave the pavement clear. Some of us are actually walking to work.'],[1,'Some of us brought you breakfast. Let’s get back to the music.']]],
      ['Courtside',[[1,'Over on the court, a quiet first half turned into a proper five-a-side game as soon as someone moved out wide.'],[0,'Space makes a difference. I’d still be out of breath after the first run.'],[1,'That’s why I put you on the radio, Kojo.']]],
    ],
  },
  night:{
    ident:[[0,'You found Lantern Radio, eighty-eight point six. I’m Naa.'],[1,'Kweku here. Let’s turn things down a little.']],
    shows:[
      ['The Late Table',[[0,'Kweku, where do you go when you’ve had enough of the main road?'],[1,'Garden Court. Sit a little way back from the fountain and you can hear people talking across the water.'],[0,'Good place to finish a long day. Here’s something for the rest of the walk.']]],
      ['Sleeve Notes',[[1,'There’s a little hesitation before the horn comes in. I always listen for it.'],[0,'That moment when you think the tune might go somewhere else. I like that too.'],[1,'We’ll leave the studio quiet for this one.']]],
    ],
  },
};

export function radioShows(station){
  const {ident,shows}=programmes[station.id];
  const script=(key,title,lines)=>({title,lines:lines.map(([role,text],i)=>({
    id:'radio-'+station.id+'-'+key+'-'+i, speaker:'radio-'+station.id+'-'+role, name:station.hosts[role], role, text,
  }))});
  return {ident:script('ident','Station ID',ident),shows:shows.map(([title,lines],i)=>script('show-'+i,title,lines))};
}

export function radioVoiceLines(){
  return stations.flatMap(station=>{
    const {ident,shows}=radioShows(station);
    return [ident,...shows].flatMap(show=>show.lines.map(line=>[line.id,{speaker:line.speaker,say:'[conversational local radio presenter, speaking to a co-host] '+line.text}]));
  });
}
