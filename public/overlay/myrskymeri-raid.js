// The game feeds the authored renderer's own clips, poses and camera.
// The parent and renderer share the game's origin and no postMessage handler is needed.
globalThis.myrskymeriRaid = (() => {
  const transparent = new URLSearchParams(location.search).get('obs') === '1'
  if (transparent) document.documentElement.classList.add('raid-transparent')
  let controls
  let state
  let listener
  let currentClip
  let idleSince = Date.now()
  let previousPose
  let deathPose
  const view = []
  const clip = []
  const cardMatrix = []
  const seats = Array.from({ length: 12 }, () => ({ card: '', x: 0, y: 0, visible: false }))
  const boss = {}
  const chest = {}

  function ease(t) {
    const value = Math.max(0, Math.min(1, t))
    return value * value * (3 - 2 * value)
  }

  function clipAge(nativeAge) {
    if (!controls || !state) return nativeAge
    const age = Math.max(0, (Date.now() - state.at) / 1000)
    const duration = controls.durations[state.move]?.duration
    const move = duration && (age < duration || state.move === 'death') ? state.move : 'idle'
    const seat = state.target ?? 5
    const key = move === 'idle' ? 'idle' : move + ':' + state.at + ':' + seat
    if (key !== currentClip) {
      controls.play(move === 'idle' ? 'intro' : move, seat)
      currentClip = key
      if (move === 'idle') idleSince = Date.now()
    }
    return move === 'idle' ? controls.openingAge + (Date.now() - idleSince) / 1000 : age
  }

  function camera(camera, focus) {
    if (state?.move !== 'death' || state.reducedMotion) {
      deathPose = undefined
      if (camera.zoom !== 1) {
        camera.zoom = 1
        camera.updateProjectionMatrix()
      }
      if (!previousPose) previousPose = { position: camera.position.clone(), focus: focus.clone() }
      else {
        previousPose.position.copy(camera.position)
        previousPose.focus.copy(focus)
      }
      return
    }
    const age = Math.max(0, (Date.now() - state.at) / 1000)
    if (!deathPose || deathPose.at !== state.at) {
      const source = previousPose ?? { position: camera.position, focus }
      deathPose = { at: state.at, position: source.position.clone(), focus: source.focus.clone() }
    }
    const approach = ease(age / 2.1)
    const reveal = ease((age - 2.6) / 3.65)
    const resume = ease((age - 9.35) / 2.15)
    const target = focus.clone().set(-.25 * (1 - reveal), 3.64 - 2.15 * reveal, -.37 - .30 * reveal)
    target.lerp(deathPose.focus, 1 - approach)
    const position = deathPose.position.clone().lerp(target, approach * (.13 + .15 * reveal))
    camera.position.lerp(position, 1 - resume)
    camera.lookAt(focus.clone().lerp(target, 1 - resume))
    camera.zoom = 1 + approach * (.18 + .16 * reveal) * (1 - resume)
    camera.updateProjectionMatrix()
  }

  function pose(data, buffer) {
    if (!state) return
    for (const [index, actor] of data.tableActors.entries()) {
      const slot = state.slots[index]
      if (!slot || slot.fallen) {
        buffer[actor * 16 + 13] = -100
        continue
      }
      if (state.reducedMotion) continue
      const from = (Date.now() - slot.attackAt) / 1000
      if (from >= 0 && from < .65) {
        const lunge = Math.sin(Math.PI * from / .65)
        const i = actor * 16
        buffer[i + 12] += buffer[i + 8] * lunge * .34
        buffer[i + 13] += lunge * .18
        buffer[i + 14] += buffer[i + 10] * lunge * .34
      }
    }
  }

  function project(canvas, camera, data, buffer) {
    if (!listener) return
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const projection = camera.projectionMatrix.elements
    const inverse = camera.matrixWorldInverse.elements
    for (let column = 0; column < 16; column += 4) {
      for (let row = 0; row < 4; row++) {
        view[column + row] = projection[row] * inverse[column] + projection[row + 4] * inverse[column + 1]
          + projection[row + 8] * inverse[column + 2] + projection[row + 12] * inverse[column + 3]
      }
    }
    const point = (out, x, y, z) => {
      for (let row = 0; row < 4; row++) clip[row] = view[row]*x + view[row+4]*y + view[row+8]*z + view[row+12]
      out.visible = clip[3] > 0
      out.x = (clip[0] / clip[3] + 1) * width / 2
      out.y = (1 - clip[1] / clip[3]) * height / 2
    }
    // The original furniture builder allocates 12 consecutive card joints immediately
    // before each raft's paired hull and actor joints. Reuse these exact animated pads.
    const firstPad = data.tableActors[0] - 13
    for (const [index, seat] of seats.entries()) {
      const actor = data.tableActors[index] * 16
      const hull = actor - 16
      point(seat, buffer[actor+12], Math.max(buffer[actor+13], buffer[hull+13]) + 1.53, buffer[actor+14])
      const pad = (firstPad + index) * 16
      if (!state?.slots[index]) continue
      // Map a 128 × 180 card plane into its authored berth. CSS divides by clip W
      // so perspective, orbit, bob and roll match the original camera.
      for (let column = 0; column < 4; column++) {
        const origin = column === 3
        const x = origin ? -.407 : column === 0 ? .814 / 128 : 0
        const y = origin ? .225 : 0
        const z = origin ? -.565 : column === 1 ? 1.13 / 180 : 0
        const wx = buffer[pad] * x + buffer[pad+4] * y + buffer[pad+8] * z + (origin ? buffer[pad+12] : 0)
        const wy = buffer[pad+1] * x + buffer[pad+5] * y + buffer[pad+9] * z + (origin ? buffer[pad+13] : 0)
        const wz = buffer[pad+2] * x + buffer[pad+6] * y + buffer[pad+10] * z + (origin ? buffer[pad+14] : 0)
        for (let row = 0; row < 4; row++) {
          clip[row] = view[row] * wx + view[row+4] * wy + view[row+8] * wz + (origin ? view[row+12] : 0)
        }
        cardMatrix[column * 4] = (clip[0] + clip[3]) * width / 2
        cardMatrix[column * 4 + 1] = (clip[3] - clip[1]) * height / 2
        cardMatrix[column * 4 + 2] = 0
        cardMatrix[column * 4 + 3] = clip[3]
      }
      cardMatrix[10] = 1
      seat.card = 'matrix3d(' + cardMatrix.map(n => n.toFixed(7)).join(',') + ')'
      seat.cardVisible = cardMatrix[15] > 0
    }
    point(boss, 0, 3.56, -.70)
    point(chest, 0, 1.49, -.67)
    listener(seats, boss, chest)
  }

  return {
    transparent, camera, clipAge, pose, project,
    connect: value => { controls = value; controls.setRain(state?.rain ?? true) },
    isReady: () => Boolean(controls),
    setState: (frame) => {
      const changed = !state || frame.move !== state.move || frame.at !== state.at || frame.rain !== state.rain ||
        frame.slots.some((slot, index) => slot?.id !== state.slots[index]?.id || slot?.fallen !== state.slots[index]?.fallen)
      state = frame
      controls?.setRain(frame.rain)
      if (changed) controls?.wake()
    },
    setProjectionListener: (fn) => { listener = fn },
    openSettings: () => controls?.openSettings(),
  }
})()
