use crate::camera::{
    clamp, smoothstep, CamState, GeomBuf, MathParams, ProjOpts, Projector3D, PHI_CONST, PI, TAU,
};
use std::array;
use std::sync::OnceLock;

// Shared world-space operations for the two catalogues. Projection and clipping
// stay in camera.rs so that append, depth and camera options apply uniformly.
pub(super) mod geometry {
    use super::*;
    pub type Point = [f64; 3];
    pub fn add(a: Point, b: Point) -> Point {
        array::from_fn(|i| a[i] + b[i])
    }
    pub fn sub(a: Point, b: Point) -> Point {
        array::from_fn(|i| a[i] - b[i])
    }
    pub fn mul(a: Point, k: f64) -> Point {
        a.map(|x| x * k)
    }
    pub fn dot(a: Point, b: Point) -> f64 {
        a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    }
    pub fn polar(r: f64, a: f64, z: f64) -> Point {
        let (s, c) = a.sin_cos();
        [r * c, r * s, z]
    }
    pub fn angle(i: usize, n: usize) -> f64 {
        TAU * i as f64 / n as f64
    }
    pub fn line(p: &mut Projector3D, [x, y, z]: Point, [u, v, w]: Point, weight: f64) {
        p.seg3(x, y, z, u, v, w, weight)
    }
    pub fn mark(p: &mut Projector3D, [x, y, z]: Point, r: f64, w: f64) {
        p.dot3(x, y, z, r, w)
    }
    pub fn ring(
        p: &mut Projector3D,
        [x, y, z]: Point,
        [ux, uy, uz]: Point,
        [vx, vy, vz]: Point,
        w: f64,
        n: usize,
    ) {
        p.ring_basis(x, y, z, ux, uy, uz, vx, vy, vz, w, n, 0.0);
    }
    pub fn sym(m: MathParams, default: usize) -> usize {
        if m.sym_override >= 3 {
            m.sym_override as usize
        } else {
            default
        }
    }
    pub fn model_math(mut m: MathParams) -> MathParams {
        fn bounded(x: f64, fallback: f64, min: f64, max: f64) -> f64 {
            if x.is_finite() {
                clamp(x, min, max)
            } else {
                fallback
            }
        }
        let defaults = MathParams::default();
        m.phi = bounded(m.phi, defaults.phi, 1.05, 2.618);
        m.dim_alpha = bounded(m.dim_alpha, defaults.dim_alpha, 0.35, 2.4);
        m.prime_clock = bounded(m.prime_clock, defaults.prime_clock, 0.2, 2.4);
        m.golden_angle = bounded(m.golden_angle, defaults.golden_angle, 110.0, 160.0);
        m.harmonic_p = m.harmonic_p.clamp(1, 13);
        m.harmonic_q = m.harmonic_q.clamp(1, 17);
        m.recursion = m.recursion.clamp(1, 5);
        m.sym_override = m.sym_override.min(32);
        m
    }
}
use geometry::*;

fn adjoint(mut row: Vec<f64>) -> Vec<f64> {
    for (start, angle) in [(1, 0.23_f64), (0, -0.31)] {
        let (s, c) = angle.sin_cos();
        for pair in row[start..].chunks_exact_mut(2) {
            let (x, y) = (pair[0], pair[1]);
            pair[0] = c * x - s * y;
            pair[1] = s * x + c * y;
        }
    }
    row
}
fn normalize(mut row: Vec<f64>) -> Vec<f64> {
    let length = row.iter().map(|x| x * x).sum::<f64>().sqrt();
    for x in &mut row {
        *x /= length
    }
    row
}

