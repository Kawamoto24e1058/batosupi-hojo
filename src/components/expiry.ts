import type { Expiry } from '../game/model'

/** 期限のアイコン（カード上は小さく出す） */
export const EXPIRY_ICON: Record<Expiry, string> = {
  battle: '⚔',
  turnEnd: '⏱',
  oppTurnEnd: '⏱相',
  permanent: '∞',
}
