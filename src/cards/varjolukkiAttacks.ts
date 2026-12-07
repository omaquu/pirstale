import bite from '../effects/boss/lukki/purema/effect.json'
import shot from '../effects/boss/lukki/seittilaukaus/effect.json'
import rain from '../effects/boss/lukki/seittisade/effect.json'
import { spiderSpinneretPos } from '../overlay/formation'
import type { PatchFxSpec } from './skillEffects'

export const spiderAttacks = { bite, shot, rain }

export function spiderAttackFx(
  kind: keyof typeof spiderAttacks, startedAt: number, target?: [number, number, number],
): Omit<PatchFxSpec, 'id'> {
  const spec = { effect: spiderAttacks[kind].id, startedAt }
  if (!target) return spec
  const impact: [number, number, number] = [target[0], target[1] + .58, target[2]]
  return kind === 'shot' ? { ...spec, from: spiderSpinneretPos(), to: impact } : { ...spec, position: impact }
}
