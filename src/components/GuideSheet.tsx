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
          <li>左右スワイプは引いた長さで 1000 ずつ変わります。指を離すまで確定しません（戻せば取り消し）。</li>
          <li>BP修整の期限は、アタックステップ中は「バトル中」、それ以外は「ターン終了まで」。上のバーの期限ボタンで直後に変更できます。</li>
          <li>コアが Lv1 のコア数を下回ると自動で消滅します。</li>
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