struct Basis {
    b: Vec<f64>,
    g: Vec<f64>,
    paths: Vec<(Vec<f64>, Vec<f64>)>,
}
fn hilbert_basis(n: usize) -> Basis {
    let b = normalize((1..=n).map(|k| 1.0 / k as f64).collect());
    let signed: Vec<_> = b
        .iter()
        .enumerate()
        .map(|(k, &x)| if k % 2 == 0 { -x } else { x })
        .collect();
    let overlap: f64 = signed.iter().zip(&b).map(|(x, y)| x * y).sum();
    let g = normalize(
        signed
            .iter()
            .zip(&b)
            .map(|(x, y)| x - overlap * y)
            .collect(),
    );
    let amp = normalize((1..=n).map(|k| (k as f64).powf(-0.8)).collect());
    let paths = (0..24)
        .map(|j| {
            let (re, im) = amp
                .iter()
                .enumerate()
                .map(|(k, a)| {
                    let (s, c) = (TAU * j as f64 * (k + 1) as f64 / 24.0).sin_cos();
                    (a * c, a * s)
                })
                .unzip();
            (adjoint(re), adjoint(im))
        })
        .collect();
    Basis {
        b: adjoint(b),
        g: adjoint(g),
        paths,
    }
}

fn prime_roots() -> &'static [f64; 64] {
    static ROOTS: OnceLock<[f64; 64]> = OnceLock::new();
    ROOTS.get_or_init(|| {
        let mut p = 1;
        array::from_fn(|_| loop {
            p += 1;
            if (2..).take_while(|d| d * d <= p).all(|d| p % d != 0) {
                break (p as f64).sqrt();
            }
        })
    })
}

// Keep the reduction separate from the bisection. Inlining the two nested
// loops makes LLVM's wasm release vectorizer spend minutes on this cold path.
#[inline(never)]
fn latitude_integral(theta: f64, n: usize) -> f64 {
    let (s, c) = theta.sin_cos();
    let (mut term, mut sum) = (s * c, theta);
    for k in (2..=n - 2).step_by(2) {
        sum = (term + (k - 1) as f64 * sum) / k as f64;
        term *= c * c;
    }
    sum
}

fn latitudes(n: usize) -> &'static [f64; 24] {
    static LEVELS: [OnceLock<[f64; 24]>; 129] = [const { OnceLock::new() }; 129];
    LEVELS[n / 2].get_or_init(|| {
        let half = latitude_integral(PI / 2.0, n);
        let mut out = [0.0; 24];
        for j in 0..12 {
            let target = half * (j as f64 + 0.5) / 12.0;
            let (mut lo, mut hi) = (0.0, PI / 2.0);
            for _ in 0..44 {
                let mid = (lo + hi) / 2.0;
                if latitude_integral(mid, n) < target {
                    lo = mid
                } else {
                    hi = mid
                }
            }
            let z = ((lo + hi) / 2.0).sin();
            out[11 - j] = -z;
            out[12 + j] = z;
        }
        out
    })
}
fn hilbert(p: &mut Projector3D, t: f64, m: MathParams) {
    static BASES: [OnceLock<Basis>; 3] = [const { OnceLock::new() }; 3];
    let level = ((m.recursion - 1) / 2) as usize;
    let n = 32 + 16 * level;
    let basis = BASES[level].get_or_init(|| hilbert_basis(n));
    let clock = 0.12 * t * m.prime_clock;
    let mut rotations = [(0.0, 0.0); 64];
    for (k, v) in rotations[..n].iter_mut().enumerate() {
        let decay = ((k + 1) as f64).powf(-m.dim_alpha);
        let (s, c) = (clock * prime_roots()[k]).sin_cos();
        *v = (decay * c, decay * s);
    }
    static CIRCLE: OnceLock<[(f64, f64); 80]> = OnceLock::new();
    let circle = CIRCLE.get_or_init(|| {
        array::from_fn(|i| {
            let (s, c) = angle(i + 1, 80).sin_cos();
            (0.9 * c, 0.9 * s)
        })
    });
    for (j, (re, im)) in basis.paths.iter().enumerate() {
        let (mut br, mut bi, mut gr, mut gi) = (0.0, 0.0, 0.0, 0.0);
        for k in 0..n {
            let (cr, ci) = rotations[k];
            let (x, y) = (re[k] * cr - im[k] * ci, re[k] * ci + im[k] * cr);
            br += basis.b[k] * x;
            bi += basis.b[k] * y;
            gr += basis.g[k] * x;
            gi += basis.g[k] * y;
        }
        let mut prev = p.project_cached([0.9 * br, 0.9 * bi, 0.9 * gr]);
        for (i, &(c, s)) in circle.iter().enumerate() {
            let next = p.project_cached([c * br - s * bi, c * bi + s * br, c * gr - s * gi]);
            let wave = (m.harmonic_p as f64 * (angle(i + 1, 80) - PI / 80.0)
                - 0.16 * m.harmonic_q as f64 * t
                - angle(j, 24))
            .cos();
            p.seg3_proj(&prev, &next, 0.35 + 0.65 * ((1.0 + wave) / 2.0).powi(4));
            prev = next;
        }
    }
    let level = ((m.recursion - 1) as f64 / 4.0 + (m.dim_alpha - 0.35) / 2.05) / 2.0;
    let dimension = 2 * (8.0 * (4.0 * level).exp2()).round() as usize;
    for (j, &z) in latitudes(dimension).iter().enumerate() {
        let latitude = (1.0 - z * z).sqrt();
        let r = 0.82 * latitude;
        p.ring_xy(0.0, 0.0, 0.82 * z, r, 0.21, 48, 0.0);
        // Orthogonale grootcirkel-banden in XZ en YZ zodat de Hilbert-sfeer vanuit elke 90°-hoek een volle 3D-bol blijft!
        if j % 3 == 0 {
            p.ring_basis(0.0, 0.82 * z, 0.0, r, 0.0, 0.0, 0.0, 0.0, r, 0.16, 40, 0.0);
            p.ring_basis(0.82 * z, 0.0, 0.0, 0.0, r, 0.0, 0.0, 0.0, r, 0.16, 40, 0.0);
        }
        for sign in [-1.0, 1.0] {
            let (s, c) = angle(j, 24).sin_cos();
            let (s, c) = (sign * s, sign * c);
            let center = [r * c, r * s, 0.82 * z];
            let tri: [Point; 3] = array::from_fn(|k| {
                let [u, v, _] = polar(0.010, angle(k, 3), 0.0);
                [
                    center[0] - u * s - v * z * c,
                    center[1] + u * c - v * z * s,
                    center[2] + v * latitude,
                ]
            });
            p.poly3(&tri, 0.58, true);
            mark(p, center, 0.004, 0.65);
        }
    }
}

