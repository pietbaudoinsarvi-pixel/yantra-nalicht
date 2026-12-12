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
// Stream samples directly into the projector without allocating a path per frame.
fn curve(p: &mut Projector3D, n: usize, closed: bool, w: f64, f: impl Fn(f64) -> Point) {
    p.curve(n, w, closed, f);
}
fn ellipsoid(p: &mut Projector3D, center: Point, radii: Point, ribs: usize, w: f64) {
    for j in 0..ribs {
        let (s, c) = (PI * j as f64 / ribs as f64).sin_cos();
        ring(
            p,
            center,
            [radii[0] * c, radii[1] * s, 0.0],
            [0.0, 0.0, radii[2]],
            w,
            40,
        );
    }
    for z in [-0.65_f64, -0.32, 0.0, 0.32, 0.65] {
        let r = (1.0 - z * z).sqrt();
        ring(
            p,
            add(center, [0.0, 0.0, radii[2] * z]),
            [radii[0] * r, 0.0, 0.0],
            [0.0, radii[1] * r, 0.0],
            w * 0.8,
            40,
        );
    }
}

fn torus_point(major: f64, minor: f64, a: f64, b: f64) -> Point {
    polar(major + minor * b.cos(), a, minor * b.sin())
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
    frames: &mut Vec<TubeFrame>,
    steps: usize,
    curve: impl Fn(f64) -> Point,
    radius: impl Fn(f64) -> f64,
) {
    frames.clear();
    frames.reserve(steps + 1);
    let mut current = curve(0.0);
    let mut previous = current;
    for i in 0..=steps {
        let next = if i < steps {
            curve((i + 1) as f64 / steps as f64)
        } else {
            current
        };
        let tangent = unit(sub(next, previous));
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
            p: current,
            u,
            v: cross(tangent, u),
            tangent,
            r: radius(i as f64 / steps as f64),
        });
        previous = current;
        current = next;
    }
}
fn draw_tube(p: &mut Projector3D, frames: &[TubeFrame], hoops: usize) {
    for j in 0..8 {
        let (s, c) = angle(j, 8).sin_cos();
        let on_tube = |f: &TubeFrame| add(f.p, add(mul(f.u, f.r * c), mul(f.v, f.r * s)));
        p.polyline(frames.iter().map(on_tube), 0.48, false);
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
    let ico = icosa_vertices(PHI_CONST);
    let solids = SOLIDS.get_or_init(ico_dual);
    for radius in [0.40, 0.67, 0.86] {
        for &(i, j) in &solids.edges {
            line(
                p,
                mul(ico[i], radius * breath),
                mul(ico[j], radius * breath),
                0.34,
            );
        }
    }
    for (j, &axis) in ico.iter().enumerate() {
        let (u, v) = frame(axis);
        let phase = angle(j, ico.len());
        for rib in 0..3 {
            curve(p, 14, false, 0.48 + 0.17 * (phase - t).cos(), |s| {
                let twist = angle(rib, 3) + phase + TAU * s;
                let flare = 0.067 * (PI * s).sin();
                add(
                    mul(axis, breath * (0.25 + 0.66 * s)),
                    add(mul(u, flare * twist.cos()), mul(v, flare * twist.sin())),
                )
            });
        }
    }
    for axis in 0..3 {
        for sign in [-1.0, 1.0] {
            let mut direction = [0.0; 3];
            direction[axis] = sign;
            let (u, v) = frame(direction);
            for j in 0..3 {
                curve(p, 14, false, 0.39, |s| {
                    let a = TAU * s + angle(j, 3) + 0.20 * t;
                    let r = 0.048 * (PI * s).sin();
                    add(
                        mul(direction, breath * (0.32 + 0.59 * s)),
                        add(mul(u, r * a.cos()), mul(v, r * a.sin())),
                    )
                });
            }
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
        let drum = |s: f64, a: f64| {
            let v = 2.0 * s - 1.0;
            let r = 0.052 * (1.85 * v).cosh();
            [-0.31 + r * a.cos(), 0.17 + 0.19 * v, r * a.sin()]
        };
        let mut body = Vec::new();
        for j in 0..10 {
            let a = angle(j, 10);
            for twist in [-0.64, 0.64] {
                body.push(Stroke {
                    points: (0..=18)
                        .map(|i| {
                            let s = i as f64 / 18.0;
                            drum(s, a + twist * (2.0 * s - 1.0))
                        })
                        .collect(),
                    w: 0.60,
                    closed: false,
                });
            }
        }
        for j in 0..7 {
            body.push(Stroke {
                points: (0..32)
                    .map(|i| drum(j as f64 / 6.0, angle(i, 32)))
                    .collect(),
                w: 0.50,
                closed: true,
            });
        }
        body
    }) {
        stroke.draw(p);
    }

    // One fire torus frames the dance; the second runs from front to back.
    let hinge = polar(1.0, PI / 4.0, 0.0);
    for tilt in [0.0_f64, PI * 0.47] {
        let (s, c) = tilt.sin_cos();
        let tilt_ring = |v: Point| {
            add(
                add(mul(v, c), mul(cross(hinge, v), s)),
                mul(hinge, dot(hinge, v) * (1.0 - c)),
            )
        };
        for j in 0..5 {
            curve(p, 80, true, 0.50, |u| {
                tilt_ring(torus_point(
                    0.71,
                    0.077,
                    TAU * u,
                    angle(j, 5) + 6.0 * TAU * u - 0.7 * t,
                ))
            });
        }
        let count = sym(m, 24).min(24);
        for j in 0..count {
            let a = angle(j, count);
            for side in [-1.0, 1.0] {
                curve(p, 10, false, 0.63 + 0.22 * (a - 0.6 * t).cos(), |u| {
                    let bend = (PI * u).sin();
                    let depth = 0.11 * (3.0 * a + PI * u - t).sin();
                    tilt_ring(polar(
                        0.73 + 0.19 * u,
                        a + 0.11 * u * u + side * 0.53 * TAU / count as f64 * bend,
                        depth + side * 0.048 * bend,
                    ))
                });
            }
        }
    }
    ellipsoid(p, [0.03, -0.08, 0.0], [0.16, 0.33, 0.17], 4, 0.37);
    for strand in 0..3 {
        curve(p, 108, false, 0.51, |u| {
            let a = 2.5 * TAU * u + angle(strand, 3) + 0.15 * t;
            let r = 0.19 + 0.17 * (PI * u).sin();
            [r * a.cos(), 0.61 - 1.22 * u, r * a.sin()]
        });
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
    let heights = [0.0, 0.07, 0.16, 0.27, 0.40, 0.56];
    for (k, layer) in meru.layers.iter().enumerate() {
        for tri in layer {
            for sign in [1.0, -0.625] {
                let tier = |v, z| {
                    let point = lift(v, sign * z);
                    let taper = 1.0 - z * 0.55;
                    [point[0] * taper, point[1] * taper, point[2]]
                };
                let floor = tri.map(|v| tier(v, heights[k]));
                let roof = tri.map(|v| tier(v, heights[k + 1]));
                p.poly3(&floor, 0.30, true);
                p.poly3(&roof, if sign > 0.0 { 0.96 } else { 0.64 }, true);
                for i in 0..3 {
                    line(p, floor[i], roof[i], 0.52);
                }
            }
        }
    }
    let lower_apex = lift(meru.incenter, -0.35);
    for [apex, base, half_width] in SRI_ROWS {
        let triangle = [
            [0.0, apex - 0.5, 0.0],
            [-half_width, base - 0.5, 0.0],
            [half_width, base - 0.5, 0.0],
        ];
        let terrace = |v: Point, level: usize| {
            let u = level as f64 / 9.0;
            lift(
                add(mul(v, 1.0 - 0.84 * u), mul(meru.incenter, 0.84 * u)),
                0.64 * u,
            )
        };
        for level in 0..9 {
            let lower = triangle.map(|v| terrace(v, level));
            let upper = triangle.map(|v| terrace(v, level + 1));
            p.poly3(&upper, 0.32, true);
            for i in 0..3 {
                line(p, lower[i], upper[i], 0.39);
            }
        }
        let rim = triangle.map(|v| lift(v, 0.0));
        for fraction in [0.34, 0.68] {
            let section = rim.map(|v| add(mul(v, 1.0 - fraction), mul(lower_apex, fraction)));
            p.poly3(&section, 0.40, true);
        }
        for (i, &v) in rim.iter().enumerate() {
            line(p, v, lower_apex, 0.61);
            let midpoint = mul(add(v, rim[(i + 1) % 3]), 0.5);
            line(p, midpoint, add(mul(v, 0.44), mul(lower_apex, 0.56)), 0.34);
        }
    }
    let peak = lift(meru.incenter, 0.72);
    for &corner in &meru.layers[4][0] {
        line(p, lift(mul(corner, 0.6), 0.56), peak, 0.82);
    }
    mark(p, peak, 0.012, 1.4);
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
            .draw(p, 18, 0.63)
        }
    }
    for r in [0.50, split, 0.81] {
        p.ring_xy(0.0, 0.0, -0.04, scale * r, 0.38, 48, 0.0)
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
    let r = 0.25 + 0.37 * (PI * s).sin();
    polar(r, 2.75 * TAU * s, -0.628 + 1.248 * s)
}
fn vishnu(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 24);
    let delta = TAU / n as f64;
    let rotation = 0.12 * t;
    for j in 0..n {
        let a = rotation + j as f64 * delta;
        let face = |sign: f64| {
            [
                polar(0.65, a - sign * 0.18 * delta, sign * 0.18),
                polar(0.81, a + (0.25 - sign * 0.18) * delta, sign * 0.26),
                polar(0.91, a + (0.52 - sign * 0.18) * delta, sign * 0.15),
                polar(0.87, a + (0.83 - sign * 0.18) * delta, sign * 0.12),
                polar(0.65, a + (1.0 - sign * 0.18) * delta, sign * 0.18),
            ]
        };
        let upper = face(1.0).map(|pt| p.project_cached(pt));
        let lower = face(-1.0).map(|pt| p.project_cached(pt));
        p.projected_path(&upper, 0.90);
        p.projected_path(&lower, 0.74);
        for i in 0..4 {
            p.seg3_proj(&upper[i], &lower[i], 0.55);
        }
    }
    let rim: [(f64, f64); 65] = array::from_fn(|i| (rotation + (i as f64 / 64.0) * TAU).sin_cos());
    for sign in [-1.0, 1.0] {
        for (r, z) in [(0.23, 0.22), (0.44, 0.29), (0.65, 0.18)] {
            p.polyline(
                rim.iter().map(|&(s, c)| [c * r, s * r, sign * z]),
                0.58,
                false,
            );
        }
        for j in 0..12 {
            let a = angle(j, 12) + rotation;
            p.poly3(
                &[
                    [0.0, 0.0, sign * 0.68],
                    polar(0.10, a, sign * 0.48),
                    polar(0.23, a + 0.08, sign * 0.22),
                    polar(0.44, a + 0.15, sign * 0.29),
                    polar(0.65, a + 0.23, sign * 0.18),
                ],
                0.57,
                false,
            );
        }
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
            0.14 * (m.harmonic_p as f64 * u).sin(),
        ]
    });
    static SHESHA: OnceLock<Vec<TubeFrame>> = OnceLock::new();
    let frames = SHESHA.get_or_init(|| {
        let mut frames = Vec::new();
        tube_frames(&mut frames, 128, shesha_curve, |s| 0.034 * (1.0 - 0.38 * s));
        frames
    });
    draw_tube(p, frames, 12);
    let tip = frames[128].p;
    for j in 0..5 {
        let spread = (j as f64 - 2.0) * 0.39;
        curve(p, 28, true, 0.76, |s| {
            let arch = (PI * s).sin();
            let a = 0.75 * PI + spread + 0.23 * (TAU * s).sin();
            add(
                tip,
                polar(
                    0.17 * arch,
                    a,
                    (0.066 - 0.015 * spread.abs()) * arch - 0.01 * arch * arch,
                ),
            )
        });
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
        let [x, y, z] = project4(
            array::from_fn(|j| if i & (1 << j) != 0 { 0.35 } else { -0.35 }),
            0.19 * t + 0.3,
            0.12 * t + 0.2,
            1.08,
        );
        [x, y, z * 1.15]
    });
    for (i, &v) in vertices.iter().enumerate() {
        for j in 0..4 {
            let other = i ^ (1 << j);
            if i < other {
                line(p, v, vertices[other], 0.88);
            }
        }
    }
    for j in 0..4 {
        let a = angle(j, 4);
        let radial = polar(1.0, a, 0.0);
        let lateral = polar(1.0, a + PI / 2.0, 0.0);
        let portal = |u: f64, depth: f64| {
            let e = 0.16 * u.cos() * (1.0 + 0.15 * u.sin());
            let r = 0.37 + depth + 0.065 * (2.0 * u).cos();
            add(
                add(mul(radial, r), mul(lateral, e)),
                [0.0, 0.0, 0.25 * u.sin() + 0.04],
            )
        };
        for depth in [-0.08, 0.0, 0.09] {
            curve(p, 52, true, 0.68, |s| portal(TAU * s, depth));
        }
        for k in 0..12 {
            let u = angle(k, 12);
            line(p, portal(u, -0.08), portal(u, 0.09), 0.58);
        }
        for side in [-1.0, 1.0] {
            ring(
                p,
                add(
                    mul(radial, 0.535),
                    [lateral[0] * side * 0.063, lateral[1] * side * 0.063, 0.105],
                ),
                mul(lateral, 0.040),
                [0.0, 0.0, 0.023],
                0.91,
                24,
            );
        }
    }
    for j in 0..12 {
        Leaf {
            inner: 0.16,
            outer: 0.67,
            theta: angle(j, 12),
            beta: 0.17,
            z: 0.26,
            height: 0.39,
        }
        .draw(p, 22, 0.56);
    }
    static SEEDS: OnceLock<Vec<[f64; 4]>> = OnceLock::new();
    let seeds = SEEDS.get_or_init(|| {
        (0..530)
            .map(|j| {
                let s = (j as f64 + 0.5) / 530.0;
                let r = 0.61 * s.sqrt();
                let slope = -0.56 * r / 0.61_f64.powi(2);
                let width = 0.012 * 3.0_f64.sqrt() / (2.0 * 1.0_f64.hypot(slope));
                [r, 0.32 + 0.28 * (1.0 - s), width, width * slope]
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
    let vortex = |s: f64, phase: f64, sign: f64| {
        let spin = 0.82;
        let r = 2.2 + 3.0 * s;
        let delta = r * r - 2.0 * r + spin * spin;
        let omega = 2.0 * spin * r / ((r * r + spin * spin).powi(2) - spin * spin * delta);
        let a = phase + sign * (1.1 * PI * s + 2.6 * t * omega);
        polar(0.21 + 0.64 * s.powf(1.45), a, sign * 0.55 * s.sqrt())
    };
    let n = sym(m, 15).clamp(10, 22);
    for sign in [-1.0, 1.0] {
        for j in 0..n {
            curve(p, 32, false, 0.54, |s| vortex(s, angle(j, n), sign));
        }
        for s in [0.17_f64, 0.37, 0.62, 0.83, 1.0] {
            p.ring_xy(
                0.0,
                0.0,
                sign * 0.55 * s.sqrt(),
                0.21 + 0.64 * s.powf(1.45),
                0.40,
                64,
                0.0,
            );
        }
        for j in 0..6 {
            curve(p, 38, false, 0.71, |s| {
                let r = (0.026 + 0.12 * s * s) * (1.0 - 0.55 * s);
                polar(
                    r,
                    angle(j, 6) + sign * (2.2 * TAU * s - t),
                    sign * (0.13 + 0.55 * s),
                )
            });
        }
    }
    for j in 0..5 {
        curve(p, 104, true, 0.67, |s| {
            let a = TAU * s;
            let b = 3.0 * a + angle(j, 5) - 0.35 * t;
            let latitude = 0.94 * b.sin();
            polar(0.36 * latitude.cos(), a, 0.31 * latitude.sin())
        });
    }
    for j in 0..42 {
        let a = angle(j, 42) + 0.18 * t;
        mark(p, polar(0.213, a, 0.026 * (3.0 * a).sin()), 0.0065, 0.85);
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
    let base: [Point; 8] = array::from_fn(|i| {
        let r = if i & 4 == 0 { 0.39 } else { 0.31 };
        [
            if i & 1 == 0 { -r } else { r },
            if i & 2 == 0 { -r } else { r },
            if i & 4 == 0 { -0.61 } else { -0.29 },
        ]
    });
    let vertices = [[0.0, 0.0, -0.70], [0.0, 0.0, -0.12]];
    let corners = std::array::from_fn::<_, 4, _>(|j| polar(0.47, angle(j, 4), -0.40));
    p.poly3(&corners, 0.70, true);
    for point in corners {
        for apex in vertices {
            line(p, point, apex, 0.71);
        }
    }
    for (i, &v) in base.iter().enumerate() {
        for mask in [1, 2, 4] {
            if i & mask == 0 {
                line(p, v, base[i ^ mask], 0.77);
            }
        }
        line(p, v, vertices[i >> 2], 0.48);
    }
    for j in 0..4 {
        let a = angle(j, 4) + PI / 4.0;
        for side in [-1.0, -0.5, 0.0, 0.5, 1.0] {
            curve(p, 26, false, 0.67 - 0.17 * (1.0 - side * side), |u| {
                let arch = (PI * u).sin();
                polar(
                    0.13 + 0.55 * u,
                    a + 0.62 * side * arch,
                    -0.28 + 0.54 * u * u + 0.11 * side * side * arch,
                )
            });
        }
    }
    // Phi is continuous. Retain only the most recent trunk per rendering thread.
    thread_local! {static TRUNK:RefCell<(f64,Vec<TubeFrame>)>=const{RefCell::new((0.0,Vec::new()))};}
    let tip = TRUNK.with_borrow_mut(|(phi, frames)| {
        if *phi != m.phi {
            tube_frames(
                frames,
                96,
                |s| {
                    let u = TAU * s;
                    let r = 0.34 * m.phi.powf(-4.0 * s);
                    [
                        r * u.cos() - 0.10 + 0.14 * (PI * s).sin(),
                        r * u.sin() - 0.15 - 0.30 * s * s,
                        0.04 + 0.61 * s + 0.09 * (TAU * s).sin(),
                    ]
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
            curve(p, 36.min(660 / n), true, 0.50, |s| {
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
    let r = 0.55;
    for &z in &data.roots {
        p.ring_xy(0.0, 0.0, r * z, r * (1.0 - z * z).sqrt(), 0.75, 38, 0.0);
    }
    for j in 0..2 * order {
        let a = PI * (j as f64 + 0.5) / order as f64;
        curve(p, 22, false, 0.66, |s| {
            polar(r * (PI * s).sin(), a, r * (PI * s).cos())
        });
    }
    let pulse = (0.9 * t).cos();
    for axis in 0..3 {
        for j in 0..4 {
            let a = angle(j, 4) + axis as f64 * PI / 8.0;
            let azimuth = (order as f64 * a).cos();
            let points: [Point; 28] = array::from_fn(|i| {
                let index = 2 * i;
                let (s, z) = (PI * (index as f64 / 54.0)).sin_cos();
                let y = data.profile[index] * azimuth / data.max;
                let rr = r * (1.0 + 0.12 * y * pulse);
                let pt = polar(rr * s, a, rr * z);
                array::from_fn(|k| pt[(k + axis) % 3])
            });
            p.poly3(&points, 0.43, false);
        }
    }

    // The veena runs across the chamber with a gourd at either end of its neck.
    ellipsoid(p, [-0.46, 0.08, -0.19], [0.27, 0.21, 0.25], 5, 0.50);
    ellipsoid(p, [0.47, 0.08, -0.10], [0.18, 0.16, 0.19], 4, 0.39);
    for j in 1..=7 {
        let j = j as f64;
        let pulse = (0.6 * j * t).cos();
        curve(p, 36, false, 0.81, |s| {
            [
                -0.65 + 1.28 * s,
                0.08 + 0.027 * (j - 4.0) + 0.047 * (PI * s).sin(),
                0.02 + 0.085 * s + 0.015 * (j * PI * s).sin() * pulse,
            ]
        });
    }
    for i in 0..11 {
        let s = i as f64 / 11.0;
        let x = -0.36 + 0.75 * s;
        let y = 0.08 + 0.047 * (PI * s).sin();
        line(
            p,
            [x, y - 0.10, 0.027 + 0.047 * s],
            [x, y + 0.10, 0.055 + 0.047 * s],
            0.55,
        );
    }
    for side in [-1.0, 1.0] {
        for feather in 0..7 {
            let f = feather as f64 / 6.0;
            curve(p, 25, false, 0.53, |s| {
                [
                    side * (0.06 + (0.71 - 0.14 * f) * s),
                    -0.29 - (0.21 + 0.19 * f) * (PI * s * 0.70).sin(),
                    -0.32 + (0.96 - 0.34 * f) * s + 0.16 * (PI * s).sin(),
                ]
            });
        }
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
    let n = sym(m, 8).min(16);
    for (tier, (inner, outer, base, lift)) in [
        (0.23, 0.84, -0.12, -0.35),
        (0.17, 0.74, -0.09, 0.36),
        (0.12, 0.49, -0.08, 0.70),
    ]
    .into_iter()
    .enumerate()
    {
        for j in 0..n {
            let a = angle(j, n) + tier as f64 * PI / (2 * n) as f64;
            for side in [-1.0, 0.0, 1.0] {
                curve(p, 16, false, if side == 0.0 { 0.42 } else { 0.75 }, |s| {
                    let fold = (PI * s).sin();
                    polar(
                        inner + (outer - inner) * s,
                        a + side * 0.76 * PI / n as f64 * fold,
                        base + lift * s.powf(1.0 + 0.65 * m.phi / PHI_CONST)
                            + 0.11 * fold * fold
                            + side * side * 0.055 * fold,
                    )
                });
            }
        }
    }
    for j in 0..7 {
        curve(p, 66, true, 0.55 + 0.14 * (angle(j, 7) - t).cos(), |s| {
            let mut pt = torus_point(0.29, 0.18, TAU * s, 2.0 * TAU * s + angle(j, 7) - 0.28 * t);
            pt[2] *= 2.85;
            pt
        });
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
    ellipsoid(p, [0.0; 3], [0.57; 3], 12, 0.53);
    for (j, axis) in icosa_vertices(PHI_CONST).into_iter().enumerate() {
        let (u, v) = frame(axis);
        let base = mul(axis, 0.56);
        let tip = mul(axis, 0.94);
        let pulse = 0.13 * (angle(j, 12) - 0.45 * t).cos();
        ring(p, base, mul(u, 0.13), mul(v, 0.13), 0.57, 28);
        ring(p, mul(axis, 0.76), mul(u, 0.076), mul(v, 0.076), 0.42, 24);
        for k in 0..7 {
            let a = angle(k, 7);
            curve(p, 9, false, 0.71 + pulse, |s| {
                let b = a + 0.65 * s;
                let r = 0.13 * (1.0 - s);
                add(
                    add(mul(base, 1.0 - s), mul(tip, s)),
                    add(mul(u, r * b.cos()), mul(v, r * b.sin())),
                )
            });
        }
    }

    let spokes = sym(m, 12);
    let wave = 2.0 + (m.harmonic_p % 5) as f64;
    let twist = 2.0 + (m.harmonic_q % 5) as f64;
    for j in 0..7 {
        let longitude = angle(j, 7);
        let normal_z = 0.12 + 0.13 * j as f64;
        let (u, v) = frame(polar(
            (1.0 - normal_z * normal_z).sqrt(),
            longitude,
            normal_z,
        ));
        let axis = cross(u, v);
        curve(p, 132, true, 0.58, |s| {
            let a = TAU * s;
            let r = 0.71 + 0.08 * (wave * a - 0.21 * t + longitude).cos();
            let h = 0.10 * (twist * a + longitude + 0.29 * t).sin();
            add(add(mul(u, r * a.cos()), mul(v, r * a.sin())), mul(axis, h))
        });
    }
    for j in 0..spokes {
        let a = angle(j, spokes) + 0.1 * t;
        mark(p, polar(0.55, a, 0.15 * (3.0 * a).sin()), 0.012, 0.67);
    }
}

fn krishna(p: &mut Projector3D, t: f64, m: MathParams) {
    let n = sym(m, 12).clamp(7, 16);
    let hp = (2 + m.harmonic_p.abs_diff(3)) as f64;
    let hq = (3 + m.harmonic_q.abs_diff(5)) as f64;
    for j in 0..n {
        let phase = angle(j, n);
        curve(p, 80, true, 0.54 + 0.20 * (phase - 0.6 * t).cos(), |s| {
            let a = TAU * s;
            let y = (hq * a - 0.32 * phase).sin();
            let envelope = (1.0 - 0.74 * y * y).sqrt();
            let x = 0.53 * envelope * (hp * a + 0.26 * phase.sin()).sin();
            let z = 0.47 * envelope * ((hp + hq) * a + 0.38 * phase.cos()).cos();
            [x + 0.10 * z, 0.45 * y - 0.15, z]
        });
    }

    // The shafts spread across a dome, with the feather eyes on its curved face.
    for j in 0..9 {
        let a = (j as f64 - 4.0) * 0.21;
        let (s, c) = a.sin_cos();
        let shaft = |u: f64| {
            [
                0.78 * s * u,
                0.81 * c * u - 0.12,
                0.33 * (PI * u / 2.0).sin() - 0.39 * s * s * u,
            ]
        };
        curve(p, 20, false, 0.83, shaft);
        for k in 0..5 {
            let u = 0.29 + 0.09 * k as f64;
            for side in [-1.0, 1.0] {
                curve(p, 8, false, 0.44, |v| {
                    let bend = side * (0.03 + 0.041 * u) * v;
                    add(
                        shaft(u + 0.15 * v),
                        [c * bend, -s * bend, 0.047 * (PI * v).sin()],
                    )
                });
            }
        }
        let eye = shaft(0.90);
        for r in [0.029, 0.054, 0.078] {
            curve(p, 20, true, 0.77, |u| {
                let b = TAU * u;
                add(
                    eye,
                    [
                        r * (c * b.cos() + 1.35 * s * b.sin()),
                        r * (1.35 * c * b.sin() - s * b.cos()),
                        r * (0.52 * b.sin() + 0.22 * (2.0 * b).cos()),
                    ],
                )
            });
        }
    }

    for j in 0..6 {
        curve(p, 72, true, 0.55 + 0.16 * (angle(j, 6) - t).cos(), |s| {
            let [x, z, y] =
                torus_point(0.55, 0.16, TAU * s, 3.0 * TAU * s + angle(j, 6) - 0.32 * t);
            [x, -0.26 + 1.12 * y, z]
        });
    }
}
fn durga(p: &mut Projector3D, t: f64, m: MathParams) {
    let ico = icosa_vertices(PHI_CONST);
    let solids = SOLIDS.get_or_init(ico_dual);
    for &(a, b) in &solids.edges {
        for r in [0.36, 0.55] {
            line(p, mul(ico[a], r), mul(ico[b], r), 0.62);
        }
    }
    for (j, axis) in ico.into_iter().enumerate() {
        if j == 0 || j == 9 {
            continue;
        }
        let (u, v) = frame(axis);
        let point = |a: f64, s: f64| {
            let r = 0.16 * (1.0 - s);
            let b = a + 0.7 * s;
            add(
                mul(axis, 0.43 + 0.51 * s),
                add(mul(u, r * b.cos()), mul(v, r * b.sin())),
            )
        };
        for k in 0..5 {
            curve(p, 10, false, 0.72, |s| point(angle(k, 5), s));
        }
        for s in [0.0, 0.42] {
            curve(p, 20, true, 0.47, |a| point(TAU * a, s));
        }
    }

    let spear_x = 0.38;
    let shaft = |s: f64| [spear_x + 0.05 * s * s, 0.29, -0.70 + 1.18 * s];
    for j in 0..6 {
        curve(p, 32, false, 0.67, |s| {
            let a = angle(j, 6) + 4.0 * TAU * s - 0.44 * t;
            add(shaft(s), polar(0.026 + 0.014 * (PI * s).sin(), a, 0.0))
        });
    }
    for tine in [-1.0_f64, 0.0, 1.0] {
        let prong = |s: f64| {
            [
                spear_x + 0.05 + tine * 0.22 * (PI * 0.63 * s).sin(),
                0.29 + 0.10 * tine.abs() * (PI * s).sin(),
                0.37 + (0.48 - 0.12 * tine.abs()) * s,
            ]
        };
        for j in 0..6 {
            curve(p, 24, false, 0.84, |s| {
                add(
                    prong(s),
                    polar(0.042 * (1.0 - s), angle(j, 6) + 1.2 * s, 0.0),
                )
            });
        }
        let [x, y, z] = prong(0.31);
        p.ring_xy(x, y, z, 0.029, 0.69, 24, 0.0);
    }

    let tufts = sym(m, 18).clamp(12, 24);
    for j in 0..tufts {
        let a = angle(j, tufts);
        for side in [-1.0, 1.0] {
            curve(p, 18, false, 0.56, |u| {
                let b = a + 0.11 * u + side * 0.12 * (PI * u).sin();
                let r = 0.27 + 0.44 * u;
                [
                    r * b.cos() - 0.08,
                    -0.13 - 0.47 * (1.0 - u).powi(2) + 0.13 * (3.0 * a).cos() * u,
                    0.97 * r * b.sin() - 0.09,
                ]
            });
        }
    }
    ellipsoid(p, [-0.08, -0.42, -0.17], [0.24, 0.24, 0.27], 4, 0.48);
}

struct Solids {
    edges: Vec<(usize, usize)>,
    faces: Vec<[usize; 3]>,
    dual: Vec<(usize, usize)>,
}
static SOLIDS: OnceLock<Solids> = OnceLock::new();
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
    static STREAMS: OnceLock<[Stream; 18]> = OnceLock::new();
    let solids = SOLIDS.get_or_init(ico_dual);
    let vertices = icosa_vertices(m.phi);
    let shell = vertices.map(|v| mul(v, 0.87));
    let centers: [Point; 20] = array::from_fn(|i| {
        let [a, b, c] = solids.faces[i];
        mul(unit(add(add(vertices[a], vertices[b]), vertices[c])), 0.66)
    });
    for &(a, b) in &solids.edges {
        line(p, shell[a], shell[b], 0.41);
    }
    for &(a, b) in &solids.dual {
        line(p, centers[a], centers[b], 0.35);
    }
    for (j, s) in STREAMS
        .get_or_init(|| array::from_fn(integrate_prana))
        .iter()
        .enumerate()
    {
        let len = s.arc[s.arc.len() - 1];
        let mut previous = p.project_cached(s.points[0]);
        for i in (4..s.points.len()).step_by(4) {
            let phase = TAU * (s.arc[i] / len - 0.25 * t * m.prime_clock + j as f64 / 18.0);
            let next = p.project_cached(s.points[i]);
            p.seg3_proj(
                &previous,
                &next,
                0.20 + 0.72 * ((1.0 + phase.cos()) / 2.0).powi(9),
            );
            previous = next;
        }
    }
    let leap = |u: f64, v: f64| {
        let x = 0.53 * u + 0.18 * v;
        let z = 0.15 * u + 0.56 * v;
        [x, -0.14 + 0.49 * u * u - 0.34 * v * v + 0.16 * u, z]
    };
    for j in 0..11 {
        let fixed = j as f64 / 5.0 - 1.0;
        curve(p, 24, false, 0.55, |s| leap(2.0 * s - 1.0, fixed));
        curve(p, 24, false, 0.48, |s| leap(fixed, 2.0 * s - 1.0));
    }

    let mountain = |a: f64, s: f64| {
        let r = (0.30 + 0.045 * (5.0 * a).cos() + 0.025 * (7.0 * a).sin()) * (1.0 - s);
        [
            -0.32 + r * a.cos() + 0.13 * s * s,
            0.30 + 0.47 * s + 0.095 * (4.0 * a).sin() * (PI * s).sin(),
            0.19 + r * a.sin() - 0.10 * s,
        ]
    };
    for j in 0..18 {
        let a = angle(j, 18);
        curve(p, 16, false, 0.76, |s| mountain(a, s));
        curve(p, 8, false, 0.54, |s| {
            let mut pt = mountain(a, 0.0);
            pt[0] = -0.32 + (pt[0] + 0.32) * (1.0 - s);
            pt[1] -= 0.14 * s;
            pt[2] = 0.19 + (pt[2] - 0.19) * (1.0 - s);
            pt
        });
    }
    for s in [0.0, 0.28, 0.51, 0.76] {
        curve(p, 64, true, 0.61, |u| mountain(TAU * u, s));
    }

    let head = [0.37, -0.53, 0.16];
    ellipsoid(p, head, [0.21, 0.22, 0.21], 10, 0.70);
    let handle = unit([-0.60, 0.50, -0.53]);
    let (u, v) = frame(handle);
    for j in 0..6 {
        curve(p, 24, false, 0.67, |s| {
            let a = angle(j, 6) + TAU * s;
            add(
                add(head, mul(handle, 0.19 + 0.53 * s)),
                add(mul(u, 0.036 * a.cos()), mul(v, 0.036 * a.sin())),
            )
        });
    }
    for j in 0..4 {
        curve(p, 108, false, 0.54, |s| {
            let a = 2.7 * TAU * s + angle(j, 4) + 0.14 * t;
            let r = 0.47 + 0.34 * (PI * s).sin();
            let [x, z, y] = polar(r, a, -0.66 + 1.32 * s + 0.14 * (a + s).cos());
            [x, y, z]
        });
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
        stroke.draw(p);
    }

    ellipsoid(p, [0.0; 3], [0.15, 0.16, 0.15], 6, 0.66);
    let rotation = 0.12 * t;
    for sign in [-1.0, 1.0] {
        line(p, [0.0, sign * 0.09, 0.0], [0.0, sign * 0.78, 0.0], 0.95);
        for j in 0..4 {
            let a = angle(j, 4) + rotation;
            let claw = |s: f64, rib: f64| {
                let (sa, ca) = (a + 0.48 * s).sin_cos();
                let r = 0.075 * (1.0 - s) + 0.34 * (PI * s).sin();
                let width = 0.048 * (PI * s).sin();
                [
                    r * ca + width * rib * sa,
                    sign * (0.13 + 0.65 * s),
                    r * sa - width * rib * ca,
                ]
            };
            for rib in [-1.0_f64, 0.0, 1.0] {
                curve(p, 22, false, 0.87 - 0.19 * rib.abs(), |s| claw(s, rib));
            }
            for s in [0.23, 0.45, 0.64, 0.82] {
                line(p, claw(s, -1.0), claw(s, 1.0), 0.61);
            }
        }
    }

    let n = sym(m, 12).clamp(8, 24);
    let ico = icosa_vertices(PHI_CONST);
    for j in 0..n {
        let axis = ico[j % ico.len()];
        let (u, v) = frame(axis);
        let phase = angle(j, n) + 0.56 * t;
        let (s, c) = phase.sin_cos();
        let normal = add(mul(u, c), mul(v, s));
        let spark = |r, bend| add(mul(axis, r), mul(normal, bend));
        let branch = spark(0.54, 0.055);
        p.poly3(
            &[
                spark(0.29, 0.0),
                spark(0.45, -0.070),
                branch,
                spark(0.68, -0.042),
                spark(0.79, 0.027),
            ],
            0.68,
            false,
        );
        p.poly3(&[branch, spark(0.60, 0.17), spark(0.71, 0.13)], 0.54, false);
        let center = spark(0.82, 0.027);
        if j < ico.len() {
            for k in 0..3 {
                let (a, b) = (ico[(j + k) % ico.len()], ico[(j + k + 1) % ico.len()]);
                let jewel = |direction| mul(direction, 0.028);
                ring(p, center, jewel(a), jewel(unit(cross(a, b))), 0.75, 12);
            }
        }
    }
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::bloemen::bouw_bloem;

    #[test]
    fn catalogus_behoudt_diepte_en_segmentbudget() {
        let mut buf = GeomBuf::new();
        let cam = CamState {
            persp: 0.0,
            ..CamState::default()
        };
        let opts = ProjOpts::default();
        for sym_override in [0, 3, 32] {
            for recursion in [1, 5] {
                let math = MathParams {
                    sym_override,
                    recursion,
                    ..MathParams::default()
                };
                for (build, count, label) in [
                    (
                        bouw_god as fn(u32, f64, &mut GeomBuf, CamState, MathParams, ProjOpts),
                        14,
                        "god",
                    ),
                    (bouw_bloem, 6, "bloem"),
                ] {
                    for id in 0..count {
                        for t in [0.0, 7.3] {
                            build(id, t, &mut buf, cam, math, opts);
                            assert!(
                                (1200..=3200).contains(&buf.seg_count),
                                "{label} {id}: {} segmenten",
                                buf.seg_count
                            );
                            assert_eq!(buf.verloren, 0, "{label} {id}");
                            let (low, high) = world_bounds(&buf, cam);
                            let span: Point = array::from_fn(|i| high[i] - low[i]);
                            let min = span.into_iter().fold(f64::INFINITY, f64::min);
                            let max = span.into_iter().fold(0.0_f64, f64::max);
                            assert!(min >= 0.45 * max, "{label} {id}: {span:?}");
                            if label == "bloem" {
                                assert!(
                                    low[2] <= -0.5799 && high[2] >= 0.6199,
                                    "{label} {id}: {low:?} {high:?}"
                                );
                            }
                        }
                    }
                }
            }
        }
    }

    fn world_bounds(buf: &GeomBuf, cam: CamState) -> (Point, Point) {
        let mut spare = GeomBuf::new();
        let projector =
            Projector3D::new(&mut spare, cam, MathParams::default(), ProjOpts::default());
        let depth_scale = 0.5 - projector.proj_view(0.0, 0.0, 1.0)[2];
        let mut low = [f64::INFINITY; 3];
        let mut high = [f64::NEG_INFINITY; 3];
        for (seg, depth) in buf.seg[..5 * buf.seg_count]
            .chunks_exact(5)
            .zip(buf.seg_depth.chunks_exact(2))
        {
            for i in 0..2 {
                let z = (0.5 - f64::from(depth[i])) / depth_scale;
                let scale = projector.proj_view(1.0, 0.0, z)[0];
                let point = [
                    f64::from(seg[2 * i]) / scale,
                    f64::from(seg[2 * i + 1]) / scale,
                    z,
                ];
                for (axis, coordinate) in point.into_iter().enumerate() {
                    low[axis] = low[axis].min(coordinate);
                    high[axis] = high[axis].max(coordinate);
                }
            }
        }
        (low, high)
    }
}
