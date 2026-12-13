# AI日記

AIとチャットしながら日記を書き、AIが内容を「出来事・人物・気持ち・学び・数値・タスク」に分けて保存する日記アプリです。
読み返すときは原文ではなく、第三者目線の要約と成分を表示します（原文は開いたときだけ表示、封印・削除も可能）。

## 構成（すべて無料枠で動きます）

```
web/     React + Vite のフロント
         ├ Firebase Auth（Googleログイン）
         ├ Firestore（日記・タスク・項目の保存。Sparkプラン＝無料）
         ├ Firebase Hosting（公開）
         └ Web Speech API（音声入力）

worker/  Cloudflare Worker（無料枠AIの中継サーバー）
         ├ FirebaseのIDトークンを検証して、ログインした人だけ通す
         ├ 1人1日 DAILY_LIMIT 回まで（KVで数える）
         └ Workers AI / Gemini無料枠 を呼び分ける
```

AIは2通りの使い方ができます（アプリの「AI設定」タブで切り替え）。

| | 無料枠 | 自分のAPIキー（BYOK） |
|---|---|---|
| 選べるAI | Cloudflare Workers AI / Gemini（無料枠） | Claude / GPT / Gemini |
| 経路 | ブラウザ → Worker → AI | ブラウザ → 各社のAPI（直接） |
| 回数 | 1日 DAILY_LIMIT 回 | 無制限（料金は本人の契約） |
| 作成者の費用 | 無料枠の範囲で0円 | 0円 |

- Gemini無料枠では、送った内容が製品改善に使われる可能性があります（アプリ内でも警告を表示しています）
- APIキーはブラウザのlocalStorage / sessionStorageにだけ保存し、Firestoreやサーバーには送りません

## セットアップ

### 1. Firebase

1. [Firebaseコンソール](https://console.firebase.google.com)でプロジェクトを作る（プランはSparkのまま）
2. Authentication → ログイン方法で **Google** を有効にする
3. Firestore Database を作成する
4. プロジェクトの設定 → マイアプリ → ウェブアプリを追加して、設定値を控える

```bash
cd web
cp .env.example .env.local   # 控えた値と、あとで作るWorkerのURLを書く
npm install
npm install -g firebase-tools
firebase login
firebase use --add            # 作ったプロジェクトを選ぶ
```

### 2. Cloudflare Worker

```bash
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create QUOTA   # 出てきたidを wrangler.toml に貼る
```

`wrangler.toml` の `FIREBASE_PROJECT_ID` / `ALLOWED_ORIGINS` / モデル名を書き換えます。
モデル名は変わることがあるので、Cloudflare Workers AI と Gemini API のドキュメントで最新のものを確認してください。

Gemini無料枠も使う場合は、[Google AI Studio](https://aistudio.google.com)でキーを発行して登録します（使わないなら不要。そのときはアプリ側でGeminiを選ぶとエラーになります）。

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy           # 表示されたURLを web/.env.local の VITE_WORKER_URL に書く
```

### 3. 動かす・公開する

```bash
# ローカル（2つのターミナルで）
cd worker && npx wrangler dev
cd web && npm run dev         # http://localhost:5173

# 公開（Firestoreのルールも一緒に反映）
cd web && npm run deploy
```

公開したURL（`https://<プロジェクト>.web.app`）を、Authentication → 設定 → 承認済みドメイン と、
`wrangler.toml` の `ALLOWED_ORIGINS` に追加して、Workerをもう一度 `npx wrangler deploy` します。

## データの置き場所

```
users/{uid}/entries/{id}   日記1日分（raw=原文, summary, mood, fragments, fieldValues, rawLockUntil）
users/{uid}/tasks/{id}     タスク（entryId があれば日記から生まれたもの）
users/{uid}/meta/fields    育てている項目と、AIからの提案
```

`firestore.rules` で、本人以外は読み書きできないようにしています。

## 費用を守るための注意

- Workerの `DAILY_LIMIT` で1人あたりの回数を制限しています。公開範囲を広げるときは小さめに
- Cloudflare・Google Cloud の両方で、予算アラートを設定しておくと安心です
- 「書く」画面で「AIが質問してくる」を外すと、AIを使うのは記録するときの1回だけになります

## 既知の制約・次にやること

- BYOKでブラウザから直接呼べるかは各社の設定次第です。GPTやGeminiで通信エラーになる場合は、Worker経由でキーを中継する方式に切り替えます
- 小さいモデルだとJSONが崩れることがあり、その場合は原文だけ保存します
- 「1年前の今日」以外の振り返り（気分の推移、1年前の悩みとの比較）は未実装です
- オフライン対応、Chrome内蔵AI（端末内で完結するモード）は未実装です
