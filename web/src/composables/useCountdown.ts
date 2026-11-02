import { ref } from 'vue'

export function useCountdown(seconds = 60) {
  const remaining = ref(0)
  let timer: number | undefined

  function start() {
    if (timer) window.clearInterval(timer)
    remaining.value = seconds
    timer = window.setInterval(() => {
      remaining.value -= 1
      if (remaining.value <= 0) {
        window.clearInterval(timer)
        timer = undefined
      }
    }, 1000)
  }

  function stop() {
    if (timer) window.clearInterval(timer)
    timer = undefined
    remaining.value = 0
  }

  return { remaining, start, stop }
}
