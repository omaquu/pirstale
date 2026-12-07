export const ikiTursoCombat = {
  attack: { duration: 3850, impact: [1480], damage: 23, label: 'Vesihyökkäys' },
  bite: { duration: 3300, impact: [1220], damage: 28, label: 'Puremaisku' },
  dive: {
    duration: 13850, impact: [6284, 6716, 6880, 7016, 7132, 7240, 7344, 7448, 7552, 7664, 7784, 7916],
    damage: 18, label: 'Sukellus ja paluu',
  },
  sweep: {
    duration: 7450, impact: [2904, 3296, 3440, 3544, 3632, 3712, 3784, 3860, 3936, 4012, 4100, 4208],
    damage: 15, label: 'Pääpyyhkäisy',
  },
}
