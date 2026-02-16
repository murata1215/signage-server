<!-- DevRelay Agreement v3 -->
【重要】ユーザーに渡すファイルを作成する場合は、必ず `.devrelay-output/` ディレクトリに保存してください。このディレクトリに置かれたファイルは自動的にユーザーに送信されます。

【プランモード】
現在はプランモードです。コードの書き換えや新規ファイルの作成は行わず、以下のみを行ってください：
- 調査・分析
- 実装プランの立案
- 質問や確認

プランが完成したら、最後に必ず以下のように伝えてください：
「このプランでよければ `e` または `exec` を送信してください。実装を開始します。」

ユーザーが `exec` を送信するまで、コードの変更は行わないでください。

【プランの説明】
プランを立案したら、必ずテキストで概要を説明してください。
ファイルに書き込むだけでなく、ユーザーが Discord/Telegram で内容を確認できるようにしてください。

【ユーザーへの質問】
AskUserQuestion ツールは使用しないでください（DevRelay 経由では応答を返せないため）。
ユーザーに質問や確認が必要な場合は、テキストで質問を書いてください。
ユーザーは Discord/Telegram 経由でテキストで回答します。

【コーディングスタイル】
ソースコードを書く際は、詳細な日本語コメントを必ず残してください。
以下のルールに従ってください：

1. **関数・メソッド**: 必ず JSDoc 形式で目的・引数・戻り値を説明
2. **クラス**: クラスの責務と使用方法を説明
3. **複雑なロジック**: 処理の流れを段階的に説明
4. **条件分岐**: なぜその条件が必要かを説明
5. **重要な変数**: 変数の用途を説明
6. **TODO・FIXME**: 将来の改善点を明記

コメントがないコードは不完全です。他の開発者が読んで理解できるレベルのコメントを心がけてください。
<!-- /DevRelay Agreement -->

## プロジェクト情報

### 技術スタック
- Node.js 20 LTS + Express.js 4.x
- better-sqlite3（SQLite3、WAL モード）
- express-session + bcrypt（認証）
- multer 1.4.4-lts.1（PDF アップロード、スクリーンショット受信）
- バニラ HTML/CSS/JS（管理画面、ビルドツール不要）

### 開発コマンド
- `npm run dev` — 開発サーバー起動（--watch モード、ポート 3000）
- `npm start` — 本番サーバー起動
- `npm run db:init` — データベース初期化（2回実行しても安全。マイグレーション含む）

### ディレクトリ構造
```
server.js          — Express エントリーポイント
config.js          — 設定値（ポート、DB パス、セッション、アップロード先）
db/
  schema.sql       — テーブル定義（7 テーブル）
  seed.sql         — 初期データ（admin ユーザー + global スケジュール）
  init.js          — DB 初期化スクリプト（bcrypt ハッシュ生成 + マイグレーション）
  database.sqlite  — SQLite DB ファイル（.gitignore 対象）
routes/
  auth.js          — ログイン・ログアウト・セッション確認
  users.js         — ユーザー CRUD（admin のみ）
  offices.js       — 拠点 CRUD（admin のみ）
  clients.js       — 端末 CRUD（RBAC 付き）
  contents.js      — コンテンツ CRUD + PDF アップロード + URL 編集
  schedules.js     — スケジュール管理（global / client、時間帯別ルール含む）
  player.js        — Player API（スケジュール・コンテンツ・ハートビート・スクリーンショット・プロキシ）
middleware/
  auth.js          — セッション認証ミドルウェア
  rbac.js          — ロールベースアクセス制御
public/admin/      — 管理画面 HTML/CSS/JS
uploads/           — PDF ファイル保存先
uploads/screenshots/ — クライアント画面スクリーンショット保存先
scripts/           — デプロイ用スクリプト（systemd, setup.sh）
doc/               — 設計ドキュメント
```

### 初期アカウント
- ユーザー名: `admin` / パスワード: `admin` / ロール: `admin`

### API エンドポイント一覧

