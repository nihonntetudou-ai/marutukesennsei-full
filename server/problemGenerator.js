// 丸つけ先生 — テンプレートベース問題自動生成エンジン
// 各教科・学年・難易度ごとにテンプレートからランダムに組み合わせて最大1000問以上を生成

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[rand(0, arr.length - 1)];
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }

// ========== 算数・数学 テンプレート ==========

const MATH_TEMPLATES = {
  小4: {
    基礎: [
      () => {
        const a = rand(100, 999); const b = rand(10, 99);
        return { unit: 'たし算・ひき算の筆算', question: `次の計算をしなさい。\n(1) ${a} + ${b} = \n(2) ${a} - ${b} =`, answer: `(1) ${a + b}　(2) ${a - b}`, hint: '位をそろえてていねいに計算しよう。', estimatedMinutes: 4 };
      },
      () => {
        const a = rand(100, 500); const b = rand(2, 9);
        return { unit: 'かけ算の筆算', question: `${a} × ${b} を計算しなさい。`, answer: `${a * b}`, hint: '一の位からじゅんに計算し、くり上がりに注意。', estimatedMinutes: 4 };
      },
      () => {
        const b = rand(12, 25); const q = rand(10, 30); const a = b * q + rand(0, b - 1); const r = a % b;
        return { unit: 'わり算の筆算', question: `${a} ÷ ${b} の商とあまりを求めなさい。`, answer: `商 ${Math.floor(a / b)}、あまり ${r}`, hint: 'たてる→かける→ひく→おろす のじゅんでやろう。', estimatedMinutes: 5 };
      },
      () => {
        const a = rand(1, 9); const b = rand(1, 99);
        const c = rand(1, 9); const d = rand(1, 99);
        return { unit: '小数のたし算・ひき算', question: `${a}.${String(b).padStart(2, '0')} + ${c}.${String(d).padStart(2, '0')} を計算しなさい。`, answer: `${(a + a * 0 + parseFloat(`${a}.${String(b).padStart(2, '0')}`) + parseFloat(`${c}.${String(d).padStart(2, '0')}`)).toFixed(2)}`.replace(/^(\d+\.\d*?)0+$/, '$1').replace(/\.$/, ''), hint: '小数点の位置をたてにそろえよう。', estimatedMinutes: 4 };
      },
      () => {
        const side = rand(3, 15);
        return { unit: '正方形の面積', question: `1辺が ${side}cm の正方形の面積を求めなさい。`, answer: `${side * side} cm²`, hint: '正方形の面積＝1辺×1辺', estimatedMinutes: 3 };
      },
      () => {
        const w = rand(3, 15); const h = rand(3, 15);
        return { unit: '長方形の面積', question: `たて${h}cm、よこ${w}cmの長方形の面積と周りの長さを求めなさい。`, answer: `面積：${w * h} cm²、周りの長さ：${(w + h) * 2} cm`, hint: '面積＝たて×よこ、周り＝(たて+よこ)×2', estimatedMinutes: 5 };
      },
      () => {
        const angle = pick([30, 45, 60, 90, 120, 135, 150]);
        return { unit: '角度', question: `${angle}°の角は、直角（90°）より大きいですか、小さいですか。また、このような角を何角といいますか。`, answer: `${angle < 90 ? '小さい。鋭角という。' : angle === 90 ? 'ちょうど直角。' : '大きい。鈍角という。'}`, hint: '90°より小さい角＝鋭角、90°＝直角、90°より大きい角＝鈍角', estimatedMinutes: 3 };
      },
      () => {
        const a = rand(2, 9) * 100000; const b = rand(2, 9) * 10000;
        return { unit: '大きな数', question: `${a.toLocaleString()} + ${b.toLocaleString()} を計算し、答えを漢数字でも書きなさい。`, answer: `${(a + b).toLocaleString()}`, hint: '万の位に注意して計算しよう。', estimatedMinutes: 4 };
      },
    ],
    応用: [
      () => {
        const w = rand(5, 12); const h = rand(5, 12);
        const sw = rand(2, w - 2); const sh = rand(2, h - 2);
        return { unit: '面積のくふう（L字型）', question: `たて${h}cm、よこ${w}cmの長方形から、たて${sh}cm、よこ${sw}cmの長方形を切り取った残りの面積は何cm²ですか。`, answer: `${w * h - sw * sh} cm²（式：${w}×${h} − ${sw}×${sh} = ${w * h} − ${sw * sh} = ${w * h - sw * sh}）`, hint: '大きな長方形の面積から、切り取った面積をひこう。', estimatedMinutes: 7 };
      },
      () => {
        const total = rand(50, 200); const parts = rand(3, 8);
        const each = Math.floor(total / parts); const rem = total % parts;
        return { unit: 'わり算の文章題', question: `${total}このあめを${parts}人で同じ数ずつ分けると、1人何こもらえて、何こあまりますか。`, answer: `1人 ${each}こ、あまり ${rem}こ`, hint: 'わり算をして、商とあまりを求めよう。', estimatedMinutes: 6 };
      },
      () => {
        const price = rand(3, 15) * 100; const count = rand(3, 8); const budget = price * count + rand(50, 200);
        return { unit: '見積もりの計算', question: `1こ${price}円のノートを${count}さつ買います。${budget}円で足りますか。式を書いて答えなさい。`, answer: `${price} × ${count} = ${price * count}円。${budget}円${budget >= price * count ? 'で足ります' : 'では足りません'}。`, hint: '合計金額をまず計算しよう。', estimatedMinutes: 5 };
      },
    ],
  },
  小5: {
    基礎: [
      () => {
        const a = rand(11, 99); const b = rand(11, 99);
        const ad = rand(1, 2); const bd = rand(1, 2);
        const av = a / Math.pow(10, ad); const bv = b / Math.pow(10, bd);
        return { unit: '小数のかけ算', question: `${av} × ${bv} を計算しなさい。`, answer: `${(av * bv).toFixed(ad + bd).replace(/\.?0+$/, '')}`, hint: '整数として計算してから小数点を移動させよう。', estimatedMinutes: 5 };
      },
      () => {
        const q = rand(2, 15); const divisor = rand(2, 9) / 10;
        const dividend = parseFloat((q * divisor).toFixed(1));
        return { unit: '小数のわり算', question: `${dividend} ÷ ${divisor} を計算しなさい。`, answer: `${q}`, hint: 'わる数とわられる数を同じだけ10倍しよう。', estimatedMinutes: 5 };
      },
      () => {
        const d = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
        const n1 = rand(1, d - 1); const n2 = rand(1, d - 1);
        const sum = n1 + n2;
        const g = gcd(sum, d);
        return { unit: '分数のたし算（同分母）', question: `${n1}/${d} + ${n2}/${d} を計算しなさい（約分できるときは約分しなさい）。`, answer: sum >= d ? `${Math.floor(sum / d)}と${(sum % d) / g}/${d / g}` : `${sum / g}/${d / g}`, hint: '分母はそのまま、分子だけたそう。', estimatedMinutes: 4 };
      },
      () => {
        const base = rand(100, 500); const pct = pick([10, 20, 25, 30, 40, 50, 60, 75, 80]);
        return { unit: '割合（百分率）', question: `${base}円の ${pct}% はいくらですか。`, answer: `${base * pct / 100}円`, hint: `${pct}% = ${pct}/100 = ${pct / 100} をかけよう。`, estimatedMinutes: 5 };
      },
      () => {
        const base = rand(5, 20); const height = rand(3, 15);
        return { unit: '三角形の面積', question: `底辺${base}cm、高さ${height}cmの三角形の面積を求めなさい。`, answer: `${base * height / 2} cm²（式：${base}×${height}÷2）`, hint: '三角形の面積＝底辺×高さ÷2', estimatedMinutes: 4 };
      },
      () => {
        const speed = rand(40, 100); const time = rand(2, 8);
        return { unit: '速さ・時間・道のり', question: `時速${speed}kmで${time}時間走ると、何km進みますか。`, answer: `${speed * time} km`, hint: '道のり＝速さ×時間', estimatedMinutes: 4 };
      },
      () => {
        const total = rand(20, 50); const red = rand(5, total - 5);
        return { unit: '割合（歩合）', question: `${total}このボールのうち${red}こが赤です。赤の割合は全体の何割何分ですか。`, answer: `${(red / total * 10).toFixed(1).replace('.', '割')}分`.replace('割0分', '割'), hint: '割合＝くらべる量÷もとにする量', estimatedMinutes: 6 };
      },
    ],
    応用: [
      () => {
        const price = rand(800, 3000); const pct = pick([10, 15, 20, 25, 30]);
        return { unit: '割引の計算', question: `定価${price.toLocaleString()}円の商品が${pct}%引きです。代金はいくらですか。`, answer: `${Math.round(price * (1 - pct / 100))}円（式：${price} × ${(100 - pct) / 100} = ${Math.round(price * (1 - pct / 100))}）`, hint: `${pct}%引き = 定価の${100 - pct}%（${(100 - pct) / 100}倍）`, estimatedMinutes: 7 };
      },
      () => {
        const dist = rand(100, 500); const speed = pick([60, 70, 80, 90, 100]);
        return { unit: '速さの文章題', question: `${dist}kmの道のりを時速${speed}kmで走ると、何時間何分かかりますか。`, answer: `${Math.floor(dist / speed)}時間${Math.round(dist % speed / speed * 60)}分`, hint: '時間＝道のり÷速さ。あまりを分に直そう。', estimatedMinutes: 7 };
      },
      () => {
        const upper = rand(3, 10); const lower = rand(upper + 2, upper + 10); const h = rand(3, 10);
        return { unit: '台形の面積', question: `上底${upper}cm、下底${lower}cm、高さ${h}cmの台形の面積を求めなさい。`, answer: `${(upper + lower) * h / 2} cm²（式：(${upper}+${lower})×${h}÷2）`, hint: '台形の面積＝(上底+下底)×高さ÷2', estimatedMinutes: 5 };
      },
    ],
  },
  小6: {
    基礎: [
      () => {
        const n1 = rand(1, 7); const d1 = rand(n1 + 1, 9);
        const n2 = rand(1, 7); const d2 = rand(n2 + 1, 9);
        const rn = n1 * n2; const rd = d1 * d2; const g = gcd(rn, rd);
        return { unit: '分数のかけ算', question: `${n1}/${d1} × ${n2}/${d2} を計算しなさい（約分しなさい）。`, answer: `${rn / g}/${rd / g}`, hint: '分子どうし・分母どうしをかけてから約分しよう。途中で約分すると楽だよ。', estimatedMinutes: 5 };
      },
      () => {
        const n1 = rand(1, 7); const d1 = rand(n1 + 1, 9);
        const n2 = rand(1, 7); const d2 = rand(n2 + 1, 9);
        const rn = n1 * d2; const rd = d1 * n2; const g = gcd(rn, rd);
        return { unit: '分数のわり算', question: `${n1}/${d1} ÷ ${n2}/${d2} を計算しなさい（約分しなさい）。`, answer: `${rn / g}/${rd / g}`, hint: 'わり算は「逆数をかける」に直そう。', estimatedMinutes: 5 };
      },
      () => {
        const r = rand(2, 10);
        return { unit: '円の面積', question: `半径${r}cmの円の面積を求めなさい（円周率は3.14）。`, answer: `${(r * r * 3.14).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} cm²（式：${r}×${r}×3.14）`, hint: '円の面積＝半径×半径×3.14', estimatedMinutes: 5 };
      },
      () => {
        const r = rand(2, 10);
        return { unit: '円周の長さ', question: `半径${r}cmの円の周りの長さを求めなさい（円周率は3.14）。`, answer: `${(2 * r * 3.14).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} cm（式：${r}×2×3.14）`, hint: '円周＝直径×3.14', estimatedMinutes: 4 };
      },
      () => {
        const x = rand(2, 20);
        return { unit: '比例', question: `y は x に比例し、x = 3 のとき y = ${3 * x} です。x = 7 のときの y を求めなさい。`, answer: `y = ${7 * x}（y = ${x}x より）`, hint: 'まず比例定数（y÷x）を求めよう。', estimatedMinutes: 6 };
      },
      () => {
        const speed1 = rand(60, 100); const time1 = rand(10, 30);
        const dist = speed1 * time1; const speed2 = rand(150, 300);
        return { unit: '速さの比較', question: `分速${speed1}mで${time1}分歩く道のりを、分速${speed2}mの自転車で行くと何分かかりますか。`, answer: `${(dist / speed2).toFixed(1).replace(/\.0$/, '')}分（道のり：${dist}m）`, hint: 'まず全体の道のりを求めてから、新しい速さで割ろう。', estimatedMinutes: 7 };
      },
    ],
    応用: [
      () => {
        const a = rand(2, 5); const b = rand(a + 1, a + 5);
        const total = (a + b) * rand(3, 8);
        return { unit: '比の文章題', question: `${a}:${b} の比で${total}このあめを分けると、それぞれ何こになりますか。`, answer: `${a * total / (a + b)}こ と ${b * total / (a + b)}こ`, hint: '全体を(a+b)等分して考えよう。', estimatedMinutes: 7 };
      },
      () => {
        const w = rand(3, 8); const d = rand(3, 8); const h = rand(3, 8);
        return { unit: '体積', question: `たて${h}cm、よこ${w}cm、奥行き${d}cmの直方体の体積を求めなさい。`, answer: `${w * d * h} cm³（式：${h}×${w}×${d}）`, hint: '体積＝たて×よこ×高さ', estimatedMinutes: 4 };
      },
      () => {
        const data = Array.from({ length: 5 }, () => rand(50, 100));
        const avg = data.reduce((s, v) => s + v, 0) / data.length;
        return { unit: '平均', question: `5回のテストの点数が ${data.join('、')} 点でした。平均点を求めなさい。`, answer: `${avg}点（合計 ${data.reduce((s, v) => s + v, 0)} ÷ 5）`, hint: '平均＝合計÷個数', estimatedMinutes: 5 };
      },
    ],
  },
  中1: {
    基礎: [
      () => {
        const a = rand(-20, -1); const b = rand(-20, 20);
        return { unit: '正負の数の計算', question: `(${a}) + (${b}) を計算しなさい。`, answer: `${a + b}`, hint: '同符号ならたして符号をつける。異符号なら引いて絶対値の大きい方の符号。', estimatedMinutes: 3 };
      },
      () => {
        const a = rand(-10, -1); const b = rand(-10, -1);
        return { unit: '正負の数のかけ算・わり算', question: `(${a}) × (${b}) を計算しなさい。`, answer: `${a * b}`, hint: '負×負＝正', estimatedMinutes: 3 };
      },
      () => {
        const a = rand(2, 8); const b = rand(1, 15); const c = rand(1, 10);
        const ans = b + c;
        return { unit: '一次方程式', question: `${a}x − ${b} = ${a * ans - b} を解きなさい。`, answer: `x = ${ans}`, hint: '両辺に同じ数をたしたりわったりして x だけにしよう。', estimatedMinutes: 5 };
      },
      () => {
        const a = rand(2, 6); const n = rand(2, 4);
        return { unit: '累乗', question: `${a < 0 ? `(${a})` : a}${n === 2 ? '²' : n === 3 ? '³' : `^${n}`} を計算しなさい。`, answer: `${Math.pow(a, n)}`, hint: `同じ数を${n}回かけよう。`, estimatedMinutes: 3 };
      },
      () => {
        const coeff = rand(2, 5); const cnst = rand(1, 10);
        return { unit: '文字式', question: `x = ${rand(2, 8)} のとき、${coeff}x + ${cnst} の値を求めなさい。`, answer: `${coeff * parseInt(String(0)) + cnst}`, hint: 'x に数を代入しよう。', estimatedMinutes: 4 };
      },
    ],
    応用: [
      () => {
        const a = rand(2, 5); const b = rand(1, 10);
        const c = rand(1, 5); const d = rand(1, 15);
        const x = (d + b) / (a - c) || 3;
        return { unit: '一次方程式の文章題', question: `ある数 x について、${a}x − ${b} = ${c}x + ${d} を解きなさい。`, answer: a !== c ? `x = ${(d + b) / (a - c)}` : '解なしまたは不定', hint: 'x の項を左辺、数の項を右辺に移項しよう。', estimatedMinutes: 7 };
      },
      () => {
        const k = rand(-6, -1) * rand(1, 6);
        const x1 = rand(1, 6);
        return { unit: '比例と反比例', question: `y は x に反比例し、x = ${x1} のとき y = ${k / x1} です。x = ${-k / (k / x1)} のときの y を求めなさい。`, answer: `比例定数 a = ${k}、y = ${k}/${-k / (k / x1)} = ${(k / (-k / (k / x1))).toFixed(1).replace('.0', '')}`, hint: '反比例: y = a/x、まず a = xy を求めよう。', estimatedMinutes: 7 };
      },
    ],
  },
  中2: {
    基礎: [
      () => {
        const a1 = rand(1, 5); const b1 = rand(1, 10); const a2 = rand(1, 5); const b2 = rand(1, 10);
        return { unit: '連立方程式', question: `次の連立方程式を解きなさい。\n${a1}x + y = ${b1}\n${a2}x − y = ${b2}`, answer: `x = ${(b1 + b2) / (a1 + a2)}, y = ${b1 - a1 * (b1 + b2) / (a1 + a2)}`, hint: '加減法：2つの式をたすと y が消えるよ。', estimatedMinutes: 7 };
      },
      () => {
        const a = rand(1, 5); const b = rand(-10, 10);
        return { unit: '一次関数', question: `一次関数 y = ${a}x ${b >= 0 ? '+' : '−'} ${Math.abs(b)} について、x = 3 のときの y の値と、y = 0 のときの x の値を求めなさい。`, answer: `x=3 のとき y=${a * 3 + b}、y=0 のとき x=${(-b / a).toFixed(2).replace(/\.?0+$/, '')}`, hint: 'それぞれ代入して計算しよう。', estimatedMinutes: 6 };
      },
      () => {
        const a = rand(2, 8); const b = rand(2, 8);
        return { unit: '平行四辺形の面積', question: `底辺${a}cm、高さ${b}cmの平行四辺形の面積を求めなさい。`, answer: `${a * b} cm²`, hint: '平行四辺形の面積＝底辺×高さ', estimatedMinutes: 3 };
      },
    ],
    応用: [
      () => {
        const x1 = rand(-3, 3); const y1 = rand(-5, 5);
        const x2 = x1 + rand(1, 4); const y2 = y1 + rand(-6, 6);
        const slope = (y2 - y1) / (x2 - x1);
        const intercept = y1 - slope * x1;
        return { unit: '一次関数の式を求める', question: `2点 (${x1}, ${y1}) と (${x2}, ${y2}) を通る一次関数の式を求めなさい。`, answer: `y = ${slope}x ${intercept >= 0 ? '+' : '−'} ${Math.abs(intercept)}`, hint: '傾き a = (y₂−y₁)/(x₂−x₁) を先に求めよう。', estimatedMinutes: 8 };
      },
    ],
  },
  中3: {
    基礎: [
      () => {
        const r1 = rand(-8, 8); const r2 = rand(-8, 8);
        const b = -(r1 + r2); const c = r1 * r2;
        return { unit: '二次方程式（因数分解）', question: `x² ${b >= 0 ? '+' : '−'} ${Math.abs(b)}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)} = 0 を解きなさい。`, answer: `x = ${-r1}, ${-r2}`, hint: 'かけて c、たして b になる2数を見つけよう。', estimatedMinutes: 6 };
      },
      () => {
        const a = 1; const p = rand(1, 5); const q = rand(p + 1, 8);
        return { unit: '二次関数の変化の割合', question: `y = x² について、x が ${p} から ${q} まで増加するときの変化の割合を求めなさい。`, answer: `${p + q}（公式: a(p+q) = 1×(${p}+${q})）`, hint: '変化の割合 = (yの増加量)/(xの増加量)、または a(p+q)', estimatedMinutes: 6 };
      },
      () => {
        const a = rand(3, 12); const b = rand(3, 12);
        const c2 = a * a + b * b;
        const c = Math.sqrt(c2);
        return { unit: '三平方の定理', question: `直角三角形の2辺が ${a}cm と ${b}cm のとき、斜辺の長さを求めなさい。`, answer: `√${c2}${Number.isInteger(c) ? ` = ${c}` : ''} cm`, hint: 'c² = a² + b²', estimatedMinutes: 6 };
      },
    ],
    応用: [
      () => {
        const a = rand(1, 3); const b = rand(-8, 8); const c = rand(-5, 5);
        const disc = b * b - 4 * a * c;
        return { unit: '二次方程式（解の公式）', question: `${a}x² ${b >= 0 ? '+' : '−'} ${Math.abs(b)}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)} = 0 を解の公式を使って解きなさい。`, answer: disc >= 0 ? `x = (${-b} ± √${disc}) / ${2 * a}` : '解なし（判別式 < 0）', hint: 'x = (−b ± √(b²−4ac)) / 2a', estimatedMinutes: 8 };
      },
    ],
  },
};

