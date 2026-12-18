
const BACKEND_URL = 'https://zib-cinema.xyz:8443';


const SITE_INFO_TITLE = 'О сайте';
const SITE_INFO_TEXT = `Zib-Cinema — просто сайт для просмотра фильмов

Делал этот сайт потому что не было удобных решений для меня и я хотел сделать что то прикольное в стиле Material you

Проект будет поддерживаться и добавлься всякие функции еще много, если вы думаете я его забросил то зайдите на [GitHub](https://github.com/babyun42/ZIb-Cinema) и посмотрите когда было послднее обнавление кода

Может он вам чем то не понрасится но я не имею средств держать фильмы у себя или хотя бы иметь доступ к плееру

Если вы нашли ошибку или просто хотите написать автору сайта то можете написать мне в [Telegram](https://t.me/Babyun42)

Если вам нравится мой сайт то можете поддрежать меня поставив мне stars на [GitHub](https://github.com/babyun42/ZIb-Cinema)`;


let ZIB_LOADER_SHAPES = ['softBurst', 'cookie9', 'pentagon', 'pill', 'sunny', 'cookie4', 'oval'];
// У каждой фигуры своя пауза и длительность морфинга — переключения не выглядят
// механически одинаковыми. Паттерн повторяется, если фигур больше.
const ZIB_LOADER_TIMING = [
    { hold: 220, morph: 420 },
    { hold: 120, morph: 360 },
    { hold: 300, morph: 460 },
    { hold: 160, morph: 380 },
    { hold: 260, morph: 440 },
    { hold: 100, morph: 340 },
    { hold: 320, morph: 480 }
];
const ZIB_LOGO_SWAP_SPEED = 1.8;
const ZIB_LOGO_HOLD_SCALE = 4;
const ZIB_LOGO_MORPH_SCALE = 2.7;
const ZIB_LOGO_SWAP_BOOST = 2.3;
// Скорость вращения фигуры в логотипе, градусы за миллисекунду.
const ZIB_LOGO_SPIN_NORMAL = 360 / 3600;
const ZIB_LOGO_SPIN_FAST = 360 / 1000;

const ZIB_SHAPE_N = 240;


const _zTAU = Math.PI * 2;
const _zAng = k => -Math.PI / 2 + _zTAU * (k + 0.5) / ZIB_SHAPE_N;
const _zPhi = a => a + Math.PI / 2;

function _zRadial(cx, cy, rf) {
    const p = new Float64Array(ZIB_SHAPE_N * 2);
    for (let k = 0; k < ZIB_SHAPE_N; k++) {
        const a = _zAng(k), r = rf(a, k);
        p[2 * k] = cx + r * Math.cos(a);
        p[2 * k + 1] = cy + r * Math.sin(a);
    }
    return p;
}

function _zCentroid(poly) {
    let A = 0, cx = 0, cy = 0;
    for (let i = 0; i < poly.length; i++) {
        const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
        const f = x0 * y1 - x1 * y0;
        A += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
    }
    if (Math.abs(A) < 1e-9) {
        return [poly.reduce((s, q) => s + q[0], 0) / poly.length, poly.reduce((s, q) => s + q[1], 0) / poly.length];
    }
    return [cx / (3 * A), cy / (3 * A)];
}

function _zRayCast(poly, c) {
    const out = new Float64Array(ZIB_SHAPE_N);
    for (let k = 0; k < ZIB_SHAPE_N; k++) {
        const a = _zAng(k), dx = Math.cos(a), dy = Math.sin(a);
        let best = 0;
        for (let i = 0; i < poly.length; i++) {
            const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
            const ex = bx - ax, ey = by - ay;
            const den = dx * ey - dy * ex;
            if (Math.abs(den) < 1e-12) continue;
            const t = ((ax - c[0]) * ey - (ay - c[1]) * ex) / den;
            const s = ((ax - c[0]) * dy - (ay - c[1]) * dx) / den;
            if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9 && t > best) best = t;
        }
        out[k] = best;
    }
    return out;
}

function _zSmooth(r, sigma) {
    if (!sigma) return r;
    const R = Math.ceil(sigma * 3), w = [];
    let sum = 0;
    for (let i = -R; i <= R; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); w.push(v); sum += v; }
    const out = new Float64Array(r.length);
    for (let k = 0; k < r.length; k++) {
        let s = 0;
        for (let i = -R; i <= R; i++) s += r[(k + i + r.length * 4) % r.length] * w[i + R];
        out[k] = s / sum;
    }
    return out;
}

function _zScaleRadial(p, fn) {
    const poly = [];
    for (let i = 0; i < ZIB_SHAPE_N; i++) poly.push([p[2 * i], p[2 * i + 1]]);
    const [cx, cy] = _zCentroid(poly), out = new Float64Array(p.length);
    for (let k = 0; k < ZIB_SHAPE_N; k++) {
        const f = fn(_zAng(k));
        out[2 * k] = cx + (p[2 * k] - cx) * f;
        out[2 * k + 1] = cy + (p[2 * k + 1] - cy) * f;
    }
    return out;
}

const _zFromPoly = (poly, sigma = 0) => {
    const c = _zCentroid(poly);
    const r = _zSmooth(_zRayCast(poly, c), sigma);
    return _zRadial(c[0], c[1], (a, k) => r[k]);
};

function _zStar(n, ro, ri, radii) {
    const poly = [];
    for (let i = 0; i < n * 2; i++) {
        const phi = Math.PI * i / n;
        const r = i % 2 === 0 ? (radii ? radii[(i / 2) % radii.length] : ro) : ri;
        poly.push([r * Math.sin(phi), -r * Math.cos(phi)]);
    }
    return poly;
}

function _zDistPoly(px, py, poly, sign) {
    let best = Infinity, inside = poly.length >= 3;
    for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
        const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
        const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l2)) : 0;
        const dx = px - (ax + t * ex), dy = py - (ay + t * ey);
        best = Math.min(best, Math.hypot(dx, dy));
        if (inside && (ex * (py - ay) - ey * (px - ax)) * sign < -1e-12) inside = false;
    }
    return inside ? 0 : best;
}

function _zRounded(inner, rho) {
    let area = 0;
    for (let i = 0; i < inner.length; i++) {
        const [x0, y0] = inner[i], [x1, y1] = inner[(i + 1) % inner.length];
        area += x0 * y1 - x1 * y0;
    }
    const sign = area >= 0 ? 1 : -1, c = _zCentroid(inner);
    return _zRadial(c[0], c[1], a => {
        const dx = Math.cos(a), dy = Math.sin(a);
        let lo = 0, hi = 6;
        for (let i = 0; i < 26; i++) {
            const mid = (lo + hi) / 2;
            if (_zDistPoly(c[0] + dx * mid, c[1] + dy * mid, inner, sign) > rho + 1e-9) hi = mid; else lo = mid;
        }
        return (lo + hi) / 2;
    });
}

function _zCircles(r0, circles, sx = 1, sy = 1) {
    return _zRadial(0, 0, a => {
        const phi = _zPhi(a);
        let r = r0;
        for (const { ang, d, rho } of circles) {
            const al = phi - ang, s = d * Math.sin(al), disc = rho * rho - s * s;
            if (disc >= 0) r = Math.max(r, d * Math.cos(al) + Math.sqrt(disc));
        }
        return r;
    }).map((v, i) => i % 2 === 0 ? v * sx : v * sy);
}

const _zRegular = (n, r, phase = 0) => Array.from({ length: n }, (_, i) => {
    const phi = phase + _zTAU * i / n;
    return [r * Math.sin(phi), -r * Math.cos(phi)];
});
const _zSuper = (a, n) => Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);
const _zCookie = (n, amp, phase = 0) => _zRadial(0, 0, a => 1 + amp * Math.cos(n * (_zPhi(a) - phase)));
const _zBump = (a, center, width) => Math.exp(-Math.pow((a - center) / width, 2));
const _zClamp01 = v => Math.max(0, Math.min(1, v));

function _zPixels(cols, rows, filled) {
    const cx = cols / 2, cy = rows / 2;
    return _zRadial(cx, cy, a => {
        const dx = Math.cos(a), dy = Math.sin(a);
        let t = 0;
        while (t < Math.max(cols, rows)) {
            const x = Math.floor(cx + dx * (t + 0.02)), y = Math.floor(cy + dy * (t + 0.02));
            if (x < 0 || y < 0 || x >= cols || y >= rows || !filled(x, y)) break;
            t += 0.02;
        }
        return t;
    });
}


const ZIB_SHAPES = {
    circle:        { name: 'Circle',         build: () => _zRadial(0, 0, () => 1) },
    square:        { name: 'Square',         build: () => _zRadial(0, 0, a => _zSuper(a, 4.4)) },
    slanted:       { name: 'Slanted',        build: () => _zRounded([[-0.46, -0.42], [0.54, -0.42], [0.46, 0.42], [-0.54, 0.42]], 0.42) },
    arch: { name: 'Arch', build: () => {
        const inner = [];
        for (let i = 0; i <= 14; i++) { const t = Math.PI + Math.PI * i / 14; inner.push([0.72 * Math.cos(t), 0.72 * Math.sin(t)]); }
        inner.push([0.72, 0.72], [-0.72, 0.72]);
        return _zRounded(inner, 0.28);
    } },
    semicircle: { name: 'Semicircle', build: () => {
        const inner = [];
        for (let i = 0; i <= 14; i++) { const t = Math.PI + Math.PI * i / 14; inner.push([0.78 * Math.cos(t), 0.78 * Math.sin(t)]); }
        return _zRounded(inner, 0.22);
    } },
    oval: { name: 'Oval', build: () => {
        const rot = -0.72, A = 1, B = 0.68;
        return _zRadial(0, 0, a => { const al = a - rot; return A * B / Math.hypot(B * Math.cos(al), A * Math.sin(al)); });
    } },
    pill:          { name: 'Pill',           build: () => _zRounded([[-0.2, 0.2], [0.2, -0.2]], 0.72) },
    triangle:      { name: 'Triangle',       build: () => _zRounded(_zRegular(3, 0.62), 0.24) },
    arrow: { name: 'Arrow', build: () =>
        _zScaleRadial(_zRounded(_zRegular(3, 0.5), 0.4), a => 1 - 0.26 * _zBump(a, Math.PI / 2, 0.42))
    },
    fan: { name: 'Fan', build: () => {
        const inner = [[0, 0.78]];
        for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + (Math.PI / 2) * i / 14; inner.push([0.78 * Math.cos(t), 0.78 + 0.78 * Math.sin(t)]); }
        return _zRounded(inner, 0.22);
    } },
    diamond:       { name: 'Diamond',        build: () => _zRounded([[0, -0.52], [0.36, 0], [0, 0.52], [-0.36, 0]], 0.32) },
    clamshell:     { name: 'Clamshell',      build: () => _zRounded([[-0.6, 0], [-0.3, -0.3], [0.3, -0.3], [0.6, 0], [0.3, 0.3], [-0.3, 0.3]], 0.3) },
    pentagon:      { name: 'Pentagon',       build: () => _zRounded(_zRegular(5, 0.58), 0.3) },
    gem:           { name: 'Gem',            build: () => _zRounded([[0.02, -0.7], [0.62, -0.26], [0.5, 0.42], [-0.06, 0.7], [-0.52, 0.4], [-0.6, -0.26]], 0.28) },
    verySunny:     { name: 'Very sunny',     build: () => _zRadial(0, 0, a => 0.8 + 0.2 * Math.pow((Math.cos(8 * _zPhi(a)) + 1) / 2, 0.4)) },
    sunny:         { name: 'Sunny',          build: () => _zFromPolyStar(8, 1, 0.8, 2.6) },
    cookie4:       { name: '4-sided cookie', build: () => _zCookie(4, 0.15, Math.PI / 4) },
    cookie6:       { name: '6-sided cookie', build: () => _zCookie(6, 0.075) },
    cookie7:       { name: '7-sided cookie', build: () => _zCookie(7, 0.07) },
    cookie9:       { name: '9-sided cookie', build: () => _zCookie(9, 0.06) },
    cookie12:      { name: '12-sided cookie', build: () => _zCookie(12, 0.065) },
    clover4:       { name: '4-leaf clover',  build: () => _zCircles(0.35, [1, 3, 5, 7].map(i => ({ ang: Math.PI * i / 4, d: 0.42, rho: 0.58 }))) },
    clover8:       { name: '8-leaf clover',  build: () => _zCircles(0.5, Array.from({ length: 8 }, (_, i) => ({ ang: _zTAU * i / 8, d: 0.64, rho: 0.37 }))) },
    burst:         { name: 'Burst',          build: () => _zFromPolyStar(12, 1, 0.68, 0) },
    softBurst:     { name: 'Soft burst',     build: () => _zFromPolyStar(12, 1, 0.76, 5) },
    boom:          { name: 'Boom',           build: () => _zFromPolyStar(15, 1, 0.36, 0) },
    softBoom:      { name: 'Soft boom',      build: () => _zRadial(0, 0, a => 0.4 + 0.6 * Math.pow(Math.abs(Math.cos(8 * _zPhi(a))), 0.5)) },
    flower: { name: 'Flower', build: () => _zFromPoly(_zStar(8, 1, 0.45, [1, 0.8]), 5) },
    puffy:         { name: 'Puffy',          build: () => _zCircles(0.7, Array.from({ length: 10 }, (_, i) => ({ ang: _zTAU * i / 10, d: 0.7, rho: 0.28 })), 1, 0.82) },
    puffyDiamond:  { name: 'Puffy diamond',  build: () => _zCircles(0.5, [
        ...[0, 1, 2, 3].map(i => ({ ang: Math.PI * i / 2, d: 0.64, rho: 0.36 })),
        ...[0, 1, 2, 3].map(i => ({ ang: Math.PI / 4 + Math.PI * i / 2, d: 0.55, rho: 0.2 }))
    ]) },
    ghostish: { name: 'Ghost-ish', build: () => {
        const inner = [];
        for (let i = 0; i <= 14; i++) { const t = Math.PI + Math.PI * i / 14; inner.push([0.7 * Math.cos(t), 0.7 * Math.sin(t) - 0.1]); }
        inner.push([0.7, 0.6], [-0.7, 0.6]);
        return _zScaleRadial(_zRounded(inner, 0.3), a => 1 - 0.3 * _zBump(a, Math.PI / 2, 0.38));
    } },
    pixelCircle: { name: 'Pixel circle', build: () => _zPixels(11, 11, (x, y) => Math.hypot(x + 0.5 - 5.5, y + 0.5 - 5.5) <= 5.4) },
    pixelTriangle: { name: 'Pixel triangle', build: () => _zPixels(10, 15, (x, y) => x < Math.round(10 * (1 - Math.abs(y + 0.5 - 7.5) / 8))) },
    bun: { name: 'Bun', build: () => {
        const top = [[-0.55, -0.47], [0.55, -0.47]], bottom = [[-0.55, 0.47], [0.55, 0.47]];
        const a = _zRounded(top, 0.47), b = _zRounded(bottom, 0.47);
        return _zSmoothPts(_zUnionPts(a, b), 2.2);
    } },
    heart: { name: 'Heart', build: () => {
        const poly = [];
        for (let i = 0; i < 400; i++) {
            const t = _zTAU * i / 400;
            poly.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
        }
        return _zFromPoly(poly, 2.2);
    } }
};

function _zFromPolyStar(n, ro, ri, sigma) { return _zFromPoly(_zStar(n, ro, ri), sigma); }

const _zToPoly = p => Array.from({ length: ZIB_SHAPE_N }, (_, i) => [p[2 * i], p[2 * i + 1]]);

function _zUnionPts(pa, pb) {
    const ra = _zRayCast(_zToPoly(pa), [0, 0]), rb = _zRayCast(_zToPoly(pb), [0, 0]);
    return _zRadial(0, 0, (a, k) => Math.max(ra[k], rb[k]));
}

function _zSmoothPts(p, sigma) {
    const r = _zSmooth(_zRayCast(_zToPoly(p), [0, 0]), sigma);
    return _zRadial(0, 0, (a, k) => r[k]);
}

function _zNormalize(p) {
    // Центрируем фигуру по середине её видимых границ, а не по центру масс:
    // так треугольник в логотипе оказывается ровно в середине любой фигуры.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < ZIB_SHAPE_N; i++) {
        const x = p[2 * i], y = p[2 * i + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const s = 46 / Math.max(maxX - cx, maxY - cy);
    const out = new Float64Array(p.length);
    for (let i = 0; i < ZIB_SHAPE_N; i++) {
        out[2 * i] = 50 + (p[2 * i] - cx) * s;
        out[2 * i + 1] = 50 + (p[2 * i + 1] - cy) * s;
    }
    return out;
}

const _zShapeCache = {};
function zibShapePoints(id) {
    if (!_zShapeCache[id]) _zShapeCache[id] = _zNormalize(ZIB_SHAPES[id].build());
    return _zShapeCache[id];
}

function zibShapePath(points) {
    let d = 'M';
    for (let i = 0; i < ZIB_SHAPE_N; i++) d += (i ? 'L' : '') + points[2 * i].toFixed(1) + ' ' + points[2 * i + 1].toFixed(1);
    return d + 'Z';
}


const _zSmoothStep = t => t * t * (3 - 2 * t);
const _zLoaderIds = () => ZIB_LOADER_SHAPES === 'all' ? Object.keys(ZIB_SHAPES) : ZIB_LOADER_SHAPES.filter(id => ZIB_SHAPES[id]);
const _zLoaderTiming = ids => ids.map((_, i) => ZIB_LOADER_TIMING[i % ZIB_LOADER_TIMING.length]);

function _zLoaderFrame(now) {
    const ids = _zLoaderIds();
    const timing = _zLoaderTiming(ids);
    const total = timing.reduce((sum, t) => sum + t.hold + t.morph, 0);
    let local = ((now % total) + total) % total;

    for (let i = 0; i < ids.length; i++) {
        const t = timing[i];
        if (local < t.hold) return { from: zibShapePoints(ids[i]), progress: 0 };
        local -= t.hold;

        if (local < t.morph) {
            const from = zibShapePoints(ids[i]);
            const to = zibShapePoints(ids[(i + 1) % ids.length]);
            return { from, to, progress: local / t.morph };
        }
        local -= t.morph;
    }

    return { from: zibShapePoints(ids[0]), progress: 0 };
}

function _zMixShape(from, to, progress) {
    return from.map((point, i) => point + (to[i] - point) * progress);
}

function zibLoaderPathAt(now) {
    const { from, to, progress } = _zLoaderFrame(now);
    return zibShapePath(to ? _zMixShape(from, to, _zSmoothStep(progress)) : from);
}

let _zLoaderRunning = false, _zLoaderIdle = 0, _zLoaderLastD = '';
let _zLogoPressed = false, _zLogoBoost = 0;
let _zLogoPhase = 0, _zLogoAngle = 0, _zLogoLastNow = 0;
let _zLogoUntil = 0, _zLogoTransition = 0;

function _zLogoPlate(angle) {
    const rotation = angle * Math.PI / 180;
    const radius = 40;
    const cornerOffset = 50 - radius;
    // Углы скруглённого квадрата остаются на месте при любом вращении SVG.
    return _zRadial(50, 50, a => {
        const x = Math.abs(Math.cos(a + rotation));
        const y = Math.abs(Math.sin(a + rotation));
        const side = 50 / Math.max(x, y);
        if (side * Math.min(x, y) <= cornerOffset) return side;
        const corner = cornerOffset * (x + y);
        return corner + Math.sqrt(corner ** 2 + radius ** 2 - 2 * cornerOffset ** 2);
    });
}

function _zLogoTick(now, logo) {
    const active = now < _zLogoUntil;
    const elapsed = Math.max(0, now - _zLogoLastNow);
    const dt = Math.min(64, elapsed);
    _zLogoLastNow = now;
    const direction = active ? 1 : -1;
    _zLogoTransition = Math.max(0, Math.min(1, _zLogoTransition + direction * elapsed / 420));
    const blend = _zSmoothStep(_zLogoTransition);

    const boostTarget = _zLogoPressed ? 1 : 0;
    const tau = _zLogoPressed ? 120 : 240;
    _zLogoBoost += (boostTarget - _zLogoBoost) * (1 - Math.exp(-dt / tau));
    const spinSpeed = ZIB_LOGO_SPIN_NORMAL + (ZIB_LOGO_SPIN_FAST - ZIB_LOGO_SPIN_NORMAL) * _zLogoBoost;
    _zLogoAngle = (_zLogoAngle + spinSpeed * dt * blend) % 360;

    const { from, to, progress } = _zLoaderFrame(_zLogoPhase);
    const swapSpeed = ZIB_LOGO_SWAP_SPEED * (1 + (ZIB_LOGO_SWAP_BOOST - 1) * _zLogoBoost);
    const timeScale = to ? ZIB_LOGO_MORPH_SCALE : ZIB_LOGO_HOLD_SCALE;
    _zLogoPhase += dt * blend * swapSpeed / timeScale;

    // Мягкое начало, быстрая середина и короткий акцент размера на каждом свапе.
    const ease = progress ** 3 * (10 + progress * (6 * progress - 15));
    const accent = Math.sin(Math.PI * progress) ** 2;
    const angle = blend ? _zLogoAngle + 10 * accent * blend : 0;
    let points = to ? _zMixShape(from, to, ease) : from;
    if (blend < 1) points = _zMixShape(_zLogoPlate(angle), points, blend);

    const loader = logo.querySelector('.logo-md3-loader');
    loader.style.setProperty('--logo-blend', blend);
    loader.style.setProperty('--logo-pulse', 0.06 * accent * blend);
    const svg = loader.querySelector('svg');
    svg.style.transform = `rotate(${angle}deg)`;
    svg.querySelector('path').setAttribute('d', zibShapePath(points));

    if (!active && !blend) logo.classList.remove('is-loading');
}

function _zLoaderTick(now) {
    const logo = document.querySelector('#header-logo.is-loading');
    if (logo) _zLogoTick(now, logo);
    const nodes = document.querySelectorAll('.zib-loader path');
    if (!nodes.length && !logo) {
        if (++_zLoaderIdle > 90) { _zLoaderRunning = false; return; }
    } else _zLoaderIdle = 0;

    if (nodes.length) {
        _zLoaderLastD = zibLoaderPathAt(now);
        nodes.forEach(n => {
            if (n.getAttribute('d') !== _zLoaderLastD) n.setAttribute('d', _zLoaderLastD);
        });
    }

    requestAnimationFrame(_zLoaderTick);
}

function zibLoaderStart() {
    if (_zLoaderRunning) return;
    _zLoaderRunning = true; _zLoaderIdle = 0;
    requestAnimationFrame(_zLoaderTick);
}

function zibLoader(size = '2.5rem', extraClass = '') {
    zibLoaderStart();
    const d = _zLoaderLastD || zibLoaderPathAt(performance.now());
    return `<span class="zib-loader ${extraClass}" style="--zib-loader-size:${size}" role="status" aria-label="Загрузка"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}"/></svg></span>`;
}

function zibLoaderWarmUp() {
    const ids = _zLoaderIds().slice();
    const next = () => { const id = ids.shift(); if (id) { zibShapePoints(id); setTimeout(next, 30); } };
    next();
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => { zibLoaderStart(); setTimeout(zibLoaderWarmUp, 400); });
}

