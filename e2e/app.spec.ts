import { expect, test } from '@playwright/test'
import { longPress, myCards, startMain, summon, swipe, toMyAttack } from './helpers'

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
})

test('召喚・BP修整（期限つき）・カードの表示', async ({ page }) => {
  await startMain(page)
  await summon(page, '5000')
  const card = myCards(page).first()
  await swipe(page, card, 60, 0)
  await page.getByRole('radio', { name: /このターンの終わりまで/ }).click()
  await expect(page.locator('.bp-expiry-note')).toContainText('ターン1（自分）のエンドで消える')
  await page.locator('.dock-bpbtn').nth(2).click()
  await expect(card.locator('.card-bp')).toHaveText('8000')
  await expect(card.locator('.card-mods')).toContainText('今ターン')
  // ターン終了で消える予告
  await expect(page.locator('.end-turn')).toContainText('修整1が消える')
})

test('コアの置き換え中は消滅待ち、戻せば残る', async ({ page }) => {
  await startMain(page)
  await summon(page, '5000')
  const card = myCards(page).first()
  const dot = card.locator('.dot').first()
  const reserve = page.locator('.zone.reserve')
  await dot.dragTo(reserve)
  await expect(page.locator('.card-deplete')).toBeVisible()
  await reserve.locator('.dot:not(.soul)').first().dragTo(card)
  await expect(page.locator('.card-deplete')).toHaveCount(0)
  await expect(myCards(page)).toHaveCount(1)
})

test('バトル：アタック→ライフを減らす、手順表示', async ({ page }) => {
  await startMain(page)
  await summon(page, '5000')
  await toMyAttack(page)
  await swipe(page, myCards(page).first(), 0, -70)
  await expect(page.locator('.battle-flow li.now')).toHaveText(/フラッシュ/)
  await page.getByRole('button', { name: /のライフ −1/ }).click()
  await expect(page.locator('.hist-main')).toContainText('ライフ −1')
})

test('マジック：コストを払って効果（重疲労）を反映', async ({ page }) => {
  await startMain(page)
  await summon(page, '5000')
  await page.getByRole('button', { name: '自分がマジックを使う' }).click()
  await page.locator('.sheet .chips .chip', { hasText: /^2$/ }).click()
  await page.getByRole('button', { name: /^使う/ }).click()
  await page.getByRole('button', { name: '重疲労', exact: true }).click()
  await page.locator('.btn.target').first().click()
  await page.getByRole('button', { name: '完了' }).click()
  await expect(myCards(page).first()).toHaveAttribute('aria-label', /重疲労/)
  await expect(page.locator('.zone.trash .zone-num')).toHaveText('2')
})

test('忘れ防止：メモと期限', async ({ page }) => {
  await startMain(page)
  await page.getByRole('button', { name: '忘れ防止メモを追加' }).click()
  await page.getByRole('button', { name: 'このターン終了まで' }).click()
  await page.getByRole('button', { name: 'ブロックできない' }).click()
  await expect(page.locator('.todo-tray')).toContainText('ブロックできない')
  await page.locator('.end-turn').click()
  await expect(page.locator('.todo-tray', { hasText: 'ブロックできない' })).toHaveCount(0)
})

test('マイカード：自動で覚えて次の対戦で効果ごと出せる', async ({ page }) => {
  await startMain(page)
  await summon(page, '5000', '炎の竜')
  await longPress(page, myCards(page).first())
  await page.getByRole('button', { name: '＋『アタック時』' }).click()
  await expect(page.locator('.learn-note')).toContainText('自動で覚えています')
  await page.getByRole('button', { name: '閉じる' }).click()
  // 新しい対戦
  await page.getByRole('button', { name: '設定', exact: true }).click()
  await page.getByRole('button', { name: '新しい対戦', exact: true }).click()
  await page.getByRole('button', { name: /破棄して新しく/ }).click()
  await page.getByRole('button', { name: /自分が先攻/ }).click()
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await page.getByLabel('名前').fill('炎')
  await page.locator('.my-cards .btn').first().click()
  await toMyAttack(page)
  await swipe(page, myCards(page).first(), 0, -70)
  await expect(page.locator('.todo-tray')).toContainText('『アタック時』自分「炎の竜」')
})

