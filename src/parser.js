// eval を使わない数式パーサー。log は自然対数(数学IIIの書き方)
const inv = f => x => 1/f(x);
const FN = {
  sin:Math.sin, cos:Math.cos, tan:Math.tan, sec:inv(Math.cos), csc:inv(Math.sin), cosec:inv(Math.sin), cot:x=>Math.cos(x)/Math.sin(x),
  asin:Math.asin, acos:Math.acos, atan:Math.atan, arcsin:Math.asin, arccos:Math.acos, arctan:Math.atan,
  sinh:Math.sinh, cosh:Math.cosh, tanh:Math.tanh,
  ln:Math.log, log:Math.log, log10:Math.log10, log2:Math.log2, exp:Math.exp,
  sqrt:Math.sqrt, cbrt:Math.cbrt, abs:Math.abs,
};
const INVERSE = { sin:'asin', cos:'acos', tan:'atan' };
const names = Object.keys(FN).filter(n=>n!=='log10'&&n!=='log2').sort((a,b)=>b.length-a.length).join('|');
const TOKEN = new RegExp(`\\d+(?:\\.\\d*)?|\\.\\d+|log(?:10|2)(?=\\s*\\()|log_|${names}|pi|x|e|\\S`, 'g');
const node = (f, s) => ({ f, s });
const wrap = n => /^[\w.π√]+$|^\(.*\)$|^\|.*\|$/.test(n.s) ? n.s : `(${n.s})`;