let currentThemeMode = 'dark';
let currentThemeColor = '#8C694D';

function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const num = parseInt(hex, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) {
        h = s = 0;
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToRgbStr(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return `${Math.round(255 * f(0))} ${Math.round(255 * f(8))} ${Math.round(255 * f(4))}`;
}

function generateDynamicM3Palette(hexColor, mode) {
    const { r, g, b } = hexToRgb(hexColor);
    const { h, s } = rgbToHsl(r, g, b);
    const isDark = mode === 'dark';

    const surfSat = isDark ? Math.min(s, 10) : Math.min(s, 30);
    const priSat = Math.min(s, 32);

    if (isDark) {
        return {
            surface: hslToRgbStr(h, surfSat, 11),
            surfaceDim: hslToRgbStr(h, surfSat, 9),
            surfaceBright: hslToRgbStr(h, surfSat, 20),
            surfaceContainerLowest: hslToRgbStr(h, surfSat, 7),
            surfaceContainerLow: hslToRgbStr(h, surfSat, 13),
            surfaceContainer: hslToRgbStr(h, surfSat, 16),
            surfaceContainerHigh: hslToRgbStr(h, surfSat, 20),
            surfaceContainerHighest: hslToRgbStr(h, surfSat, 24),
            onSurface: hslToRgbStr(h, 10, 88),
            secondary: hslToRgbStr(h, 12, 70),
            onSecondary: hslToRgbStr(h, 15, 20),
            outline: hslToRgbStr(h, 10, 50),
            outlineVariant: hslToRgbStr(h, 10, 28),
            primary: hslToRgbStr(h, priSat, 72),
            onPrimary: hslToRgbStr(h, priSat, 18),
            primaryContainer: hslToRgbStr(h, priSat, 30),
            onPrimaryContainer: hslToRgbStr(h, priSat, 90)
        };
    } else {
        return {
            surface: hslToRgbStr(h, surfSat, 94),
            surfaceDim: hslToRgbStr(h, surfSat, 84),
            surfaceBright: hslToRgbStr(h, surfSat, 97),
            surfaceContainerLowest: hslToRgbStr(h, surfSat, 100),
            surfaceContainerLow: hslToRgbStr(h, surfSat, 92),
            surfaceContainer: hslToRgbStr(h, surfSat, 89),
            surfaceContainerHigh: hslToRgbStr(h, surfSat, 86),
            surfaceContainerHighest: hslToRgbStr(h, surfSat, 82),
            onSurface: hslToRgbStr(h, 10, 15),
            secondary: hslToRgbStr(h, 12, 40),
            onSecondary: hslToRgbStr(h, 12, 98),
            outline: hslToRgbStr(h, 10, 55),
            outlineVariant: hslToRgbStr(h, 10, 82),
            primary: hslToRgbStr(h, priSat, 38),
            onPrimary: hslToRgbStr(h, 0, 98),
            primaryContainer: hslToRgbStr(h, priSat, 85),
            onPrimaryContainer: hslToRgbStr(h, priSat, 18)
        };
    }
}

function applyTheme(mode, colorHex) {
    const tokens = generateDynamicM3Palette(colorHex, mode);
    const root = document.documentElement.style;

    root.setProperty('--m3-primary-hex', colorHex);
    root.setProperty('--m3-surface', tokens.surface);
    root.setProperty('--m3-surface-dim', tokens.surfaceDim);
    root.setProperty('--m3-surface-bright', tokens.surfaceBright);
    root.setProperty('--m3-surface-container-lowest', tokens.surfaceContainerLowest);
    root.setProperty('--m3-surface-container-low', tokens.surfaceContainerLow);
    root.setProperty('--m3-surface-container', tokens.surfaceContainer);
    root.setProperty('--m3-surface-container-high', tokens.surfaceContainerHigh);
    root.setProperty('--m3-surface-container-highest', tokens.surfaceContainerHighest);
    root.setProperty('--m3-on-surface', tokens.onSurface);
    root.setProperty('--m3-secondary', tokens.secondary);
    root.setProperty('--m3-on-secondary', tokens.onSecondary);
    root.setProperty('--m3-outline', tokens.outline);
    root.setProperty('--m3-outline-variant', tokens.outlineVariant);

    root.setProperty('--m3-primary', tokens.primary);
    root.setProperty('--m3-on-primary', tokens.onPrimary);
    root.setProperty('--m3-primary-container', tokens.primaryContainer);
    root.setProperty('--m3-on-primary-container', tokens.onPrimaryContainer);

    if (mode === 'light') {
        document.documentElement.classList.remove('dark');
    } else {
        document.documentElement.classList.add('dark');
    }

    currentThemeMode = mode;
    currentThemeColor = colorHex;

    try {
        localStorage.setItem('zib_theme_mode', mode);
        localStorage.setItem('zib_theme_color', colorHex);
    } catch (e) {}
}

(function initThemeEarly() {
    let savedMode = 'dark';
    let savedColor = '#8C694D';
    try {
        savedMode = localStorage.getItem('zib_theme_mode') || 'dark';
        savedColor = localStorage.getItem('zib_theme_color') || '#8C694D';
    } catch (e) {}
    applyTheme(savedMode, savedColor);
})();




const KP_API_KEY = '8c8e1a50-6322-4135-8875-5d40a5420d86';
const API_HEADERS = { 'X-API-KEY': KP_API_KEY, 'Content-Type': 'application/json' };

const fallbackPoster = 'https://placehold.co/400x600/181614/e2dcd6?text=Постер+не+найден';

const NAV_TAB_ORDER = ['home', 'popular', 'collections', 'profile', 'search', 'settings'];
let currentActiveTab = 'home';

let currentMode = 'external_sspoisk';
let activeMovieId = null;
let activeMovieType = 'FILM';
let searchDebounceTimer = null;

function setThemeMode(mode) {
    applyTheme(mode, currentThemeColor);
    updateSettingsUIActiveStates();
}

function setThemeColor(hexColor) {
    applyTheme(currentThemeMode, hexColor);
    updateSettingsUIActiveStates();
}

function updateSettingsUIActiveStates() {
    document.querySelectorAll('[data-ui-option]').forEach(sw => {
        sw.setAttribute('aria-checked', String(getUiOption(sw.dataset.uiOption)));
    });

    ['dark', 'light'].forEach(mode => {
        const btn = document.getElementById('theme-mode-btn-' + mode);
        if (!btn) return;
        if (mode === currentThemeMode) {
            btn.classList.add('border-m3-primary', 'bg-m3-primaryContainer', 'text-m3-onPrimaryContainer', 'is-selected');
            btn.classList.remove('border-m3-outlineVariant/30', 'text-m3-secondary');
        } else {
            btn.classList.remove('border-m3-primary', 'bg-m3-primaryContainer', 'text-m3-onPrimaryContainer', 'is-selected');
            btn.classList.add('border-m3-outlineVariant/30', 'text-m3-secondary');
        }
    });

    document.querySelectorAll('.color-swatch-btn').forEach(btn => {
        const btnColor = btn.getAttribute('data-color');
        const check = btn.querySelector('.check-icon');
        if (btnColor && btnColor.toLowerCase() === currentThemeColor.toLowerCase()) {
            btn.classList.add('border-m3-onSurface', 'scale-110', 'shadow-lg');
            if (check) check.classList.remove('hidden');
        } else {
            btn.classList.remove('border-m3-onSurface', 'scale-110', 'shadow-lg');
            if (check) check.classList.add('hidden');
        }
    });

    const picker = document.getElementById('custom-color-picker');
    const hexLabel = document.getElementById('custom-hex-label');
    if (picker) picker.value = currentThemeColor;
    if (hexLabel) hexLabel.innerText = currentThemeColor.toUpperCase();
}




const UI_OPTIONS = {
    navHover: { storageKey: 'zibUiNavHover', defaultOn: true, offClass: 'no-nav-hover' },
    recommendationCaptions: { storageKey: 'zibUiRecommendationCaptions', defaultOn: false }
};

function getUiOption(name) {
    const o = UI_OPTIONS[name];
    const v = localStorage.getItem(o.storageKey);
    return v === null ? o.defaultOn : v === '1';
}

function applyUiOptions() {
    for (const name of Object.keys(UI_OPTIONS)) {
        const { offClass } = UI_OPTIONS[name];
        if (offClass) document.documentElement.classList.toggle(offClass, !getUiOption(name));
    }
}

function toggleUiOption(name) {
    localStorage.setItem(UI_OPTIONS[name].storageKey, getUiOption(name) ? '0' : '1');
    applyUiOptions();
    updateSettingsUIActiveStates();
}

// toggleSettingsFolder раскрывает папку с настройками кастомизации.
function toggleSettingsFolder(btn) {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const card = btn.parentElement;
    const folder = card ? card.querySelector('.settings-folder') : null;
    if (folder) folder.classList.toggle('is-open', open);
}

applyUiOptions();


function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
}

function closeModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.remove('is-open');
    m.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.zib-modal.is-open')) document.body.style.overflow = '';
}

function closeAllModals() {
    document.querySelectorAll('.zib-modal.is-open').forEach(m => closeModal(m.id));
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAllModals(); });


function formatSiteInfo(text) {
    return esc(text).replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-m3-primary font-semibold underline underline-offset-2 hover:text-m3-onSurface transition-colors break-all">$1</a>'
    );
}

function openSiteInfo() {
    document.getElementById('info-modal-title').textContent = SITE_INFO_TITLE;
    const body = document.getElementById('info-modal-body');
    body.innerHTML = SITE_INFO_TEXT
        .split(/\n\s*\n/)
        .map(par => `<p>${formatSiteInfo(par.trim()).replace(/\n/g, '<br>')}</p>`)
        .join('');
    openModal('info-modal');
}

let currentPosterFull = '';
let currentPosterTitle = '';
let resetPosterZoom;

function initPosterZoom(img) {
    const viewer = document.getElementById('poster-viewer');
    const frame = img.parentElement;
    const pointers = new Map();
    let scale = 1, x = 0, y = 0;

    function render() {
        const bounds = frame.getBoundingClientRect();
        const viewport = viewer.getBoundingClientRect();
        const limitX = scale > 1 ? Math.max(0, (bounds.width * scale - viewport.width) / 2) : 0;
        const extraHeight = bounds.height * (scale - 1) / 2;
        const alignTop = viewport.top - bounds.top + extraHeight;
        const alignBottom = viewport.bottom - bounds.bottom - extraHeight;
        x = Math.max(-limitX, Math.min(limitX, x));
        y = alignTop > alignBottom ? Math.max(alignBottom, Math.min(alignTop, y))
            : Math.max(alignTop, Math.min(alignBottom, 0));
        if (scale === 1) x = y = 0;
        img.style.transform = scale === 1 ? '' : `translate(${x}px, ${y}px) scale(${scale})`;
        img.classList.toggle('is-zoomed', scale > 1);
    }

    function zoom(nextScale, fromX, fromY, toX = fromX, toY = fromY) {
        const bounds = frame.getBoundingClientRect();
        const centerX = bounds.left + bounds.width / 2;
        const centerY = bounds.top + bounds.height / 2;
        nextScale = Math.max(1, Math.min(5, nextScale));
        const ratio = nextScale / scale;
        x = toX - centerX - (fromX - centerX - x) * ratio;
        y = toY - centerY - (fromY - centerY - y) * ratio;
        scale = nextScale;
        render();
    }

    viewer.addEventListener('wheel', e => {
        if (!viewer.classList.contains('is-open')) return;
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewer.clientHeight : 1);
        e.preventDefault();
        zoom(scale * Math.exp(-delta * .002), e.clientX, e.clientY);
    }, { passive: false });

    img.addEventListener('dblclick', e => zoom(scale > 1 ? 1 : 2, e.clientX, e.clientY));

    viewer.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('button') || pointers.size >= 2) return;
        if (e.target !== img && !(e.pointerType === 'touch' && pointers.size === 1)) return;
        if (pointers.size && e.pointerType !== 'touch') return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        img.setPointerCapture(e.pointerId);
    });

    img.addEventListener('pointermove', e => {
        const previous = pointers.get(e.pointerId);
        if (!previous) return;
        const other = pointers.size === 2 && [...pointers].find(([id]) => id !== e.pointerId)[1];
        const point = { x: e.clientX, y: e.clientY };
        pointers.set(e.pointerId, point);
        if (other) {
            const distance = Math.hypot(previous.x - other.x, previous.y - other.y);
            const nextDistance = Math.hypot(point.x - other.x, point.y - other.y);
            zoom(scale * nextDistance / Math.max(1, distance),
                (previous.x + other.x) / 2, (previous.y + other.y) / 2,
                (point.x + other.x) / 2, (point.y + other.y) / 2);
        } else if (scale > 1) {
            x += point.x - previous.x;
            y += point.y - previous.y;
            render();
        }
    });

    const release = e => pointers.delete(e.pointerId);
    img.addEventListener('pointerup', release);
    img.addEventListener('pointercancel', release);
    img.addEventListener('lostpointercapture', release);
    img.addEventListener('load', render);
    window.addEventListener('resize', render);

    return () => {
        for (const id of pointers.keys()) {
            if (img.hasPointerCapture(id)) img.releasePointerCapture(id);
        }
        pointers.clear();
        scale = 1;
        render();
    };
}

function openPosterViewer() {
    const thumb = document.getElementById('player-poster-img');
    const img = document.getElementById('poster-viewer-img');
    const thumbSrc = thumb ? thumb.src : '';
    resetPosterZoom ??= initPosterZoom(img);
    resetPosterZoom();
    img.onerror = () => { img.onerror = null; img.src = thumbSrc || fallbackPoster; };
    img.src = currentPosterFull || thumbSrc || fallbackPoster;
    document.getElementById('poster-viewer-caption').textContent = currentPosterTitle;
    openModal('poster-viewer');
}




const ROUTE_TABS = ['home', 'popular', 'collections', 'profile', 'settings'];
let routeWritesEnabled = false;
let currentRouteHash = location.hash;
let movieOpenedFromList = false;

function setRoute(hash) {
    if (!routeWritesEnabled || location.hash === hash) return;
    currentRouteHash = hash;
    location.hash = hash;
}

function parseRoute(hash) {
    const parts = String(hash || '').replace(/^#\/?/, '').split('/');
    if (parts[0] === 'movie' && /^\d{1,10}$/.test(parts[1] || '')) return { type: 'movie', id: parts[1] };
    if (ROUTE_TABS.includes(parts[0])) return { type: 'tab', tab: parts[0] };
    return { type: 'tab', tab: 'home' };
}

function isPlayerVisible() {
    const v = document.getElementById('player-view');
    return !!v && !v.classList.contains('hidden');
}


function applyRoute() {
    const r = parseRoute(location.hash);
    if (r.type === 'movie') {
        if (String(activeMovieId) !== r.id) openMoviePlayer(r.id);
        return;
    }
    const wasPlayer = isPlayerVisible();
    if (wasPlayer || currentActiveTab !== r.tab) {
        switchNavTab(r.tab);
        if (wasPlayer) restoreListState();
    }
}

window.addEventListener('hashchange', () => {
    if (location.hash === currentRouteHash) return;
    currentRouteHash = location.hash;
    closeAllModals();
    applyRoute();
});

function initHeaderLogoAutohide() {
    const logo = document.getElementById('header-logo');
    if (!logo) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const HIDE_AFTER = 10;
    const SHOW_AFTER = 16;
    const TOP_ZONE = 32;
    const LOCK_MS = 380;

    let anchorY = Math.max(0, window.scrollY);
    let lockedUntil = 0;
    let frame = 0;

    const setCollapsed = (collapsed) => {
        if (logo.classList.contains('is-collapsed') === collapsed) return;
        logo.classList.toggle('is-collapsed', collapsed);
        lockedUntil = performance.now() + LOCK_MS;
    };

    const update = () => {
        frame = 0;
        const y = Math.max(0, window.scrollY);

        if (!mq.matches) {
            logo.classList.remove('is-collapsed');
            anchorY = y;
            lockedUntil = 0;
            return;
        }

        if (performance.now() < lockedUntil) {
            anchorY = y;
            return;
        }

        if (y <= TOP_ZONE) {
            setCollapsed(false);
            anchorY = y;
            return;
        }

        const dy = y - anchorY;
        if (dy >= HIDE_AFTER) {
            setCollapsed(true);
            anchorY = y;
        } else if (dy <= -SHOW_AFTER) {
            setCollapsed(false);
            anchorY = y;
        }
    };

    const onScroll = () => {
        if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    mq.addEventListener('change', () => {
        anchorY = Math.max(0, window.scrollY);
        lockedUntil = 0;
        update();
    });
    update();
}

// initLogoEasterEgg: несколько быстрых нажатий на иконку запускают MD3-загрузку.
// Треугольник остаётся поверх вращающихся фигур.
function initLogoEasterEgg() {
    const icon = document.getElementById('logo-icon');
    const logo = document.getElementById('header-logo');
    if (!icon || !logo) return;
    const WINDOW_MS = 1300;
    const NEEDED = 3;
    const SHOW_MS = 4500;
    let taps = [];
    icon.addEventListener('click', () => {
        const now = Date.now();
        taps = taps.filter(t => now - t < WINDOW_MS);
        taps.push(now);
        if (taps.length < NEEDED) return;
        taps = [];
        if (!logo.classList.contains('is-loading')) {
            _zLogoLastNow = performance.now();
            _zLogoPhase = _zLogoAngle = 0;
            _zLogoBoost = 0;
        }
        _zLogoUntil = performance.now() + SHOW_MS;
        logo.classList.add('is-loading');
        zibLoaderStart();
    });

    const releaseLogo = () => { _zLogoPressed = false; };
    icon.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        _zLogoPressed = true;
        try { icon.setPointerCapture(e.pointerId); } catch (err) { /* не критично */ }
    });
    icon.addEventListener('pointercancel', releaseLogo);
    icon.addEventListener('lostpointercapture', releaseLogo);
    window.addEventListener('pointerup', releaseLogo);
    window.addEventListener('blur', releaseLogo);
}

window.onload = function() {
    initTokenRotationWave();

    const initialRoute = parseRoute(location.hash);
    let baseTab = initialRoute.type === 'tab' ? initialRoute.tab : sessionStorage.getItem('zibBackTab');
    if (!ROUTE_TABS.includes(baseTab)) baseTab = 'home';
    switchNavTab(baseTab);
    initSliderFades();
    initSliderArrows();
    initSliderMouse();
    initHeaderLogoAutohide();
    initLogoEasterEgg();
    initTabSwipeNavigation();
    loadHomeData();
    renderHistory();
    initAuth();
    updateSettingsUIActiveStates();

    document.addEventListener('click', function(e) {
        if (!e.target.closest('.group')) {
            document.getElementById('search-suggestions').classList.add('hidden');
        }
    });

    window.addEventListener('resize', () => {
        updateNavIndicator(currentActiveTab);
    });

    routeWritesEnabled = true;
    if (initialRoute.type === 'movie') {
        openMoviePlayer(initialRoute.id);
        movieOpenedFromList = false;
    }
};



function updateSliderFade(el) {
    const first = el.firstElementChild, last = el.lastElementChild;
    if (!first || !last) return;

    const box = el.getBoundingClientRect();

    // Растворяем карточки у краёв маской, а не тёмной накладкой поверх них.
    el.style.setProperty('--slider-fade-l', first.getBoundingClientRect().left < box.left - 2 ? '2rem' : '0px');
    el.style.setProperty('--slider-fade-r', last.getBoundingClientRect().right > box.right + 2 ? '2rem' : '0px');
}

function initSliderFades() {
    document.querySelectorAll('.fade-slider').forEach(el => {
        let frame = null;
        el.addEventListener('scroll', () => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = null;
                updateSliderFade(el);
            });
        }, { passive: true });
        new ResizeObserver(() => updateSliderFade(el)).observe(el);
        new MutationObserver(() => updateSliderFade(el)).observe(el, { childList: true });
        updateSliderFade(el);
    });
    window.addEventListener('resize', () => {
        document.querySelectorAll('.fade-slider').forEach(updateSliderFade);
    });

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => document.querySelectorAll('.fade-slider').forEach(updateSliderFade));
    }
}