// ========== 国語テンプレート ==========

const KANJI_POOLS = {
  小4: [
    { reading: 'キョウリョク', kanji: '協力', hint: '力を合わせること' },
    { reading: 'カンケイ', kanji: '関係', hint: 'つながりのこと' },
    { reading: 'ケッカ', kanji: '結果', hint: '最後にどうなったか' },
    { reading: 'ヒツヨウ', kanji: '必要', hint: 'なくてはならないこと' },
    { reading: 'サンカ', kanji: '参加', hint: '仲間に加わること' },
    { reading: 'カンサツ', kanji: '観察', hint: 'よく見ること' },
    { reading: 'キセツ', kanji: '季節', hint: '春夏秋冬のこと' },
    { reading: 'レキシ', kanji: '歴史', hint: '昔のできごと' },
    { reading: 'ケンコウ', kanji: '健康', hint: '体が元気なこと' },
    { reading: 'シュウカン', kanji: '習慣', hint: '毎日のくせ' },
    { reading: 'セイカツ', kanji: '生活', hint: 'くらしのこと' },
    { reading: 'ジッケン', kanji: '実験', hint: 'ためしてみること' },
  ],
  小5: [
    { reading: 'セイセキ', kanji: '成績', hint: 'テストの結果' },
    { reading: 'イケン', kanji: '意見', hint: '考えや思い' },
    { reading: 'ケイケン', kanji: '経験', hint: 'やったことがあること' },
    { reading: 'ジョウケン', kanji: '条件', hint: '決まりごと' },
    { reading: 'コウゾウ', kanji: '構造', hint: 'しくみ' },
    { reading: 'セキニン', kanji: '責任', hint: '自分がやるべきこと' },
    { reading: 'ヒョウカ', kanji: '評価', hint: '良し悪しを決めること' },
    { reading: 'ドリョク', kanji: '努力', hint: 'がんばること' },
    { reading: 'ゲンイン', kanji: '原因', hint: 'もとになったこと' },
    { reading: 'エイキョウ', kanji: '影響', hint: 'はたらきかけること' },
    { reading: 'タイド', kanji: '態度', hint: 'ようす・ふるまい' },
    { reading: 'コウカ', kanji: '効果', hint: 'ききめ' },
  ],
  小6: [
    { reading: 'ソンチョウ', kanji: '尊重', hint: '大切にすること' },
    { reading: 'キョウキュウ', kanji: '供給', hint: 'ものを届けること' },
    { reading: 'ケンポウ', kanji: '憲法', hint: '国の最高のきまり' },
    { reading: 'シュケン', kanji: '主権', hint: '国を治める力' },
    { reading: 'コクサイ', kanji: '国際', hint: '世界の国どうし' },
    { reading: 'ヒハン', kanji: '批判', hint: '良くない点を指摘すること' },
    { reading: 'ソウゾウ', kanji: '創造', hint: '新しくつくりだすこと' },
    { reading: 'キンチョウ', kanji: '緊張', hint: 'ドキドキすること' },
    { reading: 'コンキョ', kanji: '根拠', hint: '理由のよりどころ' },
    { reading: 'シュチョウ', kanji: '主張', hint: '自分の考えを言うこと' },
  ],
};

