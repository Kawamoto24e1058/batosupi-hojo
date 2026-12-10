import { Sheet } from './Sheet'

/** 操作ガイド（初回と「？」ボタンで表示） */
export function GuideSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="カードの操作" onClose={onClose}>
      <section>
        <div className="guide">
          <div className="guide-card">
            <span className="g g-up">↑ 疲労・回復<small>アタックステップではアタック／ブロック</small></span>
            <span className="g g-left">← BP−</span>
            <span className="g g-right">BP＋ →</span>
            <span className="g g-tl">左タップ<br />コア−1</span>
            <span className="g g-tc">中央タップ<br />選択</span>
            <span className="g g-tr">右タップ<br />コア＋1</span>
            <span className="g g-down">↓ 破壊（長めに引く）</span>
          </div>
        </div>
        <ul className="guide-list">
          <li>左右スワイプで BP の値を選ぶパネルが出ます（右：上げる／左：下げる）。1タップで確定。設定で「引いた長さで決める」にも変えられます。</li>
          <li>BP修整の期限は、アタックステップ中は「バトル中」、それ以外は「ターン終了まで」。値を選ぶパネルか、上のバーの期限ボタンで変更できます。</li>
          <li>
            <b>コアはつまんで動かせます</b>：ライフ・リザーブ・トラッシュ・カードの上のコアを押したまま、移したい場所で離すと1個移ります。
            紫に光るのが<b>ソウルコア</b>（1人1個。ライフには置けません）。
          </li>
          <li>トラッシュの「コストを払う」で、マジックや効果のコストをまとめてリザーブから払えます。</li>
          <li>アタックするとバトル欄が出ます。ブロックされたら BP を比べて、負けた方の破壊やライフ減少を1タップで反映します。</li>
          <li>コアが Lv1 のコア数を下回ると「消滅待ち」になり、コア移動以外の操作（フェイズを進める等）をした時点で消滅します。置き換え中に一時的に0になっても、先にコアを戻せば残ります。</li>
          <li>召喚時に色を選ぶと、カードの枠がその色になります（設定からも変更可）。</li>
          <li>一度出したスピリットやマイカードは、フィールドの「すぐ出す」から1タップで出せます（コストの支払いとコアの配置も一緒に行います）。</li>
          <li>長押しで詳細：Lv・ネクサス・効果（例：ライフ2以下で軽減+1）・メモ・重疲労・手札に戻す。</li>
          <li>間違えたら上の「◀ 戻る」。「進む ▶」でやり直せます。</li>
          <li>操作方法は設定で「選んでパネルで操作」に切り替えられます。</li>
        </ul>
      </section>
      <button className="btn primary big" onClick={onClose}>
        わかった
      </button>
    </Sheet>
  )
}
