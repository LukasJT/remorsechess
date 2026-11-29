import { chooseMove, type Difficulty } from './bot.ts'
import { puzzleAt, puzzleCount } from './puzzle-book.ts'
import { initial, inCheck, legal, play, type Action, type Game } from './rules.ts'
import { practiceDifficulty } from './bot-levels.ts'
import { scientistBots } from './scientist-bots.ts'

function position(game: Game) {
  return {
    snapshot: JSON.stringify(game),
    pieces: game.pieces,
    side: game.side,
    turn: game.turn,
    bonus: game.bonus,
    check: !game.result && inCheck(game, game.side),
    result: game.result,
    actions: legal(game),
  }
}

function puzzle(id: number) {
  const { title, goal, face, line, game } = puzzleAt(id)
  return { id, title, goal, face, line, position: position(game) }
}

const puzzles = Array.from({ length: puzzleCount }, (_, id) => {
  const { title } = puzzleAt(id)
  return { id, title, variation: Math.floor(id / (puzzleCount / 4)) + 1 }
})

export function request(command: string, payload: string) {
  const input = JSON.parse(payload)
  let result: unknown
  switch (command) {
    case 'initial':
      result = position(initial())
      break
    case 'puzzles':
      result = puzzles
      break
    case 'scientists':
      result = scientistBots
      break
    case 'puzzle':
      result = puzzle(input.id)
      break
    case 'play': {
      const game: Game = JSON.parse(input.snapshot)
      const action: Action = input.action
      const move = play(game, action, () => input.face)
      result = move ? { position: position(move.game), event: move.event } : null
      break
    }
    case 'bot': {
      const game: Game = JSON.parse(input.snapshot)
      const scientist = scientistBots.find(bot => bot.id === input.scientistID)
      const difficulty = scientist ? practiceDifficulty(scientist.elo) : input.difficulty as Difficulty
      if (difficulty) result = chooseMove(game, difficulty) ?? null
      else {
        const actions = legal(game)
        result = actions[Math.floor(Math.random() * actions.length)] ?? null
      }
      break
    }
    default:
      throw new Error('Unknown engine command: ' + command)
  }
  return JSON.stringify(result)
}
