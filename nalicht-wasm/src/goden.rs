use crate::camera::{CamState, GeomBuf, MathParams, ProjOpts, Projector3D, PHI_CONST, PI, TAU};
use crate::dimensies::{geometry::*, poincare_arc, reflect};
use std::array;
use std::cell::RefCell;
use std::sync::OnceLock;

fn cross(a: Point, b: Point) -> Point {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn length(a: Point) -> f64 {
    dot(a, a).sqrt()
}
fn unit(a: Point) -> Point {
    mul(a, 1.0 / length(a))
}
fn frame(n: Point) -> (Point, Point) {
    let axis = if n[2].abs() < 0.8 {
        [0.0, 0.0, 1.0]
    } else {
        [1.0, 0.0, 0.0]
    };
    let u = unit(cross(axis, n));
    (u, cross(n, u))
}
fn path(n: usize, f: impl Fn(f64) -> Point) -> Vec<Point> {
    (0..=n).map(|i| f(i as f64 / n as f64)).collect()
}
// Stream samples directly into the projector without allocating a path per frame.
fn curve(p: &mut Projector3D, n: usize, closed: bool, w: f64, f: impl Fn(f64) -> Point) {
    let first = f(0.0);
    let mut prev = first;
    for i in 1..n + usize::from(!closed) {
        let next = f(i as f64 / n as f64);
        line(p, prev, next, w);
        prev = next
    }
    if closed {
        line(p, prev, first, w)
    }
}
struct Leaf {
    inner: f64,
    outer: f64,
    theta: f64,
    beta: f64,
    z: f64,
    height: f64,
}
impl Leaf {
    fn point(&self, s: f64) -> Point {
        let f = (PI * s).sin();
        polar(
            self.inner + (self.outer - self.inner) * f,
            self.theta + self.beta * (TAU * s).sin(),
            self.z + self.height * f * f,
        )
    }
    fn draw(&self, p: &mut Projector3D, n: usize, w: f64) {
        curve(p, n, true, w, |s| self.point(s))
    }
}
struct TubeFrame {
    p: Point,
    u: Point,
    v: Point,
    tangent: Point,
    r: f64,
}
fn tube_frames(
    steps: usize,
    curve: impl Fn(f64) -> Point,
    radius: impl Fn(f64) -> f64,
) -> Vec<TubeFrame> {
    let points = path(steps, curve);
    let mut frames: Vec<TubeFrame> = Vec::with_capacity(points.len());
    for (i, &p) in points.iter().enumerate() {
        let tangent = unit(sub(points[(i + 1).min(steps)], points[i.saturating_sub(1)]));
        let u = match frames.last() {
            None => frame(tangent).0,
            Some(prev) => {
                let axis = cross(prev.tangent, tangent);
                let q = cross(axis, prev.u);
                unit(add(
                    add(prev.u, q),
                    mul(cross(axis, q), 1.0 / (1.0 + dot(prev.tangent, tangent))),
                ))
            }
        };
        frames.push(TubeFrame {
            p,
            u,
            v: cross(tangent, u),
            tangent,
            r: radius(i as f64 / steps as f64),
        });
    }
    frames
}
fn draw_tube(p: &mut Projector3D, frames: &[TubeFrame], hoops: usize) {
    for j in 0..8 {
        let (s, c) = angle(j, 8).sin_cos();
        let on_tube = |f: &TubeFrame| add(f.p, add(mul(f.u, f.r * c), mul(f.v, f.r * s)));
        for pair in frames.windows(2) {
            line(p, on_tube(&pair[0]), on_tube(&pair[1]), 0.48)
        }
    }
    for j in 0..hoops {
        let f =
            &frames[((frames.len() - 1) as f64 * j as f64 / (hoops - 1) as f64).round() as usize];
        ring(p, f.p, mul(f.u, f.r), mul(f.v, f.r), 0.42, 24)
    }
}
fn icosa_vertices(phi: f64) -> [Point; 12] {
    array::from_fn(|i| {
        let a = if i < 6 { -1.0 } else { 1.0 };
        let b = if i / 3 % 2 == 0 { -phi } else { phi };
        unit(match i % 3 {
            0 => [0.0, a, b],
            1 => [b, 0.0, a],
            _ => [a, b, 0.0],
        })
    })
}

const OM_STROKES: [&[[f64; 2]]; 4] = [
    &[
        [-0.23, 0.1],
        [-0.16, 0.21],
        [0.06, 0.17],
        [-0.005, 0.073],
        [-0.035, 0.03],
        [-0.115, 0.02],
        [-0.144, 0.044],
    ],
    &[
        [-0.144, 0.044],
        [-0.065, 0.047],
        [0.01, 0.005],
        [-0.007, -0.072],
        [-0.035, -0.205],
        [-0.226, -0.194],
        [-0.257, -0.058],
    ],
    &[
        [-0.012, -0.012],
        [0.052, -0.077],
        [0.095, -0.006],
        [0.122, 0.057],
        [0.18, 0.179],
        [0.286, 0.105],
        [0.253, 0.011],
        [0.222, -0.09],
        [0.105, -0.082],
        [0.101, 0.007],
    ],
    &[
        [0.033, 0.21],
        [0.085, 0.158],
        [0.169, 0.174],
        [0.211, 0.238],
    ],
];
fn om_curves() -> &'static [Vec<Point>; 4] {
    static OM: OnceLock<[Vec<Point>; 4]> = OnceLock::new();
    OM.get_or_init(|| {
        OM_STROKES.map(|stroke| {
            let mut points = Vec::new();
            for j in (0..stroke.len() - 3).step_by(3) {
                for i in usize::from(j != 0)..=24 {
                    let s = i as f64 / 24.0;
                    let a = 1.0 - s;
                    let [x, y] = array::from_fn(|d| {
                        a.powi(3) * stroke[j][d]
                            + 3.0 * a * a * s * stroke[j + 1][d]
                            + 3.0 * a * s * s * stroke[j + 2][d]
                            + s.powi(3) * stroke[j + 3][d]
                    });
                    points.push([x, y, 0.08 + 0.011 * (5.0 * x).cos() * (7.0 * y).sin()]);
                }
            }
            points
        })
    })
}
fn brahman(p: &mut Projector3D, t: f64) {
    static FRAMES: OnceLock<[(Point, Point); 6]> = OnceLock::new();
    let frames = FRAMES.get_or_init(|| {
        let ico = icosa_vertices(PHI_CONST);
        array::from_fn(|i| frame(ico[i]))
    });
    let breath = 1.0 + 0.025 * (0.35 * t).sin();
    for radius in [0.22_f64, 0.40, 0.61, 0.84] {
        let r = (breath * radius.atan()).tan();
        for &(u, v) in frames {
            ring(p, [0.0; 3], mul(u, r), mul(v, r), 0.28, 64)
        }
    }
    for stroke in om_curves() {
        p.poly3(stroke, 1.65, false)
    }
    mark(p, [0.124, 0.243, 0.08], 0.012, 1.5);
    p.ring_xy(
        0.124,
        0.243,
        0.08,
        0.018 + (0.5 + 0.5 * t.sin()) * 0.006,
        0.45,
        28,
        0.0,
    );
}
struct Stroke {
    points: Vec<Point>,
    w: f64,
    closed: bool,
}
impl Stroke {
    fn draw(&self, p: &mut Projector3D) {
        p.poly3(&self.points, self.w, self.closed)
    }
}
fn shiva(p: &mut Projector3D, t: f64, m: MathParams) {
    static BODY: OnceLock<Vec<Stroke>> = OnceLock::new();
    for stroke in BODY.get_or_init(|| {
        let drum = |v: f64, a: f64| {
            let r = 0.55 * 0.12 * (v / 0.12).cosh();
            [-0.31 + r * a.cos(), 0.15 + 0.55 * v, r * a.sin()]
        };
        let mut body = Vec::new();
        for j in 0..16 {
            body.push(Stroke {
                points: path(40, |s| drum(0.48 * s - 0.24, angle(j, 16))),
                w: 0.48,
                closed: false,
            })
        }
        for j in 0..10 {
            body.push(Stroke {
                points: (0..56)
                    .map(|i| drum(0.48 * j as f64 / 9.0 - 0.24, angle(i, 56)))
                    .collect(),
                w: 0.4,
                closed: true,
            })
        }
        for j in 0..8 {
            body.push(Stroke {
                points: path(48, |s| {
                    let r = 0.18 * (PI * s).sin();
                    let a = angle(j, 8);
                    [r * a.cos(), 0.38 * (PI * s).cos(), r * a.sin()]
                }),
                w: 0.68,
                closed: false,
            })
        }
        body
    }) {
        stroke.draw(p)
    }
    for r in [0.73, 0.76, 0.79] {
        p.ring_xy(0.0, 0.0, 0.0, r, 0.46, 96, 0.0)
    }
    let n = sym(m, 24);
    for j in 0..n {
        let theta = angle(j, n);
        Leaf {
            inner: 0.76,
            outer: 0.914,
            theta,
            beta: 1.56 / n as f64,
            z: 0.0,
            height: 0.07,
        }
        .draw(p, 32, 0.60 + 0.38 * (theta - 0.6 * t).cos())
    }
}

