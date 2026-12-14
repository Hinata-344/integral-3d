import { make } from './parser.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const RED = 0xF12B34, PALE = 0xF9A0A5, INK = 0x1F1A1B, PI = Math.PI;
let F = make('x(2-x)','0','2','shell');
const S = { mode:'shell', step:1, n:8, t:1, pick:0.6, playing:false };

const renderer = new THREE.WebGLRenderer({ canvas:$('c'), antialias:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a8c, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(4,8,6); scene.add(sun);
let group = new THREE.Group(); scene.add(group);

// 全体を画面に収める拡大率
function info() {
  const k = S.mode==='shell' ? 3/Math.max(Math.abs(F.a), Math.abs(F.b), F.m) : 5/Math.max(F.b-F.a, 2*F.m);
  return { F, m:F.m, k };
}
const mat = (color, opacity=1) => new THREE.MeshStandardMaterial({ color, transparent:opacity<1, opacity, side:THREE.DoubleSide, roughness:.55, depthWrite:opacity>=1 });
function line(pts, color) {
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color }));
}
function label(text, pos) {
  const c = document.createElement('canvas'); c.width=c.height=64;
  const g = c.getContext('2d'); g.fillStyle='#1F1A1B'; g.font='italic 44px serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,32,32);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(c), depthTest:false }));
  s.position.copy(pos); s.scale.set(.45,.45,1); return s;
}
// 断面の輪郭 (半径, 高さ) を回転。y軸まわり
function lathe(profile, angle, material) {
  return new THREE.Mesh(new THREE.LatheGeometry(profile, Math.max(2, Math.ceil(96*angle/(2*PI))), 0, angle), material);
}
// 中が詰まった筒(厚みあり)。unroll=0で筒、1で板
function shell(r, d, h, unroll, color) {
  const N=120, pos=[], idx=[];
  const k = (1-unroll)/r; // 曲率
  for (let i=0;i<=N;i++) {
    const s = 2*PI*r*(i/N-.5);
    const th = s*k;
    const cx = k>1e-6 ? Math.sin(th)/k : s;
    const cz = r - (k>1e-6 ? (1-Math.cos(th))/k : 0);
    const nx = Math.sin(th), nz = Math.cos(th);
    for (const [off,y] of [[-d/2,0],[d/2,0],[d/2,h],[-d/2,h]]) pos.push(cx+nx*off, y, cz+nz*off);
  }
  for (let i=0;i<N;i++) for (let j=0;j<4;j++) {
    const a=i*4+j, b=i*4+(j+1)%4; idx.push(a,b,a+4, b,b+4,a+4);
  }
  idx.push(0,2,1, 0,3,2); const e=N*4; idx.push(e,e+1,e+2, e,e+2,e+3);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color));
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), new THREE.LineBasicMaterial({ color:0x7a1218 })));
  return m;
}
const fmt = v => v.toFixed(3);
const esc = t => t.replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const integral = () => `<span class="int">∫<sup>${esc(F.bText)}</sup><sub>${esc(F.aText)}</sub></span>`;
const formula = () => S.mode==='shell' ? `V = 2π ${integral()} x |f(x)| dx` : `V = π ${integral()} {f(x)}² dx`;
const total = () => `${fmt(F.V)}(= ${fmt(F.V/PI)}π)`;
const row = (k,v) => `<dt>${k}</dt><dd>${v}</dd>`;

