// === Interactive vector grasshopper with rider (Map + Unlock + Scroll Story + Chest fly-in) ===

let rig;
let bgImg;
let jumpSound;

// === 模式：地圖 / 故事 / 過場 ===
let mode = 'map'; // 'map' | 'story' | 'transition'

// === 解鎖地名動畫 ===
let unlockAnim = {
    playing: false,
    t: 0,
    duration: 1.0,
    hold: 0.4,
    spot: null
};

// === 卷軸動畫 ===
let scrollAnim = {
    playing: false,
    t: 0,
    duration: 1.2,
    dir: 'open', // 'open' | 'close'
    spot: null
};

// === 寶箱 ===
let chest = {
    x: 0,
    y: 0,
    w: 120,
    h: 90,
    bouncing: false,
    t: 0
};

// === Map Spots（相對於地圖寬高的錨點 + 可點矩形區域） ===
// nx / ny 是景點中心，nrx / nry 是觸發半徑；全部使用 0～1 的比例，
// 避免瀏覽器尺寸改變後，固定像素座標跑到畫面外。
const spots = [
    { name: "Telescope", label: "千島湖觀賞點", nx: 0.145, ny: 0.800, nrx: 0.105, nry: 0.135, unlocked: false },
    { name: "Trees", label: "白石坡道", nx: 0.370, ny: 0.535, nrx: 0.095, nry: 0.085, unlocked: false },
    { name: "Village", label: "失落村莊", nx: 0.620, ny: 0.715, nrx: 0.125, nry: 0.105, unlocked: false },
    { name: "Bridge", label: "木造樓梯", nx: 0.745, ny: 0.275, nrx: 0.110, nry: 0.120, unlocked: false },
    { name: "School", label: "永安國小", nx: 0.915, ny: 0.140, nrx: 0.095, nry: 0.100, unlocked: false },
    { name: "Shop", label: "茶行", nx: 0.915, ny: 0.890, nrx: 0.090, nry: 0.105, unlocked: false },
    { name: "wall", label: "彩繪牆", nx: 0.490, ny: 0.215, nrx: 0.095, nry: 0.085, unlocked: false }
];

let pendingSpot = null; // 目前正要前往的景點
let justArrived = false; // 避免重複觸發到達事件

function preload() {
    bgImg = loadImage('map.jpg');

    jumpSound = new Audio('sounds/hop.mp4');

}

function setup() {
    pixelDensity(1);
    const cnv = createCanvas(windowWidth, windowHeight);
    cnv.parent('sketch');

    rig = new RiderBug(createVector(width * 0.2, height * 0.6));

    // 寶箱在左上角
    chest.x = 140;
    chest.y = 120;
    if(homeScreen.hidden===false || mode==="story") noLoop();
}

function windowResized(){ if(rig) resizeCanvas(windowWidth,windowHeight); }

function draw() {
    // 背景
    if (bgImg) {
        image(bgImg, 0, 0, width, height);
    } else {
        background(160, 200, 180);
    }

    const dt = min(1 / 30, deltaTime / 1000);

    // 地圖模式才更新蚱蜢位置
    if (mode === 'map') {
        rig.update(dt);

        if (pendingSpot && !rig.isJumping && rig.altitude === 0) {
            const d = dist(rig.pos.x, rig.pos.y, rig.target.x, rig.target.y);
            if (d < 30 && !justArrived) {
                justArrived = true;
                triggerSpotUnlock(pendingSpot);
            }
        }
    }

    // 蚱蜢
    rig.draw();

    // debug：可點區域（關掉方框）
    // drawDebugRegions();

    // 解鎖字
    if (unlockAnim.playing) {
        unlockAnim.t += dt;
        let p = unlockAnim.t / unlockAnim.duration;
        p = constrain(p, 0, 1);
        drawUnlockAnimation(unlockAnim.spot, p);

        if (unlockAnim.t >= unlockAnim.duration + unlockAnim.hold) {
            unlockAnim.playing = false;
            startScrollOpen(unlockAnim.spot);
            pendingSpot = null;
            justArrived = false;
        }
    }

    // 卷軸
    if (scrollAnim.playing) {
        scrollAnim.t += dt;
        let p = scrollAnim.t / scrollAnim.duration;
        p = constrain(p, 0, 1);
        drawScrollOverlay(scrollAnim.spot, scrollAnim.dir, p);

        if (p >= 1) {
            scrollAnim.playing = false;
            if (scrollAnim.dir === 'open') {
                mode = 'story';
                renderStory(scrollAnim.spot);
            } else {
                mode = 'map';
                scrollAnim.spot = null;
                pendingSpot = null;
                justArrived = false;
                // 收進寶箱 → 寶箱跳一下
                chest.bouncing = true;
                chest.t = 0;
            }
        }
    }

    // 寶箱
    drawChest(dt);

    // HUD 只在地圖
}