function initSliderArrows() {
    const NEAR = 140;
    const MIN_OPACITY = 0.25;
    let ticking = false, mx = 0, my = 0;

    function update() {
        ticking = false;
        document.querySelectorAll('.slider-arrow').forEach(btn => {

            const wrapper = btn.closest('[class*="group/slider"]') || btn.parentElement;
            if (!wrapper || !wrapper.matches(':hover')) {
                btn.style.opacity = '0';
                return;
            }
            const r = btn.getBoundingClientRect();
            if (!r.width) return;
            const dx = mx - (r.left + r.width / 2);
            const dy = my - (r.top + r.height / 2);
            const dist = Math.max(0, Math.hypot(dx, dy) - r.width / 2);
            const t = Math.max(0, 1 - dist / NEAR);
            btn.style.opacity = (MIN_OPACITY + (1 - MIN_OPACITY) * t).toFixed(2);
        });
    }

    document.addEventListener('mousemove', e => {
        mx = e.clientX; my = e.clientY;
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });



    document.querySelectorAll('[class*="group/slider"]').forEach(wrapper => {
        wrapper.addEventListener('mouseleave', () => {
            wrapper.querySelectorAll('.slider-arrow').forEach(b => b.style.opacity = '0');
        });
    });


    document.querySelectorAll('.slider-arrow').forEach(b => b.style.opacity = '0');
}

function initSliderMouse() {
    document.querySelectorAll('.fade-slider').forEach(slider => {
        let active = false;
        let dragging = false;
        let startX = 0;
        let startY = 0;
        let startLeft = 0;
        let pointerId = null;
        let suppressClick = false;
        let lastX = 0;
        let lastT = 0;
        let velocity = 0;
        let momentumFrame = null;
        let momentumLast = 0;
        let wheelTarget = 0;
        let wheelFrame = null;
        let wheelLast = 0;

        const maxScroll = () => Math.max(0, slider.scrollWidth - slider.clientWidth);
        const clamp = v => Math.max(0, Math.min(maxScroll(), v));

        const finishMotion = () => {
            if (!momentumFrame && !wheelFrame) slider.classList.remove('is-gliding');
        };

        const stopMomentum = () => {
            if (momentumFrame) cancelAnimationFrame(momentumFrame);
            momentumFrame = null;
            momentumLast = 0;
            finishMotion();
        };

        const stopWheel = () => {
            if (wheelFrame) cancelAnimationFrame(wheelFrame);
            wheelFrame = null;
            wheelLast = 0;
            finishMotion();
        };

        const glide = now => {
            momentumFrame = null;
            const dt = momentumLast ? Math.min(50, now - momentumLast) : 16.67;
            momentumLast = now;
            if (Math.abs(velocity) < 0.02) { finishMotion(); return; }
            const before = slider.scrollLeft;
            slider.scrollLeft = clamp(before + velocity * dt);
            if (slider.scrollLeft === before) { velocity = 0; finishMotion(); return; }
            velocity *= Math.pow(0.92, dt / 16.67);
            momentumFrame = requestAnimationFrame(glide);
        };

        const settleWheel = now => {
            wheelFrame = null;
            const dt = wheelLast ? Math.min(50, now - wheelLast) : 16.67;
            wheelLast = now;
            const diff = wheelTarget - slider.scrollLeft;
            if (Math.abs(diff) < 1) {
                slider.scrollLeft = wheelTarget;
                finishMotion();
                return;
            }
            const step = diff * (1 - Math.pow(0.84, dt / 16.67));
            slider.scrollLeft += Math.abs(step) < 1 ? Math.sign(diff) : step;
            wheelFrame = requestAnimationFrame(settleWheel);
        };

        slider.addEventListener('dragstart', e => e.preventDefault());

        slider.addEventListener('click', e => {
            if (!suppressClick) return;
            suppressClick = false;
            e.preventDefault();
            e.stopPropagation();
        }, true);

        slider.addEventListener('pointerdown', e => {
            stopMomentum();
            stopWheel();
            velocity = 0;
            if (e.pointerType === 'touch' || e.button !== 0) return;
            active = true;
            dragging = false;
            startX = e.clientX;
            startY = e.clientY;
            startLeft = slider.scrollLeft;
            wheelTarget = slider.scrollLeft;
            lastX = e.clientX;
            lastT = performance.now();
            pointerId = e.pointerId;
        });

        slider.addEventListener('pointermove', e => {
            if (!active || e.pointerId !== pointerId) return;
            if (e.buttons === 0) { finishDrag(e); return; }
            if (!dragging) {
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
                dragging = true;
                startX = e.clientX;
                startY = e.clientY;
                startLeft = slider.scrollLeft;
                lastX = e.clientX;
                lastT = performance.now();
                velocity = 0;
                slider.classList.add('is-dragging');
                slider.setPointerCapture(pointerId);
                return;
            }
            const now = performance.now();
            const dt = Math.max(1, now - lastT);
            const instant = -(e.clientX - lastX) / dt;
            velocity = velocity * 0.7 + instant * 0.3;
            lastX = e.clientX;
            lastT = now;
            e.preventDefault();
            slider.scrollLeft = clamp(startLeft - (e.clientX - startX));
        });

        const finishDrag = e => {
            if (!active || (e && e.pointerId !== pointerId)) return;
            active = false;
            pointerId = null;
            slider.classList.remove('is-dragging');
            if (!dragging) return;
            dragging = false;
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 300);
            if (performance.now() - lastT > 90) velocity = 0;
            if (Math.abs(velocity) > 0.02) {
                stopMomentum();
                slider.classList.add('is-gliding');
                momentumLast = 0;
                momentumFrame = requestAnimationFrame(glide);
            }
        };

        slider.addEventListener('pointerup', finishDrag);
        slider.addEventListener('pointercancel', finishDrag);
        slider.addEventListener('pointerleave', e => {
            if (!dragging) finishDrag(e);
        });

        slider.addEventListener('wheel', e => {
            if (e.ctrlKey) return;
            const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
            if (!raw) return;
            const delta = e.deltaMode === 1 ? raw * 18 : raw;
            const max = maxScroll();
            if (max <= 0) return;
            const base = wheelFrame ? wheelTarget : slider.scrollLeft;
            if ((delta < 0 && base <= 0) || (delta > 0 && base >= max - 1)) return;
            e.preventDefault();
            stopMomentum();
            velocity = 0;
            slider.classList.add('is-gliding');
            wheelTarget = clamp(base + delta * 1.15);
            if (!wheelFrame) {
                wheelLast = 0;
                wheelFrame = requestAnimationFrame(settleWheel);
            }
        }, { passive: false });
    });
}

function createMovieCard(movie, isSlider = false, opts = {}) {
    const mId = movie.kinopoiskId || movie.filmId;
    const hasRating = movie.ratingKinopoisk || movie.ratingImdb || movie.rating;
    const rating = hasRating || (opts.metaPending ? '…' : '—');
    const year = movie.year || (opts.metaPending ? '…' : 'Н/Д');
    const metaMissing = !movie.year || !hasRating;
    const name = esc(movie.nameRu || movie.nameOriginal || movie.nameEn || 'Без названия');
    const isFav = favIds.has(String(mId));
    const slim = slimMovie(movie);
    if (slim) movieRegistry.set(String(mId), slim);

    const widthClass = isSlider ? 'w-36 sm:w-44 shrink-0' : 'w-full';
    const shadowClass = isSlider ? 'slider-card' : 'shadow-md hover:shadow-xl';

    return `
    <div onclick="openMoviePlayer('${mId}')" data-mid="${mId}"${metaMissing ? ' data-meta-missing' : ''} class="${isSlider ? '' : 'grid-card '}${widthClass} group relative bg-m3-surfaceContainer p-2 sm:p-3 rounded-3xl border border-m3-outlineVariant/20 hover:border-m3-outlineVariant/50 ${shadowClass} transition-all duration-300 cursor-pointer flex flex-col justify-between h-full">
        <div class="relative aspect-[2/3] rounded-2xl overflow-hidden mb-3 bg-m3-surfaceContainerLowest">
            <img src="https://st.kp.yandex.net/images/film_big/${mId}.jpg" alt="${name}"
                 referrerpolicy="no-referrer" loading="lazy" decoding="async"
                 onerror="this.onerror=null; this.src='${fallbackPoster}';"
                 class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
            <div data-meta-rating class="absolute top-2 right-2 bg-black/80 px-2 py-0.5 rounded-md text-[10px] font-bold text-amber-300 border border-white/10 shadow">
                ★ ${rating}
            </div>
            <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div class="w-12 h-12 rounded-full bg-m3-primary text-m3-onPrimary flex items-center justify-center shadow-xl transform scale-75 group-hover:scale-100 transition-transform">
                    <i class="fa-solid fa-play ml-0.5"></i>
                </div>
            </div>
            ${denyFavoritesEdit() ? '' : `<button type="button" data-fav="${mId}" aria-label="Избранное" onclick="event.stopPropagation(); toggleFavorite('${mId}')" class="fav-btn ${isFav ? 'is-fav' : ''} absolute top-2 left-2 z-10 w-7 h-7 rounded-full bg-black/70 border border-white/10 flex items-center justify-center text-xs cursor-pointer">
                <i class="${isFav ? 'fa-solid text-rose-400' : 'fa-regular text-white'} fa-heart"></i>
            </button>`}
            ${opts.removable && canEdit() && !denyHistory() && !denyHistoryDelete() ? `<button type="button" title="Убрать из истории" aria-label="Убрать из истории" onclick="event.stopPropagation(); removeFromHistory('${mId}', this)" class="hist-remove-btn absolute bottom-2 right-2 z-10 w-7 h-7 rounded-full bg-black/70 hover:bg-red-500/80 border border-white/10 flex items-center justify-center text-xs text-white cursor-pointer"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
        <div class="flex-grow flex flex-col justify-end">
            <h3 class="font-bold text-xs sm:text-sm text-m3-onSurface line-clamp-2 group-hover:text-m3-primary transition-colors leading-tight">${name}</h3>
            <div class="flex items-center justify-between text-[10px] sm:text-[11px] text-m3-outline mt-1.5">
                <span data-meta-year>${year}</span>
            </div>
        </div>
    </div>
    `;
}

function hideMainView(el) {
    if (!el) return;
    el.classList.add('hidden');
}

function showMainView(el, direction = 'right') {
    if (!el) return;
    el.classList.remove('hidden');
    const enterClass = direction === 'left' ? 'view-enter-left' : 'view-enter-right';
    el.classList.add(enterClass);
    void el.offsetWidth;
    requestAnimationFrame(() => {
        el.classList.remove(enterClass);
    });
}

function stopPlayer() {
    const wrapper = document.getElementById('player-wrapper');
    if (wrapper) wrapper.innerHTML = '';
    activeMovieId = null;
}

let navAnimFrame = null;

function updateNavIndicator(tabName) {
    const activeBtn = document.getElementById('nav-btn-' + tabName);
    const indicator = document.getElementById('nav-indicator');
    if (!activeBtn || !indicator) return;

    indicator.style.opacity = '1';


    if (window.innerWidth >= 640) {
        if (navAnimFrame) { cancelAnimationFrame(navAnimFrame); navAnimFrame = null; }
        indicator.style.transition = '';
        indicator.style.width = activeBtn.offsetWidth + 'px';
        indicator.style.left = activeBtn.offsetLeft + 'px';
        return;
    }



    const nav = activeBtn.closest('nav');
    indicator.style.transition = 'none';

    let curL = parseFloat(indicator.style.left) || 0;
    let curW = parseFloat(indicator.style.width) || 0;
    if (curW === 0) {
        curL = activeBtn.offsetLeft;
        curW = activeBtn.offsetWidth;
    }

    if (navAnimFrame) cancelAnimationFrame(navAnimFrame);
    const start = performance.now();

    function step(now) {
        const btn = document.getElementById('nav-btn-' + currentActiveTab) || activeBtn;
        const tl = btn.offsetLeft, tw = btn.offsetWidth;
        curL += (tl - curL) * 0.2;
        curW += (tw - curW) * 0.2;
        indicator.style.left = curL + 'px';
        indicator.style.width = curW + 'px';


        if (nav && nav.scrollWidth > nav.clientWidth) {
            const want = tl - (nav.clientWidth - tw) / 2;
            nav.scrollLeft += (want - nav.scrollLeft) * 0.2;
        }

        const settled = Math.abs(tl - curL) < 0.5 && Math.abs(tw - curW) < 0.5;
        if (now - start < 450 || !settled) {
            navAnimFrame = requestAnimationFrame(step);
        } else {
            indicator.style.left = tl + 'px';
            indicator.style.width = tw + 'px';
            navAnimFrame = null;
        }
    }
    navAnimFrame = requestAnimationFrame(step);
}

function initTabSwipeNavigation() {
    const main = document.getElementById('main-content');
    if (!main) return;

    let start = null;
    main.addEventListener('touchstart', e => {
        if (e.touches.length !== 1 || activeMovieId) { start = null; return; }
        const target = e.target;
        if (target.closest('button, a, input, textarea, select, [role="button"], .fade-slider, #poster-viewer, #player-view')) {
            start = null;
            return;
        }
        const touch = e.touches[0];
        start = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });

    main.addEventListener('touchend', e => {
        if (!start || e.changedTouches.length !== 1) { start = null; return; }
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        start = null;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

        const tabs = NAV_TAB_ORDER.filter(tab => {
            const button = document.getElementById('nav-btn-' + tab);
            return button && !button.classList.contains('hidden');
        });
        const index = tabs.indexOf(currentActiveTab);
        const next = tabs[index + (dx < 0 ? 1 : -1)];
        if (next) switchNavTab(next);
    }, { passive: true });

    main.addEventListener('touchcancel', () => { start = null; }, { passive: true });
}

function switchNavTab(tabName) {
    stopSessionsPolling();
    stopPlayer();
    setRoute('#/' + tabName);

    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        btn.classList.remove('text-m3-onPrimaryContainer', 'font-bold', 'is-active-tab');
        btn.classList.add('text-m3-secondary');
    });

    const activeBtn = document.getElementById('nav-btn-' + tabName);
    if (activeBtn) {
        activeBtn.classList.add('text-m3-onPrimaryContainer', 'font-bold', 'is-active-tab');
        activeBtn.classList.remove('text-m3-secondary');
    }

    updateNavIndicator(tabName);


    const fromIndex = NAV_TAB_ORDER.indexOf(currentActiveTab);
    const toIndex = NAV_TAB_ORDER.indexOf(tabName);
    const direction = toIndex >= fromIndex ? 'right' : 'left';
    currentActiveTab = tabName;

    const homeView = document.getElementById('home-view');
    const popularView = document.getElementById('popular-view');
    const searchView = document.getElementById('search-view');
    const playerView = document.getElementById('player-view');
    const genericView = document.getElementById('generic-view');
    const settingsView = document.getElementById('settings-view');
    const profileView = document.getElementById('profile-view');
    const collectionsView = document.getElementById('collections-view');

    hideMainView(profileView);
    hideMainView(collectionsView);
    if(homeView) hideMainView(homeView);
    if(popularView) hideMainView(popularView);
    if(searchView) hideMainView(searchView);
    hideMainView(playerView);
    hideMainView(genericView);
    hideMainView(settingsView);

    if (tabName === 'home') {
        if(homeView) showMainView(homeView, direction);
    } else if (tabName === 'popular') {
        if(popularView) showMainView(popularView, direction);
        loadPopularTop100();
    } else if (tabName === 'search') {
        if(searchView) showMainView(searchView, direction);
    } else if (tabName === 'settings') {
        showMainView(settingsView, direction);
        loadTokenRotation();
    } else if (tabName === 'profile') {
        showMainView(profileView, direction);
        renderProfileView();
        if (authUser && !freshToken) loadSessions();
        startSessionsPolling();
    } else if (tabName === 'collections') {
        showMainView(collectionsView, direction);
        renderCollections();
    } else {
        showMainView(genericView, direction);
        document.getElementById('generic-title').innerText = tabName === 'collections' ? 'Подборки' : 'Профиль';
        document.getElementById('generic-icon').className = tabName === 'collections' ? 'fa-solid fa-layer-group' : 'fa-solid fa-user';
    }
}


let savedListState = null;

function visibleCardById(mid) {
    return [...document.querySelectorAll('[data-mid="' + mid + '"]')].find(e => e.offsetParent !== null) || null;
}

function saveListState(kpId) {
    const playerView = document.getElementById('player-view');
    if (playerView && !playerView.classList.contains('hidden')) return;

    const card = visibleCardById(kpId);
    const sliders = {};
    document.querySelectorAll('.fade-slider').forEach(el => { sliders[el.id] = el.scrollLeft; });

    savedListState = {
        tab: currentActiveTab,
        mid: String(kpId),
        y: window.scrollY,
        offset: card ? card.getBoundingClientRect().top : null,
        sliders
    };
}

function restoreListState() {
    const st = savedListState;
    if (!st || st.tab !== currentActiveTab) return;
    savedListState = null;


    Object.keys(st.sliders).forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.scrollBehavior = 'auto';
        el.scrollLeft = st.sliders[id];
        requestAnimationFrame(() => { el.style.scrollBehavior = ''; });
    });


    const apply = () => {
        let top = st.y;
        const card = visibleCardById(st.mid);
        if (card && st.offset !== null) top = card.getBoundingClientRect().top + window.scrollY - st.offset;
        window.scrollTo({ top, behavior: 'instant' });
    };
    apply();
    requestAnimationFrame(apply);
}

function showCatalogView() {
    if (movieOpenedFromList && routeWritesEnabled) {
        movieOpenedFromList = false;
        history.back();
        return;
    }
    stopPlayer();
    switchNavTab(currentActiveTab);
    restoreListState();
}

async function loadHomeData() {
    const slider = document.getElementById('home-popular-slider');
    try {
        const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.2/films/collections?type=TOP_POPULAR_ALL&page=1`, { headers: API_HEADERS });
        if (!res.ok) throw new Error('API Error');
        const data = await res.json();

        if (data.items && data.items.length > 0) {
            rememberPopular(data.items);
            slider.innerHTML = data.items.slice(0, 15).map(movie => createMovieCard(movie, true)).join('');
        }
    } catch (err) {
        slider.innerHTML = `<div class="text-sm text-m3-outline flex items-center">${zibLoader('1.4rem', 'zib-loader-inline')}Загрузка новинок...</div>`;
    }
}






const POPULAR_FIRST_YEAR = new Date().getFullYear();
const POPULAR_LAST_YEAR = 1960;
const POPULAR_SOURCES = [{ kind: 'collection' }];
for (let y = POPULAR_FIRST_YEAR; y >= POPULAR_LAST_YEAR; y--) POPULAR_SOURCES.push({ kind: 'year', year: y });

let popularSrc = 0;
let popularNextPage = 1;
let popularTotalPages = null;
let popularLoadedCount = 0;
let popularLoadingMore = false;
let popularInitLoading = false;
let popularSeen = new Set();

function resetPopularState() {
    popularSrc = 0;
    popularNextPage = 1;
    popularTotalPages = null;
    popularLoadedCount = 0;
    popularSeen = new Set();
}

function popularExhausted() {
    return popularSrc >= POPULAR_SOURCES.length;
}

function advancePopularSource() {
    popularSrc++;
    popularNextPage = 1;
    popularTotalPages = null;
}

function popularPageUrl(src, page) {
    const base = 'https://kinopoiskapiunofficial.tech/api/v2.2/films';
    if (src.kind === 'collection') return `${base}/collections?type=TOP_POPULAR_ALL&page=${page}`;
    return `${base}?order=NUM_VOTE&type=ALL&yearFrom=${src.year}&yearTo=${src.year}&page=${page}`;
}


async function fetchPopularBatch(minItems = 100) {
    const out = [];

    while (out.length < minItems && !popularExhausted()) {
        const src = POPULAR_SOURCES[popularSrc];


        let pagesToFetch = 1;
        if (popularTotalPages !== null) {
            pagesToFetch = Math.min(5, popularTotalPages - popularNextPage + 1);
            if (pagesToFetch <= 0) { advancePopularSource(); continue; }
        }

        let failed = 0;
        const promises = [];
        for (let i = popularNextPage; i < popularNextPage + pagesToFetch; i++) {
            promises.push(
                fetch(popularPageUrl(src, i), { headers: API_HEADERS })
                    .then(res => res.json())
                    .catch(() => { failed++; return { items: [] }; })
            );
        }

        const results = await Promise.all(promises);
        if (failed === pagesToFetch) throw new Error('network');

        let gotAny = false;
        results.forEach(data => {
            if (typeof data.totalPages === 'number') popularTotalPages = data.totalPages;
            (data.items || []).forEach(movie => {
                const id = movie.kinopoiskId || movie.filmId;
                if (!id || popularSeen.has(id)) return;
                popularSeen.add(id);
                rememberPopular([movie]);
                out.push(movie);
                gotAny = true;
            });
        });

        popularNextPage += pagesToFetch;


        if (popularTotalPages === null || popularNextPage > popularTotalPages || (!gotAny && results.every(d => !(d.items && d.items.length)))) {
            advancePopularSource();
        }
    }

    return out;
}

function updatePopularCountLabel() {
    const countLabel = document.getElementById('catalog-count-label');
    if (countLabel) countLabel.innerHTML = `Найдено позиций: ${popularLoadedCount}`;
}

function removeLoadMoreButton() {
    const wrap = document.getElementById('popular-load-more-wrap');
    if (wrap) wrap.remove();
}

