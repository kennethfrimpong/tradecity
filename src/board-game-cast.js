export const boardCast = {
  chess: [['Nana Kofi', 'neighbor', 'kofi']],
  oware: [['Auntie Esi', 'customer', 'akosua']],
  ludo: [['Kojo', 'visitor', 'yaw'], ['Abena', 'ama', 'abena'], ['Kofi', 'neighbor', 'kofi']],
  dame: [['Nana Kofi', 'neighbor', 'kofi']],
  dominoes: [['Auntie Esi', 'customer', 'akosua']],
};

export const boardLines = {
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