const KOKUGO_TEMPLATES = {
  小4: [
    () => {
      const items = shuffle(KANJI_POOLS['小4']).slice(0, 3);
      return { unit: '漢字の読み書き', question: `次のカタカナを漢字で書きなさい。\n${items.map((it, i) => `(${i + 1}) ${it.reading}（${it.hint}）`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.kanji}`).join('　'), hint: 'ヘんやつくりに注目しよう。', estimatedMinutes: 5 };
    },
    () => {
      const subj = pick(['わたし', '犬', '先生', '風', '花']);
      const pred = pick(['走る', '咲く', '教える', 'ふく', '歌う']);
      return { unit: '主語と述語', question: `「${subj}が ${pred}。」の文について、主語と述語をそれぞれ答えなさい。`, answer: `主語：${subj}が　述語：${pred}`, hint: '「何が」が主語、「どうする」が述語だよ。', estimatedMinutes: 3 };
    },
  ],
  小5: [
    () => {
      const items = shuffle(KANJI_POOLS['小5']).slice(0, 3);
      return { unit: '漢字の読み書き', question: `次のカタカナを漢字で書きなさい。\n${items.map((it, i) => `(${i + 1}) ${it.reading}（${it.hint}）`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.kanji}`).join('　'), hint: '止め・はねに注意しよう。', estimatedMinutes: 5 };
    },
    () => {
      const conj = pick([
        { word: 'しかし', type: '逆接', desc: '前の内容と反対のことが続く' },
        { word: 'だから', type: '順接（原因→結果）', desc: '前のことが理由で後が起こる' },
        { word: 'つまり', type: '要約', desc: '前の内容をまとめている' },
        { word: 'また', type: '並列・追加', desc: '前に加えてもう一つ' },
        { word: 'ところが', type: '逆接（意外）', desc: '予想と違う結果が続く' },
      ]);
      return { unit: '接続語のはたらき', question: `「${conj.word}」はどんな使い方をする接続語ですか。選びなさい。\nア 順接（原因→結果）　イ 逆接　ウ 要約　エ 並列・追加`, answer: `${conj.type}（${conj.desc}）`, hint: '前後の文のつながりを考えよう。', estimatedMinutes: 5 };
    },
  ],
  小6: [
    () => {
      const items = shuffle(KANJI_POOLS['小6']).slice(0, 3);
      return { unit: '漢字の読み書き', question: `次のカタカナを漢字で書きなさい。\n${items.map((it, i) => `(${i + 1}) ${it.reading}（${it.hint}）`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.kanji}`).join('　'), hint: '入試で頻出の漢字だよ。ていねいに書こう。', estimatedMinutes: 5 };
    },
    () => {
      const pairs = shuffle([
        { word: '高低', type: '反対の意味' }, { word: '大小', type: '反対の意味' },
        { word: '登山', type: '下が上の目的語' }, { word: '読書', type: '下が上の目的語' },
        { word: '森林', type: '似た意味' }, { word: '河川', type: '似た意味' },
      ]).slice(0, 4);
      return { unit: '熟語の構成', question: `次の熟語の組み立て方（反対の意味・似た意味・上下関係など）を答えなさい。\n${pairs.map((p, i) => `(${i + 1}) ${p.word}`).join('　')}`, answer: pairs.map((p, i) => `(${i + 1}) ${p.type}`).join('　'), hint: '2つの漢字の関係を考えよう。', estimatedMinutes: 6 };
    },
  ],
  中1: [
    () => {
      const items = shuffle([
        { ancient: 'やうやう', modern: 'ようよう（だんだん）' },
        { ancient: 'をかし', modern: 'おかし（趣がある）' },
        { ancient: 'あはれ', modern: 'あわれ（しみじみとした情趣）' },
        { ancient: 'いとど', modern: 'いっそう' },
        { ancient: 'いみじ', modern: 'はなはだしい・すばらしい' },
      ]).slice(0, 3);
      return { unit: '古文の基礎', question: `次の古語の意味を現代語で答えなさい。\n${items.map((it, i) => `(${i + 1}) ${it.ancient}`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.modern}`).join('\n'), hint: '教科書の古文で出てきた言葉を思い出そう。', estimatedMinutes: 6 };
    },
  ],
  中2: [
    () => {
      const terms = shuffle([
        { term: '体言', desc: '名詞のこと。主語になれる自立語。' },
        { term: '用言', desc: '動詞・形容詞・形容動詞のこと。述語になれる自立語。' },
        { term: '連体修飾語', desc: '体言（名詞）をくわしくする言葉。' },
        { term: '連用修飾語', desc: '用言（動詞など）をくわしくする言葉。' },
      ]).slice(0, 2);
      return { unit: '文法用語', question: `次の文法用語の意味を説明しなさい。\n${terms.map((t, i) => `(${i + 1}) ${t.term}`).join('\n')}`, answer: terms.map((t, i) => `(${i + 1}) ${t.desc}`).join('\n'), hint: '品詞の分類を整理しよう。', estimatedMinutes: 6 };
    },
  ],
  中3: [
    () => {
      const topic = pick(['AIと人間の役割', '環境問題と私たちの暮らし', 'SNSのメリットとデメリット', '読書の大切さ', 'ボランティア活動の意義']);
      return { unit: '意見文・記述（秋田県入試型）', question: `「${topic}」について、あなたの意見を「結論＋理由」の形で40〜60字で書きなさい。`, answer: `（例に沿った結論＋理由の記述。内容は生徒ごとに異なる）`, hint: '最初に「わたしは〜と考える。なぜなら〜だからだ。」の型で書こう。', estimatedMinutes: 10 };
    },
  ],
};