function renderLoadMoreButton() {
    removeLoadMoreButton();
    if (popularExhausted()) return;

    const grid = document.getElementById('movies-grid-container');
    const wrap = document.createElement('div');
    wrap.id = 'popular-load-more-wrap';
    wrap.className = 'col-span-full flex justify-center pt-2 pb-4';
    wrap.innerHTML = `<button id="popular-load-more-btn" onclick="loadMorePopular()" class="px-6 py-3 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-primary hover:text-m3-onPrimary text-m3-onSurface font-semibold text-sm transition-colors duration-300 border border-m3-outlineVariant/30 flex items-center gap-2 cursor-pointer">
        <i class="fa-solid fa-plus"></i> Ещё
    </button>`;
    grid.appendChild(wrap);
}

async function loadPopularTop100() {
    const grid = document.getElementById('movies-grid-container');

    if (popularLoadedCount > 0 || popularInitLoading) return;
    popularInitLoading = true;

    resetPopularState();

    grid.innerHTML = `<div class="col-span-full text-center py-10">${zibLoader('2.75rem')}<span class="ml-3 text-m3-outline text-sm block mt-2">Сбор данных...</span></div>`;
    try {
        const items = await fetchPopularBatch(100);

        if (items.length > 0) {
            grid.innerHTML = items.map(movie => createMovieCard(movie, false)).join('');
            popularLoadedCount = items.length;
            updatePopularCountLabel();
            renderLoadMoreButton();
        } else {
            grid.innerHTML = `<div class="col-span-full text-center py-10 text-m3-outline text-sm">Нет данных.</div>`;
        }
    } catch (err) {
        grid.innerHTML = `<div class="col-span-full text-center py-10 text-m3-outline text-sm">Ошибка сети.</div>`;
    } finally {
        popularInitLoading = false;
    }
}

async function loadMorePopular() {
    if (popularLoadingMore) return;
    if (popularExhausted()) { removeLoadMoreButton(); return; }

    popularLoadingMore = true;
    const btn = document.getElementById('popular-load-more-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${zibLoader('1.1em', 'zib-loader-inline')} Загрузка...`;
    }

  try {
        const items = await fetchPopularBatch(100);
        const grid = document.getElementById('movies-grid-container');

        removeLoadMoreButton();

        if (items.length > 0) {
            grid.insertAdjacentHTML('beforeend', items.map(movie => createMovieCard(movie, false)).join(''));
            popularLoadedCount += items.length;
        }

        updatePopularCountLabel();
        renderLoadMoreButton();
    } catch (err) {
        renderLoadMoreButton();
    } finally {
        popularLoadingMore = false;
    }
}



const ZIB_API = (() => {
    const custom = localStorage.getItem('zib_api_base') || BACKEND_URL;
    if (custom) return custom.replace(/\/$/, '');
    return location.protocol === 'file:' ? 'http://localhost:3000' : '';
})();

const HISTORY_LIMIT = 20;
const movieRegistry = new Map();
localStorage.removeItem('zibToken');
let authToken = localStorage.getItem('zibSession') || null;
let sessionsList = [];
let sessionsCanManage = false;
let sessionsState = 'idle';
let sessionsSig = '';
let sessionsPollTimer = null;
let sessionsReqSeq = 0;
let authUser = null;
let authHistory = [];
const LOCAL_FAVORITES_KEY = 'zibLocalFavorites';
let favorites = getLocalFavorites();
let favIds = new Set(favorites.map(m => String(m.kinopoiskId)));
const pendingFavoriteEdits = new Set();
let profileMode = 'create';
let profileError = '';
let profileBusy = false;
let freshToken = null;
let sessionSettingsIds = new Set();
let sessionRolePickerIds = new Set();
let sessionPermsIds = new Set();
let historySaveWarned = false;

const ROLE_LABELS = { admin: 'Администратор', user: 'Пользователь', guest: 'Гость' };

// Пресеты разрешений: при выборе роли переключатели выставляются автоматически.
const ROLE_PRESETS = {
    admin: { favorites: true, favoritesEdit: true, history: true, historySave: true, historyDelete: true, tokenView: true, tokenChange: true },
    user:  { favorites: true, favoritesEdit: true, history: true, historySave: true, historyDelete: true, tokenView: false, tokenChange: false },
    guest: { favorites: true, favoritesEdit: false, history: true, historySave: true, historyDelete: false, tokenView: false, tokenChange: false }
};
const ROLE_HINTS = {
    admin: 'Полный доступ, включая токен',
    user: 'История и избранное без доступа к токену',
    guest: 'Только просмотр истории и избранного'
};

function authRole() {
    return (authUser && authUser.role) || 'user';
}

function canEdit() {
    if (!authUser) return true;
    const role = authRole();
    return role === 'admin' || role === 'user';
}

function denyFavorites() {
    return !!(authUser && authUser.denyFavorites);
}

function denyFavoritesEdit() {
    return denyFavorites() || !!(authUser && authUser.denyFavoritesEdit);
}

function denyHistory() {
    return !!(authUser && authUser.denyHistory);
}

function denyHistorySave() {
    return !!(authUser && authUser.denyHistorySave);
}

function denyHistoryDelete() {
    return !!(authUser && authUser.denyHistoryDelete);
}

function denyTokenView() {
    return !!(authUser && authUser.denyTokenView);
}

function denyTokenChange() {
    return !!(authUser && authUser.denyTokenChange);
}

function updateRoleControls() {
    const locked = !!authUser && !canEdit();
    document.querySelectorAll('[data-edit-only]').forEach(el => el.classList.toggle('hidden', locked));
    document.querySelectorAll('[data-delete-only]').forEach(el => el.classList.toggle('hidden', locked || denyHistoryDelete()));
    document.body.classList.toggle('no-favorites', denyFavorites());
    document.body.classList.toggle('no-favorites-edit', denyFavoritesEdit());
    renderTokenRotation();
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function slimMovie(m) {
    const id = Number(m && (m.kinopoiskId || m.filmId));
    if (!Number.isInteger(id) || id <= 0) return null;
    const out = { kinopoiskId: id };
    ['nameRu', 'nameOriginal', 'nameEn'].forEach(k => { if (m[k]) out[k] = m[k]; });
    if (m.year) out.year = m.year;
    const r = m.ratingKinopoisk ?? m.rating;
    if (r !== undefined && r !== null && r !== '' && !isNaN(Number(r))) out.ratingKinopoisk = Number(r);
    return out;
}

function getLocalFavorites() {
    try {
        const stored = JSON.parse(localStorage.getItem(LOCAL_FAVORITES_KEY) || '[]');
        if (Array.isArray(stored)) return stored.map(slimMovie).filter(Boolean);
    } catch { }
    return [];
}

async function apiFetch(path, { method = 'GET', body, token = authToken } = {}) {
    if (!ZIB_API && /\.github\.io$/.test(location.hostname)) {
        throw Object.assign(new Error('Не указан адрес сервера. Задайте BACKEND_URL в начале script.js.'), { status: 0 });
    }
    let res;
    try {
        res = await fetch(ZIB_API + path, {
            method,
            headers: {
                ...(body ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { 'Authorization': 'Bearer ' + token } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (e) {
        throw Object.assign(new Error('Сервер профилей недоступен. Проверьте, что бэкенд запущен.'), { status: 0 });
    }
    let data = {};
    try { data = await res.json(); } catch {   }
    if (res.status === 401 && token && token === authToken) {
        clearSession();
        showToast('Сеанс завершён. Войдите снова.');
    }
    if (!res.ok) throw Object.assign(new Error(data.error || 'Ошибка сервера'), { status: res.status });
    return data;
}


let toastTimer = null;
function showToast(text, action) {
    let el = document.getElementById('zib-toast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'zib-toast';
        el.className = 'fixed bottom-6 left-1/2 z-[100] max-w-[90vw] flex items-center gap-3 px-4 py-3 rounded-2xl bg-m3-surfaceContainerHighest text-m3-onSurface text-sm border border-m3-outlineVariant/40 shadow-2xl transition-all duration-300';
        el.style.transform = 'translate(-50%, 16px)';
        el.style.opacity = '0';
        document.body.appendChild(el);
    }
    el.innerHTML = '<span>' + esc(text) + '</span>';
    if (action) {
        const b = document.createElement('button');
        b.className = 'font-bold text-m3-primary whitespace-nowrap cursor-pointer';
        b.textContent = action.label;
        b.onclick = () => { el.style.opacity = '0'; el.style.transform = 'translate(-50%, 16px)'; action.fn(); };
        el.appendChild(b);
    }
    void el.offsetWidth;
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%, 0)';
    el.style.pointerEvents = 'auto';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translate(-50%, 16px)'; el.style.pointerEvents = 'none'; }, 4000);
}


function saveAuthCache() {
    if (!authUser) return;
    try { localStorage.setItem('zibCache', JSON.stringify({ user: authUser, history: authHistory, favorites })); } catch {   }
}

function applyAccount(d) {
    authUser = d.user;
    authHistory = authUser.denyHistory ? [] : (d.history || []);
    favorites = authUser.denyFavorites ? [] : (d.favorites || []);
    favIds = new Set(favorites.map(m => String(m.kinopoiskId)));
    favorites.forEach(m => movieRegistry.set(String(m.kinopoiskId), m));
    historySaveWarned = false;
    saveAuthCache();
    updateRoleControls();
    if (currentActiveTab === 'settings') loadTokenRotation();
    renderHistory();
    refreshAllFavUI();
    updatePlayerFavBtn();
    if (currentActiveTab === 'profile' && !sessionSettingsIds.size) renderProfileView();
    if (currentActiveTab === 'collections') renderCollections();
}

async function initAuth() {
    if (!authToken) return;
    try {
        const cache = JSON.parse(localStorage.getItem('zibCache') || 'null');
        if (cache && cache.user) applyAccount(cache);
    } catch {   }
    try {
        applyAccount(await apiFetch('/api/me'));
    } catch (e) {   }
    if (currentActiveTab === 'profile' && authUser && !freshToken) loadSessions();
}

function clearSession() {
    authToken = null; authUser = null; authHistory = [];
    tokenRotationState = null;
    favorites = getLocalFavorites();
    favIds = new Set(favorites.map(m => String(m.kinopoiskId)));
    freshToken = null; sessionsList = []; sessionsCanManage = false; tokenReveal = null; tokenShown = false;
    clearTimeout(tokenClearTimer);
    sessionSettingsIds.clear(); sessionRolePickerIds.clear(); sessionPermsIds.clear(); historySaveWarned = false;
    sessionsSig = ''; sessionsReqSeq++;
    stopSessionsPolling();
    localStorage.removeItem('zibSession');
    localStorage.removeItem('zibCache');
    updateRoleControls();
    renderHistory();
    refreshAllFavUI();
    updatePlayerFavBtn();
    if (currentActiveTab === 'profile') renderProfileView();
    if (currentActiveTab === 'collections') renderCollections();
}


function getHistory() {
    if (authUser && denyHistory()) return [];
    if (authUser) return authHistory;
    try {
        const stored = JSON.parse(localStorage.getItem('zibHistory') || '[]');
        if (Array.isArray(stored)) return stored.filter(Boolean);
    } catch { }
    return [];
}

function renderHistory() {
    const slider = document.getElementById('home-history-slider');
    const history = getHistory();

    if (authUser && denyHistory()) {
        slider.innerHTML = `<div class="text-sm text-m3-outline py-6 px-4 bg-m3-surfaceContainerLow rounded-2xl w-full border border-m3-outlineVariant/20 border-dashed text-center"><i class="fa-solid fa-eye-slash mr-2 text-m3-primary"></i>Просмотр истории отключён для этого сеанса.</div>`;
    } else if (history.length === 0) {
        slider.innerHTML = `<div class="text-sm text-m3-outline py-6 px-4 bg-m3-surfaceContainerLow rounded-2xl w-full border border-m3-outlineVariant/20 border-dashed text-center">Вы еще ничего не смотрели. История пуста.</div>`;
    } else {
        slider.innerHTML = history.map(movie => createMovieCard(movie, true, { removable: true })).join('');
    }
    if (currentActiveTab === 'profile' && !sessionSettingsIds.size) renderProfileView();
}

function addToHistory(movieData) {
    const slim = slimMovie(movieData);
    if (!slim) return;
    movieRegistry.set(String(slim.kinopoiskId), slim);

    if (authUser && denyHistorySave()) {
        if (!historySaveWarned) {
            historySaveWarned = true;
            showToast('История не сохраняется для этого сеанса.');
        }
        return;
    }

    const list = getHistory().filter(m => (m.kinopoiskId || m.filmId) != slim.kinopoiskId);
    list.unshift(slim);
    if (list.length > HISTORY_LIMIT) list.length = HISTORY_LIMIT;

    if (authUser) {
        if (!denyHistory()) {
            authHistory = list;
            saveAuthCache();
        }
        apiFetch('/api/history', { method: 'POST', body: { movie: slim } })
            .catch(e => showToast('История не синхронизирована: ' + e.message));
    } else {
        localStorage.setItem('zibHistory', JSON.stringify(list));
    }
    renderHistory();
    if (currentActiveTab === 'collections' && collectionsTab === 'recommendations') renderCollections();
}

function clearHistory() {
    if (authUser && denyHistory()) {
        showToast('Просмотр истории отключён для этого сеанса.');
        return;
    }
    if (authUser && denyHistoryDelete()) {
        showToast('Удаление истории запрещено для этого сеанса.');
        return;
    }
    if (authUser && !canEdit()) {
        showToast('Гостям нельзя очищать историю. Попросите администратора изменить роль сеанса.');
        return;
    }
    if (!getHistory().length) { showToast('История уже пуста.'); return; }
    if (!confirm('Очистить всю историю просмотров?')) return;
    if (authUser) {
        authHistory = [];
        saveAuthCache();
        apiFetch('/api/history', { method: 'DELETE' }).catch(e => showToast('Не удалось очистить на сервере: ' + e.message));
    } else {
        localStorage.removeItem('zibHistory');
    }
    renderHistory();
    if (currentActiveTab === 'collections' && collectionsTab === 'recommendations') renderCollections();
}


function removeFromHistory(id, btn) {
    id = String(id);
    if (authUser && denyHistory()) {
        showToast('Просмотр истории отключён для этого сеанса.');
        return;
    }
    if (authUser && denyHistoryDelete()) {
        showToast('Удаление истории запрещено для этого сеанса.');
        return;
    }
    if (authUser && !canEdit()) {
        showToast('Гостям нельзя убирать фильмы из истории.');
        return;
    }
    if (!confirm('Убрать этот фильм из истории просмотров?')) return;
    const list = getHistory().filter(m => String(m.kinopoiskId || m.filmId) !== id);
    if (authUser) {
        authHistory = list;
        saveAuthCache();
        apiFetch('/api/history/' + id, { method: 'DELETE' }).catch(e => showToast('Не удалось удалить на сервере: ' + e.message));
    } else {
        localStorage.setItem('zibHistory', JSON.stringify(list));
    }
    if (currentActiveTab === 'collections' && collectionsTab === 'recommendations') renderCollections();

    const slider = document.getElementById('home-history-slider');
    const card = btn && btn.closest('[data-mid]');
    const finish = () => {
        if (card) card.remove();
        if (!list.length) renderHistory(); else updateSliderFade(slider);
        if (currentActiveTab === 'profile') renderProfileView();
    };
    if (!card) return finish();
    card.style.pointerEvents = 'none';
    card.style.opacity = '0';
    card.style.transform = 'scale(.9)';
    setTimeout(finish, 260);
}


function setFavIcon(btn, isFav, animate = false) {
    btn.classList.toggle('is-fav', isFav);
    const i = btn.querySelector('i');
    if (!i) return;
    i.className = (isFav ? 'fa-solid text-rose-400' : 'fa-regular text-white') + ' fa-heart';
    if (animate && isFav) { void i.offsetWidth; i.classList.add('fav-pop'); }
}

function updateFavUI(id) {
    const isFav = favIds.has(String(id));
    document.querySelectorAll('.fav-btn[data-fav="' + id + '"]').forEach(b => setFavIcon(b, isFav, true));
    updatePlayerFavBtn(true);
}

function refreshAllFavUI() {
    document.querySelectorAll('.fav-btn').forEach(b => setFavIcon(b, favIds.has(b.dataset.fav)));
}

function updatePlayerFavBtn(animate = false) {
    const btn = document.getElementById('player-fav-btn');
    if (!btn) return;
    btn.classList.toggle('hidden', denyFavoritesEdit());
    const isFav = activeMovieId && favIds.has(String(activeMovieId));
    const icon = btn.querySelector('i');
    icon.className = (isFav ? 'fa-solid text-rose-400' : 'fa-regular') + ' fa-heart';
    if (animate && isFav) { void icon.offsetWidth; icon.classList.add('fav-pop'); }
    btn.querySelector('span').textContent = isFav ? 'В избранном' : 'В избранное';
}

function toggleFavorite(id) {
    id = String(id || '');
    if (!/^\d+$/.test(id)) return;

    if (denyFavorites()) {
        showToast('Избранное отключено для этого сеанса.');
        return;
    }

    if (denyFavoritesEdit()) {
        showToast('Изменение избранного запрещено для этого сеанса.');
        return;
    }

    if (!canEdit()) {
        showToast('Гостям нельзя менять избранное. Попросите администратора изменить роль сеанса.');
        return;
    }

    const token = authUser ? authToken : null;
    const editKey = token && `${token}:${id}`;
    if (pendingFavoriteEdits.has(editKey)) return;
    const list = authUser ? favorites : getLocalFavorites();
    const index = list.findIndex(movie => movieIdOf(movie) === id);
    const movie = list[index] || movieRegistry.get(id) || { kinopoiskId: Number(id), nameRu: 'Фильм #' + id };
    const wasFav = index !== -1;
    const next = wasFav ? list.filter(movie => movieIdOf(movie) !== id) : [movie, ...list];
    if (!authUser) {
        try {
            localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(next));
        } catch {
            showToast('Не удалось сохранить избранное в этом браузере.');
            return;
        }
    }

    favorites = next;
    favIds = new Set(favorites.map(movieIdOf));
    updateFavUI(id);
    saveAuthCache();
    if (currentActiveTab === 'profile') renderProfileView();
    if (currentActiveTab === 'collections') {
        if (wasFav && collectionsTab === 'favorites') removeFromFavoritesGrid(id);
        else renderCollections();
    }
    if (!authUser) return;

    pendingFavoriteEdits.add(editKey);
    const req = wasFav
        ? apiFetch('/api/favorites/' + id, { method: 'DELETE' })
        : apiFetch('/api/favorites', { method: 'POST', body: { movie } });

    req.catch(e => {
        if (token !== authToken || !authUser || denyFavorites()) return;
        favorites = favorites.filter(movie => movieIdOf(movie) !== id);
        if (wasFav) favorites.splice(index, 0, movie);
        favIds = new Set(favorites.map(movieIdOf));
        updateFavUI(id);
        saveAuthCache();
        if (currentActiveTab === 'profile') renderProfileView();
        if (currentActiveTab === 'collections') renderCollections();
        showToast('Не удалось сохранить: ' + e.message);
    }).finally(() => pendingFavoriteEdits.delete(editKey));
}


function removeFromFavoritesGrid(id) {
    const grid = document.getElementById('favorites-grid');
    if (!grid) return;
    const card = grid.querySelector('[data-mid="' + id + '"]');
    const finish = () => {
        if (card) card.remove();
        if (!grid.children.length) renderCollections();
        else document.getElementById('favorites-count').textContent = favorites.length;
    };
    if (!card) return finish();
    card.style.pointerEvents = 'none';
    card.style.opacity = '0';
    card.style.transform = 'scale(.9)';
    setTimeout(finish, 280);
}

function renderFavoritesTab() {
    const grid = document.getElementById('favorites-grid');
    const count = document.getElementById('favorites-count');
    if (!grid) return;

    count.textContent = favorites.length;
    if (!favorites.length) {
        grid.innerHTML = `<div class="col-span-full text-center py-12 px-6 bg-m3-surfaceContainerLow rounded-3xl border border-m3-outlineVariant/20 border-dashed space-y-2">
            <i class="fa-regular fa-heart text-3xl text-m3-outline"></i>
            <p class="text-sm text-m3-secondary">Пока пусто. Нажмите на сердечко на карточке фильма, чтобы добавить его сюда.</p>
        </div>`;
        return;
    }
    grid.innerHTML = favorites.map(m => createMovieCard(withMeta(m), false, { metaPending: true })).join('');
    observeForMeta(grid);
}

window.addEventListener('storage', e => {
    if (authUser) return;
    if (e.key === LOCAL_FAVORITES_KEY) {
        favorites = getLocalFavorites();
        favIds = new Set(favorites.map(movieIdOf));
        refreshAllFavUI();
        updatePlayerFavBtn();
        if (currentActiveTab === 'collections') renderCollections();
    } else if (e.key === 'zibHistory') {
        renderHistory();
        if (currentActiveTab === 'collections' && collectionsTab === 'recommendations') renderCollections();
    }
});


function fmtDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

let profileRenderedKind = null;
let profileNickname = '';
let profileTokenInput = '';
let tokenReveal = null;
let tokenShown = false;
let tokenRevealTimer = null;
let tokenClearTimer = null;

function renderProfileView() {
    const box = document.getElementById('profile-content');
    if (!box) return;

    const kind = (freshToken && authUser) ? 'fresh' : (authUser ? 'account' : 'guest');
    const enter = kind !== profileRenderedKind ? 'pf-enter' : '';
    profileRenderedKind = kind;

    const card = 'bg-m3-surfaceContainer rounded-4xl border border-m3-outlineVariant/30 p-6 sm:p-8';
    const input = 'w-full px-4 py-3 rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/40 text-m3-onSurface text-sm outline-none focus:border-m3-primary transition-colors';
    const err = m => (profileError && profileMode === m) ? `<p class="pf-error text-sm text-red-400">${esc(profileError)}</p>` : '';
    const busy = m => (profileBusy && profileMode === m) ? 'opacity-60 pointer-events-none' : '';
    const spin = m => (profileBusy && profileMode === m) ? zibLoader('1.1em', 'zib-loader-inline') : '';

    if (kind === 'fresh') {
        box.innerHTML = `<div class="${card} ${enter} space-y-5 text-center">
            <div class="w-16 h-16 rounded-full bg-m3-primaryContainer text-m3-onPrimaryContainer mx-auto flex items-center justify-center text-2xl"><i class="fa-solid fa-key"></i></div>
            <h2 class="text-2xl font-bold text-m3-onSurface">Аккаунт создан!</h2>
            <p class="text-sm text-m3-secondary">Это ваш токен для входа на других устройствах. Сохраните его: регистр букв и знаки важны. Позже его можно будет скопировать в профиле на главном устройстве.</p>
            <div class="px-4 py-4 rounded-2xl bg-m3-surfaceContainerLow border border-m3-primary/40 font-mono text-sm sm:text-base font-bold text-m3-primary break-all select-all">${esc(freshToken)}</div>
            <div class="flex flex-col sm:flex-row gap-3 justify-center">
                <button onclick="copyToken()" class="px-5 py-2.5 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-surfaceContainerHighest text-m3-onSurface text-sm font-bold border border-m3-outlineVariant/40 cursor-pointer"><i class="fa-regular fa-copy mr-2"></i>Скопировать</button>
                <button onclick="finishFreshToken()" class="px-5 py-2.5 rounded-full bg-m3-primary text-m3-onPrimary text-sm font-bold cursor-pointer">Продолжить</button>
            </div>
        </div>`;
        return;
    }


    if (kind === 'account') {
        const histHidden = denyHistory();
        const favHidden = denyFavorites();
        const hist = histHidden ? '—' : getHistory().length;
        const meta = [fmtDate(authUser.createdAt) && 'Создан ' + fmtDate(authUser.createdAt), authUser.createdOn].filter(Boolean).join(' · ');
        const limits = [];
        if (histHidden) limits.push('Просмотр истории отключён для этого сеанса.');
        if (denyHistorySave()) limits.push('Новые просмотры не сохраняются в историю.');
        if (denyHistoryDelete()) limits.push('Удаление истории запрещено для этого сеанса.');
        if (favHidden) limits.push('Избранное и лайки отключены для этого сеанса.');
        else if (denyFavoritesEdit()) limits.push('Изменение избранного запрещено для этого сеанса.');
        const limitsNote = limits.length ? `<div class="flex gap-3 p-4 rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/20">
                <i class="fa-solid fa-sliders text-m3-primary mt-0.5"></i>
                <p class="text-xs text-m3-secondary leading-relaxed">${limits.map(esc).join('<br>')}</p>
            </div>` : '';
        const guestNote = authRole() === 'guest' ? `<div class="flex gap-3 p-4 rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/20">
                <i class="fa-solid fa-lock text-m3-primary mt-0.5"></i>
                <p class="text-xs text-m3-secondary leading-relaxed">Роль «Гость»: можно смотреть историю и избранное, а просмотры сохраняются автоматически. Ставить лайки и очищать историю может пользователь или администратор.</p>
            </div>` : '';
        const favCard = favHidden ? `<div class="text-left rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/20 p-4">
                <div class="text-2xl font-bold text-m3-onSurface">—</div>
                <div class="text-xs text-m3-outline mt-0.5"><i class="fa-solid fa-heart-crack mr-1 text-m3-primary"></i>Избранное скрыто</div>
            </div>` : `<button onclick="switchNavTab('collections')" class="text-left rounded-2xl bg-m3-surfaceContainerLow hover:bg-m3-surfaceContainerHigh border border-m3-outlineVariant/20 p-4 cursor-pointer">
                <div class="text-2xl font-bold text-m3-onSurface">${favorites.length}</div>
                <div class="text-xs text-m3-outline mt-0.5"><i class="fa-solid fa-heart mr-1 text-m3-primary"></i>В избранном</div>
            </button>`;
        const tokenBlock = sessionsCanManage ? `<div class="space-y-2">
                <div class="text-xs font-bold text-m3-outline uppercase tracking-wider">Токен для входа</div>
                <div class="flex items-center gap-2">
                    <div class="token-value flex-1 min-w-0 px-4 py-3 rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/30 font-mono text-xs sm:text-sm text-m3-secondary break-all select-all${tokenReveal && tokenShown && !denyTokenView() ? '' : ' is-masked'}${denyTokenView() ? ' is-locked' : ''}" data-token-box onmouseenter="tokenHover(true, this)" onmouseleave="tokenHover(false, this)" onclick="tokenTap(this)" title="${denyTokenView() ? 'Показ токена запрещён для этого сеанса' : 'Наведите курсор или нажмите, чтобы показать токен'}"><span class="token-real">${tokenReveal && tokenShown && !denyTokenView() ? esc(tokenReveal) : '•'.repeat(64)}</span><span class="token-mask" aria-hidden="true">${'•'.repeat(64)}</span></div>
                    ${denyTokenView() ? '' : `<button onclick="copyProfileToken()" title="Скопировать токен" class="token-copy-btn w-11 h-11 shrink-0 rounded-full bg-m3-primaryContainer hover:opacity-90 text-m3-onPrimaryContainer cursor-pointer"><i class="fa-regular fa-copy"></i></button>`}
                    ${denyTokenView() || denyTokenChange() ? '' : `<button onclick="changeAccountToken()" title="Сменить токен" class="w-11 h-11 shrink-0 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-surfaceContainerHighest text-m3-onSurface cursor-pointer"><i class="fa-solid fa-arrows-rotate"></i></button>`}
                </div>
            </div>` : '';
        box.innerHTML = `<div class="${card} ${enter} space-y-6">
            <div class="flex items-center gap-4">
                <div class="w-16 h-16 shrink-0 rounded-full bg-m3-primaryContainer text-m3-onPrimaryContainer flex items-center justify-center text-2xl font-bold">${esc((authUser.nickname || '?').charAt(0).toUpperCase())}</div>
                <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <h2 class="text-2xl font-bold text-m3-onSurface truncate">${esc(authUser.nickname)}</h2>
                        <span class="px-2.5 py-0.5 rounded-full bg-m3-primaryContainer text-m3-onPrimaryContainer text-[10px] font-bold uppercase tracking-wide">${esc(ROLE_LABELS[authRole()] || authRole())}</span>
                    </div>
                    <p class="text-xs text-m3-outline mt-0.5">${esc(meta)}</p>
                </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div class="rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/20 p-4">
                    <div class="text-2xl font-bold text-m3-onSurface">${hist}</div>
                    <div class="text-xs text-m3-outline mt-0.5"><i class="fa-solid fa-clock-rotate-left mr-1"></i>${histHidden ? 'История скрыта' : 'В истории'}</div>
                </div>
                ${favCard}
            </div>
            ${limitsNote}
            ${guestNote}
            ${tokenBlock}
            ${renderSessionsBlock()}
            <button onclick="profileLogout()" class="w-full px-5 py-3 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-surfaceContainerHighest text-red-300 text-sm font-bold border border-m3-outlineVariant/40 cursor-pointer"><i class="fa-solid fa-right-from-bracket mr-2"></i>Выйти из аккаунта</button>
        </div>`;
        syncAllSessionSwitches();
        return;
    }


    box.innerHTML = `<div id="profile-guest" data-mode="${profileMode}" class="${card} ${enter} space-y-6">
        <div class="text-center space-y-3">
            <div class="w-16 h-16 rounded-full bg-m3-primaryContainer text-m3-onPrimaryContainer mx-auto flex items-center justify-center text-2xl"><i class="fa-solid fa-user"></i></div>
            <h2 class="text-2xl font-bold text-m3-onSurface">Профиль</h2>
            <p class="text-sm text-m3-secondary">Аккаунт сохраняет историю просмотров и избранное и открывает их на любом устройстве.</p>
        </div>
        <div id="profile-tabs" class="collections-tab-group" role="tablist" aria-label="Создать аккаунт или войти">
            <button type="button" role="tab" data-profile-tab="create" aria-selected="${profileMode === 'create'}" onclick="setProfileMode('create')" class="collections-tab">
                <span class="collections-tab-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>Создать аккаунт</span>
            </button>
            <button type="button" role="tab" data-profile-tab="login" aria-selected="${profileMode === 'login'}" onclick="setProfileMode('login')" class="collections-tab">
                <span class="collections-tab-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>Войти</span>
            </button>
        </div>
        <div class="grid">
            <div class="pf-panel pf-panel-create space-y-3">
                <label class="text-xs font-bold text-m3-outline uppercase tracking-wider">Ваш ник</label>
                <input id="profile-nickname" maxlength="24" autocomplete="off" value="${esc(profileNickname)}" oninput="profileNickname=this.value" placeholder="Например, Кинолюб" class="${input}" onkeydown="if(event.key==='Enter')profileCreate()">
                ${err('create')}
                <button onclick="profileCreate()" class="w-full px-5 py-3 rounded-full bg-m3-primary text-m3-onPrimary text-sm font-bold cursor-pointer ${busy('create')}">${spin('create')}Создать аккаунт</button>
                <p class="text-[11px] text-m3-outline text-center">Просмотренное на этом устройстве перенесётся в новый аккаунт.</p>
            </div>
            <div class="pf-panel pf-panel-login space-y-3">
                <label class="text-xs font-bold text-m3-outline uppercase tracking-wider">Токен</label>
                <input id="profile-token" autocomplete="off" spellcheck="false" value="${esc(profileTokenInput)}" oninput="profileTokenInput=this.value" placeholder="Вставьте токен целиком" class="${input} font-mono" onkeydown="if(event.key==='Enter')profileLogin()">
                ${err('login')}
                <button onclick="profileLogin()" class="w-full px-5 py-3 rounded-full bg-m3-primary text-m3-onPrimary text-sm font-bold cursor-pointer ${busy('login')}">${spin('login')}Войти</button>
            </div>
        </div>
    </div>`;
}


async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {   }
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
        document.body.appendChild(ta);
        ta.select(); ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
    } catch { return false; }
}

async function fetchAccountToken() {
    const data = await apiFetch('/api/token');
    return data.token;
}

function tokenValueEl() {
    return document.querySelector('#profile-content .token-value');
}

// setTokenVisual переключает вид токена без перерисовки страницы:
// скрытый — размытые точки, показанный — токен с плавным снятием блюра.
function setTokenVisual(revealed) {
    const box = tokenValueEl();
    if (!box) return;
    const show = !!(revealed && tokenReveal) && !denyTokenView();
    tokenShown = show;
    const real = box.querySelector('.token-real');
    // При скрытии не подменяем токен точками сразу: слой с токеном плавно уходит
    // в блюр, а точки проявляются поверх него. Текст очищаем после анимации.
    if (show && real) real.textContent = tokenReveal;
    box.classList.toggle('is-masked', !show);
    box.classList.toggle('is-locked', denyTokenView());
    clearTimeout(tokenClearTimer);
    if (!show) {
        tokenClearTimer = setTimeout(() => {
            const current = tokenValueEl();
            if (!current || !current.classList.contains('is-masked')) return;
            const r = current.querySelector('.token-real');
            if (r) r.textContent = '•'.repeat(64);
        }, 420);
    }
}

function startTokenRevealTimer(ms) {
    clearTimeout(tokenRevealTimer);
    tokenRevealTimer = setTimeout(() => {
        tokenReveal = null;
        tokenShown = false;
        if (currentActiveTab !== 'profile') return;
        if (tokenValueEl()) setTokenVisual(false);
        else renderProfileView();
    }, ms);
}

let tokenFetching = false;

// tokenHover показывает токен при наведении и прячет, когда курсор ушёл.
async function tokenHover(show, el) {
    if (!show) {
        if (el) el.dataset.tokenHover = '0';
        setTokenVisual(false);
        return;
    }
    if (denyTokenView()) return;
    if (el) el.dataset.tokenHover = '1';
    if (tokenFetching) return;
    tokenFetching = true;
    try {
        tokenReveal = await fetchAccountToken();
        startTokenRevealTimer(30000);
    } catch (e) {
        showToast(e.message);
        return;
    } finally {
        tokenFetching = false;
    }
    if (!el || el.dataset.tokenHover === '1') setTokenVisual(true);
}

// tokenTap показывает токен по нажатию на сенсорных экранах (там нет наведения).
function tokenTap(el) {
    if (!window.matchMedia('(hover: none)').matches) return;
    tokenHover(el.classList.contains('is-masked'), el);
}

async function copyProfileToken() {
    if (denyTokenView()) { showToast('Показ токена запрещён для этого сеанса.'); return; }
    try {
        const t = await fetchAccountToken();
        const ok = await copyText(t);
        if (ok) flashCopyButton();
        showToast(ok ? 'Токен скопирован.' : 'Не удалось скопировать. Наведите на токен и скопируйте вручную.');
    } catch (e) { showToast(e.message); }
}

// flashCopyButton: круг кнопки копирования превращается в скруглённый квадрат (M3 expressive).
function flashCopyButton() {
    const btn = document.querySelector('.token-copy-btn');
    if (!btn) return;
    const icon = btn.querySelector('i');
    btn.classList.add('is-copied');
    if (icon) icon.className = 'fa-solid fa-check';
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
        btn.classList.remove('is-copied');
        if (icon) icon.className = 'fa-regular fa-copy';
    }, 1100);
}