const SRI_ROWS: [[f64; 3]; 9] = [
    [0.463, 0.886956675677, 0.259847959385],
    [0.165, 0.769192750346, 0.324256655534],
    [0.0, 0.668, 0.470930992822],
    [0.264846842944, 0.603878936096, 0.162442334359],
    [0.398, 0.551232628527, 0.113844431127],
    [0.769192750346, 0.463, 0.159929895375],
    [1.0, 0.398, 0.489485444115],
    [0.886956675677, 0.264846842944, 0.356993713482],
    [0.668, 0.165, 0.232955801741],
];
fn det(a: Point, b: Point) -> f64 {
    a[0] * b[1] - a[1] * b[0]
}
struct Meru {
    layers: [Vec<[Point; 3]>; 5],
    incenter: Point,
}
struct Side {
    a: Point,
    d: Point,
    knots: Vec<(f64, usize)>,
}
fn vertex(nodes: &mut Vec<Point>, p: Point) -> usize {
    if let Some(i) = nodes.iter().position(|&v| length(sub(p, v)) < 1e-8) {
        i
    } else {
        nodes.push(p);
        nodes.len() - 1
    }
}
// Split the nine mother triangles at their intersections. Walking each directed
// edge clockwise around its destination recovers the bounded triangular faces.
fn build_meru() -> Meru {
    let mothers =
        SRI_ROWS.map(|[a, b, w]| [[0.0, a - 0.5, 0.0], [-w, b - 0.5, 0.0], [w, b - 0.5, 0.0]]);
    let mut nodes = Vec::new();
    let mut sides = Vec::new();
    for tri in &mothers {
        for i in 0..3 {
            let (a, b) = (tri[i], tri[(i + 1) % 3]);
            sides.push(Side {
                a,
                d: sub(b, a),
                knots: vec![(0.0, vertex(&mut nodes, a)), (1.0, vertex(&mut nodes, b))],
            });
        }
    }
    for i in 0..sides.len() {
        let (head, tail) = sides.split_at_mut(i + 1);
        let a = &mut head[i];
        for b in tail {
            let denom = det(a.d, b.d);
            if denom.abs() < 1e-14 {
                continue;
            }
            let delta = sub(b.a, a.a);
            let (u, v) = (det(delta, b.d) / denom, det(delta, a.d) / denom);
            if u.min(v) < -1e-8 || u.max(v) > 1.0 + 1e-8 {
                continue;
            }
            let id = vertex(&mut nodes, add(a.a, mul(a.d, u)));
            a.knots.push((u, id));
            b.knots.push((v, id));
        }
    }
    let mut fans = vec![Vec::new(); nodes.len()];
    for side in &mut sides {
        side.knots.sort_by(|a, b| a.0.total_cmp(&b.0));
        for pair in side.knots.windows(2) {
            let (a, b) = (pair[0].1, pair[1].1);
            if a != b && !fans[a].contains(&b) {
                fans[a].push(b);
                fans[b].push(a)
            }
        }
    }
    for (i, fan) in fans.iter_mut().enumerate() {
        let angle = |j: usize| {
            let v = sub(nodes[j], nodes[i]);
            v[1].atan2(v[0])
        };
        fan.sort_by(|&a, &b| angle(a).total_cmp(&angle(b)))
    }
    let mut seen = vec![false; nodes.len() * nodes.len()];
    let mut layers: [Vec<[Point; 3]>; 5] = array::from_fn(|_| Vec::new());
    for (start, fan) in fans.iter().enumerate() {
        for &end in fan {
            let (mut a, mut b) = (start, end);
            let mut face = Vec::new();
            while !seen[a * nodes.len() + b] {
                seen[a * nodes.len() + b] = true;
                face.push(nodes[a]);
                let around = &fans[b];
                let back = around
                    .iter()
                    .position(|&j| j == a)
                    .expect("bidirectional edge");
                (a, b) = (b, around[(back + around.len() - 1) % around.len()]);
            }
            let corners: Vec<_> = face
                .iter()
                .enumerate()
                .filter_map(|(i, &p)| {
                    let prev = face[(i + face.len() - 1) % face.len()];
                    let next = face[(i + 1) % face.len()];
                    (det(sub(p, prev), sub(next, p)).abs() > 1e-10).then_some(p)
                })
                .collect();
            let &[a, b, c] = corners.as_slice() else {
                continue;
            };
            if det(sub(b, a), sub(c, a)) <= 0.0 {
                continue;
            }
            let center = mul(add(add(a, b), c), 1.0 / 3.0);
            let depth = mothers
                .iter()
                .filter(|tri| {
                    let signs: [f64; 3] =
                        array::from_fn(|i| det(sub(tri[(i + 1) % 3], tri[i]), sub(center, tri[i])));
                    signs.iter().all(|&x| x >= -1e-12) || signs.iter().all(|&x| x <= 1e-12)
                })
                .count();
            if depth % 2 == 1 {
                layers[(depth - 1) / 2].push([a, b, c])
            }
        }
    }
    let tri = layers[4][0];
    let opposite: [f64; 3] = array::from_fn(|i| length(sub(tri[(i + 1) % 3], tri[(i + 2) % 3])));
    let incenter = mul(
        (0..3).fold([0.0; 3], |v, i| add(v, mul(tri[i], opposite[i]))),
        1.0 / opposite.iter().sum::<f64>(),
    );
    Meru { layers, incenter }
}
fn gate(p: &mut Projector3D, side: f64, gap: f64, out: f64, z: f64) {
    let neck = gap * 0.52;
    let lip = side + out * 0.45;
    let top = side + out;
    let wall = [
        [-side, side],
        [-neck, side],
        [-neck, lip],
        [-gap, lip],
        [-gap, top],
        [gap, top],
        [gap, lip],
        [neck, lip],
        [neck, side],
        [side, side],
    ];
    for j in 0..4 {
        let (s, c) = angle(j, 4).sin_cos();
        p.poly3(
            &wall.map(|[x, y]| [x * c - y * s, x * s + y * c, z]),
            0.48,
            false,
        )
    }
}
fn shakti(p: &mut Projector3D, t: f64, m: MathParams) {
    static MERU: OnceLock<Meru> = OnceLock::new();
    let meru = MERU.get_or_init(build_meru);
    let scale = 0.735;
    let (s, c) = (0.065 * (t * 0.22).sin()).sin_cos();
    let lift = |[x, y, _]: Point, z| [scale * (x * c - y * s), scale * (x * s + y * c), z];
    let heights = [0.0, 0.06, 0.14, 0.23, 0.33, 0.45];
    for (k, layer) in meru.layers.iter().enumerate() {
        for tri in layer {
            let floor = tri.map(|v| lift(v, heights[k]));
            let roof = tri.map(|v| lift(v, heights[k + 1]));
            p.poly3(&floor, 0.30, true);
            p.poly3(&roof, 0.96, true);
            for i in 0..3 {
                line(p, floor[i], roof[i], 0.52)
            }
        }
    }
    mark(p, lift(meru.incenter, 0.50), 0.012, 1.4);
    let split = 0.51 + 0.29 / (1.0 + m.phi.powf(0.45));
    for (count, inner, outer, z) in [
        (sym(m, 8), 0.51, split, -0.015),
        (sym(m, 16), split + 0.01, 0.80, -0.038),
    ] {
        for j in 0..count {
            Leaf {
                inner: scale * inner,
                outer: scale * outer,
                theta: angle(j, count),
                beta: 2.4 / count as f64,
                z,
                height: 0.052,
            }
            .draw(p, 36, 0.63)
        }
    }
    for r in [0.50, split, 0.81] {
        p.ring_xy(0.0, 0.0, -0.04, scale * r, 0.38, 80, 0.0)
    }
    for i in 0..3 {
        let i = i as f64;
        gate(
            p,
            scale * (0.88 - 0.031 * i),
            scale * (0.14 - 0.012 * i),
            scale * (0.095 - 0.01 * i),
            -0.065,
        )
    }
}