// 解鎖動畫
function triggerSpotUnlock(spot) {
    unlockAnim.playing = true;
    unlockAnim.t = 0;
    unlockAnim.spot = spot;
    spot.unlocked = true;
}

// 開啟卷軸（中央展開）
function startScrollOpen(spot) {
    scrollAnim.playing = true;
    scrollAnim.t = 0;
    scrollAnim.dir = 'open';
    scrollAnim.spot = spot;
    mode = 'transition';

}

// 關閉卷軸（中央 → 寶箱）
function startScrollClose() {
    if (!scrollAnim.spot) return;

    // 關閉卷軸時停止所有口述
    hideStory();

    scrollAnim.playing = true;
    scrollAnim.t = 0;
    scrollAnim.dir = 'close';
    mode = 'transition';
}

// 滑鼠
function mousePressed(event) {
    if (rig && mode === 'map' && event.target === rigCanvas()) selectSpot(mouseX, mouseY);
}
function rigCanvas(){ return document.querySelector('#sketch canvas'); }
function touchStarted(event) {
    if (!rig || mode !== 'map' || event.target !== rigCanvas()) return;
    selectSpot(mouseX, mouseY);
    return false;
}

// 設定跳躍落點，並判斷該位置是否位於景點範圍內。
function getSpotScreenArea(spot) {
    return {
        x: spot.nx * width,
        y: spot.ny * height,
        rx: spot.nrx * width,
        ry: spot.nry * height
    };
}

function selectSpot(mx, my) {
    let closest = null;
    let bestDist = 99999;

    for (let sp of spots) {
        const area = getSpotScreenArea(sp);
        const inX = mx >= area.x - area.rx && mx <= area.x + area.rx;
        const inY = my >= area.y - area.ry && my <= area.y + area.ry;
        if (inX && inY) {
            const d = dist(mx, my, area.x, area.y);
            if (d < bestDist) {
                bestDist = d;
                closest = sp;
            }
        }
    }

    pendingSpot = closest;
    rig.setTarget(mx, my);
    justArrived = false;
}

// 鍵盤
function keyReleased() {
    if(!rig) return;
    if (keyCode === LEFT_ARROW) rig.move.left = false;
    if (keyCode === RIGHT_ARROW) rig.move.right = false;
    if (keyCode === UP_ARROW) rig.move.up = false;
    if (keyCode === DOWN_ARROW) rig.move.down = false;
}

function keyPressed(event) {
    if (!rig || homeScreen.hidden === false || ['SELECT','AUDIO'].includes(event.target.tagName)) return;
    // 故事模式：B 收進寶箱
    if (mode === 'story' && (key === 'b' || key === 'B')) {
        closeReader();
        return;
    }
    if (mode === 'map') {
        if (keyCode === LEFT_ARROW) rig.move.left = true;
        if (keyCode === RIGHT_ARROW) rig.move.right = true;
        if (keyCode === UP_ARROW) rig.move.up = true;
        if (keyCode === DOWN_ARROW) rig.move.down = true;
    }
    if (key === '[') rig.speed = max(40, rig.speed - 20);
    if (key === ']') rig.speed = min(800, rig.speed + 20);
    if (key === 'H' || key === 'h') rig.hopOn = !rig.hopOn;
    if (key === 'G' || key === 'g') rig.cycleGait();
}

// === RiderBug 類別（不顛倒，只左右翻＋微傾斜） ===
class RiderBug {
    constructor(p) {
        this.pos = p.copy();
        this.target = p.copy();
        this.speed = 800;
        this.boost = 1.6;
        this.size = 120;
        this.hopOn = true;
        this.hopAmp = 6;
        this.gaitIndex = 0;
        this.gaitStyles = [
            { name: 'walk', freq: 2.0, offsets: [0, 0.5, 0.25, 0.75] },
            { name: 'trot', freq: 3.2, offsets: [0, 0.5, 0.5, 0] },
            { name: 'bound', freq: 4.6, offsets: [0, 0, 0.5, 0.5] },
        ];
        this.phase = 0;

        this.facing = 1; // 左右
        this.pitch = 0; // 上下微傾

        this.isJumping = false;
        this.jumpVelY = 0;
        this.gravity = 1500;
        this.jumpPower = 700;
        this.altitude = 0;
        this.jumpCooldown = 0.5;
        this.cooldownTimer = 0;

        this.move = { left: false, right: false, up: false, down: false };
    }

    cycleGait() { this.gaitIndex = (this.gaitIndex + 1) % this.gaitStyles.length; }