// changeAccountToken выпускает новый токен входа. Старый сразу перестаёт работать.
async function changeAccountToken() {
    if (!sessionsCanManage || denyTokenView() || denyTokenChange()) return;
    if (!confirm('Сменить токен входа? Старый токен перестанет работать. Все текущие сеансы останутся в аккаунте.')) return;
    try {
        const data = await apiFetch('/api/token', { method: 'POST' });
        tokenReveal = data.token;
        tokenShown = true;
        startTokenRevealTimer(60000);
        renderProfileView();
        showToast('Токен изменён. Сохраните новый токен.');
    } catch (e) { showToast(e.message); }
}

const TOKEN_ROTATION_INTERVALS = [
    ...Array.from({ length: 24 }, (_, i) => i + 1),
    ...Array.from({ length: 29 }, (_, i) => (i + 2) * 24)
];
let tokenRotationState = null;
let tokenRotationRequest = 0;
let tokenRotationSaving = false;

function initTokenRotationWave() {
    const slider = document.getElementById('token-rotation-interval');
    const control = slider.parentElement;
    const wave = control.querySelector('.token-rotation-wave');
    const path = wave.querySelector('path');
    const panel = document.getElementById('token-rotation-settings');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = 0, phase = 0;

    function draw(now) {
        frame = 0;
        if (document.hidden || panel.classList.contains('hidden')) { last = 0; return; }
        const dt = last ? Math.min(now - last, 32) : 16;
        last = now;
        if (!reducedMotion.matches) phase = (phase - dt * .004) % (2 * Math.PI);
        const trackWidth = wave.getBoundingClientRect().width;
        const length = trackWidth * slider.valueAsNumber / Number(slider.max);
        const wavelength = 80;
        const smoothstep = value => {
            const t = Math.max(0, Math.min(1, value));
            return t * t * (3 - 2 * t);
        };
        function buildPath(end) {
            const positions = new Set([end]);
            for (let x = 1; x < end; x++) positions.add(x);
            let line = 'M0 14';
            for (const x of [...positions].sort((a, b) => a - b)) {
                // Привязка к фиксированным координатам не растягивает волну при движении бегунка.
                const envelope = smoothstep(x / 36);
                const y = 14 + Math.sin(x / wavelength * 2 * Math.PI + phase) * 7 * envelope;
                line += `L${x.toFixed(2)} ${y.toFixed(2)}`;
            }
            return line;
        }

        path.setAttribute('d', buildPath(length));
        control.classList.add('is-waving');
        if (!reducedMotion.matches) frame = requestAnimationFrame(draw);
    }

    function start() {
        if (frame || document.hidden || panel.classList.contains('hidden')) return;
        frame = requestAnimationFrame(draw);
    }

    control.classList.add('is-waving');
    slider.addEventListener('input', start);
    document.addEventListener('visibilitychange', start);
    new MutationObserver(start).observe(panel, { attributes: true, attributeFilter: ['class'] });
    start();
}

function canConfigureTokenRotation() {
    return !!authUser && authRole() === 'admin' && !denyTokenView() && !denyTokenChange();
}

function updateTokenRotationSlider() {
    const slider = document.getElementById('token-rotation-interval');
    const hours = TOKEN_ROTATION_INTERVALS[slider.valueAsNumber];
    const label = hours <= 24 ? `${hours} ч` : `${hours / 24} дн.`;
    slider.setAttribute('aria-valuetext', label);
    slider.parentElement.style.setProperty('--rotation-progress', `${100 * slider.valueAsNumber / Number(slider.max)}%`);
    document.getElementById('token-rotation-value').value = label;
}

function renderTokenRotation(message) {
    const panel = document.getElementById('token-rotation-settings');
    const allowed = canConfigureTokenRotation();
    panel.classList.toggle('hidden', !allowed);
    if (!allowed) return;

    const state = tokenRotationState;
    const toggle = document.getElementById('token-rotation-toggle');
    const slider = document.getElementById('token-rotation-interval');
    toggle.disabled = slider.disabled = !state || tokenRotationSaving;
    toggle.setAttribute('aria-checked', String(!!state?.enabled));
    slider.value = Math.max(0, TOKEN_ROTATION_INTERVALS.indexOf(state?.hours ?? 24));
    updateTokenRotationSlider();

    let status = 'Автосмена выключена.';
    if (state?.nextAt) {
        const next = new Date(state.nextAt).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
        status = `Следующая смена: ${next}`;
    }
    document.getElementById('token-rotation-status').textContent = message ?? (state ? status : 'Загружаем расписание…');
}

async function loadTokenRotation() {
    if (!canConfigureTokenRotation() || tokenRotationSaving) return;
    const request = ++tokenRotationRequest;
    const token = authToken;
    try {
        const state = await apiFetch('/api/token/rotation');
        if (request !== tokenRotationRequest || token !== authToken) return;
        tokenRotationState = state;
        renderTokenRotation();
    } catch (e) {
        if (request === tokenRotationRequest && token === authToken) renderTokenRotation(e.message);
    }
}

async function saveTokenRotation(toggle = false) {
    if (!canConfigureTokenRotation() || !tokenRotationState || tokenRotationSaving) return;
    const slider = document.getElementById('token-rotation-interval');
    const hours = TOKEN_ROTATION_INTERVALS[slider.valueAsNumber];
    const enabled = toggle ? !tokenRotationState.enabled : tokenRotationState.enabled;
    if (hours === tokenRotationState.hours && enabled === tokenRotationState.enabled) return;

    ++tokenRotationRequest;
    const token = authToken;
    tokenRotationSaving = true;
    slider.disabled = document.getElementById('token-rotation-toggle').disabled = true;
    try {
        const state = await apiFetch('/api/token/rotation', { method: 'POST', body: { enabled, hours } });
        if (token === authToken) tokenRotationState = state;
    } catch (e) {
        if (token === authToken) showToast(e.message);
    } finally {
        tokenRotationSaving = false;
        renderTokenRotation();
        if (token !== authToken && currentActiveTab === 'settings') loadTokenRotation();
    }
}


function fmtAgo(iso) {
    const t = Date.parse(iso);
    if (!t) return '';
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'только что';
    if (m < 60) return m + ' мин. назад';
    const h = Math.floor(m / 60);
    if (h < 24) return h + ' ч. назад';
    const d = Math.floor(h / 24);
    if (d < 7) return d + ' дн. назад';
    return fmtDate(iso);
}

function osIcon(os) {
    return ({ Windows: 'fa-brands fa-windows', macOS: 'fa-brands fa-apple', iOS: 'fa-brands fa-apple', Android: 'fa-brands fa-android', Linux: 'fa-brands fa-linux', ChromeOS: 'fa-brands fa-chrome' })[os] || 'fa-solid fa-globe';
}

function sessionToggle(key, title, hint, on) {
    return `<div class="flex items-center justify-between gap-3 py-1">
        <div class="min-w-0">
            <div class="text-xs font-bold text-m3-onSurface">${title}</div>
            <div class="text-[10px] text-m3-outline">${hint}</div>
        </div>
        <button type="button" role="switch" aria-checked="${on ? 'true' : 'false'}" data-set-switch="${key}" onclick="onSessionSwitch(this)" class="zib-switch shrink-0"></button>
    </div>`;
}

function sessionRowOf(el) {
    return el ? el.closest('[data-session]') : null;
}

function sessionSwitch(row, key) {
    return row ? row.querySelector('[data-set-switch="' + key + '"]') : null;
}

function sessionSwitchOn(row, key) {
    const b = sessionSwitch(row, key);
    return !!(b && b.getAttribute('aria-checked') === 'true');
}

function setSessionSwitch(row, key, on) {
    const b = sessionSwitch(row, key);
    if (b) b.setAttribute('aria-checked', on ? 'true' : 'false');
}

