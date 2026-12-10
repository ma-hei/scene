// Calls a function once per screen refresh (requestAnimationFrame), with the time in
// milliseconds, until stopped. Browsers pause it while the tab is hidden, so it's only for
// drawing: nothing that must keep running (sending, timing) belongs here.
//
//   const stop = startFrameLoop((time) => renderer.draw(...))

export function startFrameLoop(onFrame: (time: number) => void): () => void {
  let id = requestAnimationFrame(function frame(time) {
    onFrame(time)
    id = requestAnimationFrame(frame)
  })
  return () => cancelAnimationFrame(id)
}