test('コストの自動軽減：フィールドのシンボルで軽減し、色は軽減シンボルから自動', async ({ page }) => {
  await startMain(page)
  const red = page.getByRole('button', { name: /赤の軽減シンボル/ })
  const cost = (n: string) => page.getByRole('radiogroup', { name: 'コスト' }).getByRole('radio', { name: n, exact: true }).click()
  // 1体目：コスト1・赤軽減1（フィールドに赤はないので1払う）。色は赤が自動で入る
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await cost('1')
  await red.click()
  await expect(page.locator('.cost-preview .cost-pay')).toHaveText('1')
  await page.getByRole('button', { name: '1000', exact: true }).click()
  await expect(myCards(page).first()).toHaveClass(/c-red/)
  // 2体目：コスト3・赤軽減2 → 赤1つ分だけ軽減して 2
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await page.getByLabel('名前').fill('炎竜')
  await cost('3')
  await red.click()
  await red.click()
  await expect(page.locator('.cost-preview .cost-pay')).toHaveText('2')
  await expect(page.locator('.cost-preview')).toContainText('軽減1（赤1）')
  await page.getByRole('button', { name: '5000', exact: true }).click()
  await expect(page.locator('.zone.trash .zone-num')).toHaveText('3')
  // 覚えたカードは、いまのフィールド（赤2）で計算したコストをボタンに出す
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await expect(page.locator('.my-cards')).toContainText('コスト3→1')
  // 名前を入れるとコスト・軽減が自動で入る
  await page.getByLabel('名前').fill('炎竜')
  await expect(page.getByRole('button', { name: '赤の軽減シンボル 2' })).toBeVisible()
})

test('かんたん：BPだけで召喚、Lvを押したときに1回だけBPを聞く・ターン開始のお知らせは出ない', async ({ page }) => {
  await startMain(page, false)
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await expect(page.getByRole('radiogroup', { name: 'コスト' })).toHaveCount(0)
  await page.getByLabel('名前').fill('炎竜')
  await page.getByRole('button', { name: '3000', exact: true }).click()
  const card = myCards(page).first()
  await expect(card.locator('.card-bp')).toHaveText('3000')
  // まだ Lv2 の BP がないので聞かれる
  await card.getByRole('button', { name: /^Lv1/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Lv2 の BP は？')
  await page.getByRole('button', { name: '5000', exact: true }).click()
  await expect(card.locator('.card-bp')).toHaveText('5000')
  // 登録ずみの Lv にはそのまま戻れる（Lv3 を聞かれたときに Lv1 を選ぶ）
  await card.getByRole('button', { name: /^Lv2/ }).click()
  await page.getByRole('button', { name: /^Lv1/ }).click()
  await expect(card.locator('.card-bp')).toHaveText('3000')
  await card.getByRole('button', { name: /^Lv1/ }).click()
  await expect(card.locator('.card-bp')).toHaveText('5000')
  await expect(page.locator('.todo-tray')).toHaveCount(0)
  // Lv ボタンの上から始めても、横に動かせば BP のスワイプになる
  const lvb = (await card.getByRole('button', { name: /^Lv2/ }).boundingBox())!
  const x = lvb.x + lvb.width / 2
  const y = lvb.y + lvb.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 6; k++) await page.mouse.move(x + k * 10, y)
  await page.mouse.up()
  await expect(page.locator('.bp-picker')).toBeVisible()
  await expect(card.locator('.card-bp')).toHaveText('5000')
})

test('フィールドのシンボル数：デッキの色・シンボル1で数え、違うカードだけあとで直す', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  // スタート画面で自分のデッキの色を「赤」に
  await page.locator('.setup-deck .c-red').click()
  await page.getByRole('button', { name: /自分が先攻/ }).first().click()
  await page.getByRole('button', { name: 'わかった' }).click()
  await summon(page, '3000')
  await summon(page, '5000')
  const fs = page.locator('.field-symbols')
  await expect(fs).toContainText('赤2')
  // 1枚を青・ダブルシンボルに直す
  await fs.locator('.fs-bar').click()
  const row = fs.locator('.fs-row').nth(1)
  await row.locator('.c-blue').click()
  await row.getByRole('button', { name: '◆2' }).click()
  await expect(fs.locator('.fs-bar')).toContainText('赤1')
  await expect(fs.locator('.fs-bar')).toContainText('青2')
  // 次の対戦でも前回のデッキの色が選ばれている
  await page.getByRole('button', { name: '設定', exact: true }).click()
  await page.getByRole('button', { name: '新しい対戦', exact: true }).click()
  await page.getByRole('button', { name: /破棄して新しく/ }).click()
  await expect(page.locator('.setup-deck .c-red')).toHaveAttribute('aria-pressed', 'true')
})

test('自分の場だけ：一度開いたあとはオフラインでも始めて使える', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    localStorage.clear()
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: '自分の場だけ' })).toBeVisible()
  await page.getByRole('button', { name: /自分が先攻/ }).click()
  await page.getByRole('button', { name: 'わかった' }).click()
  await summon(page, '5000')
  await expect(myCards(page).first().locator('.card-bp')).toHaveText('5000')
  await context.setOffline(false)
})