// 全体が1組のかっこで囲まれているか
const enclosed = t => { let d=0; for (let i=0;i<t.length;i++) { if (t[i]==='(') d++; else if (t[i]===')') d--; if (!d) return i===t.length-1 && t[0]==='('; } return false; };
export function parse(src) {
  const pre = src.replace(/²/g,'^2').replace(/³/g,'^3').normalize('NFKC').toLowerCase()
    .replace(/π/g,'pi').replace(/∛/g,'cbrt').replace(/√/g,'sqrt').replace(/[−ー―–]/g,'-')
    .replace(/[×·・⋅]/g,'*').replace(/÷/g,'/').replace(/[\[{]/g,'(').replace(/[\]}]/g,')').replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=/,'');
  const tk = pre.match(TOKEN) || [];
  if (!tk.length) throw Error('式が空です');
  let i = 0, bars = 0;
  const starts = t => t!==undefined && (/^(\d|\.\d|x$|e$|pi$|\()/.test(t) || t==='log_' || Object.hasOwn(FN,t) || (t==='|' && !bars));
  const bin = (a, op, b) => node(
    op==='+' ? x=>a.f(x)+b.f(x) : op==='-' ? x=>a.f(x)-b.f(x) : op==='*' ? x=>a.f(x)*b.f(x) : x=>a.f(x)/b.f(x),
    op==='/' ? `${wrap(a)}/${wrap(b)}` : op==='*' ? `${a.s}·${b.s}` : `${a.s} ${op} ${b.s}`);
  const paren = n => /^[^ ]+$/.test(n.s) || enclosed(n.s) ? n : node(n.f, `(${n.s})`);
  const expr = () => { let a = term(); while (tk[i]==='+'||tk[i]==='-') { const op=tk[i++]; a = bin(a,op,term()); } return a; };
  const term = () => { let a = unary(); for(;;) {
    if (tk[i]==='*'||tk[i]==='/') { const op=tk[i++]; a = bin(paren(a),op,paren(unary())); }
    else if (starts(tk[i])) a = bin(paren(a),'*',paren(power()));
    else return a; } };
  const unary = () => { if (tk[i]==='-') { i++; const a=paren(unary()); return node(x=>-a.f(x), `-${a.s}`); } if (tk[i]==='+') { i++; return unary(); } return power(); };
  const pow = (b, p) => node(x => { const u=b.f(x), v=p.f(x);
    // 負の数の 1/3 乗などは実数の値を返す
    if (u<0 && !Number.isInteger(v)) { const q=Math.round(1/v); if (q%2 && Math.abs(1/q-v)<1e-12) return -Math.pow(-u,v); }
    return Math.pow(u,v); }, `${wrap(b)}^${wrap(p)}`);
  const power = () => { const b = atom(); if (tk[i]==='^') { i++; return pow(b, unary()); } return b; };
  const close = c => { if (tk[i]===c) i++; else if (i<tk.length) throw Error('かっこの対応がおかしいです'); }; // 末尾の閉じ忘れは補う
  // かっこなしの引数: sin 2x は sin(2x)
  const argument = () => {
    if (tk[i]==='(') { i++; const a=expr(); close(')'); return a; }
    if (tk[i]==='-') { i++; const a=argument(); return node(x=>-a.f(x), `-${a.s}`); }
    let a = power();
    while (tk[i]!==undefined && /^(x$|e$|pi$|\d|\.\d)/.test(tk[i])) a = bin(a,'*',power());
    return a;
  };
  const call = name => {
    let exp = null, base = null;
    if (name==='log_') { base = atom(); name = 'log'; }
    if (tk[i]==='^') { i++; exp = unary(); }           // sin^2 x
    if (exp && exp.s==='-1' && INVERSE[name]) { name = INVERSE[name]; exp = null; }
    const a = argument(), g = FN[name];
    const inner = a.s.replace(/·/g,'·');
    let n = base ? node(x=>Math.log(a.f(x))/Math.log(base.f(x)), `log_${base.s}(${inner})`)
                 : node(x=>g(a.f(x)), name==='abs' ? `|${inner}|` : name==='sqrt' ? `√(${inner})` : `${name}(${inner})`);
    return exp ? pow(node(n.f, `(${n.s})`), exp) : n;
  };
  const atom = () => {
    const t = tk[i++];
    if (t===undefined) throw Error('式が途中で終わっています');
    if (/^\.?\d/.test(t)) { const v=Number(t); return node(()=>v, t); }
    if (t==='x') return node(x=>x, 'x');
    if (t==='pi') return node(()=>Math.PI, 'π');
    if (t==='e') return node(()=>Math.E, 'e');
    if (t==='(') { const a=expr(); close(')'); return node(a.f, `(${a.s})`); }
    if (t==='|') { bars++; const a=expr(); bars--; close('|'); return node(x=>Math.abs(a.f(x)), `|${a.s}|`); }
    if (t==='log_' || Object.hasOwn(FN,t)) return call(t);
    throw Error(`「${t}」は使えません`);
  };
  const r = expr();
  if (i<tk.length) throw Error(`「${tk[i]}」の位置がおかしいです`);
  return r;
}
// 範囲と式を確認して、体積を数値積分(シンプソン法)で求める
export function make(src, src2, aSrc, bSrc, mode) {
  const g = parse(src), g2 = parse(src2.trim() || '0'), two = !/^\s*0?\s*$/.test(src2);
  const num = t => { const v = parse(t).f(NaN); if (!isFinite(v)) throw Error('範囲は数で入力してください(例: 0, 2, pi/2)'); return v; };
  const a = num(aSrc), b = num(bSrc);
  if (!(b>a)) throw Error('範囲は a より b を大きくしてください');
  if (Math.abs(a)>100 || Math.abs(b)>100) throw Error('範囲は -100 から 100 までです');
  if (mode==='shell' && a<0) throw Error('バウムクーヘン型は a を 0 以上にしてください');
  const safe = h => x => { let v=h.f(x); if (Number.isNaN(v)) v=h.f(x + (x<(a+b)/2?1:-1)*(b-a)*1e-9); return v; };
  const f = safe(g), low = safe(g2);
  // x における断面: 下端 lo, 上端 hi, 回転後の外半径 ro と内半径 ri
  const at = x => { const u=f(x), v=low(x), ro=Math.max(Math.abs(u),Math.abs(v));
    return { u, v, lo:Math.min(u,v), hi:Math.max(u,v), ro, ri: u*v>0 ? Math.min(Math.abs(u),Math.abs(v)) : 0 }; };
  const N=4000, h=(b-a)/N; let m=0, sum=0, neg=false, size=0;
  for (let i=0;i<=N;i++) {
    const x = i===N ? b : a+h*i, c = at(x);
    if (!isFinite(c.u) || !isFinite(c.v)) throw Error('この範囲に値が定まらない点があります');
    if (c.ro>1000) throw Error('値が大きすぎます。範囲を狭くしてください');
    if (c.lo < -1e-9) neg = true;
    m = Math.max(m,c.ro); size = Math.max(size,c.hi-c.lo);
    const w = i===0||i===N ? 1 : i%2 ? 4 : 2;
    sum += w*(mode==='shell' ? 2*Math.PI*x*(c.hi-c.lo) : Math.PI*(c.ro*c.ro-c.ri*c.ri));
  }
  if (size<1e-6) throw Error('囲まれる部分がありません');
  return { f, low, at, two, a, b, m, neg, V:sum*h/3, text:g.s, text2:g2.s, aText:aSrc.trim(), bText:bSrc.trim() };
}
