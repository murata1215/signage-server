/**
 * @file public/admin/js/auth.js
 * @description 管理画面の認証処理。
 * ページ読み込み時にログイン状態をチェックし、未認証の場合はログイン画面にリダイレクトする。
 * ヘッダーのユーザー情報表示とログアウト処理も担当する。
 */

/**
 * 現在のログインユーザー情報を保持するグローバル変数
 * @type {Object|null}
 */
let currentUser = null;

/**
 * ログイン状態をチェックし、未認証の場合はログイン画面にリダイレクトする。
 * ログイン画面以外の全ページで呼び出す。
 *
 * @returns {Promise<Object>} ログインユーザー情報
 */
async function checkAuth() {
  try {
    const data = await api.get('/api/auth/me');
    currentUser = data.user;

    // ヘッダーにユーザー情報を表示
    const userInfoEl = document.querySelector('.user-info');
    if (userInfoEl) {
      userInfoEl.textContent = `${escapeHtml(currentUser.display_name)}（${currentUser.role}）`;
    }

    // ナビゲーションのロール別表示制御
    updateNavVisibility();

    return currentUser;
  } catch (err) {
    // 認証エラーの場合はログイン画面にリダイレクト
    window.location.href = '/admin/login.html';
    return null;
  }
}

/**
 * ロールに応じてナビゲーションメニューの表示/非表示を切り替える
 * admin: すべて表示
 * hq: ユーザー管理・拠点管理を非表示
 * branch: ユーザー管理・拠点管理を非表示
 */
function updateNavVisibility() {
  if (!currentUser) return;

  // admin 以外はユーザー管理と拠点管理のリンクを非表示
  if (currentUser.role !== 'admin') {
    document.querySelectorAll('.nav-admin-only').forEach(el => {
      el.style.display = 'none';
    });
  }
}

/**
 * ログアウト処理。セッションを破棄してログイン画面にリダイレクトする。
 */
async function logout() {
  try {
    await api.post('/api/auth/logout');
  } catch (err) {
    // ログアウトエラーは無視（セッション切れの場合もある）
  }
  window.location.href = '/admin/login.html';
}

/**
 * 現在のページに対応するナビゲーションリンクをアクティブにする
 */
function setActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav a').forEach(link => {
    // リンクの href とパスを比較してアクティブクラスを付与
    const href = link.getAttribute('href');
    if (path === href || (path === '/admin/' && href === '/admin/index.html')) {
      link.classList.add('active');
    }
  });
}
