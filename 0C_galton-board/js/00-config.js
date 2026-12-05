const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');
const speedSelect = document.getElementById('speedSelect');

const TOTAL = 1000;
const ROWS = 14;
const BINS = ROWS + 1;
const PIN_AREA = 0.7;       // 上70%がピン、下30%が箱
const SEG_TIME = 0.11;      // ピン間の移動時間[秒]
const SPAWN_RATE = 60;      // 1秒あたりの投入数

let W, H, binW, binH, pinTop, rowH, boardLeft, ballD, cols, boxTop;
let binHue, balls, bins, spawned, landed, running, spawnAcc, lastTime;
let showTheory = true;
let analysisResult = null;
