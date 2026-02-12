/**
 * @file config.js
 * @description アプリケーション全体の設定値を管理するモジュール。
 * 環境変数から値を読み込み、デフォルト値を提供する。
 *
 * 環境変数:
 *   - PORT: サーバーのリッスンポート（デフォルト: 3000）
 *   - NODE_ENV: 実行環境（'production' で本番モード）
 *   - SESSION_SECRET: セッション暗号化キー（本番環境では必ず変更すること）
 */

const path = require('path');

module.exports = {
  /** サーバーポート番号 */
  port: process.env.PORT || 3000,

  /** SQLite データベースファイルのパス */
  dbPath: path.join(__dirname, 'db', 'database.sqlite'),

  /** PDF ファイルのアップロード先ディレクトリ */
  uploadDir: path.join(__dirname, 'uploads'),

  /** セッション関連の設定 */
  session: {
    /** セッション暗号化キー（本番では環境変数 SESSION_SECRET を設定すること） */
    secret: process.env.SESSION_SECRET || 'change-this-in-production',
    /** セッションの有効期限（ミリ秒）: 24時間 */
    maxAge: 86400000
  },

  /** クライアントポーリング関連の設定 */
  polling: {
    /** ポーリング間隔（秒） */
    intervalSeconds: 60
  },

  /** 各種デフォルト値 */
  defaults: {
    /** 再生開始時刻 */
    playStartTime: '07:00',
    /** 再生終了時刻 */
    playEndTime: '20:00',
    /** PDF 1ページあたりの表示秒数 */
    pdfPageDuration: 10,
    /** Web コンテンツの表示秒数 */
    webDuration: 30
  }
};
