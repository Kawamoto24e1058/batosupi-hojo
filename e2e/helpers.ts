import type { Locator, Page } from '@playwright/test'

/** 新しい対戦を「自分が先攻」で始め、メインステップまで進める（core=false は かんたん） */
export async function startMain(page: Page, core = true) {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  if (core) await page.getByRole('button', { name: /コアも管理/ }).click()
  await page.getByRole('button', { name: /自分が先攻/ }).click()
  await page.getByRole('button', { name: 'わかった' }).click()
  await page.getByRole('button', { name: 'メインへ ▶' }).click()
}

export async function summon(page: Page, bp: string, name?: string) {
  await page.getByRole('button', { name: /自分のスピリットを召喚|スピリットを召喚/ }).first().click()
  if (name) await page.getByLabel('名前').fill(name)
  await page.getByRole('button', { name: bp, exact: true }).click()
}

const center = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.35 }
}

/** カードをスワイプ（dx, dy ピクセル） */
export async function swipe(page: Page, card: Locator, dx: number, dy: number) {
  const { x, y } = await center(card)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 6; k++) await page.mouse.move(x + (dx * k) / 6, y + (dy * k) / 6)
  await page.mouse.up()
}

export async function longPress(page: Page, card: Locator) {
  const { x, y } = await center(card)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.waitForTimeout(800)
  await page.mouse.up()
}

/** 自分のターン3のアタックステップまで進める */
export async function toMyAttack(page: Page) {
  await page.getByRole('button', { name: /^ターン終了/ }).click()
  await page.getByRole('button', { name: /^ターン終了/ }).click()
  await page.getByRole('button', { name: '⚔ アタックへ' }).click()
}

export const myCards = (page: Page) => page.locator('.field-cards .card:not(.add)')