// ========== 英語テンプレート ==========

const ENGLISH_TEMPLATES = {
  小4: [
    () => {
      const words = shuffle([
        { en: 'apple', jp: 'りんご' }, { en: 'book', jp: '本' }, { en: 'cat', jp: 'ねこ' },
        { en: 'dog', jp: '犬' }, { en: 'egg', jp: 'たまご' }, { en: 'fish', jp: '魚' },
        { en: 'green', jp: 'みどり' }, { en: 'hand', jp: '手' }, { en: 'ice', jp: 'こおり' },
        { en: 'juice', jp: 'ジュース' }, { en: 'milk', jp: '牛乳' }, { en: 'orange', jp: 'オレンジ' },
        { en: 'pen', jp: 'ペン' }, { en: 'red', jp: '赤' }, { en: 'sun', jp: '太陽' },
      ]).slice(0, 5);
      return { unit: '身近な英単語', question: `次の英語の意味を日本語で書きなさい。\n${words.map((w, i) => `(${i + 1}) ${w.en}`).join('\n')}`, answer: words.map((w, i) => `(${i + 1}) ${w.jp}`).join('　'), hint: '声に出して読んでみよう。', estimatedMinutes: 5 };
    },
    () => {
      const greetings = shuffle([
        { en: 'Good morning.', jp: 'おはようございます。' },
        { en: 'Good afternoon.', jp: 'こんにちは。' },
        { en: 'Good evening.', jp: 'こんばんは。' },
        { en: 'Thank you.', jp: 'ありがとう。' },
        { en: 'See you.', jp: 'さようなら。' },
        { en: 'How are you?', jp: '元気ですか？' },
      ]).slice(0, 4);
      return { unit: 'あいさつ表現', question: `次の英語を日本語にしなさい。\n${greetings.map((g, i) => `(${i + 1}) ${g.en}`).join('\n')}`, answer: greetings.map((g, i) => `(${i + 1}) ${g.jp}`).join('\n'), hint: '日常のあいさつを思い出そう。', estimatedMinutes: 5 };
    },
  ],
  小5: [
    () => {
      const items = shuffle([
        { q: 'I like soccer.', a: 'わたしはサッカーが好きです。' },
        { q: 'I can swim.', a: 'わたしは泳ぐことができます。' },
        { q: 'Do you like math?', a: 'あなたは算数が好きですか？' },
        { q: 'I want a new pen.', a: 'わたしは新しいペンがほしいです。' },
        { q: 'She is my friend.', a: '彼女はわたしの友だちです。' },
      ]).slice(0, 3);
      return { unit: '基本文の訳', question: `次の英語を日本語にしなさい。\n${items.map((it, i) => `(${i + 1}) ${it.q}`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.a}`).join('\n'), hint: '主語＋動詞のじゅんに訳そう。', estimatedMinutes: 6 };
    },
  ],
  小6: [
    () => {
      const items = shuffle([
        { q: 'What subject do you like?', a: 'あなたはどの教科が好きですか？' },
        { q: 'Where do you live?', a: 'あなたはどこに住んでいますか？' },
        { q: 'When is your birthday?', a: 'あなたの誕生日はいつですか？' },
        { q: 'I went to the park yesterday.', a: 'わたしは昨日公園に行きました。' },
      ]).slice(0, 3);
      return { unit: '疑問詞と過去形の基礎', question: `次の英語を日本語にしなさい。\n${items.map((it, i) => `(${i + 1}) ${it.q}`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.a}`).join('\n'), hint: 'What/Where/When の意味を確認しよう。', estimatedMinutes: 7 };
    },
  ],
  中1: [
    () => {
      const subj = pick(['Ken', 'She', 'My mother', 'He', 'Ms. Tanaka']);
      const verb = pick([
        { base: 'play', s: 'plays', jp: '〜をする' },
        { base: 'like', s: 'likes', jp: '〜が好きだ' },
        { base: 'study', s: 'studies', jp: '勉強する' },
        { base: 'watch', s: 'watches', jp: '見る' },
      ]);
      const obj = pick(['tennis', 'math', 'English', 'TV', 'soccer']);
      return { unit: '三人称単数現在', question: `次の日本語を英語にしなさい。\n「${subj}は毎日${obj === 'TV' ? 'テレビを見' : obj + 'を' + verb.jp.replace('〜を', '').replace('〜が', '')}ます。」`, answer: `${subj} ${verb.s} ${obj} every day.`, hint: '主語が三人称単数のとき、動詞にsをつけよう。', estimatedMinutes: 6 };
    },
  ],
  中2: [
    () => {
      const items = shuffle([
        { jp: '〜するために', en: 'to + 動詞の原形（副詞的用法）' },
        { jp: '〜すること', en: '動名詞（〜ing）または to + 動詞の原形（名詞的用法）' },
        { jp: 'AよりBのほうが〜', en: 'B is 形容詞-er than A. / B is more 〜 than A.' },
        { jp: '〜の中で一番〜', en: 'the 形容詞-est / the most 〜' },
      ]).slice(0, 2);
      return { unit: '不定詞・動名詞・比較', question: `次の日本語の表現は英語でどのように書きますか。文法のポイントを答えなさい。\n${items.map((it, i) => `(${i + 1}) ${it.jp}`).join('\n')}`, answer: items.map((it, i) => `(${i + 1}) ${it.en}`).join('\n'), hint: '中2の重要文法を整理しよう。', estimatedMinutes: 7 };
    },
  ],
  中3: [
    () => {
      const topic = pick([
        'students should read newspapers every day',
        'using the Internet is good for learning',
        'students should do volunteer work',
        'playing sports is important for students',
      ]);
      return { unit: '自由英作文（秋田県入試型）', question: `次のテーマについて、あなたの意見（I think / I don't think）とその理由を英語2〜3文（15〜25語程度）で書きなさい。\nTopic: "${topic}"`, answer: `(例) I think ${topic}. Because we can learn many important things. It is useful for our future.`, hint: '簡単な文法で正確に書くのがコツ！スペルミスに注意。', estimatedMinutes: 10 };
    },
  ],
};

