export const boardCast = {
  dots:[['Nana Kofi','neighbor','kofi']],
  'eight-ball':[['Nana Kofi','neighbor','kofi']],
  chess: [['Nana Kofi', 'neighbor', 'kofi']],
  oware: [['Auntie Esi', 'customer', 'akosua']],
  ludo: [['Kojo', 'visitor', 'yaw'], ['Abena', 'ama', 'abena'], ['Kofi', 'neighbor', 'kofi']],
  dame: [['Nana Kofi', 'neighbor', 'kofi']],
  dominoes: [['Auntie Esi', 'customer', 'akosua']],
};

export const boardLines = {
  dots:{start:'Pick a line. Leave me a little room to work.',move:'That one closes a box.',finish:'Good game. That last corner decided it.'},
  'eight-ball':{start:'The table’s yours. Break when you’re ready.',move:'Watch the angle off that cushion.',finish:'Good rack. Shall we set them up again?' },
  chess: {
    start: 'White goes first. Take your time. I’ll be watching the centre.',
    move: 'Check. See if your king has somewhere safe to go.',
    finish: 'Good game. I nearly missed that last move.',
  },
  oware: {
    start: 'You first. Watch where your last seed lands.',
    move: 'I’ve taken a few seeds there. Let’s see what your row can give you.',
    finish: 'Well played. Shall we count the seeds together?',
  },
  ludo: {
    start: 'Let’s see who rolls a six first.',
    move: 'Back to the yard! That piece will need another six.',
    finish: 'Ah, all four home already. That was a good race.',
  },
  dame: {
    start: 'Your move. If there’s a jump, you have to take it.',
    move: 'That jump opened up the board. Your turn.',
    finish: 'Well played. There was more to that corner than I thought.',
  },
  dominoes: {
    start: 'Let’s play. Keep an eye on both ends of the chain.',
    move: 'I’ll try that end. Let’s see what you’ve got for it.',
    finish: 'That was close. I was saving a tile for the other end.',
  },
};

// Table opponents have their own voices, separate from the two hosts.
const replies={
  dots:[
    ['Shall we start at the edge?', 'Pick a side. I’ll take the next line.'],
    ['That’s a box.', 'All four sides.'],
    ['Count the boxes with me.', 'One more grid?'],
  ],
  'eight-ball':[
    ['The rack is ready.', 'I’ll give you room for the break.'],
    ['That cushion changes everything.', 'Watch the rebound.'],
    ['Good game. I’ll rack the next one.', 'One more frame?'],
  ],
  chess:[
    ['Ready when you are.', 'Let’s see that opening.'],
    ['Check. What’s your reply?', 'Check. Take your time.'],
    ['I’ll be studying that one.', 'Good game. Swap colours?'],
  ],
  oware:[
    ['Count those seeds carefully.', 'Which pit takes your fancy?'],
    ['That row just got interesting.', 'Let’s count that again.'],
    ['Let’s compare our seeds.', 'Another round of Oware?'],
  ],
  ludo:[
    ['Who’s getting out first?', 'Let’s get these pieces moving.'],
    ['That one’s going back.', 'See you at the starting line!'],
    ['What a race. Go again?', 'That board saw some traffic.'],
  ],
  dame:[
    ['Keep an eye on the corners.', 'Let’s see your first move.'],
    ['That opens a lane.', 'Watch that diagonal.'],
    ['That was quite a match.', 'Swap sides for the next one?'],
  ],
  dominoes:[
    ['Let’s put the first tile down.', 'Got your tiles?'],
    ['How about this end?', 'Let’s see what fits.'],
    ['Time to shuffle again?', 'Good game. Show me what you had.'],
  ],
};
for(const [game,groups] of Object.entries(replies)){
  ['start','move','finish'].forEach((cue,i)=>{
    boardLines[game][cue]=[boardLines[game][cue],...groups[i]];
  });
}
