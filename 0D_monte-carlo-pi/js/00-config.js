const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');
const speedSelect = document.getElementById('speedSelect');
const resultEl = document.getElementById('result');

const TOTAL = 10000;
const SPAWN_RATE = 500;   // 1秒あたりの投入数
const FALL_TIME = 0.6;    // 落下時間[秒]

const HIST_BINS = 15;   // r の区間幅0.1で r=1 がちょうど境目になる（0〜1.5）
let showDist = false;
let colW = 0, colX = 0, panelTop = 0, panelH = 0;   // 分布グラフ欄（非表示時は幅0）
let W, H, sqX, sqY, sqS;  // 正方形（[-1,1]²）の左上と1辺
let balls, inside, landed, spawned, running, spawnAcc, lastTime;