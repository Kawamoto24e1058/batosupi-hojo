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
  await page.getByRole('button', { name: 'メインへ ▶' }).click()
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await page.getByLabel('名前').fill('炎')
  await page.locator('.my-cards .btn').first().click()
  await toMyAttack(page)
  await swipe(page, myCards(page).first(), 0, -70)
  await expect(page.locator('.todo-tray')).toContainText('『アタック時』自分「炎の竜」')
})

test('コストの自動軽減：フィールドのシンボルで軽減し、覚えたカードは次から自動', async ({ page }) => {
  await startMain(page)
  // 赤のスピリットを1体（シンボル赤1）
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await page.locator('.sheet .color-chips:not(.reduce-chips) .c-red').click()
  await page.getByRole('button', { name: '1000', exact: true }).click()
  // コスト3・赤の軽減シンボル2 → 赤1つ分だけ軽減して 2
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await page.getByLabel('名前').fill('炎竜')
  await page.getByRole('radiogroup', { name: 'コスト' }).getByRole('radio', { name: '3' }).click()
  const red = page.getByRole('button', { name: /赤の軽減シンボル/ })
  await red.click()
  await red.click()
  await expect(page.locator('.cost-preview .cost-pay')).toHaveText('2')
  await expect(page.locator('.cost-preview')).toContainText('軽減1（赤1）')
  await page.getByRole('button', { name: '5000', exact: true }).click()
  await expect(page.locator('.zone.trash .zone-num')).toHaveText('2')
  // 覚えたカードは、いまのフィールド（赤1）で計算したコストをボタンに出す
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await expect(page.locator('.my-cards')).toContainText('コスト3→2')
  // 名前を入れるとコスト・軽減が自動で入る
  await page.getByLabel('名前').fill('炎竜')
  await expect(page.getByRole('button', { name: '赤の軽減シンボル 2' })).toBeVisible()
})

test('かんたん：コアなしで Lv を押すと BP が変わる・ターン開始のお知らせは出ない', async ({ page }) => {
  await startMain(page, false)
  await page.getByRole('button', { name: /スピリットを召喚/ }).first().click()
  await expect(page.getByRole('radiogroup', { name: 'コスト' })).toHaveCount(0)
  await page.getByLabel('LvごとのBP').fill('3000, 5000')
  await page.getByRole('button', { name: 'Lv1で召喚' }).click()
  const card = myCards(page).first()
  await expect(card.locator('.card-bp')).toHaveText('3000')
  await card.getByRole('button', { name: /^Lv1/ }).click()
  await expect(card.locator('.card-bp')).toHaveText('5000')
  await expect(page.locator('.todo-tray')).toHaveCount(0)
})
