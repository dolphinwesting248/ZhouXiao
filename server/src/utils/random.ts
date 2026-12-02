import crypto from 'node:crypto'

export function randomDigits(length: number): string {
  let result = ''
  for (let index = 0; index < length; index += 1) {
    result += crypto.randomInt(0, 10).toString()
  }
  return result
}

export function randomNickname(length = 10): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let nickname = ''
  for (let index = 0; index < length; index += 1) {
    nickname += alphabet[crypto.randomInt(0, alphabet.length)]
  }
  return nickname
}

export function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined
  return items[crypto.randomInt(0, items.length)]
}