fn gcd(mut a: u32, mut b: u32) -> u32 {
    while b != 0 {
        (a, b) = (b, a % b)
    }
    a
}
fn shesha_curve(s: f64) -> Point {
    polar(0.32 + 0.08 * s, 5.0 * PI * s, -0.52 + 0.96 * s)
}
fn vishnu(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 24);
    let delta = TAU / n as f64;
    let rotation = 0.12 * t;
    for j in 0..n {
        let a = rotation + j as f64 * delta;
        p.poly3(
            &[
                polar(0.66, a, 0.0),
                polar(0.80, a + 0.28 * delta, 0.07),
                polar(0.918, a + 0.76 * delta, 0.01),
                polar(0.70, a + 0.84 * delta, -0.05),
                polar(0.66, a + delta, 0.0),
            ],
            0.82,
            false,
        )
    }
    for r in [0.38, 0.52, 0.66] {
        p.ring_xy(0.0, 0.0, 0.0, r, 0.58, 96, 0.0)
    }
    let div = gcd(m.harmonic_p, m.harmonic_q);
    let k = ((m.harmonic_p + m.harmonic_q) / div) as f64;
    let q = (m.harmonic_q / div) as f64;
    let size = 0.49 / (k + q);
    curve(p, 256, true, 0.38, |s| {
        let u = TAU * s;
        let (sq, cq) = (q * u + rotation).sin_cos();
        let (sk, ck) = (k * u + rotation).sin_cos();
        [
            size * (k * cq - q * ck),
            size * (k * sq - q * sk),
            0.028 * (m.harmonic_p as f64 * u).sin(),
        ]
    });
    static SHESHA: OnceLock<Vec<TubeFrame>> = OnceLock::new();
    let frames =
        SHESHA.get_or_init(|| tube_frames(128, shesha_curve, |s| 0.045 * (1.0 - 0.35 * s)));
    draw_tube(p, frames, 16);
    let tip = &frames[128];
    for j in 0..5 {
        let leaf = Leaf {
            inner: 0.0,
            outer: 0.22,
            theta: PI / 2.0 + (j as f64 - 2.0) * 65.0 * PI / 360.0,
            beta: 0.24,
            z: 0.0,
            height: 0.025,
        };
        curve(p, 40, true, 0.76, |s| {
            let [x, y, z] = leaf.point(s);
            add(
                tip.p,
                add(mul(tip.u, x), add(mul(tip.v, y), mul(tip.tangent, z))),
            )
        })
    }
    mark(p, shesha_curve(((t * 0.16 % 1.0) + 1.0) % 1.0), 0.018, 1.3);
}
fn project4([x, y, z, w]: [f64; 4], a: f64, b: f64, scale: f64) -> Point {
    let (sa, ca) = a.sin_cos();
    let (sb, cb) = b.sin_cos();
    let f = scale * 2.8 / (2.8 - x * sa - w * ca);
    [
        f * (x * ca - w * sa),
        f * (y * cb - z * sb),
        f * (y * sb + z * cb),
    ]
}
fn brahma(p: &mut Projector3D, t: f64, m: MathParams) {
    let vertices: [Point; 16] = array::from_fn(|i| {
        project4(
            array::from_fn(|j| if i & (1 << j) != 0 { 0.35 } else { -0.35 }),
            0.19 * t + 0.3,
            0.12 * t + 0.2,
            1.0,
        )
    });
    for (i, &v) in vertices.iter().enumerate() {
        for j in 0..4 {
            let other = i ^ (1 << j);
            if i < other {
                line(p, v, vertices[other], 0.88)
            }
        }
    }
    for j in 0..4 {
        let (sa, ca) = angle(j, 4).sin_cos();
        curve(p, 64, true, 0.85, |s| {
            let u = TAU * s;
            let r = 0.35 + 0.045 * (2.0 * u).cos();
            let e = 0.14 * u.cos() * (1.0 + 0.15 * u.sin());
            [r * ca - e * sa, r * sa + e * ca, 0.20 * u.sin()]
        })
    }
    static SEEDS: OnceLock<Vec<[f64; 4]>> = OnceLock::new();
    let seeds = SEEDS.get_or_init(|| {
        (0..1000)
            .map(|j| {
                let s = (j as f64 + 0.5) / 1000.0;
                let r = 0.61 * s.sqrt();
                let slope = -0.40 * r / 0.61_f64.powi(2);
                let width = 0.012 * 3.0_f64.sqrt() / (2.0 * 1.0_f64.hypot(slope));
                [r, 0.30 + 0.20 * (1.0 - s), width, width * slope]
            })
            .collect()
    });
    let gamma = m.golden_angle * PI / 180.0;
    for (j, &[r, z, width, dz]) in seeds.iter().enumerate() {
        let (s, c) = (j as f64 * gamma).sin_cos();
        let (x, y) = (r * c, r * s);
        p.poly3(
            &[
                [x - 0.012 * s, y + 0.012 * c, z],
                [x + 0.006 * s - width * c, y - 0.006 * c - width * s, z - dz],
                [x + 0.006 * s + width * c, y - 0.006 * c + width * s, z + dz],
            ],
            0.37,
            true,
        )
    }
}
fn kali(p: &mut Projector3D, t: f64, m: MathParams) {
    let vortex = |s: f64, phase: f64| {
        let a = 0.82;
        let r = 2.2 + 3.0 * s;
        let delta = r * r - 2.0 * r + a * a;
        let omega = 2.0 * a * r / ((r * r + a * a).powi(2) - a * a * delta);
        polar(
            0.22 + 0.62 * s,
            phase + 1.4 * PI * s + 2.6 * t * omega,
            0.44 - 0.78 * s,
        )
    };
    for j in 0..5 {
        let s = j as f64 / 4.0;
        let tri: [Point; 3] = array::from_fn(|i| vortex(s, -PI / 2.0 + angle(j, 15) + angle(i, 3)));
        p.poly3(&tri, 1.0, true);
        p.ring_xy(0.0, 0.0, 0.44 - 0.78 * s, 0.22 + 0.62 * s, 0.26, 96, 0.0)
    }
    let n = sym(m, 15);
    for j in 0..n {
        let a = angle(j, n);
        curve(p, 80, false, 0.48, |s| vortex(s, a))
    }
    let phase = 0.18 * t;
    for j in 0..50 {
        let a = angle(j, 50);
        mark(
            p,
            polar(0.226, a + phase, 0.458 + 0.014 * (3.0 * a - phase).sin()),
            0.0065,
            0.85 + 0.25 * (2.0 * a - phase).cos(),
        )
    }
}
fn vastu() -> Vec<Point> {
    let dirs = [
        [1.0, 0.0, 0.0],
        [0.0, 1.0, 0.0],
        [-1.0, 0.0, 0.0],
        [0.0, -1.0, 0.0],
    ];
    let mut pos = [0.0; 3];
    let mut points = vec![pos];
    let (mut lo, mut hi) = (pos, pos);
    for j in 0..28 {
        pos = add(pos, mul(dirs[j % 4], 0.055 * (1 + j / 2) as f64));
        points.push(pos);
        for d in 0..2 {
            lo[d] = lo[d].min(pos[d]);
            hi[d] = hi[d].max(pos[d])
        }
    }
    points
        .into_iter()
        .map(|[x, y, _]| [x - (lo[0] + hi[0]) / 2.0, y - (lo[1] + hi[1]) / 2.0, -0.31])
        .collect()
}
fn ganesha(p: &mut Projector3D, t: f64, m: MathParams) {
    static TETRA: OnceLock<[Point; 4]> = OnceLock::new();
    let tetra = TETRA.get_or_init(|| {
        array::from_fn(|i| {
            if i == 0 {
                [0.0, 0.0, 1.0]
            } else {
                polar(2.0 * 2.0_f64.sqrt() / 3.0, angle(i - 1, 3), -1.0 / 3.0)
            }
        })
    });
    for sign in [-1.0, 1.0] {
        let v = tetra.map(|p| mul(p, sign * 0.56));
        for i in 0..4 {
            for j in i + 1..4 {
                line(p, v[i], v[j], 0.78)
            }
        }
    }
    // Phi is continuous. Retain only the most recent trunk per rendering thread.
    thread_local! {static TRUNK:RefCell<(f64,Vec<TubeFrame>)>=const{RefCell::new((0.0,Vec::new()))};}
    let tip = TRUNK.with_borrow_mut(|(phi, frames)| {
        if *phi != m.phi {
            *frames = tube_frames(
                96,
                |s| {
                    let u = TAU * s;
                    let r = 0.34 * m.phi.powf(-4.0 * s);
                    [r * u.cos() - 0.10, r * u.sin() - 0.20, 0.09 + 0.08 * u]
                },
                |s| 0.045 - 0.033 * s,
            );
            *phi = m.phi
        }
        draw_tube(p, frames, 12);
        frames[96].p
    });
    let n = sym(m, 6);
    for sign in [-1.0, 1.0] {
        for j in 0..n {
            let s = j as f64 / (n - 1) as f64;
            let leaf = Leaf {
                inner: 0.0,
                outer: 0.25 + 0.15 * s,
                theta: 0.27 + s * 0.55,
                beta: 0.38,
                z: -0.01,
                height: 0.09,
            };
            curve(p, 48.min(950 / n), true, 0.50, |s| {
                let [x, y, z] = leaf.point(s);
                [sign * (0.24 + x), y + 0.04, z]
            })
        }
    }
    static MAZE: OnceLock<Vec<Point>> = OnceLock::new();
    p.poly3(MAZE.get_or_init(vastu), 0.42, false);
    mark(p, tip, 0.013, 0.8 + 0.2 * t.cos());
}
fn legendre(l: usize, m: usize, x: f64) -> f64 {
    let mut a = 1.0;
    let s = (1.0 - x * x).max(0.0).sqrt();
    for i in 1..=m {
        a *= -((2 * i - 1) as f64) * s
    }
    if l == m {
        return a;
    }
    let mut b = (2 * m + 1) as f64 * x * a;
    for k in m + 2..=l {
        let c = ((2 * k - 1) as f64 * x * b - (k + m - 1) as f64 * a) / (k - m) as f64;
        (a, b) = (b, c)
    }
    b
}
struct Nodal {
    roots: Vec<f64>,
    max: f64,
    profile: [f64; 55],
}
fn nodes(l: usize, m: usize) -> &'static Nodal {
    static DATA: [[OnceLock<Nodal>; 13]; 18] = [const { [const { OnceLock::new() }; 13] }; 18];
    DATA[l][m].get_or_init(|| {
        let mut roots = Vec::new();
        let mut max = 0.0_f64;
        let mut left = -1.0 + 1e-10;
        let mut y = legendre(l, m, left);
        for j in 1..=512 {
            let x = (1.0 - 1e-10_f64).min(-1.0 + j as f64 / 256.0);
            let next = legendre(l, m, x);
            max = max.max(next.abs());
            if next == 0.0 {
                roots.push(x)
            } else if y * next < 0.0 {
                let (mut a, mut b) = (left, x);
                for _ in 0..48 {
                    let mid = (a + b) / 2.0;
                    if legendre(l, m, mid) * y > 0.0 {
                        a = mid
                    } else {
                        b = mid
                    }
                }
                roots.push((a + b) / 2.0)
            }
            left = x;
            y = next;
        }
        let profile = array::from_fn(|i| legendre(l, m, (PI * (i as f64 / 54.0)).cos()));
        Nodal {
            roots,
            max,
            profile,
        }
    })
}
fn saraswati(p: &mut Projector3D, t: f64, m: MathParams) {
    let l = m.harmonic_q as usize;
    let order = l.min((m.harmonic_p - 1) as usize);
    let data = nodes(l, order);
    let r = 0.48;
    for &z in &data.roots {
        p.ring_xy(0.0, 0.0, r * z, r * (1.0 - z * z).sqrt(), 0.82, 56, 0.0)
    }
    for j in 0..2 * order {
        let a = PI * (j as f64 + 0.5) / order as f64;
        curve(p, 36, false, 0.78, |s| {
            polar(r * (PI * s).sin(), a, r * (PI * s).cos())
        })
    }
    let pulse = (0.9 * t).cos();
    for j in 0..12 {
        let a = angle(j, 12);
        let azimuth = (order as f64 * a).cos();
        let points: [Point; 55] = array::from_fn(|i| {
            let (s, z) = (PI * (i as f64 / 54.0)).sin_cos();
            let y = data.profile[i] * azimuth / data.max;
            let rr = r * (1.0 + 0.12 * y * pulse);
            polar(rr * s, a, rr * z)
        });
        p.poly3(&points, 0.36, false)
    }
    for rr in [0.36, 0.36 * 6.380161895923984 / 9.76102312998167] {
        p.ring_xy(0.0, 0.0, -0.28, rr, 0.55, 96, 0.0)
    }
    for j in 0..6 {
        line(
            p,
            [0.0, 0.0, -0.28],
            polar(0.36, PI / 6.0 + j as f64 * PI / 3.0, -0.28),
            0.56,
        )
    }
    for j in 1..=7 {
        let j = j as f64;
        let pulse = (0.6 * j * t).cos();
        curve(p, 60, false, 0.81, |s| {
            [
                -0.58 + 1.16 * s,
                0.055 * (j - 4.0),
                0.24 + 0.024 * (j * PI * s).sin() * pulse,
            ]
        })
    }
}
fn lakshmi(p: &mut Projector3D, t: f64, m: MathParams) {
    let v: [Point; 8] = array::from_fn(|i| {
        let mut point = [0.0; 4];
        point[i >> 1] = if i % 2 == 0 { -1.0 } else { 1.0 };
        project4(point, 0.35 + 0.16 * t, 0.52 - 0.09 * t, 0.42)
    });
    for (i, &point) in v.iter().enumerate() {
        for &other in &v[(i | 1) + 1..] {
            line(p, point, other, 0.69)
        }
        for j in 0..3 {
            let mut u = [0.0; 3];
            let mut v = [0.0; 3];
            u[j] = 0.026;
            v[(j + 1) % 3] = 0.026;
            ring(p, point, u, v, 0.96, 16)
        }
    }
    let n = sym(m, 8);
    let steps = 64.min(2400 / (3 * n));
    for k in 0..3 {
        let k = k as f64;
        let outer = 0.56 + 0.26 * (k / 2.0).powf(m.phi / PHI_CONST);
        for j in 0..n {
            Leaf {
                inner: 0.18 + 0.06 * k,
                outer,
                theta: angle(j, n) + k * PI / (2 * n) as f64,
                beta: 1.6 / n as f64,
                z: -0.08 * k,
                height: 0.22 - 0.04 * k,
            }
            .draw(p, steps, 0.64)
        }
    }
    for j in 0..144 {
        let s = (j as f64 + 0.5) / 144.0;
        mark(
            p,
            polar(
                0.49 * s.sqrt(),
                j as f64 * m.golden_angle * PI / 180.0,
                -0.19 + 0.09 * s,
            ),
            0.005 + 0.003 * s,
            0.52,
        )
    }
}
fn surya(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 12);
    let r = 0.72;
    for rr in [0.16, 0.69, 0.78, 0.82] {
        p.ring_xy(0.0, 0.0, 0.0, rr, 0.55, 96, 0.0)
    }
    for j in 0..n {
        let a = angle(j, n);
        line(p, polar(0.16, a, 0.0), polar(0.82, a, 0.0), 0.85)
    }
    let carrier = 1 + m.harmonic_q.abs_diff(5);
    let overtone = carrier + (m.harmonic_p - 1).max(1);
    let div = gcd(carrier, overtone);
    let inner = (carrier / div) as f64;
    let outer = (overtone / div) as f64;
    let steps = 144.min(2304 / n);
    let mut section = [[0.0; 2]; 144];
    for (i, v) in section[..steps].iter_mut().enumerate() {
        let u = angle(i, steps);
        let (si, ci) = (inner * u).sin_cos();
        let (so, co) = (outer * u).sin_cos();
        *v = [
            r * (outer * ci - inner * co) / (inner + outer),
            r * (outer * si - inner * so) / (inner + outer),
        ]
    }
    for j in 0..n {
        let (s, c) = (PI * j as f64 / n as f64).sin_cos();
        let point = |[x, y]: [f64; 2]| [x, y * c, y * s];
        for i in 0..steps {
            line(p, point(section[i]), point(section[(i + 1) % steps]), 0.46)
        }
    }
    for j in 0..2 * n {
        let a = TAU * (j as f64 + 0.5) / (2 * n) as f64;
        let (s, c) = a.sin_cos();
        let direction = c.signum();
        let hit = [r * c, r * s, 0.0];
        let reflected = [
            direction * (1.0 - 2.0 * c * c),
            -2.0 * direction * c * s,
            0.0,
        ];
        let light = 0.40 + 0.18 * (a - 0.45 * t).cos();
        line(p, add(hit, [-0.18 * direction, 0.0, 0.0]), hit, light);
        line(
            p,
            hit,
            add(hit, mul(reflected, 0.68 * r * c.abs())),
            light + 0.12,
        )
    }
}