// ========== 理科テンプレート ==========

const SCIENCE_TEMPLATES = {
  小4: [
    () => ({ unit: '空気と水', question: '閉じ込めた空気をおすと体積はどうなりますか。また水はどうですか。', answer: '空気：小さくなる（縮む）。水：ほとんど変わらない。', hint: '注射器で押した実験を思い出そう。', estimatedMinutes: 5 }),
    () => ({ unit: '電気のはたらき', question: '乾電池2本を直列つなぎにしたとき、並列つなぎのときと比べてモーターの回る速さはどうなりますか。', answer: '直列つなぎのほうが速く回る（電圧が2倍になるから）。', hint: '直列＝電圧UP、並列＝長持ち', estimatedMinutes: 5 }),
    () => ({ unit: '星と月', question: '夏の大三角をつくる3つの星の名前を答えなさい。', answer: 'ベガ（こと座）、アルタイル（わし座）、デネブ（はくちょう座）', hint: '織姫（ベガ）と彦星（アルタイル）は有名だね。', estimatedMinutes: 5 }),
    () => {
      const temp = rand(15, 35);
      return { unit: '天気と気温', question: `気温が${temp}°Cのとき、百葉箱の中の温度計はどこに置きますか。その理由も答えなさい。`, answer: '地面から約1.2〜1.5mの高さ。直射日光が当たらず、風通しのよい場所で正確に測れるから。', hint: '百葉箱は白くぬられていて、とびらは北向きだよ。', estimatedMinutes: 6 };
    },
  ],
  小5: [
    () => ({ unit: 'ふりこ', question: 'ふりこの1往復の時間は、「ふりこの長さ」「おもりの重さ」「ふれはば」のうち何を変えると変わりますか。', answer: 'ふりこの長さ（長くすると遅くなる）。おもりの重さやふれはばでは変わらない。', hint: '条件を1つだけ変えて比べたね。', estimatedMinutes: 5 }),
    () => ({ unit: '電磁石', question: '電磁石の磁力を強くする方法を2つ答えなさい。', answer: '①コイルの巻き数を増やす　②電流を大きくする', hint: '電流と巻き数がポイント。', estimatedMinutes: 5 }),
    () => ({ unit: '植物の発芽と成長', question: 'インゲンマメが発芽するために必要な3つの条件を答えなさい。', answer: '水、適当な温度、空気', hint: '光と肥料は発芽には必要ないよ。', estimatedMinutes: 5 }),
    () => ({ unit: 'もののとけ方', question: '食塩水から食塩を取り出すにはどうすればよいですか。2つの方法を答えなさい。', answer: '①水を蒸発させる　②冷やす（ミョウバンなど温度で溶ける量が大きく変わるもの向き）', hint: '食塩は冷やしてもあまり出てこないよ。', estimatedMinutes: 6 }),
  ],
  小6: [
    () => ({ unit: '水溶液の性質', question: 'リトマス紙の色の変化について、酸性・中性・アルカリ性でそれぞれ答えなさい。', answer: '酸性：青→赤。中性：変化なし。アルカリ性：赤→青。', hint: '「酸→青が赤になる」と覚えよう。', estimatedMinutes: 5 }),
    () => ({ unit: 'てこのはたらき', question: 'てこで、支点から力点までの距離を長くすると、少ない力で持ち上げられますか。', answer: 'はい。力点が支点から遠いほど、小さい力で重いものを持ち上げられる。', hint: 'てこの原理：支点からの距離×力＝一定', estimatedMinutes: 5 }),
    () => ({ unit: '月と太陽', question: '月が満月に見えるとき、太陽・地球・月はどのような位置関係ですか。', answer: '太陽—地球—月の順に一直線（地球から見て月の全面に太陽光が当たる）', hint: '月食が起きることもあるよ。', estimatedMinutes: 6 }),
    () => ({ unit: '人の体のつくり', question: '食べ物が消化・吸収される順番を「口→」から書きなさい。', answer: '口→食道→胃→小腸→大腸→肛門', hint: '栄養の吸収は主に小腸で行われるよ。', estimatedMinutes: 5 }),
  ],
  中1: [
    () => ({ unit: '光の性質', question: '光が空気中からガラスに入るとき、入射角と屈折角の大きさの関係を答えなさい。', answer: '入射角 > 屈折角（密度の大きい物質に入ると光は法線に近づく方向に曲がる）', hint: '空気→水やガラスのとき、屈折角は小さくなる。', estimatedMinutes: 6 }),
    () => {
      const density = pick([2.7, 7.9, 8.9, 11.3]);
      const vol = rand(10, 50);
      return { unit: '密度の計算', question: `体積${vol}cm³、質量${(density * vol).toFixed(1)}gの物体の密度を求めなさい。`, answer: `${density} g/cm³（式：${(density * vol).toFixed(1)} ÷ ${vol}）`, hint: '密度＝質量÷体積', estimatedMinutes: 5 };
    },
  ],
  中2: [
    () => {
      const r = rand(2, 10); const i = parseFloat((rand(5, 30) / 10).toFixed(1));
      return { unit: 'オームの法則', question: `${r}Ωの抵抗に${i}Aの電流が流れています。電圧は何Vですか。`, answer: `${(r * i).toFixed(1).replace('.0', '')} V（V = R × I = ${r} × ${i}）`, hint: 'V = R × I（オームの法則）', estimatedMinutes: 5 };
    },
    () => ({ unit: '化学変化と質量', question: '密閉した容器の中で化学変化を起こしたとき、反応の前後で全体の質量はどうなりますか。この法則を何といいますか。', answer: '質量は変わらない。質量保存の法則。', hint: '原子の種類と数は変化の前後で同じだよ。', estimatedMinutes: 5 }),
  ],
  中3: [
    () => ({ unit: '酸・アルカリとイオン', question: '塩酸と水酸化ナトリウム水溶液の中和反応を化学反応式で書きなさい。できる塩の名前も答えなさい。', answer: 'HCl + NaOH → NaCl + H₂O（塩化ナトリウム）', hint: 'H⁺ と OH⁻ が結びついて水になる。', estimatedMinutes: 7 }),
    () => {
      const v = rand(2, 8); const t = rand(3, 10);
      return { unit: '運動とエネルギー', question: `質量2kgの物体を${v}m/sの速さで動かしたときの運動エネルギーを求めなさい。`, answer: `${0.5 * 2 * v * v} J（式：1/2 × 2 × ${v}² = ${0.5 * 2 * v * v}）`, hint: '運動エネルギー = 1/2 × m × v²', estimatedMinutes: 6 };
    },
  ],
};

