const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('graphWrap');

const AXIS_MAX = 4;        // p, V の表示範囲（始めの点 = 1）
const GAMMA = 5 / 3;       // 単原子分子理想気体
const GRID = 0.5;          // 碁盤の目の間隔

const TYPES = {
  isochoric: { name: '定積変化', color: '#ff6b6b' },
  isobaric:  { name: '定圧変化', color: '#4ecdc4' },
  isothermal:{ name: '等温変化', color: '#ffd93d' },
  adiabatic: { name: '断熱変化', color: '#a29bfe' },
  line:      { name: 'その他の直線', color: '#74b9ff' }
};

// 状態：現在の点・履歴・操作モード
const state = {
  cur: { p: 1, V: 1 },
  history: [],             // { from, to, type, slope }
  mode: 'idle',            // idle / menu / choose
  type: null,
  slope: 1,
  sel: null,               // 選択中の点 { p, V }
  dragging: false
};
let showCalc = false;   // 内部エネルギー・仕事の計算表示
let S = 400, plot = { x0: 0, y0: 0, size: 0 };   // 描画サイズと作図領域