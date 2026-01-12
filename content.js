// 楽待物件情報コピー - Content Script
// DOM解析、データ抽出、クリップボードコピー

console.log('[RakumachiCopy] Content script loaded');

// メッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[RakumachiCopy] Message received:', request);

  if (request.action === "extractData") {
    // 非同期処理を実行
    (async () => {
      try {
        const data = extractPropertyData();
        await copyToClipboard(data);
        notifySuccess();
      } catch (error) {
        console.error('[RakumachiCopy] Error:', error);
        notifyError(error.message);
      }
    })();
  }

  return true; // 非同期レスポンスを許可
});

/**
 * 物件データ抽出関数
 * @returns {string} タブ区切りの物件データ
 */
function extractPropertyData() {
  console.log('[RakumachiCopy] Extracting property data...');

  // 物件名の取得
  // 複数のセレクタパターンを試行
  const propertyName = getTextContent([
    'h1.property-title',
    'h1[class*="title"]',
    'h1',
    '.property-name',
    '[class*="property"][class*="name"]'
  ], '');

  // 価格の取得
  const priceText = getTextContent([
    '.price-value',
    '[class*="price"]',
    'dt:contains("価格") + dd',
    'th:contains("価格") + td'
  ], '');
  const price = parseNumber(priceText);

  // 表面利回りの取得
  const yieldText = getTextContent([
    '.yield-rate',
    '[class*="yield"]',
    'dt:contains("利回り") + dd',
    'th:contains("利回り") + td'
  ], '');
  const yieldRate = parseYield(yieldText);

  // 所在地の取得
  const location = getTextContent([
    '.location-address',
    '[class*="address"]',
    '[class*="location"]',
    'dt:contains("所在地") + dd',
    'th:contains("所在地") + td'
  ], '');

  // 築年数の取得
  const ageText = getTextContent([
    '.building-age',
    '[class*="age"]',
    'dt:contains("築年") + dd',
    'th:contains("築年") + td'
  ], '');
  const age = parseAge(ageText);

  // 構造の取得
  const structure = getTextContent([
    '.building-structure',
    '[class*="structure"]',
    'dt:contains("構造") + dd',
    'th:contains("構造") + td'
  ], '');

  // 土地面積の取得
  const landAreaText = getTextContent([
    '.land-area',
    '[class*="land"][class*="area"]',
    'dt:contains("土地面積") + dd',
    'th:contains("土地面積") + td'
  ], '');
  const landArea = parseArea(landAreaText);

  // 建物面積の取得
  const buildingAreaText = getTextContent([
    '.building-area',
    '[class*="building"][class*="area"]',
    'dt:contains("建物面積") + dd',
    'th:contains("建物面積") + td'
  ], '');
  const buildingArea = parseArea(buildingAreaText);

  // 満室想定年収の取得
  const annualIncomeText = getTextContent([
    '.annual-income',
    '[class*="income"]',
    '[class*="revenue"]',
    'dt:contains("満室想定") + dd',
    'dt:contains("年収") + dd',
    'th:contains("満室想定") + td',
    'th:contains("年収") + td'
  ], '');
  const annualIncome = parseNumber(annualIncomeText);

  // 最寄り駅の取得
  const station = getTextContent([
    '.nearest-station',
    '[class*="station"]',
    '[class*="access"]',
    'dt:contains("最寄駅") + dd',
    'dt:contains("交通") + dd',
    'th:contains("最寄駅") + td',
    'th:contains("交通") + td'
  ], '');

  // 徒歩分数の取得
  const walkText = getTextContent([
    '.walk-minutes',
    '[class*="walk"]',
    'dt:contains("徒歩") + dd',
    'th:contains("徒歩") + td'
  ], '');
  const walkMinutes = parseWalkMinutes(walkText);

  // 現在のURL
  const url = window.location.href;

  // 取得日時
  const timestamp = formatDateTime(new Date());

  // 必須項目チェック
  if (!propertyName) {
    throw new Error("物件名を取得できませんでした");
  }
  if (!price) {
    throw new Error("価格を取得できませんでした");
  }
  if (!yieldRate) {
    throw new Error("表面利回りを取得できませんでした");
  }
  if (!location) {
    throw new Error("所在地を取得できませんでした");
  }

  // タブ区切り文字列生成
  const result = [
    propertyName,
    price,
    yieldRate,
    location,
    age,
    structure,
    landArea,
    buildingArea,
    annualIncome,
    station,
    walkMinutes,
    url,
    timestamp
  ].join('\t');

  console.log('[RakumachiCopy] Extracted data:', result);
  return result;
}

/**
 * 複数のセレクタを試してテキストを取得
 * @param {string[]} selectors - 試すセレクタの配列
 * @param {string} defaultValue - デフォルト値
 * @returns {string} 取得したテキスト
 */
