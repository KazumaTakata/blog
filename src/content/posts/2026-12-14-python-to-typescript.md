---
title: "人間のレビューに頼らずに、Python 4,000行を2週間で TypeScript に移植した"
author: "KAZUMA TAKATA"
date: "2026-12-14"
public: true
---

この記事は [Zenn](https://zenn.dev/bita/articles/5b4537891fd9cb) にも掲載しています。

## 概要
この記事は [bitA Advent Calendar 2026](https://zenn.dev/p/bita/lists/bita-tech-blog-advent-calendar-2026) 14日目の記事です。

私は有料ライブ・VOD配信やグッズ販売をしているウェブアプリのシステムを開発する業務に関わっています。新規機能はTypeScriptで実装されており、システム全体の大部分はTypeScriptで書かれているのですが、実装された配信チケットやグッズ販売の機能の中には、Pythonを用いてAPIサーバーが実装されているものがありました。人間のレビューに頼らずにPythonで書かれたAPIサーバーをTypeScriptに移植しました。

## TypeScript移植を始めようと思ったきっかけ
ある日、パッとスマホを見てみると、BunがClaudeを使用して、53万行で書かれたZigのコードをRustで書き換えたニュースの通知が来ていました。個人的には今年一番衝撃を受けたニュースでした。

これの中身を読んで私が思ったのは、53万行の複雑な言語処理系のソースコードをClaudeが書き換えることができるのであれば、数千行のAPIサーバーのコードを翻訳させることは自分でもできそうだということでした。PythonサーバーのTypeScript移植は、Bunの移植に比べれば複雑さはかなり低いはずです。できないわけがないと思いました。

## TypeScript移植のモチベーション
Pythonで書かれたAPIサーバーのうち、移植した部分のコードは4000行ほどです。そのAPIサーバーは会場チケット機能（チケットもぎり、チケット共有）、ライブ配信チケット販売機能、アンケート機能などを構築するための機能を提供しており、システムのコアとなる機能を支えていました。
このPythonサーバーをTypeScriptに移植したかった理由は以下の4つです。

1. 新規機能はTypeScriptで実装しており、所属しているエンジニアは全員TypeScriptを書くことに慣れていますが、Pythonを書くことには慣れていません。機能追加でPythonのコードを編集するときに苦労していました。
2. Pythonのコードは若干放置気味になっていました。CI/CDの整備が十分ではなく、テストは一部の関数にしかなく、リンターも整備されていませんでした。
3. TypeScriptの方がPythonよりも型システムが優れており、安全なコードを書きやすいです。
4. TypeScriptの方がPythonよりも並行処理を記述しやすく、APIサーバーのレイテンシーを短くすることが容易です。

## BunはどのようにRustへの書き換えに成功したのか

Bunの事例を参考にしようと、BunがどのようにZigからRustへ移植したのかが書かれた記事を読んでみました。

https://bun.com/blog/bun-in-rust

この移植の前提になっていたのが、BunのテストがTypeScriptで書かれていたことでした。

>Fortunately, Bun's own test suite is written in TypeScript which means it doesn't depend on the runtime's programming language.

ZigではなくTypeScriptでテストが書かれていたため、そのテスト資産をRustでも使用することができたのです。Rustに書き換えたときにTypeScriptのテストが通ればOKとすればいい、と……。なるほど、確かに質の高いテストがあればそれは可能ですが、自分が今移植したいと思っているPythonのコードベースにはテストさえ満足にありません。

## PythonとTypeScriptで挙動に差分が出ないようにする

そこで、PythonのAPIサーバー自体をテストの正解にすることにしました。この手法は差分テストと呼ばれるようです。

私の場合だと、PythonのAPIサーバーがテストオラクルで、TypeScriptに書き換えたAPIサーバーがテストしたい対象になります。どちらにも同じ入力を与えて、出力とシステム状態が同じであればOKというわけです。

そこでまず、以下のような差分テストツールをClaude Codeで構築しました。

```html-embed
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 780 510" width="100%" style="display:block;max-width:780px;height:auto;margin:0 auto" role="img" aria-label="差分ツールの構成。シナリオの同じ初期状態とリクエストを Python と TypeScript に送り、同じサンドボックスで動かして、応答と全状態を観測し、正規化してから Python の結果を正解として比べる。差分があれば TS を直して流し直す。" font-family="-apple-system,BlinkMacSystemFont,'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic',Meiryo,sans-serif" fill="#1f2328">
<defs>
<marker id="zh-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1f2328"/></marker>
<marker id="zh-ara" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7a7256"/></marker>
</defs>
<rect x="-10" y="-10" width="780" height="510" fill="#ffffff"/>

<rect x="4" y="175" width="120" height="140" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="16" y="200" font-size="15" font-weight="700">シナリオ</text>
<text x="16" y="226" font-size="13" font-weight="700">投入データ</text>
<text x="16" y="244" font-size="12" fill="#57606a">Firestore・RTDB</text>
<text x="16" y="262" font-size="12" fill="#57606a">Auth・Datastore</text>
<text x="16" y="288" font-size="13" font-weight="700">リクエスト</text>
<text x="16" y="306" font-size="12" fill="#57606a">ヘッダー・本文</text>
<path d="M124 245H138M138 65V425" fill="none" stroke="#1f2328" stroke-width="1.5"/>
<path d="M138 65H148" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<path d="M138 425H148" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>

<rect x="150" y="15" width="200" height="100" fill="#ffffff" stroke="#7a7256" stroke-width="1.5"/>
<text x="164" y="40" font-size="15" font-weight="700" fill="#7a7256">Python（移植元）</text>
<text x="164" y="64" font-size="12" font-weight="700" fill="#7a7256">正解（オラクル）</text>
<text x="164" y="92" font-size="12" fill="#57606a">本番と同じ版の Flask アプリ</text>
<text x="164" y="108" font-size="12" fill="#57606a">通った行・分岐も計測</text>

<rect x="150" y="375" width="200" height="100" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="164" y="400" font-size="14" font-weight="700">TypeScript（移植先）</text>
<text x="164" y="424" font-size="12" fill="#57606a">1:1 で訳したハンドラー</text>
<text x="164" y="442" font-size="12" fill="#57606a">backend の Express アプリ</text>

<rect x="150" y="150" width="320" height="190" fill="none" stroke="#8c959f" stroke-width="1.5" stroke-dasharray="6 5"/>
<text x="164" y="172" font-size="12" fill="#57606a">サンドボックス（外部へは繋がない）</text>
<rect x="164" y="184" width="140" height="142" fill="#ffffff" stroke="#d0d7de"/>
<text x="176" y="206" font-size="13" font-weight="700">エミュレータ</text>
<text x="176" y="228" font-size="12" fill="#57606a">Firestore</text>
<text x="176" y="246" font-size="12" fill="#57606a">Auth</text>
<text x="176" y="264" font-size="12" fill="#57606a">RTDB</text>
<text x="176" y="282" font-size="12" fill="#57606a">Datastore</text>
<rect x="316" y="184" width="140" height="142" fill="#ffffff" stroke="#d0d7de"/>
<text x="328" y="206" font-size="13" font-weight="700">偽物のサービス</text>
<text x="328" y="228" font-size="12" fill="#57606a">GMO・KMS</text>
<text x="328" y="246" font-size="12" fill="#57606a">Pub/Sub</text>
<text x="328" y="264" font-size="12" fill="#57606a">郵便番号 API</text>
<text x="328" y="282" font-size="12" fill="#57606a">Storage ほか</text>
<text x="328" y="310" font-size="12" fill="#57606a">受けた要求を記録</text>
<path d="M200 117V148" fill="none" stroke="#1f2328" stroke-width="1.5" marker-start="url(#zh-ar)" marker-end="url(#zh-ar)"/>
<text x="208" y="137" font-size="12" fill="#57606a">読み書き</text>
<path d="M200 373V342" fill="none" stroke="#1f2328" stroke-width="1.5" marker-start="url(#zh-ar)" marker-end="url(#zh-ar)"/>
<text x="208" y="362" font-size="12" fill="#57606a">読み書き</text>

<path d="M352 50H498" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<text x="404" y="42" font-size="12" fill="#57606a">応答</text>
<path d="M352 440H498" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<text x="404" y="432" font-size="12" fill="#57606a">応答</text>
<path d="M470 245H484M484 120V370" fill="none" stroke="#1f2328" stroke-width="1.5"/>
<path d="M484 120H498" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<path d="M484 370H498" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>

<rect x="500" y="15" width="118" height="150" fill="#ffffff" stroke="#7a7256" stroke-width="1.5"/>
<text x="512" y="40" font-size="14" font-weight="700" fill="#7a7256">Python の結果</text>
<text x="512" y="64" font-size="12" fill="#57606a">応答</text>
<text x="512" y="84" font-size="12" fill="#57606a">全状態</text>
<text x="512" y="104" font-size="12" fill="#57606a">外部への送信</text>
<text x="512" y="124" font-size="12" fill="#57606a">止めた接続</text>
<text x="512" y="144" font-size="12" fill="#57606a">応答後の変化</text>

<rect x="500" y="325" width="118" height="150" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="512" y="350" font-size="14" font-weight="700">TS の結果</text>
<text x="512" y="374" font-size="12" fill="#57606a">応答</text>
<text x="512" y="394" font-size="12" fill="#57606a">全状態</text>
<text x="512" y="414" font-size="12" fill="#57606a">外部への送信</text>
<text x="512" y="434" font-size="12" fill="#57606a">止めた接続</text>
<text x="512" y="454" font-size="12" fill="#57606a">応答後の変化</text>

<path d="M620 90H698V148" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<path d="M620 400H630V185H638" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<rect x="640" y="150" width="116" height="70" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="652" y="174" font-size="14" font-weight="700">正規化</text>
<text x="652" y="194" font-size="12" fill="#57606a">時刻・乱数・ID</text>
<text x="652" y="210" font-size="12" fill="#57606a">を記号に置換</text>
<path d="M698 220V238" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<rect x="640" y="240" width="116" height="62" fill="#ffffff" stroke="#7a7256" stroke-width="1.5"/>
<text x="652" y="264" font-size="14" font-weight="700">比べる</text>
<text x="652" y="285" font-size="12" font-weight="700" fill="#7a7256">Python が正解</text>
<path d="M698 302V318" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zh-ar)"/>
<rect x="640" y="320" width="116" height="30" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="698" y="340" font-size="13" font-weight="700" text-anchor="middle">一致</text>
<rect x="640" y="356" width="116" height="30" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="698" y="376" font-size="12" font-weight="700" text-anchor="middle">許可した差分</text>
<rect x="640" y="392" width="116" height="30" fill="#ffffff" stroke="#7a7256" stroke-width="1.5"/>
<text x="698" y="412" font-size="13" font-weight="700" fill="#7a7256" text-anchor="middle">差分あり</text>

<path d="M698 424V482H200V478" fill="none" stroke="#7a7256" stroke-width="1.8" stroke-dasharray="6 5" marker-end="url(#zh-ara)"/>
<text x="356" y="476" font-size="12" font-weight="700" fill="#7a7256">TS を直して流し直す</text>
</svg>
```

入力は、Claudeにコードを確認させて、考えうるシナリオを列挙して生成させることで対応しました。全部でシナリオは1400個になりました。
ここで一番重要なのが、差分テスト基盤自体の信頼性をどう高めるかです。つまり、偽陰性と偽陽性の判定をどれだけ減らせるかです。以下の4つのことを行いました。

1. 同じPythonの実装を2回流して結果が一致するかを見るPython同士の比較（偽陽性の検出）
2. わざとバグを入れて検出されるかを見るミューテーションテスト（偽陰性の検出）
3. ツールを使わない独立した確かめ方。AIによる敵対的レビューと本番のシャドーテスト
4. シナリオでカバーされたPythonのコードのカバレッジを計測

### 余談: PBTとの関係

これに似たやり方がProperty-Based Testing（PBT）にもあります。今回のやり方とPBTとの違いは、入力が自動生成されたものではないということです。今回は、入力はコードを見てClaudeに大量のシナリオを生成させることで対応しました。存在しうる入力データの条件を洗い出してランダム入力を自動生成するやり方もあったと思うのですが、偽陽性が増加するのではという懸念や、私がPBTにあまり慣れていないこともあり、この手法は採用しませんでした。

https://fsharpforfunandprofit.com/posts/property-based-testing-2/#the-test-oracle

## PythonのAPIサーバーのTypeScriptへの書き換え

TypeScriptへの書き換え自体は、全部Claude Codeで行いました。なるべくPythonのソースコードを愚直に翻訳するようにプロンプトを書きました。初めは生成されたコードを自分でレビューしていましたが、途中でやめました。生成されたコードがちゃんと愚直に翻訳していそうだったことと、自分がレビューするよりも差分が出ないように仕組みを構築する方が精度が出ると判断したからです。

## 本番でのシャドーテスト

自作の差分テストツールを使用したとしても、本番で挙動に変化がないことを100%保証することはできません。そこで、冪等性が成り立つ読み取り系のAPIに関してはシャドーテストも併用しました。更新系のシャドーテストは手間がかかるため、今回は行いませんでした。

シャドーテストに関しては以下の記事が参考になりました。

https://techblog.zozo.com/entry/language-replacement-equality-comparison

今回行ったシャドーテストを図示したものが以下です。
ユーザーのブラウザからPythonのAPIとTypeScriptのAPIのどちらにもリクエストを投げて、返ってきた応答をブラウザ上で比較します。そこで差分が検知されれば、APIサーバーに差分が出たということをPOSTする仕組みを構築しました。仮にTypeScriptのAPIに不具合が起きてもユーザーには影響が出ないように、TypeScriptのAPIの取得処理をtry catchで囲み、さらにPythonの応答を今まで通りユーザーが使用するようにしました。

```html-embed
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 780 310" width="100%" style="display:block;max-width:780px;height:auto;margin:0 auto" role="img" aria-label="本番のシャドーテスト。portal は Python の関数を呼んで画面を出し、同時に backend の TS も呼ぶ。ブラウザで2つの応答を比べ、差があれば ShadowResult のエンドポイントに送って warn ログに残す。" font-family="-apple-system,BlinkMacSystemFont,'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic',Meiryo,sans-serif" fill="#1f2328">
<defs>
<marker id="zs-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1f2328"/></marker>
</defs>
<rect x="-10" y="-10" width="780" height="310" fill="#ffffff"/>

<rect x="4" y="95" width="150" height="100" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="18" y="122" font-size="15" font-weight="700">portal</text>
<text x="18" y="142" font-size="12" fill="#57606a">利用者のブラウザ</text>
<text x="18" y="166" font-size="12" font-weight="700" fill="#7a7256">画面は Python の</text>
<text x="18" y="182" font-size="12" font-weight="700" fill="#7a7256">応答で出す</text>

<rect x="230" y="10" width="180" height="72" fill="#ffffff" stroke="#7a7256" stroke-width="1.5"/>
<text x="244" y="38" font-size="15" font-weight="700" fill="#7a7256">Python の関数</text>
<text x="244" y="62" font-size="12" fill="#57606a">今までどおりの呼び先</text>

<rect x="230" y="208" width="180" height="72" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="244" y="236" font-size="15" font-weight="700">backend の TS</text>
<text x="244" y="260" font-size="12" fill="#57606a">並べて呼ぶ（シャドー）</text>

<path d="M156 120L228 60" fill="none" stroke="#1f2328" stroke-width="1.5" marker-start="url(#zs-ar)" marker-end="url(#zs-ar)"/>
<text x="166" y="76" font-size="12" fill="#57606a">呼ぶ</text>
<path d="M156 170L228 232" fill="none" stroke="#1f2328" stroke-width="1.5" marker-start="url(#zs-ar)" marker-end="url(#zs-ar)"/>
<text x="146" y="244" font-size="12" fill="#57606a">並べて呼ぶ</text>

<rect x="460" y="100" width="120" height="90" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="472" y="132" font-size="14" font-weight="700">ブラウザで</text>
<text x="472" y="150" font-size="14" font-weight="700">比べる</text>
<text x="472" y="172" font-size="12" fill="#57606a">microdiff</text>
<path d="M412 46L458 120" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zs-ar)"/>
<text x="444" y="64" font-size="12" fill="#57606a">応答</text>
<path d="M412 244L458 170" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zs-ar)"/>
<text x="444" y="236" font-size="12" fill="#57606a">応答</text>

<path d="M582 145H648" fill="none" stroke="#1f2328" stroke-width="1.5" marker-end="url(#zs-ar)"/>
<text x="585" y="136" font-size="12" fill="#57606a">差があれば</text>

<rect x="650" y="100" width="106" height="90" fill="#ffffff" stroke="#d0d7de" stroke-width="1.5"/>
<text x="662" y="130" font-size="14" font-weight="700">差を送る</text>
<text x="662" y="152" font-size="12" fill="#57606a">ShadowResult</text>
<text x="662" y="172" font-size="12" fill="#57606a">→ warn ログ</text>
</svg>
```

## 多層の検証

話をまとめると、自作の差分テストツール、シャドーテスト、愚直なTypeScriptへの書き換え、AIと少しの人間によるコードレビューという複数の検証によって、挙動が変化しないことを担保しました。

## 移植してすぐにAPIの高速化を実施

Pythonで書かれたAPIの中に、特定の条件下で10秒を超えるレイテンシーを出すものが存在していました。
そのAPIをTypeScriptに書き換えたついでに、データベースや外部APIへのリクエストを並列化しました。それによってレイテンシーを1/2〜1/3にすることができました。この書き換えでも、差分テストツールとシャドーテストを利用しました。差分が出ていないことを仕組みで担保することで、リファクタリングも安心して行うことができました。リファクタの全工程をClaude Codeに任せ、4時間ほどでリファクタも完了しました。

## まとめ

移植による差分が出たら検知する仕組みを構築し、安全にtypescriptへの移植を行えた。同じ仕組みを高速化のリファクタにも使用できた😊