function build() {
  group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  scene.remove(group); group = new THREE.Group(); scene.add(group);
  const { m, k } = info(), shellMode = S.mode==='shell';
  const dx = (F.b-F.a)/S.n;
  // 軸
  const L = Math.max(3.6, Math.abs(F.a*k)+.4, Math.abs(F.b*k)+.4);
  group.add(line([new THREE.Vector3(-L,0,0), new THREE.Vector3(L,0,0)], 0x8d8486));
  if (!(S.step===3)) {
    group.add(line([new THREE.Vector3(0,shellMode&&!F.neg?0:-L,0), new THREE.Vector3(0,L,0)], 0x8d8486));
    group.add(label('x', new THREE.Vector3(L+.25,0,0)), label('y', new THREE.Vector3(0,L+.25,0)));
  }
  const curve = []; for (let i=0;i<=80;i++) { const x=F.a+(F.b-F.a)*i/80; curve.push(new THREE.Vector3(x*k, F.f(x)*k, 0)); }
  const region = () => {
    const pos=[], idx=[];
    curve.forEach((p,i)=>{ pos.push(p.x,0,0, p.x,p.y,0); if (i) { const j=2*i; idx.push(j-2,j-1,j, j,j-1,j+1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat(RED,.75));
  };
  let title='', body='';
  const V = F.V;

  if (S.step===1) {
    group.add(region(), line(curve, INK));
    const ang = Math.max(.001, S.t*2*PI);
    if (shellMode) {
      const pr = [new THREE.Vector2(F.a*k,0), ...curve.map(p=>new THREE.Vector2(p.x,p.y)), new THREE.Vector2(F.b*k,0)];
      const solid = lathe(pr, ang, mat(RED,.45)); solid.rotation.y = PI/2; // 開始面をxy平面に合わせる
      const end = region(); end.rotation.y = ang; group.add(solid, end);
    } else {
      const pr = [new THREE.Vector2(0,F.a*k), ...curve.map(p=>new THREE.Vector2(p.y,p.x)), new THREE.Vector2(0,F.b*k)];
      // Latheはy軸まわりなので、軸をx軸へ倒す。開始面はxy平面の+y側
      const solid = lathe(pr, ang, mat(RED,.45)); solid.rotation.y = -PI/2;
      const w = new THREE.Group(); w.rotation.z = -PI/2; w.add(solid);
      const end = region(); end.rotation.x = -ang; group.add(w, end);
    }
    title = `${shellMode?'y':'x'}軸のまわりに1回転`;
    body = row('式', `y = ${esc(F.text)}`) + row('範囲', `${esc(F.aText)} ≦ x ≦ ${esc(F.bText)}`) + row('回転角', `${Math.round(S.t*360)}°`);
  }

  if (S.step===2) {
    const shown = Math.min(S.n, Math.floor(S.t*S.n + 1e-6));
    let sum=0;
    for (let i=0;i<shown;i++) {
      const x = F.a+(i+.5)*dx, y = F.f(x), col = i%2 ? PALE : RED;
      if (shellMode) {
        sum += 2*PI*x*Math.abs(y)*dx;
        const m = shell(x*k, dx*k, Math.abs(y)*k, 0, col); if (y<0) m.position.y = y*k; group.add(m);
      } else {
        sum += PI*y*y*dx;
        const c = new THREE.Mesh(new THREE.CylinderGeometry(Math.abs(y*k), Math.abs(y*k), dx*k*.94, 64), mat(col));
        c.rotation.z = PI/2; c.position.x = x*k; group.add(c);
      }
    }
    group.add(line(curve.map(p=>p.clone().setZ(0)), INK));
    title = shellMode ? '薄い筒を内側から順に重ねる' : '薄い円板を左から順に並べる';
    body = row('枚数', `${shown} / ${S.n}`) + row('ここまでの合計', `<b>${fmt(sum)}</b>`) + row('本当の体積', total())
         + (shown===S.n ? row('ずれ', fmt(Math.abs(sum-V))) : '');
  }

  if (S.step===3) {
    const x = F.a + (F.b-F.a)*S.pick, y = F.f(x), d = (F.b-F.a)/24;
    if (shellMode) {
      const s = shell(x*k, d*k, Math.abs(y)*k, S.t, RED); if (y<0) s.position.y = y*k; group.add(s);
      title = '筒1枚を切り開くと、板になる';
      body = row('横(円周) 2πx', fmt(2*PI*x)) + row('高さ |f(x)|', fmt(Math.abs(y))) + row('厚み dx', fmt(d)) + row('板の体積 2πx f(x) dx', `<b>${fmt(2*PI*x*Math.abs(y)*d)}</b>`);
    } else {
      group.add(line(curve, INK), region());
      const c = new THREE.Mesh(new THREE.CylinderGeometry(Math.abs(y*k), Math.abs(y*k), d*k, 64), mat(RED));
      c.position.set(x*k, 0, 0);
      // 抜き出して正面に向ける
      c.position.z = S.t*(m*k+1.2);
      c.rotation.set(0, S.t*PI/2, PI/2, 'YXZ'); group.add(c);
      title = '円板を1枚だけ抜き出す';
      body = row('半径 |f(x)|', fmt(Math.abs(y))) + row('厚み dx', fmt(d)) + row('体積 π{f(x)}² dx', `<b>${fmt(PI*y*y*d)}</b>`);
    }
  }
  $('title').textContent = title; $('body').innerHTML = body;
  $('formula').innerHTML = `${formula()} ≈ <b>${total()}</b>`;
}

function view() {
  const { k } = info();
  const aspect = camera.aspect, fit = Math.max(1, 1.25/aspect);
  let target = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(.55,.55,1), dist = 11;
  if (S.mode==='disk') { target.set((F.a+F.b)*k/2, 0, 0); dir.set(-.45,.4,1); if (S.step===3) dist = 13.5; }
  if (S.step===3 && S.mode==='shell') {
    const x = F.a+(F.b-F.a)*S.pick, w = 2*PI*x*k;
    target.set(0, F.f(x)*k/2, x*k*(S.t)); dir.set(.35*(1-S.t), .5*(1-S.t)+.2, 1);
    dist = 10 + S.t*Math.max(0, w*.56/(Math.tan(PI/9)*aspect) - 10);
  }
  controls.target.copy(target);
  camera.position.copy(dir.normalize().multiplyScalar(dist*(S.step===3&&S.mode==='shell'?1:fit)).add(target));
  controls.update();
}

function resize() {
  const r = $('stage').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width/r.height; camera.updateProjectionMatrix(); view();
}
function press(sel, val) { document.querySelectorAll(sel).forEach(b=>b.setAttribute('aria-pressed', b.dataset.v==String(val))); }
function refresh(moveCamera) {
  press('#mode button', S.mode); press('#step button', S.step);
  $('nRow').hidden = S.step!==2; $('pickRow').hidden = S.step!==3;
  $('t').value = S.t; $('n').value = S.n; $('nv').textContent = S.n; $('play').textContent = S.playing?'停止':'再生';
  build(); if (moveCamera) view();
}
const play = () => { S.t = 0; S.playing = true; refresh(true); };
function apply(mode) {
  try {
    F = make($('fx').value, $('a').value, $('b').value, mode);
    S.mode = mode; $('err').textContent = ''; $('read').textContent = 'y = ' + F.text; play();
  } catch (e) { $('err').textContent = e.message; }
}
$('mode').onclick = e => { if (e.target.dataset.v) apply(e.target.dataset.v); };
$('step').onclick = e => { if (e.target.dataset.v) { S.step=+e.target.dataset.v; play(); } };
$('form').onsubmit = e => { e.preventDefault(); apply(S.mode); document.activeElement.blur(); };
let field = $('fx');
for (const id of ['fx','a','b']) $(id).onfocus = () => field = $(id);
$('keys').onpointerdown = e => e.preventDefault(); // 入力欄のカーソルを保つ
$('keys').onclick = e => {
  const k = e.target.dataset.k; if (k===undefined) return;
  let from = field.selectionStart, to = field.selectionEnd;
  if (k==='del') { if (from===to) from = Math.max(0,from-1); field.setRangeText('', from, to, 'end'); }
  else if (k==='clr') field.value = '';
  else field.setRangeText(k, from, to, 'end');
};
$('ex').onclick = e => { const d=e.target.dataset; if (d.f) { $('fx').value=d.f; $('a').value=d.a; $('b').value=d.b; apply(S.mode); } };
$('play').onclick = () => { if (S.playing) S.playing=false; else { if (S.t>=1) S.t=0; S.playing=true; } refresh(false); };
$('t').oninput = e => { S.playing=false; S.t=+e.target.value; refresh(S.step===3); };
$('n').oninput = e => { S.n=+e.target.value; S.t=1; S.playing=false; refresh(false); };
$('pick').oninput = e => { S.pick=+e.target.value; refresh(true); };
addEventListener('resize', resize);

let last = performance.now();
function loop(now) {
  const dt = Math.min(.05,(now-last)/1000); last = now;
  if (S.playing) {
    S.t = Math.min(1, S.t + dt/(S.step===2 ? 5 : 3.5));
    if (S.t>=1) S.playing = false;
    refresh(S.step===3);
  }
  controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop);
}
resize(); refresh(true); requestAnimationFrame(loop);
new ResizeObserver(resize).observe($('stage'));
window.__set = o => { Object.assign(S, o); refresh(true); renderer.render(scene,camera); };