    setTarget(x, y) {
        this.target.set(constrain(x, 0, width), constrain(y, 0, height));
    }

    update(dt) {
        let step = 0;
        let dir = createVector(0, 0);
        const hasKeyMove = this.move.left || this.move.right || this.move.up || this.move.down;

        if (hasKeyMove) {
            dir.x = (this.move.right ? 1 : 0) - (this.move.left ? 1 : 0);
            dir.y = (this.move.down ? 1 : 0) - (this.move.up ? 1 : 0);
            if (dir.magSq() > 0) {
                dir.normalize();
                const spd = this.speed * (mouseIsPressed ? this.boost : 1);
                step = spd * dt;
            }
        } else {
            const toT = p5.Vector.sub(this.target, this.pos);
            const distLeft = toT.mag();
            if (distLeft > 0.1) {
                dir = toT.mult(1 / distLeft);
                const spd = this.speed * (mouseIsPressed ? this.boost : 1);
                step = min(spd * dt, distLeft);
            }
        }

        if (step > 0) {
            this.pos.add(
                dir.x * step * (this.isJumping ? 0.8 : 1),
                dir.y * step * (this.isJumping ? 0.8 : 1)
            );

            if (abs(dir.x) > 0.01) this.facing = dir.x >= 0 ? 1 : -1;
            const horiz = max(0.001, abs(dir.x));
            const rawPitch = Math.atan2(dir.y, horiz);
            this.pitch = constrain(rawPitch, -PI / 6, PI / 6);

            const freq = this.currentGait().freq;
            this.phase += freq * (step / max(1, this.size * 0.6));
        }

        if (!this.isJumping) {
            if (step > 0.001 && this.cooldownTimer <= 0) {
                this.isJumping = true;
                this.jumpVelY = -this.jumpPower;
                this.cooldownTimer = this.jumpCooldown;

                if (jumpSound) {
                    jumpSound.currentTime=0;
                    jumpSound.play().catch(()=>{});
                }
            }
        } else {
            this.jumpVelY += this.gravity * dt;
            this.altitude += this.jumpVelY * dt;

            if (this.altitude >= 0) {
                this.altitude = 0;
                this.jumpVelY = 0;
                this.isJumping = false;
                this.phase += 0.5;
            }
        }
        if (this.cooldownTimer > 0) this.cooldownTimer -= dt;
    }

    currentGait() { return this.gaitStyles[this.gaitIndex]; }

    draw() {
        push();
        translate(this.pos.x, this.pos.y + this.altitude);
        scale(this.facing, 1);
        rotate(this.pitch);

        const bob = (this.hopOn && !this.isJumping) ? Math.sin(this.phase * TAU) * this.hopAmp : 0;
        translate(0, bob);

        this.drawBugVector();
        this.drawRiderVector();
        pop();
    }

    drawBugVector() {
        const s = this.size;
        noStroke();
        fill(64, 156, 94);
        ellipse(-s * 0.1, 0, s * 1.1, s * 0.38);
        ellipse(s * 0.42, -s * 0.06, s * 0.32, s * 0.26);
        fill(25);
        circle(s * 0.54, -s * 0.08, s * 0.04);

        stroke(48, 120, 72);
        strokeWeight(2);
        const antWob = 0.15 * Math.sin(this.phase * TAU);
        line(s * 0.56, -s * 0.12, s * 0.92, -s * (0.28 + antWob));
        line(s * 0.56, -s * 0.10, s * 0.95, -s * (0.16 - antWob));

        const legs = this.currentGait().offsets;
        const baseY = s * 0.12;
        stroke(48, 120, 72);
        strokeWeight(4);

        let legExtend = 1.0;
        let phaseMod = 1.0;
        if (this.isJumping) {
            legExtend = 0.9;
            phaseMod = 0.1;
        }

        for (let i = 0; i < 4; i++) {
            const side = (i % 2 === 0) ? 1 : -1;
            const xBase = [-0.28, -0.05, 0.12, 0.32][i] * s;
            const phase = this.phase + legs[i];
            const lift = 0.22 * Math.sin(phase * TAU) * phaseMod;
            const step = 0.18 * Math.cos(phase * TAU) * phaseMod;
            const footY = baseY + s * 0.30 * side * legExtend;

            const knee = createVector(
                xBase + step * s * 0.4,
                baseY + lift * s * 0.15 * side
            );
            const foot = createVector(
                xBase + step * s * 0.9,
                footY
            );
            line(xBase, baseY, knee.x, knee.y);
            line(knee.x, knee.y, foot.x, foot.y);
        }
    }