type Edge = (usize, usize, bool);
fn cube(n: usize) -> &'static [Edge] {
    static CUBES: [OnceLock<Vec<Edge>>; 6] = [const { OnceLock::new() }; 6];
    CUBES[n - 3].get_or_init(|| {
        let mut crown = vec![false; (1 << n) * n];
        let mut bits = 0usize;
        for j in 0..2 * n {
            let axis = j % n;
            let other = bits ^ (1 << axis);
            crown[bits.min(other) * n + axis] = true;
            bits = other
        }
        let mut edges = Vec::new();
        for b in 0..1 << n {
            for j in 0..n {
                if b & (1 << j) == 0 {
                    edges.push((b, b | (1 << j), crown[b * n + j]))
                }
            }
        }
        edges
    })
}
fn ball_segment(p: &mut Projector3D, a: Point, b: Point, w: f64) {
    let r2 = 0.92 * 0.92;
    let aa = dot(a, a);
    if aa <= r2 && dot(b, b) <= r2 {
        line(p, a, b, w);
        return;
    }
    let d = sub(b, a);
    let dd = dot(d, d);
    let ad = dot(a, d);
    let disc = ad * ad - dd * (aa - r2);
    if disc <= 0.0 || dd == 0.0 {
        return;
    }
    let root = disc.sqrt();
    let lo = ((-ad - root) / dd).max(0.0);
    let hi = ((-ad + root) / dd).min(1.0);
    if lo < hi {
        line(p, add(a, mul(d, lo)), add(a, mul(d, hi)), w)
    }
}
fn aleph(p: &mut Projector3D, t: f64, m: MathParams) {
    let tau = t / 6.5;
    let center = tau.floor();
    let fraction = tau - center;
    let rank = 5.0 + m.recursion as f64 + (m.phi / PHI_CONST).log2() + m.dim_alpha.log2();
    let n = sym(m, clamp(rank.round(), 3.0, 8.0) as usize).min(8);
    let width = (1.0 + 0.16 * (m.recursion - 1) as f64 + 0.18 * m.dim_alpha).min(1.5);
    for offset in -1..=2 {
        let age = fraction - offset as f64;
        if age.abs() >= width {
            continue;
        }
        let w = smoothstep(0.0, 0.35, width - age.abs());
        let first = center + offset as f64 + m.sym_override.saturating_sub(8) as f64;
        let axis = if first >= 0.0 {
            2.0 * first + 1.0
        } else {
            -2.0 * first
        };
        let delta = 0.25 * (std::f64::consts::SQRT_2 * axis).sin() + 0.15 * (m.dim_alpha - 1.0);
        let phase = (m.phi - PHI_CONST) * axis;
        let h = age.exp2() * 0.78 * std::f64::consts::SQRT_2 / n as f64;
        let mut axes = [[0.0; 3]; 8];
        let mut poles = [[0.0; 3]; 16];
        for (j, v) in axes[..n].iter_mut().enumerate() {
            let u = PI * j as f64 / n as f64;
            *v = polar(h, u + phase, h * (3.0 * u + delta).cos());
            poles[2 * j] = mul(*v, -(n as f64).sqrt());
            poles[2 * j + 1] = mul(*v, (n as f64).sqrt());
        }
        let mut vertices = [[0.0; 3]; 256];
        for (bits, v) in vertices[..1 << n].iter_mut().enumerate() {
            for (j, &axis) in axes[..n].iter().enumerate() {
                *v = if bits & (1 << j) == 0 {
                    sub(*v, axis)
                } else {
                    add(*v, axis)
                }
            }
        }
        for &(a, b, bright) in cube(n) {
            ball_segment(
                p,
                vertices[a],
                vertices[b],
                w * if bright { 1.0 } else { 0.18 },
            )
        }
        for i in 0..2 * n {
            for j in (i | 1) + 1..2 * n {
                ball_segment(p, poles[i], poles[j], w * 0.38)
            }
        }
    }
}