function getTextContent(selectors, defaultValue = '') {
  for (const selector of selectors) {
    // :contains疑似セレクタは標準CSSでは使えないので、dtやthタグの場合は別処理
    if (selector.includes(':contains')) {
      const element = findElementByText(selector);
      if (element) {
        return element.textContent.trim();
      }
    } else {
      const element = document.querySelector(selector);
      if (element && element.textContent.trim()) {
        return element.textContent.trim();
      }
    }
  }
  return defaultValue;
}

/**
 * テキストを含む要素を検索（dt/thタグ用）
 * @param {string} selectorPattern - セレクタパターン
 * @returns {Element|null} 見つかった要素
 */
function findElementByText(selectorPattern) {
  // "dt:contains('価格') + dd" のようなパターンを解析
  const match = selectorPattern.match(/(\w+):contains\("([^"]+)"\)\s*\+\s*(\w+)/);
  if (!match) return null;

  const [, labelTag, labelText, valueTag] = match;
  const labels = document.querySelectorAll(labelTag);

  for (const label of labels) {
    if (label.textContent.includes(labelText)) {
      const next = label.nextElementSibling;
      if (next && next.tagName.toLowerCase() === valueTag) {
        return next;
      }
    }
  }
  return null;
}

/**
 * 数値パース（カンマ・単位除去）
 * @param {string} text - パース対象のテキスト
 * @returns {string} パースされた数値文字列
 */
function parseNumber(text) {
  if (!text) return '';
  // 数値部分を抽出（カンマ付き小数も対応、先頭は必ず数字）
  const match = text.match(/\d[\d,]*\.?\d*/);
  if (!match) return '';
  // カンマを除去
  let number = match[0].replace(/,/g, '');

  // 「円」単位の場合は万円に変換（要件: 単位は万円）
  if (text.includes('円') && !text.includes('万')) {
    number = (parseFloat(number) / 10000).toString();
  } else {
    // 「万円」「万」などの単位を除去
    number = number.replace(/[万円]/g, '');
  }

  return number;
}

/**
 * 利回りパース
 * @param {string} text - パース対象のテキスト
 * @returns {string} パースされた利回り
 */
function parseYield(text) {
  if (!text) return '';
  const match = text.match(/[\d.]+/);
  return match ? match[0] : '';
}

/**
 * 築年数パース
 * @param {string} text - パース対象のテキスト
 * @returns {string} パースされた築年数
 */
function parseAge(text) {
  if (!text) return '';
  if (text.includes('新築')) return '0';
  const match = text.match(/\d+/);
  return match ? match[0] : '';
}

/**
 * 面積パース
 * @param {string} text - パース対象のテキスト
 * @returns {string} パースされた面積
 */
function parseArea(text) {
  if (!text) return '';
  // 数値部分を抽出（小数対応、先頭は必ず数字）
  const match = text.match(/\d[\d,]*\.?\d*/);
  if (!match) return '';
  // カンマと単位（㎡、m2など）を除去
  return match[0].replace(/,/g, '');
}

/**
 * 徒歩分数パース
 * @param {string} text - パース対象のテキスト
 * @returns {string} パースされた徒歩分数
 */
function parseWalkMinutes(text) {
  if (!text) return '';
  const match = text.match(/\d+/);
  return match ? match[0] : '';
}

/**
 * 日時フォーマット
 * @param {Date} date - フォーマット対象の日時
 * @returns {string} フォーマットされた日時文字列
 */
function formatDateTime(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

/**
 * クリップボードコピー
 * @param {string} text - コピーするテキスト
 */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    console.log('[RakumachiCopy] Copied to clipboard successfully');
  } catch (err) {
    console.log('[RakumachiCopy] Falling back to execCommand');
    // フォールバック処理
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      console.log('[RakumachiCopy] Copied using execCommand');
    } catch (execErr) {
      console.error('[RakumachiCopy] Failed to copy:', execErr);
      throw new Error('クリップボードへのコピーに失敗しました');
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

/**
 * 成功通知
 */
function notifySuccess() {
  chrome.runtime.sendMessage({
    type: "notification",
    title: "成功",
    message: "物件情報をコピーしました"
  });
  chrome.runtime.sendMessage({
    type: "badge",
    text: "✓",
    color: "#4CAF50"
  });
}

/**
 * エラー通知
 * @param {string} message - エラーメッセージ
 */
function notifyError(message) {
  chrome.runtime.sendMessage({
    type: "notification",
    title: "エラー",
    message: message
  });
  chrome.runtime.sendMessage({
    type: "badge",
    text: "✗",
    color: "#F44336"
  });
}
