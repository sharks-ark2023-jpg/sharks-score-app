'use client';

import Link from 'next/link';

export default function ManualPage() {
    return (
        <main className="container mx-auto px-4 py-8 max-w-2xl">
            <div className="mb-12 text-center">
                <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-[0.2em] mb-4 inline-block">
                    Usage Guide
                </span>
                <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-4">
                    SHARKS SCORE<br />
                    APP MANUAL
                </h1>
                <p className="text-gray-500 text-sm leading-relaxed max-w-md mx-auto">
                    SHARKS SCORE APPをご利用いただきありがとうございます。
                    このアプリは、少年サッカー等の試合記録・スコア配信を簡単に行うためのツールです。
                </p>
            </div>

            <div className="space-y-12">
                {/* Section 1: 画面構成 */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-blue-100">
                            01
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">画面の構成</h2>
                    </div>

                    <div className="space-y-4 ml-4 border-l-2 border-gray-50 pl-6">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            ホームでは前回選んだ学年やお気に入りの学年から、試合の記録と閲覧をすぐに始められます。下部のナビゲーションで入力・試合・成績を切り替えられます。
                        </p>
                        <div className="grid grid-cols-1 gap-3">
                            <div className="bg-gray-50 p-4 rounded-2xl">
                                <h3 className="font-bold text-gray-800 mb-1 text-sm">📝 試合入力</h3>
                                <p className="text-xs text-gray-500 leading-relaxed">新しい試合のスコアや詳細を登録します。</p>
                            </div>
                            <div className="bg-gray-50 p-4 rounded-2xl">
                                <h3 className="font-bold text-gray-800 mb-1 text-sm">📋 試合履歴</h3>
                                <p className="text-xs text-gray-500 leading-relaxed">直近の試合一覧を表示します。それ以前の記録は「過去の試合を見る」からアーカイブページで確認できます。</p>
                            </div>
                            <div className="bg-gray-50 p-4 rounded-2xl">
                                <h3 className="font-bold text-gray-800 mb-1 text-sm">👤 選手管理</h3>
                                <p className="text-xs text-gray-500 leading-relaxed">選手の登録・背番号の編集などを行います。</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Section 2: 試合を記録する */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-blue-100">
                            02
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">試合を記録する</h2>
                    </div>

                    <div className="space-y-6 ml-4 border-l-2 border-gray-50 pl-6">
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● 基本的な記録</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                試合形式（前後半 / 15分マッチなど）、スコア、得点者、PK戦、MVP、会場、メモを入力して保存します。
                                公式戦の場合は試合種別で「公式戦・大会」を選択してください。
                                前後半の分からない旧記録の得点者は、リアルタイム速報をオフにした入力画面の「内訳未記録の得点者」で訂正できます。
                                試合形式を切り替えるだけでは前後半の得点者内訳は消えません。1本制に切り替えて得点者を変更した場合は、割り当てが確定できなくなった選手の分を内訳未記録として扱います。
                            </p>
                        </div>
                        <div className="bg-orange-50 p-4 rounded-2xl border border-orange-100">
                            <h4 className="text-xs font-black text-orange-700 uppercase tracking-widest mb-1">💡 連続入力のヒント</h4>
                            <p className="text-xs text-orange-600 leading-relaxed">
                                保存後に「同じ対戦相手・会場で次の試合を記録しますか？」と表示されます。
                                「はい」を選ぶと、対戦相手と会場が引き継がれた状態で新しい入力画面が開きます。
                            </p>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                    <h2 className="mb-2 text-lg font-black text-slate-800">対戦相手で試合結果を探す</h2>
                    <p className="text-sm leading-relaxed text-slate-600">
                        試合履歴と「過去の試合を見る」の画面にある「対戦相手で検索」に、チーム名の一部を入力します。
                        試合履歴で検索すると過去の試合も対象になります。全角・半角や英字の大小文字は区別しません。
                        「クリア」で元の一覧に戻ります。公式戦・練習試合の絞り込みも併用できます。
                        BAND書き出しは対戦相手の検索結果に関係なく、選択した日付の終了試合から、書き出す試合を選べます。
                    </p>
                </section>

                {/* Section 3: ライブ配信 */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-red-100">
                            03
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">ライブ配信（LIVE）</h2>
                    </div>

                    <div className="space-y-6 ml-4 border-l-2 border-gray-50 pl-6">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            「リアルタイム速報」は初期状態でオンです。試合開始前は対戦相手・会場などを設定し、
                            得点と得点者は試合開始後のライブ画面で記録します。
                        </p>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● フェーズ管理（Control）</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                前後半制では「前半開始」→「前半終了」→「後半開始」→「試合終了」と進めます。
                                1本制では「試合開始」→「試合終了」だけを使用します。
                                視聴者には現在の進行状況（前半・HT・後半）が表示されます。
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● 得点記録</h3>
                            <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                                画面に並んだ選手名をタップすると、その選手の得点としてスコアが即時+1され、自動保存されます。
                                選手が分からない得点は「＋ 得点者不明」、相手の得点は「＋ 失点」で記録します。スコアと保存状態は画面上部に表示されます。
                                前後半制では、得点者を前半・後半別に記録し、試合詳細と記録画面に表示します。
                                過去の記録で前後半が保存されていない分は「前後半の内訳未記録」と表示します。
                                リアルタイム速報をオフにした入力でも、前後半別の得点者欄を利用できます。選手タップや＋／−では反映するハーフを選びます。
                            </p>
                        </div>
                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100">
                            <h4 className="text-xs font-black text-amber-700 uppercase tracking-widest mb-1">↩ 得点を取り消すには</h4>
                            <p className="text-xs text-amber-600 leading-relaxed">
                                誤って得点を記録した場合は、すぐ下に表示される「直前の得点を取り消す」ボタンを押してください。
                                直前の1件のみ取り消し可能です。ライブ中は取り消し後に自動保存されます。
                            </p>
                        </div>
                        <div className="bg-red-50 p-4 rounded-2xl border border-red-100">
                            <h4 className="text-xs font-black text-red-700 uppercase tracking-widest mb-1">得点者を個別に削除するには</h4>
                            <p className="text-xs text-red-700 leading-relaxed">
                                得点者名をタップして削除する得点を選びます。前後半制では前半・後半のどちらの得点かを選択し、1本制ではそのまま1点を削除します。得点者付きの点は、スコアの−ではなく得点者名から削除してください。
                            </p>
                        </div>
                        <div className="bg-green-50 p-4 rounded-2xl border border-green-100">
                            <h4 className="text-xs font-black text-green-700 uppercase tracking-widest mb-1">✓ ライブ中は自動保存</h4>
                            <p className="text-xs text-green-700 leading-relaxed">
                                途中保存ボタンはありません。得点・訂正・フェーズ変更は操作のたびに保存され、完了すると「保存済み」と表示されます。
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● 試合終了後の記録</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                「試合終了」を押すとスコアを保存したまま試合後の記録画面に留まります。PK戦・MVP・メモに加え、＋／−や得点者タップで結果を訂正できます。前後半制では訂正する前半・後半を選び、最後に「記録を確定」を押してください。
                            </p>
                        </div>
                    </div>
                </section>

                {/* Section 4: アーカイブ */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-slate-500 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-slate-100">
                            04
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">過去の試合を見る（アーカイブ）</h2>
                    </div>

                    <div className="space-y-4 ml-4 border-l-2 border-gray-50 pl-6">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            試合履歴画面には直近の試合のみ表示されます。それ以前の試合は、画面下部の「過去の試合を見る」リンクからアーカイブページで確認できます。
                        </p>
                        <p className="text-sm text-gray-600 leading-relaxed">
                            アーカイブページでは試合が月別にグループ化され、各月の勝敗数も一覧で確認できます。
                        </p>
                    </div>
                </section>

                {/* Section 5: 複数人での運営 */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-gray-200">
                            05
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">複数人での運営</h2>
                    </div>

                    <div className="space-y-6 ml-4 border-l-2 border-gray-50 pl-6">
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● 編集ロック機能</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                他のユーザーが編集中の試合はロックされ、同時に編集することができません。
                                これにより、データの競合や上書きミスを防いでいます。
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● スプレッドシート連携</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                全てのデータはGoogleスプレッドシートに保存されています。
                                学年ごとに異なるスプレッドシートIDを指定することが可能です。
                            </p>
                        </div>
                    </div>
                </section>

                {/* Section 6: ログインと閲覧 */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-green-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-green-100">
                            06
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">ログインと閲覧</h2>
                    </div>

                    <div className="space-y-4 ml-4 border-l-2 border-gray-50 pl-6">
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● ログインが必要な操作</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                試合の入力・編集はGoogleアカウントでのログインが必要です。
                                未ログインの場合、編集ページにアクセスするとサインイン画面へ移動します。
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● ログイン不要で閲覧できる情報</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                試合結果（スコア・得点者・対戦相手等）は、ログインなしで閲覧可能です。
                                保護者や選手向けにURLを共有することで、試合結果を確認してもらえます。
                            </p>
                        </div>
                    </div>
                </section>

                {/* Section 7: BAND書き出し */}
                <section>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-100">
                            07
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">BAND書き出し</h2>
                    </div>

                    <div className="space-y-4 ml-4 border-l-2 border-gray-50 pl-6">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            試合履歴タブの「BAND書き出し」ボタンを押すと、その日の試合結果をBANDやLINEに貼り付けやすい形式で書き出せます。
                        </p>
                        <div>
                            <h3 className="font-bold text-gray-800 mb-2">● 使い方</h3>
                            <ul className="space-y-2 text-sm text-gray-600">
                                <li className="flex gap-2"><span className="font-bold text-indigo-600 shrink-0">①</span>試合履歴タブの右上「BAND書き出し」ボタンをタップ</li>
                                <li className="flex gap-2"><span className="font-bold text-indigo-600 shrink-0">②</span>日付を選択し、書き出したい終了試合にチェックを入れる</li>
                                <li className="flex gap-2"><span className="font-bold text-indigo-600 shrink-0">③</span>簡易版・詳細版を選び、プレビューでコーチ名・審判名・マネ名などを編集する</li>
                                <li className="flex gap-2"><span className="font-bold text-indigo-600 shrink-0">④</span>「文章をコピー」ボタンを押してBANDやLINEに貼り付ける</li>
                            </ul>
                        </div>
                        <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                            <h4 className="text-xs font-black text-indigo-700 uppercase tracking-widest mb-2">書き出し例</h4>
                            <pre className="text-xs text-indigo-800 leading-relaxed whitespace-pre-wrap font-mono">{`【試合結果】
5年
3月14日(土) フレンドリー
@金町中学校
15分１本
①○2-1　いたる あおと
②△1-1　けい
③○8-1
　あおと いたる×4 けい×2

〇〇コーチご指導ありがとうございました。
保護者の皆様、ありがとうございました。

5年マネ　〇〇
#試合結果`}</pre>
                        </div>
                    </div>
                </section>
            </div>

            <div className="mt-16 pt-8 border-t border-gray-100 text-center">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gray-900 text-white font-black rounded-2xl hover:bg-black transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-gray-200"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    ホームへ戻る
                </Link>
            </div>
        </main>
    );
}
