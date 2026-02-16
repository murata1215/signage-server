# signage-server

企業向けデジタルサイネージ配信管理サーバー。本社から複数拠点（10〜50台）のディスプレイを一元管理する。

## 主要機能

- **コンテンツ管理** — Web URL / PDF ファイルの登録・編集・削除（カード型グリッド UI）
- **スケジュール管理** — 全社共通 + 端末個別スケジュール。ドラッグ＆ドロップで並べ替え
- **時間帯別ルール** — 特定時間帯のみ表示秒数を変更（例: バス停情報を夕方1時間表示）
- **デフォルト秒数** — スケジュール単位のデフォルト表示秒数。個別指定がない場合に適用
- **ダッシュボード** — 端末稼働状況 + 画面スクリーンショットのサムネイル表示（60秒自動更新）
- **端末管理** — 端末の登録・UUID キー発行・稼働状況モニタリング
- **拠点管理** — 営業所ごとの端末グルーピング
- **ユーザー管理** — ロールベースアクセス制御（admin / hq / branch）
- **Player API** — Electron クライアント（sinagecli）向けの REST API
- **管理画面** — ビルド不要のバニラ HTML/CSS/JS

## 技術スタック

| カテゴリ | 技術 |
|----------|------|
| ランタイム | Node.js 20 LTS |
| フレームワーク | Express.js 4.x |
| データベース | SQLite3（better-sqlite3、WAL モード） |
| 認証 | express-session + bcrypt |
| ファイルアップロード | multer 1.4.4-lts.1（PDF + スクリーンショット） |
| 管理画面 | バニラ HTML/CSS/JS |

## セットアップ

### 前提条件

- Node.js 20 以上
- npm
- build-essential（bcrypt / better-sqlite3 のネイティブビルドに必要）

```bash
sudo apt install -y build-essential
```

### インストール

```bash
git clone https://github.com/murata1215/signage-server.git
cd signage-server
npm install
```

### データベース初期化

```bash
npm run db:init
```

初期管理者アカウントが作成されます:
- ユーザー名: `admin`
- パスワード: `admin`
- ロール: `admin`（全権限）

何度実行しても安全です（マイグレーション対応済み）。

### サーバー起動

```bash
# 開発モード（ファイル変更時に自動再起動）
npm run dev

# 本番モード
npm start
```

デフォルトで `http://localhost:3000` で起動します。

管理画面: `http://localhost:3000/admin/`

## 管理画面

| 画面 | パス | 説明 |
|------|------|------|
| ログイン | `/admin/login.html` | ユーザー認証 |
| ダッシュボード | `/admin/index.html` | 端末稼働状況 + スクリーンショットサムネイル |
| ユーザー管理 | `/admin/users.html` | 管理ユーザーの CRUD（admin のみ） |
| 拠点管理 | `/admin/offices.html` | 営業所の CRUD（admin のみ） |
| 端末管理 | `/admin/clients.html` | サイネージ端末の CRUD |
| コンテンツ管理 | `/admin/contents.html` | Web URL / PDF の登録・管理（カード型グリッド） |
| スケジュール | `/admin/schedule.html` | プレイリスト編集（ドラッグ＆ドロップ、時間帯別ルール対応） |

## API エンドポイント

### 管理 API（セッション認証）

| エンドポイント | メソッド | 説明 |
|----------------|----------|------|
| `/api/auth/login` | POST | ログイン |
| `/api/auth/logout` | POST | ログアウト |
| `/api/auth/me` | GET | ログインユーザー情報 |
| `/api/users` | GET, POST | ユーザー一覧・作成 |
| `/api/users/:id` | PUT, DELETE | ユーザー更新・削除 |
| `/api/offices` | GET, POST | 拠点一覧・作成 |
| `/api/offices/:id` | PUT, DELETE | 拠点更新・削除 |
| `/api/clients` | GET, POST | 端末一覧・作成 |
| `/api/clients/:id` | PUT, DELETE | 端末更新・削除 |
| `/api/contents` | GET, POST | コンテンツ一覧・作成 |
| `/api/contents/:id` | PUT, DELETE | コンテンツ更新・削除 |
| `/api/contents/:id/file` | GET | PDF ダウンロード |
| `/api/schedules/global` | GET, PUT | 全社スケジュール取得・更新 |
| `/api/schedules/client/:clientId` | GET, PUT | 端末個別スケジュール取得・更新 |
| `/api/screenshots/:clientId` | GET | スクリーンショット配信（ダッシュボード用） |