fn feather() -> Vec<Vec<Point>> {
    let plume = |s: f64| [0.22 * s, 1.18 * s - 0.56, 0.12 * (PI * s).sin()];
    let mut curves = vec![path(64, plume)];
    for j in 1..=16 {
        for sign in [-1.0, 1.0] {
            let s = j as f64 / 18.0;
            let span = sign * (PI * s).sin();
            let a = plume(s);
            let b = add(a, [0.18 * span, 0.0, 0.11]);
            let c = add(plume(s + 0.09), [0.23 * span, 0.0, 0.07]);
            curves.push(path(24, |u| {
                array::from_fn(|i| {
                    (1.0 - u).powi(2) * a[i] + 2.0 * (1.0 - u) * u * b[i] + u * u * c[i]
                })
            }))
        }
    }
    curves
}
fn krishna(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 16);
    let steps = 112.min(2200 / n);
    let hp = 1 + m.harmonic_p.abs_diff(3);
    let hq = 1 + m.harmonic_q.abs_diff(5);
    let div = gcd(hp, hq) as f64;
    for j in 0..n {
        let phase = angle(j, n);
        let (b, a) = (0.62 + 0.10 * phase.sin()).sin_cos();
        let point = |u: f64| {
            let ua = hp as f64 * u / div;
            let ub = hq as f64 * u / div + phase;
            let (s, c) = ub.sin_cos();
            let f = 0.28 / (1.0 - b * s);
            polar(f * a, ua, f * b * c)
        };
        let mut prev = point(0.0);
        for k in 1..=steps {
            let u = angle(k, steps);
            let next = point(u);
            line(
                p,
                prev,
                next,
                0.29 + 0.65 * ((1.0 + (u - 0.6 * t - phase).cos()) / 2.0).powi(5),
            );
            prev = next
        }
    }
    static FEATHER: OnceLock<Vec<Vec<Point>>> = OnceLock::new();
    for (i, curve) in FEATHER.get_or_init(feather).iter().enumerate() {
        p.poly3(curve, if i == 0 { 1.04 } else { 0.59 }, false)
    }
}
fn durga(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 9);
    let rays = sym(m, 10);
    let skip = if n == 4 { 1 } else { 2 };
    let mut layers = [[[0.0; 3]; 32]; 3];
    for (k, (r, z)) in [(0.78, -0.18), (0.70, 0.0), (0.58, 0.22)]
        .into_iter()
        .enumerate()
    {
        for (j, v) in layers[k][..n].iter_mut().enumerate() {
            *v = polar(r, angle(j, n), z)
        }
        for j in 0..n {
            line(p, layers[k][j], layers[k][(j + skip) % n], 0.74);
            if k > 0 {
                line(p, layers[k][j], layers[k - 1][j], 0.56)
            }
        }
    }
    for &[x, y, z] in &layers[0][..n] {
        for (i, r) in [0.060, 0.049, 0.036].into_iter().enumerate() {
            p.ring_xy(
                x,
                y,
                z + i as f64 * 0.045,
                r,
                0.59,
                48.min(1500 / (3 * n)),
                0.0,
            )
        }
    }
    for j in 0..rays {
        for sign in [-1.0, 1.0] {
            curve(p, 32.min(1152 / (2 * rays)), false, 0.76, |s| {
                let f = (PI * s).sin();
                polar(
                    0.12 + 0.78 * s,
                    angle(j, rays) + 0.06 * t + sign * 0.045 * f,
                    0.12 + 0.15 * f,
                )
            })
        }
    }
}

