// 楽待物件情報コピー - Background Script
// アイコンクリック処理、通知、バッジ管理

// アイコンクリックイベント
chrome.action.onClicked.addListener(async (tab) => {
  console.log('[RakumachiCopy] Extension icon clicked', tab.url);

  // 楽待の物件詳細ページかチェック
  if (tab.url && tab.url.includes('rakumachi.jp')) {
    try {
      // content.jsにメッセージ送信
      await chrome.tabs.sendMessage(tab.id, { action: "extractData" });
    } catch (error) {
      console.error('[RakumachiCopy] Error sending message:', error);
      showNotification("エラー", "情報の取得に失敗しました。ページを再読み込みしてから再度お試しください。");
      updateBadge("✗", "#F44336");
    }
  } else {
    // 対象外ページの場合は警告
    showNotification("エラー", "楽待の物件詳細ページで使用してください");
    updateBadge("✗", "#F44336");
  }
});

// content.jsからのメッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[RakumachiCopy] Message received:', request);

  if (request.type === "notification") {
    showNotification(request.title, request.message);
  } else if (request.type === "badge") {
    updateBadge(request.text, request.color);
  }

  return true; // 非同期レスポンスを許可
});

/**
 * 通知表示関数
 * @param {string} title - 通知タイトル
 * @param {string} message - 通知メッセージ
 */
function showNotification(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon48.png",
    title: title,
    message: message,
    priority: 2
  }, (notificationId) => {
    console.log('[RakumachiCopy] Notification created:', notificationId);

    // 3秒後に通知を自動的に閉じる
    setTimeout(() => {
      chrome.notifications.clear(notificationId);
    }, 3000);
  });
}

/**
 * バッジ更新関数
 * @param {string} text - バッジテキスト
 * @param {string} color - バッジ背景色
 */
function updateBadge(text, color) {
  chrome.action.setBadgeText({ text: text });
  chrome.action.setBadgeBackgroundColor({ color: color });

  console.log('[RakumachiCopy] Badge updated:', text, color);

  // 3秒後にバッジをクリア
  setTimeout(() => {
    chrome.action.setBadgeText({ text: "" });
  }, 3000);
}