// Смена токена недоступна, пока выключен показ токена.
function syncSessionSwitchDeps(row) {
    const fe = sessionSwitch(row, 'favoritesEdit');
    if (fe) {
        const allowed = sessionSwitchOn(row, 'favorites');
        if (!allowed) fe.setAttribute('aria-checked', 'false');
        fe.classList.toggle('is-disabled', !allowed);
        fe.setAttribute('aria-disabled', allowed ? 'false' : 'true');
        fe.title = allowed ? '' : 'Сначала разрешите просмотр избранного';
    }
    const tc = sessionSwitch(row, 'tokenChange');
    if (!tc) return;
    const allowed = sessionSwitchOn(row, 'tokenView');
    if (!allowed) tc.setAttribute('aria-checked', 'false');
    tc.classList.toggle('is-disabled', !allowed);
    tc.setAttribute('aria-disabled', allowed ? 'false' : 'true');
    tc.title = allowed ? '' : 'Сначала разрешите показ токена';
}

function sessionDeniedList(row) {
    const out = [];
    if (!sessionSwitchOn(row, 'favorites')) out.push('избранное');
    if (!sessionSwitchOn(row, 'favoritesEdit')) out.push('изменение избранного');
    if (!sessionSwitchOn(row, 'history')) out.push('история');
    if (!sessionSwitchOn(row, 'historySave')) out.push('сохранение');
    if (!sessionSwitchOn(row, 'historyDelete')) out.push('удаление');
    if (!sessionSwitchOn(row, 'tokenView')) out.push('показ токена');
    if (!sessionSwitchOn(row, 'tokenChange')) out.push('смена токена');
    return out;
}

function updateSessionSummary(row) {
    const roleEl = row.querySelector('[data-set-role]');
    const role = roleEl ? roleEl.value : 'user';
    const nameEl = row.querySelector('.session-role-name');
    if (nameEl) nameEl.textContent = ROLE_LABELS[role] || role;
    const permEl = row.querySelector('.session-role-perm');
    if (permEl) {
        const denied = sessionDeniedList(row);
        permEl.textContent = denied.length ? 'Запрещено: ' + denied.join(', ') : 'Всё разрешено';
    }
    row.querySelectorAll('[data-role-option]').forEach(b => {
        b.setAttribute('aria-checked', b.dataset.roleOption === role ? 'true' : 'false');
    });
}

function applySessionRolePreset(row, role) {
    const preset = ROLE_PRESETS[role];
    if (!preset) return;
    Object.keys(preset).forEach(k => setSessionSwitch(row, k, preset[k]));
    syncSessionSwitchDeps(row);
    updateSessionSummary(row);
}

function onSessionSwitch(btn) {
    const row = sessionRowOf(btn);
    const key = btn.dataset.setSwitch;
    if (!row || !key) return;
    if (key === 'tokenChange' && !sessionSwitchOn(row, 'tokenView')) return;
    if (key === 'favoritesEdit' && !sessionSwitchOn(row, 'favorites')) return;
    const on = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    if (key === 'tokenView' && !on) setSessionSwitch(row, 'tokenChange', false);
    if (key === 'favorites' && !on) setSessionSwitch(row, 'favoritesEdit', false);
    syncSessionSwitchDeps(row);
    updateSessionSummary(row);
}

function selectSessionRole(btn) {
    const row = sessionRowOf(btn);
    if (!row) return;
    const role = btn.dataset.roleOption;
    const input = row.querySelector('[data-set-role]');
    if (input) input.value = role;
    applySessionRolePreset(row, role);
}

function closeSessionPerms(row) {
    const btn = row.querySelector('.session-perms-toggle');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    const editor = row.querySelector('.session-perms-editor');
    if (editor) editor.classList.remove('is-open');
    if (row.dataset.session) sessionPermsIds.delete(row.dataset.session);
}

function toggleSessionRolePicker(btn) {
    const row = sessionRowOf(btn);
    if (!row) return;
    const id = row.dataset.session;
    const open = !sessionRolePickerIds.has(id);
    if (open) sessionRolePickerIds.add(id); else sessionRolePickerIds.delete(id);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const picker = row.querySelector('.session-role-picker');
    if (picker) picker.classList.toggle('is-open', open);
    if (open) closeSessionPerms(row);
}

function toggleSessionPermsEditor(btn) {
    const row = sessionRowOf(btn);
    if (!row) return;
    const id = row.dataset.session;
    const open = !sessionPermsIds.has(id);
    if (open) sessionPermsIds.add(id); else sessionPermsIds.delete(id);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const editor = row.querySelector('.session-perms-editor');
    if (editor) editor.classList.toggle('is-open', open);
    if (open) {
        sessionRolePickerIds.delete(id);
        const summary = row.querySelector('.session-role-summary');
        if (summary) summary.setAttribute('aria-expanded', 'false');
        const picker = row.querySelector('.session-role-picker');
        if (picker) picker.classList.remove('is-open');
    }
}

function syncAllSessionSwitches() {
    document.querySelectorAll('[data-session]').forEach(syncSessionSwitchDeps);
}

