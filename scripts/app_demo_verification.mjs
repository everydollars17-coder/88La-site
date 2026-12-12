#!/usr/bin/env node
/**
 * 官網完整 Demo 的端到端一致性驗算。
 *
 * 這裡只驗證正式 Finance Demo 已算出的同一份結果，不另建診斷公式。
 * Finance 原始資料、引擎、App 畫面與 CSS 必須來自同一個 FINANCE_ROOT。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FINANCE = resolve(process.env.FINANCE_ROOT || join(ROOT, '..', '88la-finance'));
const html = readFileSync(join(ROOT, 'public', 'app-demo', 'index.html'), 'utf8');
const demoCss = readFileSync(join(ROOT, 'public', 'app-demo', 'app.css'), 'utf8');
const financeCss = readFileSync(join(FINANCE, 'src', 'style.css'), 'utf8');
const generator = readFileSync(join(ROOT, 'scripts', 'build_app_demo.mjs'), 'utf8');

// 2026-12-12 Barbara 核准小琳新情境：信用卡B 改下月薪水付、11/15 刷信用卡B 換新筆電 $12,000。
// 這個月其實已經赤字（支出 44,124 > 收入 42,000），帳面上還有剩，是因為 16,540 卡費延到下個月付。
const F = {
  income: 42000,
  cashExpense: 21330,
  cardDue: 9254,          // 本月卡費預留（信用卡A 本期，已扣可用餘額）
  cardDeferred: 16540,    // 信用卡B 本期，改由下月薪水支付
  savings: 4000,
  balance: 7416,
  fixedBudget: 16800,
  fixedActual: 20289,
  variableBudget: 9600,
  variableGrossActual: 23835,
  shoppingBudget: 2500,
  shoppingNormalActual: 13290, // 購物扣掉臨時性支出 1,450 與衝動消費 1,800
  savingTarget: 8000,
  groceryBudget: 2800,
  groceryActual: 2910,
  transitBudget: 1800,
  transitActual: 2000,
  insuranceBudget: 1200,
  insuranceActual: 4800,
  // 11 月預算：房租 13,000＋保險 1,200＋通訊 600＋運動 1,500＋娛樂 500＋外食 2,500＋食材 2,800
  // ＋交通 1,800＋購物 2,500＋頭期款 7,600＋緊急備用金 8,000＝42,000，等於收入，所以待分配 0。
  budgetItemsTotal: 13000 + 1200 + 600 + 1500 + 500 + 2500 + 2800 + 1800 + 2500 + 7600 + 8000,
};

// 下月計畫：小琳對食材、交通都回答「不減少次數」，先維持原預算再觀察
const P = {
  periodicReserveMonthly: 600,
  groceryNew: 2800,
  transitNew: 1800,
};

const checks = [
  ['canonical 可用餘額', F.income - F.cashExpense - F.cardDue - F.savings, F.balance],
  ['本月刷卡＝已扣＋延到下月', F.cardDue + F.cardDeferred, 25794],
  ['赤字（支出超過收入）', F.fixedActual + F.variableGrossActual - F.income, 2124],
  ['固定超支', F.fixedActual - F.fixedBudget, 3489],
  ['變動總額超支', F.variableGrossActual - F.variableBudget, 14235],
  ['4 類比預算多花（購物用日常金額）', (F.shoppingNormalActual - F.shoppingBudget) + (F.insuranceActual - F.insuranceBudget) + (F.groceryActual - F.groceryBudget) + (F.transitActual - F.transitBudget), 14700],
  ['儲蓄缺口', F.savingTarget - F.savings, 4000],
  ['食材下月維持原預算', F.groceryBudget, P.groceryNew],
  ['交通下月維持原預算', F.transitBudget, P.transitNew],
  ['本月待分配', F.income - F.budgetItemsTotal, 0],
  ['週期性扣除後固定基準剩餘', F.fixedBudget - (F.fixedActual - 3600), 111],
  ['半年繳保險每月預存', 3600 / 6, P.periodicReserveMonthly],
];

const mustAppear = [
  '<meta name="88la-finance-source"',
  '<!-- finance-source:',
  // 2026-12-12 對齊 App 現行月底文案（第 48 項本月結論、首頁卡費改下月薪水付）
  '這個月其實已經赤字，多花了 $2,124。',
  '帳面上還有剩，是因為卡費延到下個月才付。主要是「購物」「保險」「交通」等 4 類比預算多花了 $14,700。',
  '下個月薪水要先付這 $16,540 卡費，編預算時先把它留下來。',
  '本期卡費預留 $9,254，已計入本月可用餘額，還完後預計剩 $7,416。',
  '本期有 $16,540 卡費改由下月薪水支付，下個月預算會先扣這筆。',
  '固定支出超出預算 $3,489，變動支出超出預算 $14,235。',
  '儲蓄還差 $4,000',
  '之後每月預存 $600 給「保險」',
  '「飲食-食材」下個月先維持原預算 $2,800',
  '「交通」下個月先維持原預算 $1,800',
  '下月收入先保留上期卡費 $16,540',
  '預算已分配到 $0 ✓',
  '本月可用餘額',
  '可用餘額 <span id="d-card-compact-balance">$7,416</span>',
  '<small id="d-card-overview-status">已納入可用餘額計算</small>',
  'account-action-bar',
  'account-transaction-card',
];

const mustNotAppear = [
  '待補充答案',
  '尚未建立',
  '補充 6 個問題',
  '不是正式診斷',
  '完成後才會指定主要問題',
  '先完成關鍵判斷',
  '本月仍在進行中',
  '下月計畫會在本月結束後產生',
  '完整診斷會在本月結束後整理',
  '資料需要同步',
  '-$5,063',
  '還沒決定怎麼付',
  '下個月先把保險預算調到 $4,800',
  '保險</div><div class="diag-plan-values mono">$1,200 → $4,800',
  '日常變動支出 $9,885',
  '$2,800 → $2,900',
  '$1,800 → $2,000',
  '已逾期',
  '先重抓固定支出基準',
  String.fromCodePoint(0x2014),
  String.fromCodePoint(0x2013),
  '88La 財務導航',
];

let bad = 0;
console.log('項目'.padEnd(26), '計算'.padStart(9), '期望'.padStart(9), '  結果');
console.log('-'.repeat(62));
for (const [name, actual, expected] of checks) {
  const pass = actual === expected;
  if (!pass) bad += 1;
  console.log(name.padEnd(26), String(actual).padStart(9), String(expected).padStart(9), pass ? '  PASS' : '  FAIL');
}
console.log('-'.repeat(62));
for (const value of mustAppear) {
  if (!html.includes(value)) {
    console.log(`FAIL 頁面上找不到 ${value}`);
    bad += 1;
  }
}
// 2026-12-12：下月計畫行動的狀態標籤「尚未建立」是完成態的正常內容（引擎 statusLabel），比對未完成字樣前先拿掉
const htmlWithoutStatusBadge = html.replace(/<span class="badge"[^>]*>尚未建立<\/span>/g, '');
for (const value of mustNotAppear) {
  if (htmlWithoutStatusBadge.includes(value)) {
    console.log(`FAIL 頁面仍出現「${value}」`);
    bad += 1;
  }
}
if (demoCss !== financeCss) {
  console.log('FAIL public/app-demo/app.css 與 FINANCE_ROOT/src/style.css 不一致');
  bad += 1;
}
const generatorChecks = [
  ['產生器使用 FINANCE_ROOT', generator.includes('process.env.FINANCE_ROOT')],
  ['產生器自行啟動 Finance dev server', generator.includes("'run', 'dev'")],
  ['產生器寫入來源標記', generator.includes('88la-finance-source')],
  ['產生器拒絕過期答案', generator.includes('staleAnswerKeys') && generator.includes('missingAnswerKeys')],
  ['產生器不再接受 DEMO_SRC', !generator.includes('process.env.DEMO_SRC')],
];
for (const [name, pass] of generatorChecks) {
  if (!pass) {
    console.log(`FAIL ${name}`);
    bad += 1;
  }
}

console.log(bad === 0
  ? `全部通過，${checks.length} 項計算、${mustAppear.length} 個必要內容、${mustNotAppear.length} 個禁用內容與 ${generatorChecks.length} 項來源檢查`
  : `${bad} 項不符`);
process.exit(bad === 0 ? 0 : 1);
