/**
 * @file routes/player.js
 * @description Player API ルーター。
 * Electron クライアント（sinagecli）が呼び出す API エンドポイントを提供する。
 * 認証はセッションではなく client_key（UUID）をクエリパラメータで送信する方式。
 *
 * エンドポイント:
 *   GET  /api/player/schedule         - マージ済みスケジュール取得
 *   GET  /api/player/content/:id/file - PDF ダウンロード
 *   POST /api/player/heartbeat        - ハートビート（last_seen_at 更新）
 *   GET  /api/player/proxy            - コンテンツプロキシ
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const config = require('../config');

const router = express.Router();

/**
 * client_key でクライアント端末を認証するミドルウェア
 * クエリパラメータ ?key={client_key} から端末を検索し、req.client に格納する。
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function authenticateClient(req, res, next) {
  const clientKey = req.query.key;

  if (!clientKey) {
    return res.status(401).json({ error: 'client_key が必要です' });
  }

  const db = req.app.locals.db;
  const client = db.prepare('SELECT * FROM clients WHERE client_key = ? AND is_active = 1').get(clientKey);

  if (!client) {
    return res.status(401).json({ error: '無効な client_key です' });
  }

  // 認証済みクライアント情報をリクエストに格納
  req.client = client;
  next();
}

// すべてのエンドポイントに client_key 認証を適用
router.use(authenticateClient);

/**
 * GET /api/player/schedule?key={client_key}
 * 全社共通スケジュールと端末個別スケジュールをマージしたプレイリストを返す。
 *
 * マージ順序:
 *   1. global コンテンツ（display_order 順）
 *   2. client コンテンツ（display_order 順）
 *
 * レスポンス形式は Electron クライアントの fetchPlaylistFromServer() が期待する形式に厳密に準拠する。
 *
 * レスポンス (200):
 *   {
 *     version: 5,
 *     play_start_time: "07:00",
 *     play_end_time: "20:00",
 *     playlist: [
 *       { id, scope, content_id, name, type, file_url?, url?, pdf_page_duration?, duration_seconds, display_order, use_proxy, proxy_url }
 *     ]
 *   }
 */
router.get('/schedule', (req, res) => {
  try {
    const db = req.app.locals.db;
    const client = req.client;
    const clientKey = req.query.key;

    // 全社共通スケジュールを取得
    const globalSchedule = db.prepare(
      "SELECT * FROM schedules WHERE scope = 'global' AND is_active = 1"
    ).get();

    // 端末個別スケジュールを取得
    const clientSchedule = db.prepare(
      "SELECT * FROM schedules WHERE scope = 'client' AND client_id = ? AND is_active = 1"
    ).get(client.id);

    // バージョン番号の算出: 両スケジュールのバージョンの合計
    // クライアントはこの値でキャッシュの有効性を判定する
    const version = (globalSchedule ? globalSchedule.version : 0) +
                    (clientSchedule ? clientSchedule.version : 0);

    // 再生時間帯の決定: 個別スケジュールがあればそちらを優先、なければ全社を使用
    const activeSchedule = clientSchedule || globalSchedule;
    const playStartTime = activeSchedule ? activeSchedule.play_start_time : '07:00';
    const playEndTime = activeSchedule ? activeSchedule.play_end_time : '20:00';

    // プレイリストを構築
    const playlist = [];

    // 全社共通コンテンツを追加
    if (globalSchedule) {
      const globalContents = db.prepare(`
        SELECT sc.id, sc.content_id, sc.display_order, sc.duration_seconds,
               c.name, c.type, c.url, c.file_path, c.pdf_page_duration, c.use_proxy, c.proxy_url
        FROM schedule_contents sc
        JOIN contents c ON sc.content_id = c.id
        WHERE sc.schedule_id = ?
        ORDER BY sc.display_order
      `).all(globalSchedule.id);

      for (const item of globalContents) {
        const entry = {
          id: item.id,
          scope: 'global',
          content_id: item.content_id,
          name: item.name,
          type: item.type,
          duration_seconds: item.duration_seconds,
          display_order: item.display_order,
          use_proxy: item.use_proxy === 1,
          proxy_url: item.proxy_url
        };

        // PDF の場合は file_url を生成、Web の場合は url をそのまま設定
        if (item.type === 'pdf') {
          entry.file_url = `/api/player/content/${item.content_id}/file?key=${clientKey}`;
          entry.pdf_page_duration = item.pdf_page_duration || config.defaults.pdfPageDuration;
        } else {
          entry.url = item.url;
        }

        playlist.push(entry);
      }
    }

    // 端末個別コンテンツを追加
    if (clientSchedule) {
      const clientContents = db.prepare(`
        SELECT sc.id, sc.content_id, sc.display_order, sc.duration_seconds,
               c.name, c.type, c.url, c.file_path, c.pdf_page_duration, c.use_proxy, c.proxy_url
        FROM schedule_contents sc
        JOIN contents c ON sc.content_id = c.id
        WHERE sc.schedule_id = ?
        ORDER BY sc.display_order
      `).all(clientSchedule.id);

      for (const item of clientContents) {
        const entry = {
          id: item.id,
          scope: 'client',
          content_id: item.content_id,
          name: item.name,
          type: item.type,
          duration_seconds: item.duration_seconds,
          display_order: item.display_order,
          use_proxy: item.use_proxy === 1,
          proxy_url: item.proxy_url
        };

        if (item.type === 'pdf') {
          entry.file_url = `/api/player/content/${item.content_id}/file?key=${clientKey}`;
          entry.pdf_page_duration = item.pdf_page_duration || config.defaults.pdfPageDuration;
        } else {
          entry.url = item.url;
        }

        playlist.push(entry);
      }
    }

    res.json({
      version,
      play_start_time: playStartTime,
      play_end_time: playEndTime,
      playlist
    });
  } catch (err) {
    console.error('スケジュール取得エラー:', err);
    res.status(500).json({ error: 'サーバーエラー' });
  }
});