function renderSessionsBlock() {
    let body;
    if (sessionsState === 'loading' && !sessionsList.length) {
      body = `<div class="text-center py-6 text-m3-outline text-sm">${zibLoader('1.3rem', 'zib-loader-inline')}Загрузка сеансов…</div>`;
    } else if (sessionsState === 'error') {
        body = '<div class="text-center py-4 text-sm text-red-400">Не удалось загрузить сеансы.</div>';
    } else {
        body = sessionsList.map(s => {
            const role = s.role || 'user';
            const roleLabel = ROLE_LABELS[role] || role;
            const open = sessionSettingsIds.has(s.id);
            const rolePickerOpen = sessionRolePickerIds.has(s.id);
            const permsOpen = sessionPermsIds.has(s.id);
            const roleBadge = sessionsCanManage ? `<button type="button" onclick="toggleSessionSettings('${esc(s.id)}')" title="Настройки сеанса" class="inline-flex items-center gap-1.5 px-2 py-0.5 ${open ? 'rounded-lg' : 'rounded-full'} transition-all duration-200 bg-m3-surfaceContainerHighest hover:bg-m3-surfaceContainerHigh text-m3-onSurface text-[10px] font-bold cursor-pointer border border-transparent focus:border-m3-primary">
                <i class="fa-solid fa-sliders text-[9px] opacity-70"></i>${esc(roleLabel)}<i class="fa-solid fa-chevron-down text-[8px] session-chevron${open ? ' is-open' : ''}"></i>
            </button>` : `<span class="px-2 py-0.5 rounded-full bg-m3-surfaceContainerHighest text-m3-onSurface text-[10px] font-bold">${esc(roleLabel)}</span>`;
            const badges = [
                s.current ? '<span class="px-2 py-0.5 rounded-full bg-m3-primaryContainer text-m3-onPrimaryContainer text-[10px] font-bold">Это устройство</span>' : '',
                s.main ? '<span class="px-2 py-0.5 rounded-full bg-m3-primary text-m3-onPrimary text-[10px] font-bold"><i class="fa-solid fa-shield-halved mr-1"></i>Первый вход</span>' : '',
                roleBadge
            ].join('');
            const title = s.name || (s.os + ' · ' + s.browser);
            const metaLine = (s.name ? esc(s.os) + ' · ' + esc(s.browser) + ' · ' : '') + (s.current ? 'Активен сейчас' : 'Активность: ' + esc(fmtAgo(s.lastSeen))) + ' · вход ' + esc(fmtDate(s.createdAt)) + ' · IP ' + esc(s.ipMask);
            const denied = [
                s.denyFavorites && 'избранное',
                s.denyHistory && 'история',
                s.denyHistorySave && 'сохранение',
                s.denyHistoryDelete && 'удаление',
                s.denyTokenView && 'показ токена',
                s.denyTokenChange && 'смена токена'
            ].filter(Boolean);
            const permSummary = denied.length ? 'Запрещено: ' + denied.join(', ') : 'Всё разрешено';
            const panel = open ? `<div data-session-settings class="session-settings-panel"><div class="session-settings-inner space-y-3">
                <div class="space-y-1.5">
                    <label class="text-[10px] font-bold text-m3-outline uppercase tracking-wider">Название сеанса</label>
                    <input data-set-name maxlength="32" value="${esc(s.name || '')}" placeholder="Например, Телевизор в зале" class="w-full px-3 py-2 rounded-xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/40 text-m3-onSurface text-sm outline-none focus:border-m3-primary transition-colors">
                </div>
                <div class="space-y-1.5">
                    <div class="text-[10px] font-bold text-m3-outline uppercase tracking-wider">Разрешения</div>
                    <div class="session-role-card">
                        <button type="button" aria-expanded="${permsOpen ? 'true' : 'false'}" onclick="toggleSessionPermsEditor(this)" title="Изменить разрешения" class="session-perms-toggle">
                            <i class="fa-solid fa-sliders"></i>
                        </button>
                        <button type="button" aria-expanded="${rolePickerOpen ? 'true' : 'false'}" onclick="toggleSessionRolePicker(this)" title="Выбрать роль" class="session-role-summary">
                            <div class="min-w-0">
                                <div class="text-xs font-bold text-m3-onSurface session-role-name">${esc(roleLabel)}</div>
                                <div class="text-[10px] text-m3-outline leading-relaxed session-role-perm">${esc(permSummary)}</div>
                            </div>
                            <i class="fa-solid fa-chevron-down session-role-chevron shrink-0"></i>
                        </button>
                    </div>
                    <div class="session-role-picker${rolePickerOpen ? ' is-open' : ''}">
                        <div class="session-role-picker-inner">
                            <input type="hidden" data-set-role value="${esc(role)}">
                            ${['admin', 'user', 'guest'].map(r => `<button type="button" role="radio" aria-checked="${role === r ? 'true' : 'false'}" data-role-option="${r}" onclick="selectSessionRole(this)" class="session-role-option">
                                <span class="session-role-radio" aria-hidden="true"></span>
                                <span class="min-w-0">
                                    <span class="block text-xs font-bold">${ROLE_LABELS[r]}</span>
                                    <span class="block text-[10px] opacity-70">${ROLE_HINTS[r]}</span>
                                </span>
                            </button>`).join('')}
                        </div>
                    </div>
                    <div class="session-perms-editor${permsOpen ? ' is-open' : ''}">
                        <div class="session-perms-editor-inner space-y-2.5">
                            ${sessionToggle('favorites', 'Просмотр избранного', 'Скрыть избранное и лайки', !s.denyFavorites)}
                            ${sessionToggle('favoritesEdit', 'Изменение избранного', 'Добавлять и убирать фильмы', !s.denyFavoritesEdit)}
                            ${sessionToggle('history', 'Просмотр истории', 'Скрыть историю просмотров', !s.denyHistory)}
                            ${sessionToggle('historySave', 'Сохранение истории', 'Записывать новые просмотры', !s.denyHistorySave)}
                            ${sessionToggle('historyDelete', 'Удаление истории', 'Очищать и убирать фильмы из истории', !s.denyHistoryDelete)}
                            ${sessionToggle('tokenView', 'Показ токена', 'Разрешить показывать токен входа', !s.denyTokenView)}
                            ${sessionToggle('tokenChange', 'Изменение токена', 'Сменить токен входа с этого устройства', !s.denyTokenChange)}
                        </div>
                    </div>
                </div>
                <div class="flex flex-col sm:flex-row gap-2">
                    <button onclick="saveSessionSettings('${esc(s.id)}')" class="flex-1 px-4 py-2.5 rounded-full bg-m3-primary text-m3-onPrimary text-xs font-bold cursor-pointer">Сохранить</button>
                    <button onclick="toggleSessionSettings('${esc(s.id)}')" class="px-4 py-2.5 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-surfaceContainerHighest text-m3-onSurface text-xs font-bold border border-m3-outlineVariant/40 cursor-pointer">Отмена</button>
                </div>
            </div></div>` : '';
            const canDelete = sessionsCanManage && !s.current;
            return `<div data-session="${esc(s.id)}" class="p-3 rounded-2xl bg-m3-surfaceContainerLow border border-m3-outlineVariant/20">
                <div class="flex items-center gap-3">
                    <div class="w-11 h-11 shrink-0 rounded-2xl bg-m3-primaryContainer text-m3-onPrimaryContainer flex items-center justify-center text-lg"><i class="${osIcon(s.os)}"></i></div>
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span class="text-sm font-bold text-m3-onSurface">${esc(title)}</span>${badges}
                        </div>
                        <div class="text-[11px] text-m3-outline mt-0.5">${metaLine}</div>
                    </div>
                    ${canDelete ? `<button onclick="deleteSession('${esc(s.id)}', this)" title="Завершить сеанс" class="w-10 h-10 shrink-0 rounded-full bg-m3-surfaceContainerHigh hover:bg-red-500/20 text-red-300 transition-colors cursor-pointer"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                </div>
                ${panel}
            </div>`;
        }).join('');
    }

    const others = sessionsList.filter(s => !s.current).length;
    const killAll = sessionsCanManage && others > 0
        ? `<button onclick="deleteOtherSessions()" class="w-full px-5 py-3 rounded-full bg-m3-surfaceContainerHigh hover:bg-red-500/20 text-red-300 text-sm font-bold border border-m3-outlineVariant/40 transition-colors cursor-pointer">Завершить все остальные сеансы</button>` : '';
    const hint = sessionsList.length && !sessionsCanManage
        ? '<p class="text-[11px] text-m3-outline">Завершать чужие сеансы и менять роли может только администратор.</p>' : '';

    return `<div class="space-y-3">
        <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-m3-outline uppercase tracking-wider">Сеансы</div>
            <span class="text-xs text-m3-outline">${sessionsList.length || ''}</span>
        </div>
        <div class="space-y-2">${body}</div>
        ${killAll}${hint}
    </div>`;
}

async function loadSessions({ silent = false } = {}) {
    if (!authUser) return;
    const seq = ++sessionsReqSeq;
    if (!silent || !sessionsList.length) sessionsState = 'loading';
    try {
        const data = await apiFetch('/api/sessions');
        if (seq !== sessionsReqSeq) return;
        sessionsList = data.sessions || [];
        sessionsCanManage = !!data.canManage;
        const alive = new Set(sessionsList.map(s => s.id));
        [...sessionSettingsIds].forEach(id => { if (!alive.has(id)) sessionSettingsIds.delete(id); });
        [...sessionRolePickerIds].forEach(id => { if (!alive.has(id)) sessionRolePickerIds.delete(id); });
        [...sessionPermsIds].forEach(id => { if (!alive.has(id)) sessionPermsIds.delete(id); });
        const me = sessionsList.find(s => s.current);
        if (me && authUser) {
            const changed = authUser.role !== me.role
                || !!authUser.denyFavorites !== !!me.denyFavorites
                || !!authUser.denyFavoritesEdit !== !!me.denyFavoritesEdit
                || !!authUser.denyHistory !== !!me.denyHistory
                || !!authUser.denyHistorySave !== !!me.denyHistorySave
                || !!authUser.denyHistoryDelete !== !!me.denyHistoryDelete
                || !!authUser.denyTokenView !== !!me.denyTokenView
                || !!authUser.denyTokenChange !== !!me.denyTokenChange;
            authUser.role = me.role;
            authUser.denyFavorites = !!me.denyFavorites;
            authUser.denyFavoritesEdit = !!me.denyFavoritesEdit;
            authUser.denyHistory = !!me.denyHistory;
            authUser.denyHistorySave = !!me.denyHistorySave;
            authUser.denyHistoryDelete = !!me.denyHistoryDelete;
            authUser.denyTokenView = !!me.denyTokenView;
            authUser.denyTokenChange = !!me.denyTokenChange;
            if (changed) {
                if (authUser.denyHistory) authHistory = [];
                if (authUser.denyFavorites) { favorites = []; favIds = new Set(); }
                saveAuthCache();
                updateRoleControls();
                renderHistory();
                refreshAllFavUI();
                updatePlayerFavBtn();
                if (currentActiveTab === 'collections') renderCollections();
            }
        }
        sessionsState = 'idle';
    } catch (e) {
        if (seq !== sessionsReqSeq) return;
        sessionsState = sessionsList.length ? 'idle' : 'error';
    }
    const sig = JSON.stringify([sessionsState, sessionsCanManage, sessionsList]);
    if (sig !== sessionsSig) {
        sessionsSig = sig;
        if (currentActiveTab === 'profile' && !freshToken) {
            if (!sessionSettingsIds.size) {
                renderProfileView();
            } else {
                // Панели открыты — сохраняем введённые значения, но убираем строки
                // сеансов, которые больше не существуют (например, после удаления).
                const alive = new Set(sessionsList.map(s => s.id));
                document.querySelectorAll('[data-session]').forEach(r => {
                    if (!alive.has(r.dataset.session)) r.remove();
                });
            }
        }
    }
}

function startSessionsPolling() {
    stopSessionsPolling();
    sessionsPollTimer = setInterval(() => {
        if (currentActiveTab !== 'profile' || !authUser || freshToken) return;
        if (document.visibilityState !== 'visible') return;
        loadSessions({ silent: true });
    }, 3000);
}

function stopSessionsPolling() {
    if (sessionsPollTimer) clearInterval(sessionsPollTimer);
    sessionsPollTimer = null;
}

async function deleteSession(id, btn) {
    if (!confirm('Завершить этот сеанс? Устройство будет разлогинено.')) return;
    try {
        await apiFetch('/api/sessions/' + id, { method: 'DELETE' });
        sessionSettingsIds.delete(id);
        sessionRolePickerIds.delete(id);
        sessionPermsIds.delete(id);
        const row = btn && btn.closest('[data-session]');
        if (row) {
            row.style.maxHeight = row.offsetHeight + 'px';
            void row.offsetWidth;
            row.classList.add('pf-leave');
            await new Promise(r => setTimeout(r, 300));
        }
        showToast('Сеанс завершён.');
    } catch (e) { showToast(e.message); }
    loadSessions();
}

async function deleteOtherSessions() {
    if (!confirm('Завершить все сеансы, кроме этого устройства?')) return;
    try {
        await apiFetch('/api/sessions', { method: 'DELETE' });
        sessionSettingsIds.clear();
        sessionRolePickerIds.clear();
        sessionPermsIds.clear();
        showToast('Остальные сеансы завершены.');
    } catch (e) { showToast(e.message); }
    loadSessions();
}

// closeSessionSettingsPanel плавно закрывает панель и после анимации убирает её из разметки.
function closeSessionSettingsPanel(id, after) {
    const row = document.querySelector('[data-session="' + id + '"]');
    const panel = row ? row.querySelector('[data-session-settings]') : null;
    const chevron = row ? row.querySelector('.session-chevron') : null;
    if (chevron) chevron.classList.remove('is-open');
    sessionRolePickerIds.delete(id);
    sessionPermsIds.delete(id);
    const finish = () => {
        sessionSettingsIds.delete(id);
        if (after) after(); else renderProfileView();
    };
    if (!panel || panel.classList.contains('is-closing')) {
        finish();
        return;
    }
    panel.classList.add('is-closing');
    let finished = false;
    const close = () => {
        if (finished) return;
        finished = true;
        panel.removeEventListener('animationend', onEnd);
        finish();
    };
    const onEnd = (e) => { if (e.target === panel) close(); };
    panel.addEventListener('animationend', onEnd);
    setTimeout(close, 280);
}

function toggleSessionSettings(id) {
    if (!sessionsCanManage) return;
    if (sessionSettingsIds.has(id)) {
        closeSessionSettingsPanel(id);
        return;
    }
    sessionSettingsIds.add(id);
    renderProfileView();
}

async function saveSessionSettings(id) {
    if (!sessionsCanManage) return;
    const row = document.querySelector('[data-session="' + id + '"]');
    if (!row) return;
    const nameEl = row.querySelector('[data-set-name]');
    const roleEl = row.querySelector('[data-set-role]');
    const switches = {};
    row.querySelectorAll('[data-set-switch]').forEach(b => { switches[b.dataset.setSwitch] = b.getAttribute('aria-checked') === 'true'; });
    try {
        const data = await apiFetch('/api/sessions/' + id + '/settings', {
            method: 'POST',
            body: {
                name: nameEl ? nameEl.value : '',
                role: roleEl ? roleEl.value : '',
                denyFavorites: !switches.favorites,
                denyFavoritesEdit: !switches.favoritesEdit,
                denyHistory: !switches.history,
                denyHistorySave: !switches.historySave,
                denyHistoryDelete: !switches.historyDelete,
                denyTokenView: !switches.tokenView,
                denyTokenChange: !switches.tokenChange
            }
        });
        sessionsList = data.sessions || [];
        sessionsCanManage = !!data.canManage;
        const me = sessionsList.find(s => s.current);
        sessionsSig = JSON.stringify([sessionsState, sessionsCanManage, sessionsList]);
        if (me && authUser) {
            authUser.role = me.role;
            authUser.denyFavorites = !!me.denyFavorites;
            authUser.denyFavoritesEdit = !!me.denyFavoritesEdit;
            authUser.denyHistory = !!me.denyHistory;
            authUser.denyHistorySave = !!me.denyHistorySave;
            authUser.denyHistoryDelete = !!me.denyHistoryDelete;
            authUser.denyTokenView = !!me.denyTokenView;
            authUser.denyTokenChange = !!me.denyTokenChange;
            if (authUser.denyHistory) authHistory = [];
            if (authUser.denyFavorites) { favorites = []; favIds = new Set(); }
            saveAuthCache();
        }
        if (me && me.id === id) {
            try { applyAccount(await apiFetch('/api/me')); } catch {   }
        }
        updateRoleControls();
        renderHistory();
        refreshAllFavUI();
        updatePlayerFavBtn();
        showToast('Настройки сеанса сохранены.');
        closeSessionSettingsPanel(id);
        if (currentActiveTab === 'collections') renderCollections();
    } catch (e) {
        showToast(e.message);
        loadSessions();
    }
}


document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !authToken) return;
    apiFetch('/api/me').then(applyAccount).catch(() => {});
    if (currentActiveTab === 'profile' && authUser && !freshToken) loadSessions({ silent: true });
});

window.addEventListener('focus', () => {
    if (currentActiveTab === 'profile' && authUser && !freshToken) loadSessions({ silent: true });
});

function setProfileMode(mode) {
    if (profileMode === mode) return;
    profileMode = mode;
    profileError = '';
    const root = document.getElementById('profile-guest');
    if (root) {
        root.dataset.mode = mode;
        root.querySelectorAll('.pf-error').forEach(e => e.remove());
        root.querySelectorAll('[data-profile-tab]').forEach(btn => {
            btn.setAttribute('aria-selected', String(btn.dataset.profileTab === mode));
        });
    } else renderProfileView();
}

function clientInfo() {
    return {
        platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '',
        lang: navigator.language || '',
        tz: (Intl.DateTimeFormat().resolvedOptions().timeZone) || '',
        screen: screen.width + 'x' + screen.height
    };
}

async function profileCreate() {
    const nickname = (document.getElementById('profile-nickname').value || '').trim();
    profileNickname = nickname;
    if (nickname.length < 2) { profileError = 'Ник должен быть от 2 до 24 символов.'; return renderProfileView(); }
    profileBusy = true; profileError = ''; renderProfileView();
    try {
        const guestHistory = getHistory().map(slimMovie).filter(Boolean);
        const data = await apiFetch('/api/register', { method: 'POST', token: null, body: { nickname, history: guestHistory, client: clientInfo() } });
        authToken = data.sessionKey;
        localStorage.setItem('zibSession', authToken);
        freshToken = data.token; profileNickname = '';
        profileBusy = false;
        applyAccount(data);
    } catch (e) {
        profileBusy = false; profileError = e.message; renderProfileView();
    }
}

async function profileLogin() {
    const token = (document.getElementById('profile-token').value || '').trim();
    profileTokenInput = token;
    if (!token) { profileError = 'Вставьте токен.'; return renderProfileView(); }
    profileBusy = true; profileError = ''; renderProfileView();
    try {
        const data = await apiFetch('/api/login', { method: 'POST', token: null, body: { token } });
        authToken = data.sessionKey;
        localStorage.setItem('zibSession', authToken);
        profileBusy = false; profileTokenInput = '';
        applyAccount(data);
        loadSessions();
        showToast('Добро пожаловать, ' + data.user.nickname + '!');
    } catch (e) {
        profileBusy = false; profileError = e.message; renderProfileView();
    }
}

async function profileLogout() {
    if (sessionsList.length <= 1 && !confirm('Это ваш единственный сеанс. Если выйти, аккаунт будет удалён вместе с историей и избранным, так как не останется ни одного сеанса. Продолжить?')) return;
    let deleted = false;
    try { deleted = !!(await apiFetch('/api/logout', { method: 'POST' })).accountDeleted; } catch {   }
    clearSession();
    profileMode = 'login';
    renderProfileView();
    showToast(deleted ? 'Аккаунт удалён: не осталось ни одного сеанса.' : 'Вы вышли из аккаунта.');
}

function finishFreshToken() { freshToken = null; renderProfileView(); loadSessions(); }

async function copyToken() {
    if (!freshToken) return;
    showToast(await copyText(freshToken) ? 'Токен скопирован.' : 'Не удалось скопировать. Выделите токен и скопируйте вручную.');
}

function scrollSlider(sliderId, direction) {
    const slider = document.getElementById(sliderId);
    if (slider) {
        const scrollAmount = slider.clientWidth * 0.70;
        slider.scrollBy({ left: scrollAmount * direction, behavior: 'smooth' });
    }
}








const SEARCH_MIN_SCORE = 0.5;
const SEARCH_LOCAL_MIN_SCORE = 0.62;
const SEARCH_STRONG_SCORE = 0.85;
const SEARCH_LIVE_REQUESTS = 3;
const SEARCH_FULL_REQUESTS = 5;
const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const SEARCH_FALLBACK_COUNT = 5;

const popularPool = [];
const popularPoolIds = new Set();
const searchCache = new Map();
const searchInflight = new Map();
let searchSeq = 0;
let directSearchSeq = 0;
let popularFallbackLoad = null;

function rememberPopular(movies) {
    for (const movie of movies || []) {
        const id = movieIdOf(movie);
        if (!id || popularPoolIds.has(id) || popularPool.length >= 400) continue;
        popularPoolIds.add(id);
        popularPool.push(movie);
    }
}

const movieIdOf = movie => String((movie && (movie.kinopoiskId || movie.filmId)) || '');


function normalizeQuery(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}


function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        }
        prev = cur;
    }
    return prev[b.length];
}


function similarity(a, b) {
    const longest = Math.max(a.length, b.length);
    return longest ? 1 - levenshtein(a, b) / longest : 1;
}


function wordSimilarity(queryWord, titleWord) {
    if (queryWord.length >= 3 && titleWord.startsWith(queryWord)) return 0.95;
    let score = similarity(queryWord, titleWord);
    if (queryWord.length >= 4 && titleWord.length > queryWord.length) {

        score = Math.max(score, similarity(queryWord, titleWord.slice(0, queryWord.length)) * 0.9);
    }
    return score;
}

function titleScore(queryNorm, queryWords, title) {
    const t = normalizeQuery(title);
    if (!t) return 0;
    const titleWords = t.split(' ');


    let phrase = similarity(queryNorm, t);
    if (t.startsWith(queryNorm)) phrase = Math.max(phrase, 0.97);
    else if (t.length > queryNorm.length) phrase = Math.max(phrase, similarity(queryNorm, t.slice(0, queryNorm.length)) * 0.92);


    let sum = 0, weight = 0;
    for (const qw of queryWords) {
        let best = 0;
        for (const tw of titleWords) best = Math.max(best, wordSimilarity(qw, tw));
        sum += best * qw.length;
        weight += qw.length;
    }
    const words = weight ? sum / weight : 0;

    const score = words * 0.65 + phrase * 0.35;
    return t === queryNorm ? Math.min(1, score + 0.05) : score;
}


function movieScore(movie, queryNorm, queryWords) {
    if (!queryNorm) return 0;
    let best = 0;
    for (const title of [movie.nameRu, movie.nameEn, movie.nameOriginal]) {
        if (title) best = Math.max(best, titleScore(queryNorm, queryWords, title));
    }
    if (best === 0) return 0;


    const votes = Number(movie.ratingVoteCount) || 0;
    const rating = parseFloat(movie.ratingKinopoisk ?? movie.rating) || 0;
    const bonus = votes ? Math.log10(1 + votes) / 6 * 0.08 : rating / 10 * 0.03;
    return best + bonus;
}

function rankFilms(films, queryNorm, queryWords, minScore) {
    return films
        .map(film => ({ film, score: movieScore(film, queryNorm, queryWords) }))
        .filter(item => item.score >= minScore)
        .sort((a, b) => b.score - a.score);
}


function buildSearchVariants(raw) {
    const norm = normalizeQuery(raw);
    const words = norm.split(' ').filter(Boolean);
    const variants = [];
    const add = text => {
        text = text.trim();
        if (text.length >= 2 && !variants.includes(text)) variants.push(text);
    };

    add(raw.trim());
    add(norm);

    const longestFirst = [...words].sort((a, b) => b.length - a.length);
    if (words.length > 1) {
        add(words.slice(0, -1).join(' '));
        longestFirst.slice(0, 2).forEach(add);
    }

    const main = longestFirst[0];
    if (main) {

        let doubled = 0;
        for (const letter of 'лнстрм') {
            const at = main.indexOf(letter);
            if (at !== -1 && main[at + 1] !== letter && main[at - 1] !== letter && doubled < 2) {
                add(main.slice(0, at + 1) + letter + main.slice(at + 1));
                doubled++;
            }
        }
        if (main.length >= 6) add(main.slice(0, -2));
    }
    return variants;
}

async function fetchSearchPage(keyword) {
    const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(keyword)}&page=1`, { headers: API_HEADERS });
    if (!res.ok) throw new Error('Search failed');
    const data = await res.json();
    return data.films || [];
}


function localSearchPool() {
    const all = new Map();
    const add = movie => {
        const id = movieIdOf(movie);
        if (id && !all.has(id)) all.set(id, movie);
    };
    popularPool.forEach(add);
    movieRegistry.forEach(add);
    getHistory().forEach(add);
    favorites.forEach(add);
    return [...all.values()];
}



async function searchFilms(query, maxRequests = SEARCH_FULL_REQUESTS) {
    const queryNorm = normalizeQuery(query);
    const cached = searchCache.get(queryNorm);
    if (cached && Date.now() - cached.at < SEARCH_CACHE_TTL_MS && (cached.result.strong || cached.budget >= maxRequests)) {
        return cached.result;
    }

    const key = queryNorm + '|' + maxRequests;
    if (searchInflight.has(key)) return searchInflight.get(key);

    const job = runSearch(query, queryNorm, maxRequests).then(result => {
        searchCache.set(queryNorm, { at: Date.now(), budget: maxRequests, result });
        if (searchCache.size > 60) searchCache.delete(searchCache.keys().next().value);
        return result;
    }).finally(() => searchInflight.delete(key));

    searchInflight.set(key, job);
    return job;
}

async function runSearch(query, queryNorm, maxRequests) {
    const queryWords = queryNorm.split(' ').filter(Boolean);
    const variants = buildSearchVariants(query).slice(0, maxRequests);
    const found = new Map();
    let answered = 0;
    let typedFound = 0;


    const batches = [variants.slice(0, 1)];
    for (let i = 1; i < variants.length; i += 2) batches.push(variants.slice(i, i + 2));

    for (let b = 0; b < batches.length; b++) {
        const results = await Promise.allSettled(batches[b].map(fetchSearchPage));
        for (const r of results) {
            if (r.status !== 'fulfilled') continue;
            answered++;
            for (const film of r.value) {
                const id = movieIdOf(film);
                if (id && !found.has(id)) found.set(id, film);
            }
        }
        if (b === 0) typedFound = found.size;

        const ranked = rankFilms([...found.values()], queryNorm, queryWords, SEARCH_MIN_SCORE);
        if (ranked.length && ranked[0].score >= SEARCH_STRONG_SCORE) break;
    }


    const apiRanked = rankFilms([...found.values()], queryNorm, queryWords, SEARCH_MIN_SCORE);
    const localRanked = rankFilms(localSearchPool(), queryNorm, queryWords, SEARCH_LOCAL_MIN_SCORE);

    if (!apiRanked.length && !localRanked.length && answered === 0) throw new Error('Search failed');

    const merged = new Map();
    for (const item of [...apiRanked, ...localRanked]) {
        const id = movieIdOf(item.film);
        if (!merged.has(id) || merged.get(id).score < item.score) merged.set(id, item);
    }
    const top = [...merged.values()].sort((a, b) => b.score - a.score).slice(0, 20);

    return {
        films: top.map(item => item.film),
        strong: top.length > 0 && top[0].score >= SEARCH_STRONG_SCORE,
        fuzzy: top.length > 0 && (typedFound === 0 || top[0].score < 0.9)
    };
}


async function loadPopularPool() {
    if (!popularPool.length) {
        if (!popularFallbackLoad) {
            popularFallbackLoad = fetch('https://kinopoiskapiunofficial.tech/api/v2.2/films/collections?type=TOP_POPULAR_ALL&page=1', { headers: API_HEADERS })
                .then(res => res.json())
                .then(data => rememberPopular(data.items))
                .catch(() => {})
                .finally(() => { popularFallbackLoad = null; });
        }
        await popularFallbackLoad;
    }
    return popularPool;
}

async function getPopularFallback(query) {
    await loadPopularPool();
    const queryNorm = normalizeQuery(query);
    const queryWords = queryNorm.split(' ').filter(Boolean);
    const close = rankFilms(popularPool, queryNorm, queryWords, 0.35).map(item => item.film);
    const rest = popularPool.filter(movie => !close.includes(movie));
    return [...close, ...rest].slice(0, SEARCH_FALLBACK_COUNT);
}


function suggestionNote(text) {
    return `<div class="text-[11px] text-m3-outline px-3 pt-2 pb-1">${esc(text)}</div>`;
}

function suggestionRow(film) {
    const id = movieIdOf(film);
    const name = esc(film.nameRu || film.nameEn || film.nameOriginal || 'Неизвестно');
    const year = esc(film.year || '');
    const rating = parseFloat(film.ratingKinopoisk ?? film.rating);
    const ratingHtml = rating ? `<span class="text-amber-300 font-bold px-1 rounded bg-amber-400/10">★ ${rating}</span>` : '';
    const poster = film.posterUrlPreview || film.posterUrl || `https://st.kp.yandex.net/images/film_big/${id}.jpg`;

    return `
        <button onclick="openMoviePlayer('${id}')" class="w-full text-left p-2 hover:bg-m3-surfaceContainerHighest transition-colors flex items-center gap-3 rounded-xl animate-fade-in-down cursor-pointer">
            <img src="${esc(poster)}" class="w-10 h-14 object-cover rounded bg-m3-surfaceContainerLowest" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${fallbackPoster}'">
            <div class="flex-grow min-w-0">
                <div class="text-xs sm:text-sm font-bold text-m3-onSurface truncate">${name}</div>
                <div class="text-[10px] text-m3-outline flex items-center gap-2 mt-0.5">
                    <span>${year}</span> ${ratingHtml}
                </div>
            </div>
        </button>
    `;
}

function handleLiveSearch(query) {
    query = query.trim();
    const container = document.getElementById('suggestions-container');
    const seq = ++searchSeq;

    if (!query) {
        clearTimeout(searchDebounceTimer);
        setSearchBusy(false);
        container.innerHTML = '<div class="text-xs text-m3-outline p-3 text-center">Начните вводить название...</div>';
        return;
    }

    setSearchBusy(true);

    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(async () => {
        try {
            if (/^\d+$/.test(query)) {
                container.innerHTML = `
                    <button onclick="openMoviePlayer('${query}')" class="w-full text-left p-3 hover:bg-m3-surfaceContainerHighest transition-colors flex items-center gap-3 rounded-xl animate-fade-in-down cursor-pointer">
                        <div class="w-10 h-10 rounded bg-m3-primaryContainer text-m3-onPrimaryContainer flex items-center justify-center shrink-0"><i class="fa-solid fa-hashtag"></i></div>
                        <div>
                            <div class="text-sm font-bold text-m3-onSurface">Открыть по ID: ${query}</div>
                            <div class="text-[10px] text-m3-outline">Прямой переход к плееру</div>
                        </div>
                    </button>
                `;
                return;
            }

            if (normalizeQuery(query).length < 2) {
                container.innerHTML = '<div class="text-xs text-m3-outline p-3 text-center">Введите ещё пару букв...</div>';
                return;
            }

            const result = await searchFilms(query, SEARCH_LIVE_REQUESTS);
            if (seq !== searchSeq) return;

            if (result.films.length > 0) {
                const note = result.fuzzy ? suggestionNote('Возможно, вы искали:') : '';
                container.innerHTML = note + result.films.slice(0, 5).map(suggestionRow).join('');
                return;
            }

            const popular = await getPopularFallback(query);
            if (seq !== searchSeq) return;

            if (popular.length > 0) {
                container.innerHTML = suggestionNote('Ничего не нашли. Возможно, вам понравится из популярного:') + popular.map(suggestionRow).join('');
            } else {
                container.innerHTML = '<div class="text-xs text-m3-outline p-3 text-center">Ничего не найдено</div>';
            }
        } catch (err) {
            if (seq !== searchSeq) return;
            console.error('Search API error:', err);
            container.innerHTML = '<div class="text-xs text-red-400 p-3 text-center">Ошибка сети.</div>';
        } finally {
            if (seq === searchSeq) setSearchBusy(false);
        }
    }, 500);
}


async function executeDirectSearch() {
    const query = document.getElementById('search-input').value.trim();
    document.getElementById('search-suggestions').classList.add('hidden');

    if (!query) return;

    if (/^\d+$/.test(query)) {
        openMoviePlayer(query);
        return;
    }

    const searchNavBtn = document.getElementById('nav-btn-search');
    if (searchNavBtn) {
        searchNavBtn.classList.remove('hidden');
        searchNavBtn.classList.add('flex');
    }

    switchNavTab('search');

    const seq = ++directSearchSeq;
    document.getElementById('search-query-label').innerText = query;
    const grid = document.getElementById('search-grid-container');
    const countLabel = document.getElementById('search-results-count');

    grid.innerHTML = `<div class="col-span-full text-center py-10">${zibLoader('2.75rem')}<span class="ml-3 text-m3-outline text-sm block mt-2">Поиск по запросу «${esc(query)}»...</span></div>`;
    countLabel.innerText = 'Поиск...';

    try {
        const result = await searchFilms(query, SEARCH_FULL_REQUESTS);
        if (seq !== directSearchSeq) return;

        if (result.films.length > 0) {
            const note = result.fuzzy
                ? `<div class="col-span-full text-sm text-m3-secondary">Точных совпадений нет, показано похожее на «${esc(query)}».</div>`
                : '';
            grid.innerHTML = note + result.films.map(movie => createMovieCard(movie, false)).join('');
            countLabel.innerText = `Найдено: ${result.films.length}`;
            return;
        }

        const popular = await getPopularFallback(query);
        if (seq !== directSearchSeq) return;

        const notFound = `<div class="col-span-full text-center py-12 text-m3-outline text-sm"><i class="fa-solid fa-magnifying-glass text-3xl mb-3 block"></i>По запросу «${esc(query)}» ничего не найдено.</div>`;
        const suggest = popular.length > 0
            ? `<div class="col-span-full text-sm text-m3-secondary">Возможно, вам понравится из популярного:</div>` + popular.map(movie => createMovieCard(movie, false)).join('')
            : '';
        grid.innerHTML = notFound + suggest;
        countLabel.innerText = '0 результатов';
    } catch (err) {
        if (seq !== directSearchSeq) return;
        console.error('Search error:', err);
        grid.innerHTML = `<div class="col-span-full text-center py-10 text-red-400 text-sm">Ошибка при загрузке результатов поиска.</div>`;
        countLabel.innerText = 'Ошибка';
    }
}





const RECOMMEND_LIKE_SOURCES = 7;
const RECOMMEND_HISTORY_SOURCES = 5;
const RECOMMEND_SHOW = 20;
const RECOMMEND_MAX = 60;
const RELATED_SHOW = 10;
const SIMILARS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SIMILARS_STORED_MAX = 40;

const similarsCache = new Map();
const similarsInflight = new Map();
const sequelsCache = new Map();
let collectionsTab = localStorage.getItem('zibCollectionsTab') === 'favorites' ? 'favorites' : 'recommendations';
let recommendState = null;
let recommendSeq = 0;


try {
    const stored = JSON.parse(localStorage.getItem('zibSimilars') || '{}');
    for (const [id, entry] of Object.entries(stored)) {
        if (entry && Date.now() - entry.at < SIMILARS_TTL_MS) similarsCache.set(id, entry);
    }
} catch {   }

function saveSimilarsStore() {
    const newest = [...similarsCache.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, SIMILARS_STORED_MAX);
    try { localStorage.setItem('zibSimilars', JSON.stringify(Object.fromEntries(newest))); } catch {   }
}


function normalizeRelated(item) {
    return {
        kinopoiskId: item.filmId || item.kinopoiskId,
        nameRu: item.nameRu || '',
        nameOriginal: item.nameOriginal || item.nameEn || '',
        posterUrlPreview: item.posterUrlPreview || '',
        relationType: item.relationType || ''
    };
}

async function getSimilars(id) {
    id = String(id);
    const cached = similarsCache.get(id);
    if (cached && Date.now() - cached.at < SIMILARS_TTL_MS) return cached.items;
    if (similarsInflight.has(id)) return similarsInflight.get(id);

    const job = (async () => {
        const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.2/films/${id}/similars`, { headers: API_HEADERS });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const items = (data.items || []).map(normalizeRelated).filter(m => m.kinopoiskId && String(m.kinopoiskId) !== id);
        similarsCache.set(id, { at: Date.now(), items });
        saveSimilarsStore();
        return items;
    })().finally(() => similarsInflight.delete(id));

    similarsInflight.set(id, job);
    return job;
}

async function getSequels(id) {
    id = String(id);
    if (sequelsCache.has(id)) return sequelsCache.get(id);
    const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.1/films/${id}/sequels_and_prequels`, { headers: API_HEADERS });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const list = (Array.isArray(data) ? data : data.items || []).map(normalizeRelated).filter(m => m.kinopoiskId && String(m.kinopoiskId) !== id);
    sequelsCache.set(id, list);
    return list;
}


async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i], i);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}




const META_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const META_STORED_MAX = 400;
const META_CONCURRENCY = 3;
const META_PAUSE_MS = 5 * 60 * 1000;

const movieMeta = new Map();
const metaInflight = new Map();
let metaPausedUntil = 0;
let metaSaveTimer = null;
let metaObserver = null;

try {
    const stored = JSON.parse(localStorage.getItem('zibMovieMeta') || '{}');
    for (const [id, entry] of Object.entries(stored)) {
        if (entry && Date.now() - entry.at < META_TTL_MS) movieMeta.set(id, entry);
    }
} catch {   }

function saveMetaStore() {
    clearTimeout(metaSaveTimer);
    metaSaveTimer = setTimeout(() => {
        const newest = [...movieMeta.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, META_STORED_MAX);
        try { localStorage.setItem('zibMovieMeta', JSON.stringify(Object.fromEntries(newest))); } catch {   }
    }, 500);
}


function withMeta(movie) {
    const meta = movieMeta.get(movieIdOf(movie));
    if (!meta) return movie;
    return { ...movie, year: movie.year || meta.year, ratingKinopoisk: movie.ratingKinopoisk || meta.rating || undefined };
}

