#!/bin/bash
# ============================================================
# signage-server 初期セットアップスクリプト
# ============================================================
# Ubuntu 24 環境でのセットアップを自動化する。
#
# 使用方法:
#   chmod +x scripts/setup.sh
#   sudo bash scripts/setup.sh
# ============================================================

set -e

echo "=== signage-server セットアップ開始 ==="

# 1. 必要なシステムパッケージのインストール
echo "--- システムパッケージのインストール ---"
apt update
apt install -y nodejs npm build-essential sqlite3

# 2. signage ユーザーの作成（存在しない場合）
if ! id "signage" &>/dev/null; then
  echo "--- signage ユーザーの作成 ---"
  useradd -r -s /bin/false -m -d /opt/signage-system signage
fi

# 3. アプリケーション配置
echo "--- アプリケーションの配置 ---"
INSTALL_DIR="/opt/signage-system"
mkdir -p "$INSTALL_DIR"
cp -r . "$INSTALL_DIR/"
chown -R signage:signage "$INSTALL_DIR"

# 4. 依存関係インストール
echo "--- npm install ---"
cd "$INSTALL_DIR"
sudo -u signage npm install --production

# 5. uploads ディレクトリ作成
echo "--- uploads ディレクトリ作成 ---"
mkdir -p "$INSTALL_DIR/uploads"
chown signage:signage "$INSTALL_DIR/uploads"

# 6. データベース初期化
echo "--- データベース初期化 ---"
sudo -u signage node db/init.js

# 7. systemd サービス登録
echo "--- systemd サービス登録 ---"
cp scripts/signage-server.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable signage-server

echo ""
echo "=== セットアップ完了 ==="
echo ""
echo "サービス起動:"
echo "  sudo systemctl start signage-server"
echo ""
echo "ステータス確認:"
echo "  sudo systemctl status signage-server"
echo ""
echo "ログ確認:"
echo "  sudo journalctl -u signage-server -f"
echo ""
echo "管理画面:"
echo "  http://localhost:3000/admin/"
echo ""
echo "初期アカウント:"
echo "  ユーザー名: admin"
echo "  パスワード: admin"
echo "  ※ 初回ログイン後にパスワードを変更してください"