// ========== 社会テンプレート ==========

const SOCIAL_TEMPLATES = {
  小4: [
    () => {
      const pref = pick([
        { name: '秋田県', region: '東北地方', feature: '米の生産がさかん（あきたこまち）' },
        { name: '北海道', region: '北海道地方', feature: '面積が一番広い。酪農がさかん' },
        { name: '沖縄県', region: '九州地方', feature: '日本の最南端。サトウキビの生産' },
        { name: '東京都', region: '関東地方', feature: '日本の首都。人口が最も多い' },
      ]);
      return { unit: '都道府県', question: `${pref.name}がある地方の名前と、その特色を1つ書きなさい。`, answer: `${pref.region}。特色：${pref.feature}`, hint: '日本地図で位置を確認しよう。', estimatedMinutes: 5 };
    },
    () => ({ unit: '消防と警察', question: '火事のとき電話をかける番号と、交通事故のとき電話をかける番号をそれぞれ答えなさい。', answer: '火事：119番　交通事故：110番', hint: '1「いち」1「はや」9「く」＝119', estimatedMinutes: 3 }),
  ],
  小5: [
    () => ({ unit: '日本の国土', question: '日本は約何個の島からできていますか。また、4つの大きな島の名前を北から順に答えなさい。', answer: '約6,800余りの島。北海道、本州、四国、九州', hint: '一番大きいのは本州だよ。', estimatedMinutes: 5 }),
    () => {
      const industry = pick([
        { name: '稲作', region: '東北地方・北陸地方', reason: '広い平野と豊かな水に恵まれているから' },
        { name: '促成栽培', region: '高知県・宮崎県', reason: '冬でも温暖な気候を利用して、出荷時期を早めるため' },
        { name: '酪農', region: '北海道', reason: '広い牧草地と冷涼な気候が牛の飼育に適しているから' },
      ]);
      return { unit: '日本の農業', question: `「${industry.name}」がさかんな地域とその理由を答えなさい。`, answer: `${industry.region}。理由：${industry.reason}`, hint: '気候や地形との関係を考えよう。', estimatedMinutes: 7 };
    },
  ],
  小6: [
    () => ({ unit: '日本国憲法', question: '日本国憲法の三大原則をすべて答えなさい。', answer: '国民主権、基本的人権の尊重、平和主義', hint: '3つとも漢字で正確に書けるように。', estimatedMinutes: 5 }),
    () => {
      const era = pick([
        { name: '縄文時代', feature: '狩猟・採集の生活。縄文土器。たて穴住居。' },
        { name: '弥生時代', feature: '稲作が伝わる。弥生土器。むらからくにへ。' },
        { name: '奈良時代', feature: '都が平城京。大仏がつくられた。' },
        { name: '平安時代', feature: '都が平安京。貴族の文化（かな文字・源氏物語）。' },
        { name: '鎌倉時代', feature: '源頼朝が鎌倉幕府を開く。武士の世の中。' },
        { name: '室町時代', feature: '足利義満の金閣。応仁の乱で戦国時代へ。' },
      ]);
      return { unit: '日本の歴史', question: `${era.name}の特色を2つ答えなさい。`, answer: era.feature, hint: '教科書の年表を見直そう。', estimatedMinutes: 6 };
    },
  ],
  中1: [
    () => ({ unit: '世界の気候', question: '赤道付近の熱帯雨林気候の特徴を「気温」「降水量」の言葉を使って説明しなさい。', answer: '1年を通して気温が高く（年較差が小さい）、降水量も多い。', hint: '雨温図をイメージしよう。', estimatedMinutes: 6 }),
    () => {
      const country = pick([
        { name: 'アメリカ', capital: 'ワシントンD.C.', feature: '世界最大の経済大国' },
        { name: '中国', capital: '北京（ペキン）', feature: '世界最多の人口。急速な経済成長' },
        { name: 'ブラジル', capital: 'ブラジリア', feature: '南米最大の国。コーヒー・鉄鉱石' },
      ]);
      return { unit: '世界の国々', question: `${country.name}の首都と特色を1つ答えなさい。`, answer: `首都：${country.capital}。特色：${country.feature}`, hint: '大陸ごとに主な国を整理しよう。', estimatedMinutes: 5 };
    },
  ],
  中2: [
    () => ({ unit: '江戸時代', question: '江戸幕府の「参勤交代」の目的を、大名と幕府の関係に注目して説明しなさい。', answer: '大名に江戸と領地の往復を義務づけ、多額の費用を使わせることで経済力を弱め、反乱を防ぐため。', hint: '大名のお金を使わせる仕組みだね。', estimatedMinutes: 7 }),
    () => ({ unit: '日本の地形と気候', question: '日本海側の気候と太平洋側の気候の冬の特徴の違いを説明しなさい。', answer: '日本海側：北西の季節風の影響で雪（降水量）が多い。太平洋側：晴れの日が多く乾燥する。', hint: '季節風と山脈の関係を考えよう。', estimatedMinutes: 7 }),
  ],
  中3: [
    () => ({ unit: '公民（需要と供給）', question: '需要が増え、供給が減ったとき、価格はどう変化しますか。理由も答えなさい。', answer: '価格は上がる。欲しい人が増え、商品が減るため、高い値段でも買う人が出るから。', hint: '需要曲線と供給曲線のグラフを思い浮かべよう。', estimatedMinutes: 7 }),
    () => ({ unit: '三権分立', question: '立法権・行政権・司法権を持つ機関をそれぞれ答え、三権分立の目的を説明しなさい。', answer: '立法権：国会、行政権：内閣、司法権：裁判所。目的：権力の集中を防ぎ、国民の自由と権利を守るため。', hint: '三つに分けるのは「チェック＆バランス」のため。', estimatedMinutes: 7 }),
  ],
};

