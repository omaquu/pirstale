import type { Scene, Vector3 } from 'three'

type Socket = { muzzle: Vector3; release: Vector3; releaseReady: boolean }
const socketsByScene = new WeakMap<Scene, Map<string, Socket>>()

export function registerPlayerSocket(scene: Scene, id: string, socket: Socket) {
  let players = socketsByScene.get(scene)
  if (!players) socketsByScene.set(scene, players = new Map())
  players.set(id,socket)
  return () => { if (players.get(id)===socket) players.delete(id) }
}

export function playerSocket(scene: Scene, id: string) {
  return socketsByScene.get(scene)?.get(id)
}
