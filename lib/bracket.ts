export function nextPowerOfTwo(n: number): number {
  let p = 1
  while (p < n) p *= 2
  return p
}

export type Round1Pair = {
  slot: number
  teamAId: string
  teamBId: string | null
  isBye: boolean
}

/**
 * Empareja el round 1 dando bye a los equipos que sobran para completar
 * una potencia de 2. numByes siempre es < matchesCount (nunca hay un
 * partido con dos byes), asi que el bye nunca necesita propagarse mas
 * alla del round 2.
 */
export function buildRound1(teamIds: string[]): Round1Pair[] {
  const bracketSize = nextPowerOfTwo(teamIds.length)
  const matchesCount = bracketSize / 2
  const byeCount = bracketSize - teamIds.length

  const pairs: Round1Pair[] = []
  let teamIdx = 0
  let byesPlaced = 0

  for (let m = 0; m < matchesCount; m++) {
    const remainingMatches = matchesCount - m
    const remainingByes = byeCount - byesPlaced
    const isBye = remainingByes > 0 && remainingByes >= remainingMatches

    if (isBye) {
      pairs.push({ slot: m, teamAId: teamIds[teamIdx], teamBId: null, isBye: true })
      teamIdx += 1
      byesPlaced += 1
    } else {
      pairs.push({ slot: m, teamAId: teamIds[teamIdx], teamBId: teamIds[teamIdx + 1], isBye: false })
      teamIdx += 2
    }
  }

  return pairs
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
