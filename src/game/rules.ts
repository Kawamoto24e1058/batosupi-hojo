// ターン構成は「バトルスピリッツ スタンダード 総合ルール Ver.1.1（2026/11/27）」7章に準拠。
// 7-1-1: スタート / コア / ドロー / リフレッシュ / メイン / アタック / 第2メイン / エンド の8ステップ。
// 7-3-3, 7-7-2, 7-8-2: 先攻の第1ターンにはコア・アタック・第2メインステップがない。
// 7-9-1-1: エンドステップで「このターン中」「ターン終了時まで」の効果が無効になる。

export type StepId =
  | 'start'
  | 'core'
  | 'draw'
  | 'refresh'
  | 'main'
  | 'attack'
  | 'main2'
  | 'end'

export type Format = 'standard' | 'eternal'

export const STEP_LABEL: Record<StepId, string> = {
  start: 'スタート',
  core: 'コア',
  draw: 'ドロー',
  refresh: 'リフレッシュ',
  main: 'メイン',
  attack: 'アタック',
  main2: '第2メイン',
  end: 'エンド',
}

const STANDARD: StepId[] = ['start', 'core', 'draw', 'refresh', 'main', 'attack', 'main2', 'end']
// エターナル形式は第2メインステップがない（公式ルールマニュアル スタンダード版の注記より）
const ETERNAL: StepId[] = ['start', 'core', 'draw', 'refresh', 'main', 'attack', 'end']

const FIRST_TURN_SKIP: StepId[] = ['core', 'attack', 'main2']

/** そのターンに存在するステップ列 */
export function stepsForTurn(format: Format, turn: number): StepId[] {
  const base = format === 'standard' ? STANDARD : ETERNAL
  return turn === 1 ? base.filter((s) => !FIRST_TURN_SKIP.includes(s)) : base
}

export const INITIAL_LIFE = 5 // 6-2-1-3
export const INITIAL_RESERVE = 4 // 6-2-1-3: コア3個＋ソウルコア1個