/**
 * GET /api/player/content/:id/file?key={client_key}
 * PDF ファイルをダウンロードする。
 *
 * レスポンス: PDF バイナリデータ (application/pdf)
 */
router.get('/content/:id/file', (req, res) => {
  try {
    const { id } = req.params;
    const db = req.app.locals.db;

    // コンテンツを取得
    const content = db.prepare('SELECT * FROM contents WHERE id = ?').get(id);
    if (!content) {
      return res.status(404).json({ error: 'コンテンツが見つかりません' });
    }

    // PDF タイプでない場合
    if (content.type !== 'pdf' || !content.file_path) {
      return res.status(400).json({ error: 'このコンテンツは PDF ではありません' });
    }

    // ファイルが存在するか確認
    const filePath = path.join(config.uploadDir, content.file_path);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'PDF ファイルが見つかりません' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.sendFile(filePath);
  } catch (err) {
    console.error('PDF ダウンロードエラー:', err);
    res.status(500).json({ error: 'サーバーエラー' });
  }
});

/**
 * POST /api/player/heartbeat?key={client_key}
 * クライアント端末のハートビートを受信し、last_seen_at を更新する。
 * ダッシュボードで端末の稼働状況を表示するために使用する。
 *
 * レスポンス (200):
 *   { "status": "ok" }
 */
router.post('/heartbeat', (req, res) => {
  try {
    const db = req.app.locals.db;
    const client = req.client;

    // last_seen_at を現在日時に更新
    db.prepare('UPDATE clients SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?').run(client.id);

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('ハートビートエラー:', err);
    res.status(500).json({ error: 'サーバーエラー' });
  }
});

/**
 * GET /api/player/proxy?url={target_url}&key={client_key}
 * サーバーサイドプロキシ。指定された URL のコンテンツを取得して返す。
 * クライアント端末が直接アクセスできない URL（社内ネットワーク等）のコンテンツを中継する。
 *
 * レスポンス: プロキシ先の HTML/JSON など
 */
router.get('/proxy', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({ error: 'url パラメータが必要です' });
    }

    // URL の形式を検証（SSRF 対策として基本的なバリデーション）
    let targetUrl;
    try {
      targetUrl = new URL(url);
    } catch {
      return res.status(400).json({ error: '無効な URL 形式です' });
    }

    // HTTP/HTTPS のみ許可（SSRF 対策）
    if (!['http:', 'https:'].includes(targetUrl.protocol)) {
      return res.status(400).json({ error: 'HTTP/HTTPS のみ許可されています' });
    }

    // Node.js の fetch API でコンテンツを取得
    const response = await fetch(url);
    const contentType = response.headers.get('content-type') || 'text/html';
    const body = await response.text();

    res.setHeader('Content-Type', contentType);
    res.send(body);
  } catch (err) {
    console.error('プロキシエラー:', err);
    res.status(502).json({ error: 'プロキシ先への接続に失敗しました' });
  }
});

module.exports = router;