// ========== メインの生成関数 ==========

const TEMPLATE_MAP = {
  '算数・数学': MATH_TEMPLATES,
  国語: KOKUGO_TEMPLATES,
  英語: ENGLISH_TEMPLATES,
  理科: SCIENCE_TEMPLATES,
  社会: SOCIAL_TEMPLATES,
};

const ALL_GRADES = ['小4', '小5', '小6', '中1', '中2', '中3'];
const ALL_DIFFICULTIES = ['基礎', '標準', '応用'];

/**
 * テンプレートから指定された数の問題を生成する
 * @param {object} opts
 * @param {string} opts.grade 学年
 * @param {string} opts.difficulty 難易度
 * @param {string[]} opts.subjects 教科リスト
 * @param {number} opts.count 生成する問題の総数（最大1000）
 * @returns {Array} 問題配列
 */
function buildSubjectSchedule(subjects, count, subjectBalance = 'even') {
  const active = subjects && subjects.length > 0 ? subjects : ['国語', '算数・数学', '英語', '理科', '社会'];
  const weighted = [];
  for (const s of active) {
    weighted.push(s);
    if (subjectBalance === 'math_focus' && s === '算数・数学') weighted.push(s);
    if (subjectBalance === 'language_focus' && (s === '国語' || s === '英語')) weighted.push(s);
    if (subjectBalance === 'sci_soc_focus' && (s === '理科' || s === '社会')) weighted.push(s);
  }
  const schedule = [];
  for (let i = 0; i < count; i++) {
    schedule.push(weighted[i % weighted.length]);
  }
  return schedule;
}