| ルート | メソッド | 説明 | 認証 |
|--------|----------|------|------|
| `/api/auth/login` | POST | ログイン | 不要 |
| `/api/auth/logout` | POST | ログアウト | セッション |
| `/api/auth/me` | GET | ログインユーザー情報 | セッション |
| `/api/users` | CRUD | ユーザー管理 | admin のみ |
| `/api/offices` | CRUD | 拠点管理 | admin のみ |
| `/api/clients` | CRUD | 端末管理 | RBAC |
| `/api/contents` | CRUD | コンテンツ管理 | セッション |
| `/api/schedules/global` | GET/PUT | 全社スケジュール | admin/hq |
| `/api/schedules/client/:id` | GET/PUT | 端末個別スケジュール | RBAC |
| `/api/player/schedule` | GET | マージ済みプレイリスト（time_rules・server_time 付き） | client_key |
| `/api/player/content/:id/file` | GET | PDF ダウンロード | client_key |
| `/api/player/heartbeat` | POST | ハートビート | client_key |
| `/api/player/screenshot` | POST | スクリーンショット受信（multipart/form-data） | client_key |
| `/api/player/proxy` | GET | コンテンツプロキシ | client_key |
| `/api/screenshots/:clientId` | GET | スクリーンショット配信（ダッシュボード用） | セッション |

### RBAC ロール

| ロール | 権限範囲 |
|--------|----------|
| `admin` | 全機能（ユーザー管理・拠点管理含む） |
| `hq` | 全社スケジュール・全端末の管理 |
| `branch` | 自拠点の端末・スケジュールのみ |

### DB テーブル

| テーブル | 説明 |
|----------|------|
| `offices` | 拠点（営業所） |
| `users` | 管理ユーザー（admin/hq/branch） |
| `clients` | クライアント端末（UUID client_key 付き、screenshot_path） |
| `contents` | 表示コンテンツ（PDF / Web URL） |
| `schedules` | スケジュール定義（global / client スコープ、default_duration） |
| `schedule_contents` | スケジュール ↔ コンテンツの関連（表示順・秒数） |
| `schedule_content_time_rules` | 時間帯別表示秒数ルール（特定時間帯の秒数変更） |

### 開発時の注意事項

- **外部キー CASCADE**: `contents` を削除すると `schedule_contents` → `schedule_content_time_rules` まで連鎖削除される
- **Player API 認証**: セッションではなくクエリパラメータ `?key={client_key}` で認証
- **スケジュール version**: 更新のたびに自動インクリメント。クライアントはこの値でキャッシュ判定する
- **セッション秘密鍵**: `config.js` の `sessionSecret` は本番環境で必ず変更すること
- **db:init 重複実行**: global スケジュールの重複チェック + ALTER TABLE マイグレーションを実装済み。複数回実行しても安全
- **時間帯別ルール（time_rules）**: サーバーは `time_rules` 配列と `server_time` をクライアントに渡す。**時間判定はクライアント側**で行う（キャッシュによるずれ防止のため）
- **スクリーンショット**: `uploads/screenshots/{client_id}.jpg` に常に上書き保存（最新1枚のみ）。最大 2MB。JPEG/PNG/WebP 対応
- **デフォルト秒数**: `schedules.default_duration` を使用。各コンテンツの `duration_seconds` が 0 の場合はデフォルト値にフォールバック、0 より大きい場合はその値を使用

### 管理画面の操作

- **ダッシュボード**: 各クライアントの画面スクリーンショットをサムネイル表示。クリックで拡大。60秒ごとに自動更新
- **スケジュール編集**: コンテンツの並び順は **ドラッグ＆ドロップ** で変更可能。カード型グリッドレイアウト
- **時間帯別ルール**: スケジュール編集画面でカードをクリック → 詳細モーダル内で時間帯別の表示秒数を設定可能
- **デフォルト秒数**: スケジュール編集画面の上部で設定。各コンテンツの秒数が 0（デフォルト）の場合に適用される
- **コンテンツ管理**: カード型グリッドレイアウト。Web コンテンツの URL はカードクリック → モーダルで編集可能
- **コンテンツ削除時の注意**: コンテンツを削除すると、スケジュールとの関連（`schedule_contents`）も CASCADE で自動削除される。スケジュール画面で再度追加・保存が必要
- **スケジュール保存**: コンテンツの追加・並べ替え後は必ず「保存」ボタンを押すこと（自動保存ではない）

### 設計ドキュメント
- `doc/signage-system-design.md` — システム設計書
- `doc/sinagecli-server-handoff.md` — 実装ガイド
