// Where the Casino's two game stations stand in the hall.
/** Positions of the two game stations, shared by RoomStage's camera shots. */
export const CASINO_STATIONS = {
  machine: { position: [-2.45, 0, -1.07] as [number, number, number], rotation: [0, 0.15, 0] as [number, number, number],
    hit: [[1.9, 2.9, 1.6], [0, 1.45, 0.2]] as [[number, number, number], [number, number, number]] },
  roulette: { position: [1.3, 0, -0.36] as [number, number, number], rotation: [0, -0.17, 0] as [number, number, number],
    hit: [[3.2, 1.9, 2.8], [0, 0.95, 0.3]] as [[number, number, number], [number, number, number]] },
}