    drawRiderVector() {
        const s = this.size;
        push();
        translate(s * 0.02, -s * 0.20);
        noStroke();
        fill(56, 124, 220);
        rectMode(CENTER);
        rect(0, -s * 0.02, s * 0.22, s * 0.22, 6);
        fill(246, 208, 168);
        circle(0, -s * 0.18, s * 0.16);
        stroke(40, 90, 160);
        strokeWeight(4);
        line(-s * 0.06, s * 0.06, -s * 0.14, s * 0.14);
        line(s * 0.06, s * 0.06, s * 0.14, s * 0.14);
        stroke(220);
        strokeWeight(2);
        line(-s * 0.06, -s * 0.04, s * 0.36, -s * 0.08);
        line(s * 0.06, -s * 0.04, s * 0.36, -s * 0.06);
        pop();
    }
}

// 解鎖字動畫
function drawUnlockAnimation(spot, p) {
    if (!spot) return;
    const area = getSpotScreenArea(spot);
    let scaleV = easeOutBack(min(p * 1.2, 1));
    let alpha = constrain(p * 2, 0, 1) * 255;
    push();
    translate(width / 2, max(104,area.y - 80));
    scale(scaleV);
    textAlign(CENTER, CENTER);
    textSize(40);
    textSize(min(40, 40 * width * 0.82 / max(1,textWidth(spot.label))));
    fill(255, alpha);
    stroke(0, alpha);
    strokeWeight(4);
    text(spot.label, 0, 0);
    pop();
}

// 卷軸：open = 中央展開；close = 中央 → 寶箱
function drawScrollOverlay(spot, dir, p) {
    if (!spot) return;

    // openProgress：0->1 代表卷軸展開程度
    let openProgress;
    if (dir === 'open') {
        openProgress = easeInOutCubic(p);
    } else {
        openProgress = 1 - easeInOutCubic(p); // close 從 1 退到 0
    }

    // 暗幕
    let overlayAlpha = dir === 'open' ? openProgress : (1 - p);
    push();
    noStroke();
    fill(0, 150 * overlayAlpha);
    rect(0, 0, width, height);
    pop();

    // 卷軸尺寸 / 位置
    const margin = 80;
    const fullW = width - margin * 2;
    const fullH = height - margin * 2;
    const minW = 160;
    const minH = 100;

    let w, h, cx, cy;

    if (dir === 'open') {
        // 中央由小到大展開
        w = fullW;
        h = max(40, fullH * openProgress);
        cx = width / 2;
        cy = height / 2;
    } else {
        // 從中央縮小＋飛到寶箱
        const shrink = 1 - openProgress; // 0 → 1
        w = lerp(fullW, minW, shrink);
        h = lerp(fullH, minH, shrink);
        cx = lerp(width / 2, chest.x, shrink);
        cy = lerp(height / 2, chest.y, shrink);
    }

    push();
    rectMode(CENTER);
    // 紙
    fill(245, 230, 200);
    stroke(180, 140, 90);
    strokeWeight(4);
    rect(cx, cy, w, h, 24);
    // 邊
    const edgeH = 18;
    fill(230, 210, 180);
    noStroke();
    rect(cx, cy - h / 2 + edgeH / 2, w, edgeH, 16);
    rect(cx, cy + h / 2 - edgeH / 2, w, edgeH, 16);
    pop();
}

function drawChest(dt) {
    let lift = 0;
    let s = 1;
    if (chest.bouncing) {
        const duration = 0.4;
        chest.t += dt;
        let p = chest.t / duration;
        if (p >= 1) {
            chest.bouncing = false;
            chest.t = 0;
            p = 1;
        }
        const wave = sin(p * PI);
        lift = -12 * wave;
        s = 1 + 0.15 * wave;
    }

    push();
    translate(chest.x, chest.y + lift);
    scale(s);
    rectMode(CENTER);
    // 底座
    fill(150, 100, 60);
    stroke(90, 60, 40);
    strokeWeight(3);
    rect(0, 15, chest.w, chest.h, 10);
    // 上蓋
    fill(180, 130, 80);
    rect(0, -10, chest.w * 0.9, chest.h * 0.5, 12);
    // 鎖
    fill(240, 210, 120);
    rect(0, 10, 18, 26, 4);
    fill(150, 110, 70);
    ellipse(0, 10, 8, 8);
    pop();
}

// 緩動
function easeOutBack(x) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x :
        1 - Math.pow(-2 * x + 2, 3) / 2;
}

// debug：可點區域
function drawDebugRegions() {
    push();
    noFill();
    stroke(0, 80);
    strokeWeight(2);
    rectMode(CENTER);
    for (let sp of spots) {
        const area = getSpotScreenArea(sp);
        rect(area.x, area.y, area.rx * 2, area.ry * 2);
    }
    pop();
}