struct Solids {
    edges: Vec<(usize, usize)>,
    faces: Vec<[usize; 3]>,
    dual: Vec<(usize, usize)>,
}
fn ico_dual() -> Solids {
    let ico = icosa_vertices(PHI_CONST);
    let dist = ico[1..]
        .iter()
        .map(|&v| length(sub(ico[0], v)))
        .fold(f64::INFINITY, f64::min);
    let adjacent = |i: usize, j: usize| (length(sub(ico[i], ico[j])) - dist).abs() < 1e-8;
    let (mut edges, mut faces, mut dual) = (Vec::new(), Vec::new(), Vec::new());
    for i in 0..12 {
        for j in i + 1..12 {
            if adjacent(i, j) {
                edges.push((i, j));
                for k in j + 1..12 {
                    if adjacent(i, k) && adjacent(j, k) {
                        faces.push([i, j, k])
                    }
                }
            }
        }
    }
    for (i, f) in faces.iter().enumerate() {
        for (j, g) in faces.iter().enumerate().skip(i + 1) {
            if f.iter().filter(|v| g.contains(v)).count() == 2 {
                dual.push((i, j))
            }
        }
    }
    Solids { edges, faces, dual }
}
struct Stream {
    points: Vec<Point>,
    arc: Vec<f64>,
}
fn beltrami([x, y, z]: Point) -> Option<Point> {
    let k = 4.2;
    let v = [
        (k * z).sin() + (k * y).cos(),
        (k * x).sin() + (k * z).cos(),
        (k * y).sin() + (k * x).cos(),
    ];
    let norm = length(v);
    (norm >= 1e-5).then(|| mul(v, 1.0 / norm))
}
fn integrate_prana(j: usize) -> Stream {
    let z = 1.0 - 2.0 * (j as f64 + 0.5) / 18.0;
    let a = j as f64 * PI * (3.0 - 5.0_f64.sqrt());
    let h = 0.0045;
    let mut p = polar(0.30 * (1.0 - z * z).sqrt(), a, 0.30 * z);
    let mut points = vec![p];
    let mut arc = vec![0.0];
    let mut distance = 0.0;
    for _ in 0..128 {
        let Some(k1) = beltrami(p) else { break };
        let Some(k2) = beltrami(add(p, mul(k1, h / 2.0))) else {
            break;
        };
        let Some(k3) = beltrami(add(p, mul(k2, h / 2.0))) else {
            break;
        };
        let Some(k4) = beltrami(add(p, mul(k3, h))) else {
            break;
        };
        let next = array::from_fn(|i| p[i] + h * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i]) / 6.0);
        distance += length(sub(next, p));
        arc.push(distance);
        points.push(next);
        p = next;
    }
    Stream { points, arc }
}
fn hanuman(p: &mut Projector3D, t: f64, m: MathParams) {
    static SOLIDS: OnceLock<Solids> = OnceLock::new();
    static STREAMS: OnceLock<[Stream; 18]> = OnceLock::new();
    let solids = SOLIDS.get_or_init(ico_dual);
    let vertices = icosa_vertices(m.phi);
    let shell = vertices.map(|v| mul(v, 0.91));
    let centers: [Point; 20] = array::from_fn(|i| {
        let [a, b, c] = solids.faces[i];
        mul(unit(add(add(vertices[a], vertices[b]), vertices[c])), 0.70)
    });
    for &(a, b) in &solids.edges {
        line(p, shell[a], shell[b], 0.82)
    }
    for &(a, b) in &solids.dual {
        line(p, centers[a], centers[b], 0.59)
    }
    for (j, s) in STREAMS
        .get_or_init(|| array::from_fn(integrate_prana))
        .iter()
        .enumerate()
    {
        let len = s.arc[s.arc.len() - 1];
        for i in 1..s.points.len() {
            let phase = TAU
                * ((s.arc[i] + s.arc[i - 1]) / (2.0 * len) - 0.25 * t * m.prime_clock
                    + j as f64 / 18.0);
            line(
                p,
                s.points[i - 1],
                s.points[i],
                0.22 + 0.94 * ((1.0 + phase.cos()) / 2.0).powi(9),
            )
        }
    }
}
fn indra_net() -> Vec<Stroke> {
    let v: [Point; 6] = array::from_fn(|i| {
        let mut p = [0.0; 3];
        p[i >> 1] = if i % 2 == 0 { -0.52 } else { 0.52 };
        p
    });
    let mut net = Vec::new();
    for i in 0..6 {
        for j in (i | 1) + 1..6 {
            let arc = poincare_arc(v[i], v[j], 16);
            for mirror in -1..4 {
                let points = arc
                    .iter()
                    .map(|&p| {
                        mul(
                            if mirror < 0 {
                                p
                            } else {
                                reflect(p, mirror as usize)
                            },
                            0.92,
                        )
                    })
                    .collect();
                net.push(Stroke {
                    points,
                    w: if mirror < 0 { 0.58 } else { 0.32 },
                    closed: false,
                })
            }
        }
    }
    net
}
fn indra(p: &mut Projector3D, t: f64, m: MathParams) {
    static NET: OnceLock<Vec<Stroke>> = OnceLock::new();
    for stroke in NET.get_or_init(indra_net) {
        stroke.draw(p)
    }
    let n = sym(m, 5) - 1;
    let steps = 64.min(1984 / (2 * n));
    for sign in [-1.0, 1.0] {
        line(p, [0.0, sign * 0.09, 0.0], [0.0, sign * 0.73, 0.0], 0.95);
        for j in 0..n {
            let (s, c) = (angle(j, n) + 0.12 * t).sin_cos();
            curve(p, steps, false, 0.85, |u| {
                let r = 0.055 * (1.0 - u) + 0.20 * (PI * u).sin();
                [r * c, sign * (0.09 + 0.64 * u), r * s]
            })
        }
    }
    for y in [-0.07, 0.0, 0.07] {
        ring(
            p,
            [0.0, y, 0.0],
            [0.085, 0.0, 0.0],
            [0.0, 0.0, 0.085],
            0.79,
            48,
        )
    }
    line(p, [0.0, -0.09, 0.0], [0.0, 0.09, 0.0], 0.76);
}

/// id:
/// 0 = brahman, 1 = shiva, 2 = shakti, 3 = vishnu, 4 = brahma, 5 = kali, 6 = ganesha,
/// 7 = saraswati, 8 = lakshmi, 9 = surya, 10 = krishna, 11 = durga, 12 = hanuman, 13 = indra
pub fn bouw_god(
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
        0 => brahman(&mut p, t),
        1 => shiva(&mut p, t, m),
        2 => shakti(&mut p, t, m),
        3 => vishnu(&mut p, t, m),
        4 => brahma(&mut p, t, m),
        5 => kali(&mut p, t, m),
        6 => ganesha(&mut p, t, m),
        7 => saraswati(&mut p, t, m),
        8 => lakshmi(&mut p, t, m),
        9 => surya(&mut p, t, m),
        10 => krishna(&mut p, t, m),
        11 => durga(&mut p, t, m),
        12 => hanuman(&mut p, t, m),
        13 => indra(&mut p, t, m),
        _ => {}
    }
}
