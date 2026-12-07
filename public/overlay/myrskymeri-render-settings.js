globalThis.myrskymeriRenderSettings = (() => {
  let settings
  let apply
  const radians = Math.PI / 180

  return {
    attach(applySettings) {
      apply = applySettings
      if (settings) apply(settings)
    },
    set(value) {
      if (settings === value) return
      settings = value
      apply?.(value)
    },
    cinematic() {
      return settings?.cinematicCamera ?? true
    },
    raster(width, height, supersample, maxTexture, ratio) {
      // The authored 2px adaptive grid uses 67% of the viewport, capped at 520 rows.
      // Scale that grid by the selected pixel size while keeping the native 2px look.
      const base = Math.min(520, Math.round(height * .67))
      const limit = Math.floor(maxTexture / supersample)
      const grid = (pixels, adaptive, enabled = true) => {
        const rows = enabled ? adaptive ? base * 2 / pixels : height / pixels : height * ratio
        const aspect = width / Math.max(1, height)
        const scale = Math.min(1, limit / Math.max(rows * aspect, rows), 1920 / Math.max(1, rows * aspect), 1080 / rows)
        return [Math.max(1, Math.round(rows * aspect * scale)), Math.max(1, Math.round(rows * scale))]
      }
      const actor = grid(settings?.pixelSize ?? 2, settings?.adaptivePixels ?? true)
      const table = grid(settings?.tablePixelSize ?? 2, settings?.tableAdaptivePixels ?? true, settings?.tablePixelate)
      const target = actor.map((size, index) => Math.max(size, table[index]) * supersample)
      return { actor, table, target }
    },
    position(camera, focus, yaw, elevation, distance) {
      yaw += (settings?.cameraYaw ?? 0) * radians
      elevation += ((settings?.cameraPitch ?? 35) - 35) * radians
      distance /= settings?.cameraZoom ?? 1
      const horizontal = distance * Math.cos(elevation)
      camera.position.set(
        focus.x + Math.sin(yaw) * horizontal,
        focus.y + Math.sin(elevation) * distance,
        focus.z + Math.cos(yaw) * horizontal,
      )
    },
  }
})()