function buildDynamicFallbackBySubject(subj, grade, difficulty, seq) {
  const isJunior = ['中1', '中2', '中3'].includes(grade);
  if (subj === '国語') {
    const pairs = [
      ['キョウツウ', '共通', 'どちらも同じ'],
      ['カダイ', '課題', '解決すべき問題'],
      ['セキニン', '責任', '引き受けた務め'],
      ['カンキョウ', '環境', 'まわりの自然'],
      ['シュウカン', '習慣', '毎日のくり返し'],
      ['ヒョウゲン', '表現', '言葉で伝える'],
      ['ケンキュウ', '研究', '深く調べる'],
      ['ショウライ', '将来', 'これからの未来'],
      ['キョウリョク', '協力', '力を合わせる'],
      ['ソンチョウ', '尊重', '大切にする'],
    ];
    const [kana, kanji, hint] = pairs[seq % pairs.length];
    return {
      unit: '漢字・語彙演習',
      akitaTag: '秋田県入試・漢字＆記述基礎',
      question: `次の文のカタカナを正しい漢字に直し、短文の中でどう使われるか確認しなさい。（問${seq + 1}）\n「${kana}を意識して行動する。」`,
      hint,
      answer: kanji,
      explanation: `「${kanji}」は秋田県入試の国語で頻出の漢字です。`,
      estimatedMinutes: 5,
    };
  }
  if (subj === '英語') {
    const names = ['Ken', 'Yuki', 'Hana', 'Sora', 'My brother', 'My sister'];
    const acts = [
      ['plays soccer', 'サッカーをする'],
      ['studies math', '数学を勉強する'],
      ['reads books', '本を読む'],
      ['plays the piano', 'ピアノをひく'],
      ['listens to music', '音楽を聴く'],
      ['walks to school', '学校へ歩いて行く'],
    ];
    const times = [
      ['every day', '毎日'],
      ['after school', '放課後に'],
      ['on Sundays', '日曜日に'],
      ['in the morning', '朝に'],
    ];
    const n = names[seq % names.length];
    const act = acts[Math.floor(seq / names.length) % acts.length];
    const tm = times[Math.floor(seq / (names.length * acts.length)) % times.length];
    return {
      unit: isJunior ? '英文法・英作文' : '小学基礎英語',
      akitaTag: '秋田県入試・英語表現',
      question: isJunior
        ? `次の日本文を英語にしなさい。\n「${n}は${tm[1]}${act[1].replace('する', 'します').replace('む', 'みます').replace('く', 'きます')}。」`
        : `次の英語を読んで日本語の意味を書きなさい。\n"${n} ${act[0]} ${tm[0]}."`,
      hint: '主語＋動詞＋時の表現の語順に注意しよう。',
      answer: isJunior ? `${n} ${act[0]} ${tm[0]}.` : `${n}は${tm[1]}${act[1]}。`,
      explanation: '主語が三人称単数のときは動詞の語尾に s / es をつけます。',
      estimatedMinutes: 6,
    };
  }
  if (subj === '理科') {
    if (isJunior) {
      const r = rand(2, 15);
      const iVal = (rand(3, 25) / 10).toFixed(1);
      const v = Number((r * Number(iVal)).toFixed(1));
      return {
        unit: '電流とオームの法則',
        akitaTag: '秋田県入試・理科計算',
        question: `${r}Ωの抵抗に ${iVal}A の電流を流したとき、かかる電圧は何Vですか。`,
        hint: '電圧(V) ＝ 抵抗(Ω) × 電流(A)',
        answer: `${v}V`,
        explanation: `${r} × ${iVal} = ${v}V。単位のVを忘れずに書こう。`,
        estimatedMinutes: 6,
      };
    }
    const topics = [
      ['水溶液の性質', '青色リトマス紙を赤色に変える水溶液の性質は何ですか。', '酸性', '「酸＝赤」と覚えよう。'],
      ['ふりこのきまり', 'ふりこが1往復する時間を長くするには、ふりこの長さをどう変えればよいですか。', '長くする。', '長さが長いほどゆっくり動くよ。'],
      ['植物の光合成', '植物の葉に日光が当たると作られる栄養分は何ですか。', 'デンプン', 'ヨウ素液が青紫色に変わるよ。'],
      ['てこのはたらき', 'てこが水平につり合うとき、右と左で等しくなるのは「うでの長さ×何」ですか。', 'おもりの重さ', '距離と重さのかけ算だよ。'],
    ];
    const t = topics[seq % topics.length];
    return {
      unit: t[0],
      akitaTag: '秋田県入試・実験観察基礎',
      question: `${t[1]}（演習${seq + 1}）`,
      hint: t[3],
      answer: t[2],
      explanation: '実験の条件と結果をセットで押さえましょう。',
      estimatedMinutes: 5,
    };
  }
  if (subj === '社会') {
    const qs = [
      ['秋田県・東北地理', '秋田県で米づくりがさかんな理由を「雪どけ水」と「平野」を使って1文で書きなさい。', '雪どけ水など豊かな水に恵まれ、広い平野があるから。', '自然環境と農業のつながりを考えよう。'],
      ['公民・日本国憲法', '日本国憲法の三大原則をすべて漢字で書きなさい。', '国民主権・基本的人権の尊重・平和主義', '漢字の書き間違いに注意。'],
      ['秋田県・自然遺産', '秋田県と青森県にまたがる世界自然遺産の名前を書きなさい。', '白神山地', 'ブナの原生林が広がる山地だよ。'],
      ['公民・三権分立', '日本の政治で、法律をつくる「国会」が担当する権力を何といいますか。', '立法権', '行政権・司法権と区別しよう。'],
      ['地理・日本の地形', '東北地方を南北に縦断する、日本最長の山脈の名前を書きなさい。', '奥羽山脈', '秋田県と岩手県の境にあるよ。'],
    ];
    const q = qs[seq % qs.length];
    return {
      unit: q[0],
      akitaTag: '秋田県入試・資料と記述',
      question: `${q[1]}（確認${seq + 1}）`,
      hint: q[3],
      answer: q[2],
      explanation: '用語と理由をセットで覚えておくと入試の記述問題で得点できます。',
      estimatedMinutes: 6,
    };
  }
  const a = rand(12, 88);
  const b = rand(3, 19);
  const c = rand(10, 60);
  return {
    unit: '四則混合計算',
    akitaTag: '秋田県入試・計算基盤',
    question: `次の計算をしなさい。\n${a} × ${b} − ${c}`,
    hint: 'かけ算を先に計算しよう。',
    answer: `${a * b - c}`,
    explanation: `${a} × ${b} = ${a * b}、そこから ${c} をひいて ${a * b - c} です。`,
    estimatedMinutes: 5,
  };
}

export function generateProblemsFromTemplates({
  grade,
  difficulty,
  subjects,
  count,
  subjectBalance = 'even',
  mathStyle = 'balanced',
}) {
  const clampedCount = Math.min(Math.max(count, 1), 1000);
  const problems = [];
  const usedKeys = new Set();
  const schedule = buildSubjectSchedule(subjects, clampedCount, subjectBalance);

  // 対象学年と隣接学年のテンプレート収集
  const gradeIdx = ALL_GRADES.indexOf(grade);
  const nearbyGrades = [grade];
  if (gradeIdx > 0) nearbyGrades.push(ALL_GRADES[gradeIdx - 1]);
  if (gradeIdx < ALL_GRADES.length - 1) nearbyGrades.push(ALL_GRADES[gradeIdx + 1]);

  // 難易度もフォールバック
  const nearbyDiffs = [difficulty];
  for (const d of ALL_DIFFICULTIES) {
    if (!nearbyDiffs.includes(d)) nearbyDiffs.push(d);
  }

  for (let slotIdx = 0; slotIdx < clampedCount; slotIdx++) {
    const subj = schedule[slotIdx];
    const templateBank = TEMPLATE_MAP[subj];

    const poolTemplates = [];
    if (templateBank) {
      for (const g of nearbyGrades) {
        const diffOrder =
          subj === '算数・数学' && mathStyle === 'word_focus'
            ? ['応用', '標準', '基礎']
            : subj === '算数・数学' && mathStyle === 'calc_focus'
            ? ['基礎', '標準', '応用']
            : nearbyDiffs;
        for (const d of diffOrder) {
          if (templateBank[g]?.[d]) {
            poolTemplates.push(...templateBank[g][d]);
          } else if (Array.isArray(templateBank[g])) {
            poolTemplates.push(...templateBank[g]);
          }
        }
      }
    }

    let pickedProb = null;
    for (let tries = 0; tries < 14 && poolTemplates.length > 0; tries++) {
      const tmpl = poolTemplates[rand(0, poolTemplates.length - 1)];
      const candidate = typeof tmpl === 'function' ? tmpl() : { ...tmpl };
      const key = `${subj}-${candidate.question}`;
      if (!usedKeys.has(key)) {
        usedKeys.add(key);
        pickedProb = candidate;
        break;
      }
    }

    if (!pickedProb) {
      // 重複回避時も必ず同じ教科（subj）のまま動的生成（算数へ偏らせない！）
      pickedProb = buildDynamicFallbackBySubject(subj, grade, difficulty, slotIdx);
      usedKeys.add(`${subj}-${pickedProb.question}`);
    }

    problems.push({
      id: `gen-${problems.length + 1}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      subject: subj,
      grade,
      difficulty,
      unit: pickedProb.unit,
      akitaTag: pickedProb.akitaTag || '秋田県入試基礎・応用',
      question: pickedProb.question,
      hint: pickedProb.hint || '',
      answer: pickedProb.answer,
      explanation: pickedProb.explanation || `秋田県高校入試に向けた${subj}の基礎力を養います。`,
      estimatedMinutes: pickedProb.estimatedMinutes || 6,
    });
  }

  return problems;
}