async function fetchMovieMeta(id) {
    id = String(id);
    const cached = movieMeta.get(id);
    if (cached) return cached;
    if (metaInflight.has(id)) return metaInflight.get(id);
    if (Date.now() < metaPausedUntil) throw new Error('paused');

    const job = (async () => {
        const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.2/films/${id}`, { headers: API_HEADERS });
        if (res.status === 402 || res.status === 429) {
            metaPausedUntil = Date.now() + META_PAUSE_MS;
            throw new Error('limit');
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const meta = { at: Date.now(), year: data.year || '', rating: Number(data.ratingKinopoisk ?? data.ratingImdb) || null };
        movieMeta.set(id, meta);
        saveMetaStore();


        const known = movieRegistry.get(id);
        if (known) {
            if (meta.year && !known.year) known.year = meta.year;
            if (meta.rating && !known.ratingKinopoisk) known.ratingKinopoisk = meta.rating;
        }
        return meta;
    })().finally(() => metaInflight.delete(id));

    metaInflight.set(id, job);
    return job;
}


function applyMetaToCards(id, meta) {
    document.querySelectorAll(`[data-mid="${id}"]`).forEach(card => {
        const yearEl = card.querySelector('[data-meta-year]');
        const ratingEl = card.querySelector('[data-meta-rating]');
        if (yearEl) yearEl.textContent = (meta && meta.year) || 'Н/Д';
        if (ratingEl) ratingEl.textContent = '★ ' + ((meta && meta.rating) || '—');
        if (meta) card.removeAttribute('data-meta-missing');
    });
}

async function enrichMovies(ids) {
    await mapLimit([...new Set(ids)], META_CONCURRENCY, async id => {
        try { applyMetaToCards(id, await fetchMovieMeta(id)); }
        catch { applyMetaToCards(id, null); }
    });
}


function observeForMeta(root) {
    const cards = [...root.querySelectorAll('[data-mid][data-meta-missing]')];
    if (!cards.length) return;

    if (!('IntersectionObserver' in window)) {
        enrichMovies(cards.map(card => card.dataset.mid));
        return;
    }
    if (!metaObserver) {
        metaObserver = new IntersectionObserver(entries => {
            const ids = [];
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                metaObserver.unobserve(entry.target);
                ids.push(entry.target.dataset.mid);
            }
            if (ids.length) enrichMovies(ids);
        }, { rootMargin: '300px' });
    }
    cards.forEach(card => metaObserver.observe(card));
}


function sectionHeading(icon, text) {
    return `<h3 class="text-lg font-bold text-m3-onSurface flex items-center gap-3">
        <span class="w-9 h-9 rounded-2xl bg-m3-primaryContainer text-m3-onPrimaryContainer flex items-center justify-center shadow-sm"><i class="${icon} text-sm"></i></span>${text}
    </h3>`;
}


function movieGrid(movies, limit, caption) {
    const cells = movies.map((movie, i) => `
        <div class="min-w-0${i >= limit ? ' hidden' : ''}"${i >= limit ? ' data-more' : ''}>
            ${createMovieCard(withMeta(movie), false, { metaPending: true })}
            ${caption ? `<div class="text-[10px] text-m3-outline mt-1.5 px-1 truncate">${esc(caption(movie))}</div>` : ''}
        </div>`).join('');
    const more = movies.length > limit
        ? `<button onclick="revealMore(this)" class="mx-auto block px-5 py-2 rounded-full bg-m3-surfaceContainerHigh hover:bg-m3-surfaceContainerHighest text-m3-onSurface text-xs font-bold border border-m3-outlineVariant/40 cursor-pointer">Показать все (${movies.length})</button>`
        : '';
    return `<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 lg:gap-5">${cells}</div>${more ? `<div class="pt-4">${more}</div>` : ''}`;
}

function revealMore(btn) {
    const section = btn.closest('[data-reveal-root]') || btn.parentElement.parentElement;
    section.querySelectorAll('[data-more]').forEach(el => el.classList.remove('hidden'));
    btn.parentElement.remove();
}


const RELATION_GROUPS = [['SEQUEL', 'Продолжения'], ['PREQUEL', 'Предыстории'], ['REMAKE', 'Ремейки']];

function relatedBox() {
    let box = document.getElementById('player-related');
    if (!box) {
        box = document.createElement('div');
        box.id = 'player-related';
        box.className = 'space-y-8 pt-4';
        document.getElementById('player-view').appendChild(box);
    }
    return box;
}

async function loadRelatedMovies(kpId) {
    kpId = String(kpId);
    const box = relatedBox();
    box.innerHTML = '';

    const [sequelsResult, similarsResult] = await Promise.allSettled([getSequels(kpId), getSimilars(kpId)]);
    if (String(activeMovieId) !== kpId) return;

    let html = '';

    const sequels = sequelsResult.status === 'fulfilled' ? sequelsResult.value : [];
    if (sequels.length) {
        const groups = RELATION_GROUPS.map(([type, label]) => [label, sequels.filter(m => m.relationType === type)]);
        const known = RELATION_GROUPS.map(([type]) => type);
        groups.push(['Связанные фильмы', sequels.filter(m => !known.includes(m.relationType))]);

        const body = groups.filter(([, list]) => list.length).map(([label, list]) => `
            <div class="space-y-3">
                <div class="text-xs font-bold text-m3-outline uppercase tracking-wider">${label}</div>
                ${movieGrid(list, RELATED_SHOW)}
            </div>`).join('');
        html += `<section data-reveal-root class="space-y-4 animate-fade-in-down">${sectionHeading('fa-solid fa-film', 'Продолжения и связанные части')}${body}</section>`;
    }

    const similars = similarsResult.status === 'fulfilled' ? similarsResult.value : [];
    if (similars.length) {
        html += `<section data-reveal-root class="space-y-4 animate-fade-in-down">${sectionHeading('fa-solid fa-clone', 'Похожие фильмы')}${movieGrid(similars, RELATED_SHOW)}</section>`;
    }

    box.innerHTML = html;
    observeForMeta(box);
}


function ensureCollectionsUI() {
    const section = document.getElementById('collections-view');
    const grid = document.getElementById('favorites-grid');
    if (!section || !grid) return null;

    const favBlock = grid.parentElement === section ? grid : grid.parentElement;

    let tabs = document.getElementById('collections-tabs');
    if (!tabs) {
        tabs = document.createElement('div');
        tabs.id = 'collections-tabs';
        tabs.className = 'collections-tab-group';
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Раздел подборок');
        tabs.innerHTML = `
            <button id="collections-tab-recommendations" type="button" role="tab" aria-selected="true" onclick="setCollectionsTab('recommendations')" class="collections-tab">
                <span class="collections-tab-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>Подборка</span>
            </button>
            <button id="collections-tab-favorites" type="button" role="tab" aria-selected="false" onclick="setCollectionsTab('favorites')" class="collections-tab">
                <span class="collections-tab-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>Избранное</span>
            </button>`;
        const head = section.firstElementChild;
        if (head && head !== favBlock) head.after(tabs); else section.prepend(tabs);
    }

    let recBox = document.getElementById('recommendations-block');
    if (!recBox) {
        recBox = document.createElement('div');
        recBox.id = 'recommendations-block';
        recBox.className = 'space-y-4';
        section.appendChild(recBox);
    }
    return { tabs, recBox, favBlock };
}

function setCollectionsTab(tab) {
    if (tab === 'favorites' && denyFavorites()) tab = 'recommendations';
    collectionsTab = tab === 'favorites' ? 'favorites' : 'recommendations';
    localStorage.setItem('zibCollectionsTab', collectionsTab);
    renderCollections();
}

function renderCollections() {
    const ui = ensureCollectionsUI();
    if (!ui) { if (!denyFavorites()) renderFavoritesTab(); return; }

    if (denyFavorites() && collectionsTab === 'favorites') {
        collectionsTab = 'recommendations';
        localStorage.setItem('zibCollectionsTab', collectionsTab);
    }
    const favTab = document.getElementById('collections-tab-favorites');
    if (favTab) favTab.classList.toggle('hidden', denyFavorites());

    const isRec = collectionsTab === 'recommendations';
    document.getElementById('collections-tab-recommendations').setAttribute('aria-selected', String(isRec));
    document.getElementById('collections-tab-favorites').setAttribute('aria-selected', String(!isRec));

    const shown = isRec ? ui.recBox : ui.favBlock;
    const hidden = isRec ? ui.favBlock : ui.recBox;
    hidden.classList.add('hidden');
    if (shown.classList.contains('hidden')) {
        shown.classList.remove('hidden');
        shown.classList.remove('animate-fade-in-down');
        void shown.offsetWidth;
        shown.classList.add('animate-fade-in-down');
    }

    if (isRec) renderRecommendations(ui.recBox); else renderFavoritesTab();
}


function recommendationInputs() {
    const likes = denyFavorites() ? [] : favorites.map(slimMovie).filter(Boolean);
    const history = getHistory().map(slimMovie).filter(Boolean);
    const signals = new Map();
    const groups = [
        { movies: likes, limit: RECOMMEND_LIKE_SOURCES, weight: 2, label: 'По вашему лайку' },
        { movies: history, limit: RECOMMEND_HISTORY_SOURCES, weight: 1, label: 'Похоже на просмотренное' }
    ];
    const selected = new Set();
    for (const { movies, limit, weight, label } of groups) {
        const ids = new Set();
        for (const movie of movies) {
            const id = movieIdOf(movie);
            if (ids.has(id)) continue;
            const strength = weight * (1 + 0.5 / (ids.size + 1));
            if (ids.size < limit) selected.add(id);
            ids.add(id);
            const title = movie.nameRu || movie.nameOriginal || movie.nameEn || `Фильм #${id}`;
            const previous = signals.get(id);
            if (previous) previous.weight += strength;
            else signals.set(id, { id, weight: strength, because: `${label}: ${title}` });
        }
    }
    // Если один источник не заполнил квоту, добираем уникальные фильмы из другого.
    for (const id of signals.keys()) {
        if (selected.size >= RECOMMEND_LIKE_SOURCES + RECOMMEND_HISTORY_SOURCES) break;
        selected.add(id);
    }
    return {
        sources: [...selected].map(id => signals.get(id)),
        excluded: new Set(signals.keys())
    };
}

async function buildRecommendations(sources, excluded) {
    if (!sources.length) {
        const popular = (await loadPopularPool()).slice(0, RECOMMEND_SHOW);
        return { items: popular.map(movie => ({ movie })), failed: popular.length ? 0 : 1 };
    }

    const lists = await mapLimit(sources, 3, src => getSimilars(src.id).catch(() => null));

    const scores = new Map();
    lists.forEach((items, rank) => {
        if (!items) return;
        const { weight, because } = sources[rank];
        const seen = new Set();
        items.forEach((movie, idx) => {
            const id = movieIdOf(movie);
            if (!id || excluded.has(id) || seen.has(id)) return;
            seen.add(id);
            const gain = weight * (1 - 0.6 * idx / items.length);
            const entry = scores.get(id) || { movie, score: 0, best: 0, because };
            entry.score += gain;
            if (gain > entry.best) { entry.best = gain; entry.because = because; }
            scores.set(id, entry);
        });
    });

    return {
        items: [...scores.values()].sort((a, b) => b.score - a.score).slice(0, RECOMMEND_MAX),
        failed: lists.filter(l => !l).length
    };
}

async function renderRecommendations(box) {
    const note = (icon, text, extra = '') => `<div class="text-center py-12 px-6 bg-m3-surfaceContainerLow rounded-3xl border border-m3-outlineVariant/20 border-dashed space-y-3">
        <i class="${icon} text-3xl text-m3-outline"></i>
        <p class="text-sm text-m3-secondary">${text}</p>${extra}
    </div>`;

    const seq = ++recommendSeq;
    const { sources, excluded } = recommendationInputs();
    const sig = JSON.stringify([sources, [...excluded]]);
    let result = recommendState?.sig === sig ? recommendState.result : null;
    if (!result) {
        box.innerHTML = `<div class="text-center py-12">${zibLoader('2.75rem')}<div class="text-sm text-m3-outline mt-3">${sources.length ? 'Подбираем фильмы и сериалы по лайкам и истории…' : 'Загружаем популярное…'}</div></div>`;
        try {
            result = await buildRecommendations(sources, excluded);
        } catch {
            result = { items: [], failed: 1 };
        }
    }
    if (seq !== recommendSeq || currentActiveTab !== 'collections' || collectionsTab !== 'recommendations') return;

    if (!result.items.length) {
        const broke = result.failed > 0;
        box.innerHTML = note(broke ? 'fa-solid fa-triangle-exclamation' : 'fa-regular fa-face-meh',
            broke ? 'Не удалось получить подборку. Проверьте соединение и попробуйте ещё раз.' : 'Пока не нашлось новых фильмов или сериалов по вашим лайкам и истории.',
            broke ? `<button onclick="renderCollections()" class="px-5 py-2 rounded-full bg-m3-primary text-m3-onPrimary text-sm font-bold cursor-pointer">Повторить</button>` : '');
        return;
    }

    let caption = null;
    if (sources.length && getUiOption('recommendationCaptions')) {
        const because = new Map(result.items.map(item => [movieIdOf(item.movie), item.because]));
        caption = movie => because.get(movieIdOf(movie));
    }
    if (!result.failed) recommendState = { sig, result };
    box.innerHTML = `<div data-reveal-root class="space-y-4">
        ${sources.length
            ? '<p class="text-xs text-m3-outline">Рекомендации по вашим лайкам и недавней истории просмотров.</p>'
            : sectionHeading('fa-solid fa-fire', 'Популярное сейчас')}
        ${movieGrid(result.items.map(item => item.movie), RECOMMEND_SHOW, caption)}
    </div>`;
    observeForMeta(box);
}


function setSearchBusy(busy) {
    const icon = document.getElementById('search-btn-icon');
    if (!icon) return;
    const loader = document.getElementById('search-btn-loader');
    if (busy) {
        if (!loader) icon.insertAdjacentHTML('beforebegin', `<span id="search-btn-loader" class="inline-flex">${zibLoader('1.15rem')}</span>`);
        icon.classList.add('hidden');
    } else {
        if (loader) loader.remove();
        icon.classList.remove('hidden');
        icon.className = 'fa-solid fa-arrow-right';
    }
}

async function openMoviePlayer(kpId) {
    kpId = String(kpId);
    const wasPlayerVisible = isPlayerVisible();
    if (!isPlayerVisible()) {
        movieOpenedFromList = routeWritesEnabled;
        sessionStorage.setItem('zibBackTab', currentActiveTab === 'search' ? 'home' : currentActiveTab);
    }
    saveListState(kpId);
    setRoute('#/movie/' + kpId);
    document.getElementById('search-suggestions').classList.add('hidden');
    document.getElementById('search-input').value = '';

    const homeView = document.getElementById('home-view');
    const popularView = document.getElementById('popular-view');
    const searchView = document.getElementById('search-view');
    const genericView = document.getElementById('generic-view');
    const playerView = document.getElementById('player-view');

    if(homeView) hideMainView(homeView);
    if(popularView) hideMainView(popularView);
    if(searchView) hideMainView(searchView);
    if(genericView) hideMainView(genericView);
    hideMainView(document.getElementById('profile-view'));
    hideMainView(document.getElementById('collections-view'));
    showMainView(playerView, 'right');

    document.getElementById('current-player-kp-id').innerText = kpId;
    document.getElementById('player-movie-title').innerText = 'Загрузка информации...';
    document.getElementById('player-movie-description').innerText = '';
    document.getElementById('player-movie-meta').innerHTML = zibLoader('1.5rem');
    document.getElementById('meta-bg-blur').style.backgroundImage = 'none';


    currentPosterFull = '';
    currentPosterTitle = '';
    const posterImg = document.getElementById('player-poster-img');
    posterImg.onerror = () => { posterImg.onerror = null; posterImg.src = fallbackPoster; };
    posterImg.src = `https://st.kp.yandex.net/images/film_big/${kpId}.jpg`;

    activeMovieId = kpId;
    activeMovieType = 'FILM';
    updatePlayerFavBtn();


    if (wasPlayerVisible) window.scrollTo({ top: 0, behavior: 'smooth' });
    relatedBox().innerHTML = '';
    loadRelatedMovies(kpId);

    const wrapper = document.getElementById('player-wrapper');
    if (wrapper) {
        wrapper.innerHTML = `
          <div class="absolute inset-0 flex flex-col items-center justify-center text-m3-outline gap-3 bg-black">
              ${zibLoader('3rem')}
              <span class="text-xs">Подключение медиа...</span>
          </div>
        `;
    }

    try {
        const res = await fetch(`https://kinopoiskapiunofficial.tech/api/v2.2/films/${kpId}`, { headers: API_HEADERS });
        if (res.ok) {
            const film = await res.json();

            activeMovieType = film.type || 'FILM';
            setPlayerMode(currentMode);

            const name = film.nameRu || film.nameOriginal || `Фильм #${kpId}`;
            const year = film.year || 'Н/Д';
            const rating = film.ratingKinopoisk || film.ratingImdb || '—';
            const length = film.filmLength ? `${film.filmLength} мин.` : '';
            const genres = film.genres ? film.genres.map(g => g.genre).slice(0, 3).join(', ') : '';

            document.getElementById('player-movie-title').innerText = name;
            document.getElementById('player-movie-description').innerText = film.description || film.shortDescription || 'Описание отсутствует.';

            document.getElementById('player-movie-meta').innerHTML = `
                <span class="px-2 py-1 rounded bg-m3-surfaceContainerLow border border-m3-outlineVariant/30">${year}</span>
                ${genres ? `<span class="px-2 py-1 rounded bg-m3-surfaceContainerLow border border-m3-outlineVariant/30">${genres}</span>` : ''}
                ${length ? `<span class="px-2 py-1 rounded bg-m3-surfaceContainerLow border border-m3-outlineVariant/30"><i class="fa-regular fa-clock"></i> ${length}</span>` : ''}
                <span class="px-2 py-1 rounded bg-amber-500/10 text-amber-300 font-bold border border-amber-500/20">★ ${rating}</span>
            `;

            document.getElementById('meta-bg-blur').style.backgroundImage = `url('https://st.kp.yandex.net/images/film_big/${kpId}.jpg')`;
            currentPosterFull = film.posterUrl || '';
            currentPosterTitle = name;

            const slimFilm = slimMovie(film);
            if (slimFilm) { movieRegistry.set(String(kpId), slimFilm); }
            addToHistory(film);
        }
    } catch (err) {
        console.error("Failed to load details:", err);
        document.getElementById('player-movie-title').innerText = `Просмотр (ID: ${kpId})`;
        document.getElementById('player-movie-meta').innerHTML = '<span class="text-red-400 text-xs">Данные не загружены</span>';

        setPlayerMode(currentMode);
        addToHistory({ kinopoiskId: kpId, nameRu: `Фильм #${kpId}` });
    }
}

function togglePlayerSelectMenu() {
    const dropdown = document.getElementById('player-selector-dropdown');
    const arrow = document.getElementById('player-selector-arrow');

    if (dropdown.classList.contains('hidden')) {
        dropdown.classList.remove('hidden');
        dropdown.classList.add('flex');
        dropdown.classList.remove('animate-fade-in-down');
        void dropdown.offsetWidth;
        dropdown.classList.add('animate-fade-in-down');
        if (arrow) arrow.style.transform = 'rotate(180deg)';
    } else {
        dropdown.classList.add('hidden');
        dropdown.classList.remove('flex');
        if (arrow) arrow.style.transform = 'rotate(0deg)';
    }
}

function setPlayerMode(mode) {
    currentMode = mode;
    if (!activeMovieId) return;

    const dropdown = document.getElementById('player-selector-dropdown');
    const arrow = document.getElementById('player-selector-arrow');
    if (dropdown) { dropdown.classList.add('hidden'); dropdown.classList.remove('flex'); }
    if (arrow) arrow.style.transform = 'rotate(0deg)';

    const namesMap = {
        'external_sspoisk': 'SSpoisk',
        'external_kinobox': 'Kinobox',
        'external_gokino' : 'Gokino'
    };
    document.getElementById('active-player-name-badge').innerText = namesMap[mode] || 'Платформа';

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-m3-primaryContainer', 'text-m3-onPrimaryContainer');
        const check = btn.querySelector('.check-icon');
        if (check) check.classList.add('hidden');
    });
    const activeBtn = document.getElementById('btn-mode-' + mode);
    if (activeBtn) {
        activeBtn.classList.add('bg-m3-primaryContainer', 'text-m3-onPrimaryContainer');
        const check = activeBtn.querySelector('.check-icon');
        if (check) check.classList.remove('hidden');
    }

    const wrapper = document.getElementById('player-wrapper');
    let iframeSrc = '';

    if (mode === 'external_kinobox') {
        iframeSrc = `https://on.kinohub.vip/movie/${activeMovieId}`;
    } else if (mode === 'external_sspoisk') {
        const isSeries = ['TV_SERIES', 'MINI_SERIES', 'TV_SHOW'].includes(activeMovieType);
        const route = isSeries ? 'series' : 'film';
        iframeSrc = `https://fixtyflux.cfd/${route}/${activeMovieId}/`;
    } else if (mode === 'external_gokino') {
        iframeSrc = `https://matrix.gokino.by/search.php?q=${activeMovieId}`;
    }

    if (wrapper) {
        wrapper.innerHTML = `
            <iframe src="${iframeSrc}"
                    id="active-player-iframe"
                    allowfullscreen
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    referrerpolicy="origin"
                    class="w-full h-full border-0 absolute inset-0 z-10 bg-black">
            </iframe>
        `;
    }
}