const DIST: f64 = 1.28;
const RHO2: f64 = DIST * DIST - 1.0;
fn mirrors() -> &'static [Point; 4] {
    static CENTERS: OnceLock<[Point; 4]> = OnceLock::new();
    CENTERS.get_or_init(|| {
        [
            [1.0, 1.0, 1.0],
            [1.0, -1.0, -1.0],
            [-1.0, 1.0, -1.0],
            [-1.0, -1.0, 1.0],
        ]
        .map(|v| mul(v, DIST / 3.0_f64.sqrt()))
    })
}
pub(super) fn reflect(p: Point, i: usize) -> Point {
    let c = mirrors()[i];
    let d = sub(p, c);
    add(c, mul(d, RHO2 / dot(d, d)))
}
pub(super) fn poincare_arc(a: Point, b: Point, steps: usize) -> Vec<Point> {
    let lift = |p: Point| {
        let r2 = dot(p, p);
        ((1.0 + r2) / (1.0 - r2), p.map(|x| 2.0 * x / (1.0 - r2)))
    };
    let (xt, x) = lift(a);
    let (yt, y) = lift(b);
    let d = (xt * yt - x[0] * y[0] - x[1] * y[1] - x[2] * y[2])
        .max(1.0)
        .acosh();
    (0..=steps)
        .map(|j| {
            let u = j as f64 / steps as f64;
            if d < 1e-6 {
                return add(a, mul(sub(b, a), u));
            }
            let l = ((1.0 - u) * d).sinh();
            let r = (u * d).sinh();
            let w = d.sinh() + l * xt + r * yt;
            array::from_fn(|i| (l * x[i] + r * y[i]) / w)
        })
        .collect()
}
fn fibre(stage: usize, theta: f64, u: f64) -> Point {
    let eta: f64 = match stage {
        1 => 0.56,
        2 => 0.86,
        _ => 1.14,
    };
    let a = eta.cos();
    let b = eta.sin();
    let f = 0.34 / (a.hypot(b) - b * (u + theta).sin()).max(0.28);
    polar(f * a, u, f * b * (u + theta).cos())
}
fn world(p: Point) -> Point {
    mul(p, 0.91)
}
struct Chamber {
    depth: usize,
    ring: [Point; 24],
    link: Vec<Point>,
}
fn build_mirrors(word: &mut Vec<usize>, parent: Point, nodes: &mut Vec<Chamber>) {
    if word.len() == 3 {
        return;
    }
    for i in 0..4 {
        if word.last() == Some(&i) {
            continue;
        }
        word.push(i);
        let invert = |p| word.iter().rev().fold(p, |v, &index| reflect(v, index));
        let center = invert([0.0; 3]);
        nodes.push(Chamber {
            depth: word.len(),
            ring: array::from_fn(|j| world(invert(fibre(1, 0.18, angle(j, 24))))),
            link: poincare_arc(parent, center, 8)
                .into_iter()
                .map(world)
                .collect(),
        });
        build_mirrors(word, center, nodes);
        word.pop();
    }
}
struct Cap {
    center: Point,
    u: Point,
    v: Point,
    arcs: [[Point; 17]; 2],
}
fn caps() -> &'static [Cap; 4] {
    static CAPS: OnceLock<[Cap; 4]> = OnceLock::new();
    CAPS.get_or_init(|| {
        mirrors().map(|c| {
            let n = c.map(|x| x / DIST);
            let h = n[0].hypot(n[1]);
            let u = [-n[1] / h, n[0] / h, 0.0];
            let v = [-n[2] * u[1], n[2] * u[0], h];
            let rho = RHO2.sqrt();
            let angle = (rho / DIST).acos();
            let arcs = [u, v].map(|axis| {
                array::from_fn(|j| {
                    let (s, co) = (angle * (j as f64 / 8.0 - 1.0)).sin_cos();
                    world(add(c, mul(add(mul(n, -co), mul(axis, s)), rho)))
                })
            });
            Cap {
                center: world(mul(n, 1.0 / DIST)),
                u: world(mul(u, rho / DIST)),
                v: world(mul(v, rho / DIST)),
                arcs,
            }
        })
    })
}
struct Fibre {
    stage: usize,
    theta: f64,
    points: Vec<Point>,
}
fn hopf(p: &mut Projector3D, t: f64, m: MathParams) {
    static FIBRES: [OnceLock<Vec<Fibre>>; 30] = [const { OnceLock::new() }; 30];
    static TREE: OnceLock<Vec<Chamber>> = OnceLock::new();
    let n = sym(m, 10);
    let fibres = FIBRES[n - 3].get_or_init(|| {
        let steps = 56.min(1420 / (3 * n));
        (1..=3)
            .flat_map(|stage| {
                (0..n).map(move |j| {
                    let theta = angle(j, n) + 0.18 * stage as f64;
                    Fibre {
                        stage,
                        theta,
                        points: (0..steps)
                            .map(|i| world(fibre(stage, theta, angle(i, steps))))
                            .collect(),
                    }
                })
            })
            .collect()
    });
    for f in fibres {
        p.poly3(&f.points, 0.35 + 0.11 * f.stage as f64, true);
        mark(
            p,
            world(fibre(f.stage, f.theta, 0.4 * t * m.prime_clock + f.theta)),
            0.009,
            0.9,
        );
    }
    for cap in caps() {
        ring(p, cap.center, cap.u, cap.v, 0.26, 40);
        for arc in &cap.arcs {
            p.poly3(arc, 0.20, false)
        }
    }
    for node in TREE.get_or_init(|| {
        let mut tree = Vec::with_capacity(52);
        build_mirrors(&mut Vec::with_capacity(3), [0.0; 3], &mut tree);
        tree
    }) {
        if node.depth <= m.recursion as usize {
            p.poly3(&node.ring, 0.75 / node.depth as f64, true);
            p.poly3(&node.link, 0.45 / node.depth as f64, false)
        }
    }
}

/// id: 0 = hilbert, 1 = aleph, 2 = hopf
pub fn bouw_dimensie(
    id: u32,
    t: f64,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    let m = model_math(math);
    match id {
        0 => hilbert(&mut p, t, m),
        1 => aleph(&mut p, t, m),
        2 => hopf(&mut p, t, m),
        _ => {}
    }
}
