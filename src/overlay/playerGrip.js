import { Quaternion, Vector3 } from 'three'

// The scan has open fingers. Curl them progressively from the knuckles using
// arc length, preserving the palm, wrist and Gaussian orientation at the join.
export function fitWeaponFingers(points, rotations, normals, skin, leftGrip) {
  const origin=new Vector3(), along=new Vector3(), inward=new Vector3(), axis=new Vector3()
  const offset=new Vector3(), normal=new Vector3(), turn=new Quaternion(), basis=new Quaternion()
  for (let side=0;side<2;side++) {
    if (side && !leftGrip) continue
    const sign=side ? -1 : 1
    origin.set(sign*.352,.908,side ? .044 : .055)
    along.set(sign*.34,-.93,.14).normalize()
    inward.set(-sign,0,0).addScaledVector(along,sign*along.x).normalize()
    axis.crossVectors(along,inward).normalize()
    const radius=.033
    for (let i=0;i<skin.length;i++) {
      if (skin[i]!==7+side*4) continue
      const p=i*10
      offset.fromArray(points,p).sub(origin)
      const length=offset.dot(along)
      if (length<=0) continue
      const theta=Math.min(2.85,length/radius)
      const tail=Math.max(0,length-radius*theta)
      offset.addScaledVector(along,-length)
      turn.setFromAxisAngle(axis,theta)
      offset.applyQuaternion(turn)
      offset.addScaledVector(along,radius*Math.sin(theta)+tail*Math.cos(theta))
      offset.addScaledVector(inward,radius*(1-Math.cos(theta))+tail*Math.sin(theta))
      offset.add(origin).toArray(points,p)
      basis.fromArray(rotations,i*4).premultiply(turn).normalize().toArray(rotations,i*4)
      if (normals) normal.fromArray(normals,i*3).applyQuaternion(turn).toArray(normals,i*3)
    }
  }
}