### Player API（client_key 認証）

Electron クライアント（sinagecli）が使用する API。クエリパラメータ `?key={client_key}` で認証する。

| エンドポイント | メソッド | 説明 |
|----------------|----------|------|
| `/api/player/schedule?key=...` | GET | マージ済みプレイリスト取得（time_rules・server_time 付き） |
| `/api/player/content/:id/file?key=...` | GET | PDF ファイルダウンロード |
| `/api/player/heartbeat?key=...` | POST | ハートビート送信 |
| `/api/player/screenshot?key=...` | POST | スクリーンショット送信（multipart、最大 2MB） |
| `/api/player/proxy?url=...&key=...` | GET | コンテンツプロキシ |

**プレイリストのマージ順序:**
1. 全社共通コンテンツ（display_order 順）
2. 端末個別コンテンツ（display_order 順）

## DB テーブル

| テーブル | 説明 |
|----------|------|
| `offices` | 拠点（営業所） |
| `users` | 管理ユーザー（admin/hq/branch） |
| `clients` | クライアント端末（client_key、screenshot_path） |
| `contents` | 表示コンテンツ（PDF / Web URL） |
| `schedules` | スケジュール定義（global / client、default_duration） |
| `schedule_contents` | スケジュール ↔ コンテンツの関連（表示順・秒数） |
| `schedule_content_time_rules` | 時間帯別表示秒数ルール |

## ディレクトリ構造

```
signage-server/
├── server.js              Express エントリーポイント
├── config.js              設定値
├── package.json
├── db/
│   ├── schema.sql         テーブル定義（7 テーブル）
│   ├── seed.sql           初期データ
│   ├── init.js            DB 初期化スクリプト（マイグレーション含む）
│   └── database.sqlite    SQLite DB ファイル
├── routes/
│   ├── auth.js            認証 API
│   ├── users.js           ユーザー管理 API
│   ├── offices.js         拠点管理 API
│   ├── clients.js         端末管理 API
│   ├── contents.js        コンテンツ管理 API
│   ├── schedules.js       スケジュール管理 API（時間帯別ルール含む）
│   └── player.js          Player API（スクリーンショット受信含む）
├── middleware/
│   ├── auth.js            セッション認証
│   └── rbac.js            ロールベースアクセス制御
├── public/admin/
│   ├── css/admin.css      管理画面スタイル
│   ├── js/api.js          共通 API クライアント
│   ├── js/auth.js         認証ヘルパー
│   └── *.html             各管理画面
├── uploads/               PDF ファイル保存先
│   └── screenshots/       クライアント画面スクリーンショット
├── scripts/
│   ├── setup.sh           自動セットアップスクリプト
│   └── signage-server.service  systemd ユニットファイル
└── doc/
    ├── signage-system-design.md       システム設計書
    └── sinagecli-server-handoff.md    実装ガイド
```

## 本番デプロイ

### 自動セットアップ

```bash
sudo bash scripts/setup.sh
```

以下を自動実行します:
- 依存パッケージのインストール
- `signage` ユーザーの作成
- npm install
- DB 初期化
- systemd サービスの登録・起動

### 手動デプロイ

```bash
# systemd サービスファイルをコピー
sudo cp scripts/signage-server.service /etc/systemd/system/

# サービスを有効化・起動
sudo systemctl daemon-reload
sudo systemctl enable signage-server
sudo systemctl start signage-server

# ステータス確認
sudo systemctl status signage-server
```

### 設定変更

`config.js` で以下を設定できます:
- `port` — リッスンポート（デフォルト: 3000、環境変数 `PORT` で上書き可）
- `sessionSecret` — セッション秘密鍵（本番では必ず変更すること）
- `uploadDir` — アップロードファイル保存先

## 関連プロジェクト

- **sinagecli** — Electron クライアント（PoC 完了・動作確認済み）

## 設計ドキュメント

- [システム設計書](doc/signage-system-design.md) — 全体アーキテクチャ、DB 設計、API 仕様
- [実装ガイド](doc/sinagecli-server-handoff.md) — サーバー・クライアント間の連携仕様
