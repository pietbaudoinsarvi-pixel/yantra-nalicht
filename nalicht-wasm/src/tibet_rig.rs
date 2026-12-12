//! World-space sculpture. Local coordinates are right, forward, up.
//! Radii and lengths are in world units. A prop's scale is its characteristic
//! length, a head's scale its cheek radius, and a hand's scale its length.
use core::f64::consts::{PI, TAU};

pub use crate::camera::smoothstep;
pub use crate::dimensies::geometry::{
    add as v_add, dot as v_dot, line, mul as v_mul, ring, sub as v_sub, Point,
};
pub type P<'a> = crate::camera::Projector3D<'a>;
pub type Mat3 = [f64; 9];

#[derive(Clone, Copy, Debug)]
pub struct Basis {
    pub right: Point,
    pub forward: Point,
    pub up: Point,
}
#[derive(Clone, Copy, Debug)]
pub struct Frame {
    pub origin: Point,
    pub basis: Basis,
}
#[derive(Clone, Copy, Debug)]
pub struct Ik2 {
    pub root: Point,
    pub joint: Point,
    pub end: Point,
    pub clamped: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Layer {
    A,
    B,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Crown {
    None,
    Ushnisha,
    FiveJewels,
    FiveSkulls,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mudra {
    OpenEye,
    OpenLotus,
    Grip,
    Vitarka,
    Varada,
    Abhaya,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Beast {
    Tigress,
    SnowLion,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Side {
    Left,
    Right,
}

const EPS: f64 = 1e-9;
const X: Point = [1., 0., 0.];
const Y: Point = [0., 1., 0.];
const Z: Point = [0., 0., 1.];
const ZERO: Point = [0.; 3];
pub fn v_len(v: Point) -> f64 {
    v[0].hypot(v[1]).hypot(v[2])
}
pub fn v_lerp(a: Point, b: Point, u: f64) -> Point {
    v_add(a, v_mul(v_sub(b, a), u))
}
pub fn v_unit(v: Point) -> Point {
    let l = v_len(v);
    if l > EPS && l.is_finite() {
        v_mul(v, 1. / l)
    } else {
        ZERO
    }
}
pub fn v_cross(a: Point, b: Point) -> Point {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub fn rot_x([x, y, z]: Point, rad: f64) -> Point {
    let (s, c) = rad.sin_cos();
    [x, c * y - s * z, s * y + c * z]
}
pub fn rot_y([x, y, z]: Point, rad: f64) -> Point {
    let (s, c) = rad.sin_cos();
    [c * x + s * z, y, c * z - s * x]
}
pub fn rot_z([x, y, z]: Point, rad: f64) -> Point {
    let (s, c) = rad.sin_cos();
    [c * x - s * y, s * x + c * y, z]
}
pub fn rot_axis(v: Point, axis: Point, rad: f64) -> Point {
    let n = v_unit(axis);
    if n == ZERO {
        return v;
    }
    let (s, c) = rad.sin_cos();
    v_add(
        v_mul(v, c),
        v_add(v_mul(v_cross(n, v), s), v_mul(n, v_dot(n, v) * (1. - c))),
    )
}
fn unit_or(v: Point, fallback: Point) -> Point {
    let n = v_unit(v);
    if n == ZERO {
        fallback
    } else {
        n
    }
}
pub fn basis_from(forward: Point, up_hint: Point) -> Basis {
    let forward = unit_or(forward, Y);
    let hint = if forward[2].abs() < 0.8 { Z } else { X };
    let right = v_unit(v_cross(forward, v_unit(up_hint)));
    let right = if right == ZERO { v_unit(v_cross(forward, hint)) } else { right };
    Basis {
        right,
        forward,
        up: v_cross(right, forward),
    }
}
pub fn basis_matrix(b: Basis) -> Mat3 {
    let [x, y, z] = b.right;
    let [i, j, k] = b.forward;
    let [u, v, w] = b.up;
    [x, i, u, y, j, v, z, k, w]
}
pub fn mat_vec(m: Mat3, v: Point) -> Point {
    std::array::from_fn(|i| m[3 * i] * v[0] + m[3 * i + 1] * v[1] + m[3 * i + 2] * v[2])
}
pub fn local_point(f: Frame, xyz: Point) -> Point {
    v_add(f.origin, mat_vec(basis_matrix(f.basis), xyz))
}
pub fn ease_in_out(u: f64) -> f64 {
    smoothstep(0., 1., u)
}
/// Circular distance allows a pulse to straddle the cycle seam.
pub fn phase_pulse(phase: f64, center: f64, half_width: f64) -> f64 {
    if half_width <= EPS {
        return 0.;
    }
    let d = ((phase - center + 0.5).rem_euclid(1.) - 0.5).abs();
    1. - ease_in_out(d / half_width)
}
pub fn phase_window(phase: f64, start: f64, end: f64) -> f64 {
    if end - start <= EPS || phase < start || phase > end {
        return 0.;
    }
    ease_in_out(1. - (2. * (phase - start) / (end - start) - 1.).abs())
}
pub fn tibet_clock(t: f64, period: f64, math: crate::camera::MathParams) -> f64 {
    if !t.is_finite() || !period.is_finite() || period <= EPS {
        return 0.;
    }
    let speed = if math.prime_clock.is_finite() {
        math.prime_clock.clamp(0.2, 2.4).sqrt()
    } else {
        1.
    };
    let cycle = period / speed;
    let turns = if cycle.is_finite() {
        t.rem_euclid(cycle) / cycle
    } else {
        t / period * speed
    };
    turns.rem_euclid(1.) % 1.
}
/// Pole is a world-space point on the desired bend side.
pub fn solve_ik2(root: Point, target: Point, pole: Point, l1: f64, l2: f64) -> Ik2 {
    if !root
        .into_iter()
        .chain(target)
        .chain(pole)
        .chain([l1, l2])
        .all(f64::is_finite)
    {
        let root = root.map(|x| if x.is_finite() { x } else { 0. });
        return Ik2 {
            root,
            joint: root,
            end: root,
            clamped: true,
        };
    }
    let (a, b) = (l1.max(0.), l2.max(0.));
    let delta = v_sub(target, root);
    let length = v_len(delta);
    let pole = v_sub(pole, root);
    let axis = if length > 0. && length.is_finite() {
        delta.map(|v| v / length)
    } else {
        basis_from(unit_or(pole, Y), Z).right
    };
    let bend = unit_or(
        v_sub(pole, v_mul(axis, v_dot(pole, axis))),
        basis_from(axis, Z).up,
    );
    let reach = length.clamp((a - b).abs(), a + b);
    let along = if reach == 0. {
        0.
    } else {
        0.5 * (reach + ((a - b) / reach) * (a + b))
    };
    let height = ((a - along) * (a + along)).max(0.).sqrt();
    Ik2 {
        root,
        joint: v_add(root, v_add(v_mul(axis, along), v_mul(bend, height))),
        end: v_add(root, v_mul(axis, reach)),
        clamped: (length - reach).abs() > EPS,
    }
}

// Each profile defines closed transverse contours and a sparse family of
// longitudinal seams. No mesh or vertex buffer is allocated by the rig.
pub(super) fn path(p: &mut P<'_>, steps: usize, w: f64, at: impl Fn(f64) -> Point) {
    if w <= 1e-4 || steps == 0 {
        return;
    }
    p.curve(steps, w, false, at);
}
pub(super) fn bead(p: &mut P<'_>, [x, y, z]: Point, r: f64, w: f64) {
    if w > 1e-4 {
        p.dot3(x, y, z, r, w)
    }
}
pub(super) fn polar(r: f64, a: f64, z: f64) -> Point {
    let (s, c) = a.sin_cos();
    [r * c, r * s, z]
}
pub(super) fn angle(i: usize, n: usize) -> f64 {
    TAU * i as f64 / n as f64
}
pub(super) fn spline(p: &mut P<'_>, a: Point, b: Point, c: Point, n: usize, w: f64) {
    path(p, n, w, |u| v_lerp(v_lerp(a, b, u), v_lerp(b, c, u), u))
}
#[derive(Clone, Copy)]
pub(super) struct Model(pub Frame, pub f64);
impl Model {
    pub(super) fn at(self, v: Point) -> Point {
        local_point(self.0, v_mul(v, self.1))
    }
    pub(super) fn chain(self, p: &mut P<'_>, pts: &[Point], w: f64) {
        p.polyline(pts.iter().map(|&v| self.at(v)), w, false);
    }
    fn curve(self, p: &mut P<'_>, a: Point, b: Point, c: Point, w: f64) {
        spline(p, self.at(a), self.at(b), self.at(c), 6, w)
    }
    fn hoop(self, p: &mut P<'_>, c: Point, u: Point, v: Point, n: usize, w: f64) {
        let m = basis_matrix(self.0.basis);
        ring(
            p,
            self.at(c),
            mat_vec(m, v_mul(u, self.1)),
            mat_vec(m, v_mul(v, self.1)),
            w,
            n,
        )
    }
    fn bead(self, p: &mut P<'_>, v: Point, r: f64, w: f64) {
        bead(p, self.at(v), self.1 * r, w)
    }
    // Cross sections are (height, right radius, forward radius, forward shift).
    fn shell(self, p: &mut P<'_>, levels: &[(f64, f64, f64, f64)], sides: usize, w: f64) {
        for &(z, x, y, d) in levels {
            self.hoop(p, [0., d, z], [x, 0., 0.], [0., y, 0.], sides, w)
        }
        for i in 0..sides {
            let (s, c) = angle(i, sides).sin_cos();
            p.polyline(levels.iter().map(|&(z, x, y, d)| self.at([x * c, d + y * s, z])), w * 0.68, false);
        }
    }
}
fn upright(origin: Point, up: Point, forward_hint: Point) -> Frame {
    let up = unit_or(up, Z);
    let right = basis_from(up, forward_hint).right;
    let forward = v_cross(right, up);
    Frame {
        origin,
        basis: basis_from(forward, up),
    }
}
pub fn draw_tapered_limb(
    p: &mut P<'_>,
    a: Point,
    b: Point,
    r0: f64,
    r1: f64,
    rings: usize,
    w: f64,
) {
    let axis = v_sub(b, a);
    if v_len(axis) < EPS {
        return;
    }
    let basis = basis_from(axis, Z);
    let n = rings.clamp(2, 12);
    let mut sections = [(ZERO, 0.0); 12];
    for (j, section) in sections[..n].iter_mut().enumerate() {
        let u = j as f64 / (n - 1) as f64;
        let r = (r0 + (r1 - r0) * u) * (1. + 0.19 * (PI * u).sin());
        let center = v_lerp(a, b, u);
        *section = (center, r);
        ring(
            p,
            center,
            v_mul(basis.right, r),
            v_mul(basis.up, r),
            w * 0.74,
            7,
        );
    }
    for i in 0..4 {
        let (s, c) = angle(i, 4).sin_cos();
        let radial = v_add(v_mul(basis.right, c), v_mul(basis.up, s));
        if w > 1e-4 {
            p.polyline(sections[..n].iter().map(|&(center, r)| v_add(center, v_mul(radial, r))), w, false);
        }
    }
}
pub fn draw_torso(
    p: &mut P<'_>,
    pelvis: Point,
    chest: Point,
    forward: Point,
    right: Point,
    scale: f64,
    wrathful: bool,
    w: f64,
) {
    if scale <= EPS {
        return;
    }
    let spine = v_sub(chest, pelvis);
    let f = upright(pelvis, spine, unit_or(forward, v_cross(spine, right)));
    // At unit figure scale, the arms attach about 0.235 units off centre.
    let girth = scale * 0.4;
    let m = Model(f, girth);
    let h = v_len(spine) / girth;
    let shoulder = if wrathful { 0.68 } else { 0.54 };
    m.shell(
        p,
        &[
            (-0.15, 0.49, 0.31, 0.),
            (0.14 * h, 0.51, 0.29, 0.),
            (0.4 * h, 0.35, 0.24, 0.),
            (0.76 * h, shoulder, 0.38, 0.025),
            (h, shoulder * 0.92, 0.28, 0.),
            (1.08 * h, 0.21, 0.19, 0.),
        ],
        10,
        w,
    );
    for s in [-1., 1.] {
        m.curve(
            p,
            [0., 0.31, 0.76 * h],
            [s * 0.32, 0.52, 0.63 * h],
            [s * shoulder, 0.06, h],
            w,
        );
        m.curve(
            p,
            [0., -0.23, 1.05 * h],
            [s * 0.7, -0.38, h],
            [s * 0.27, -0.27, 0.52 * h],
            0.84 * w,
        );
    }
    let mala = |u: f64| {
        let a = TAU * u;
        let front = a.sin();
        [
            0.46 * a.cos(),
            0.33 * front,
            h * (0.89 - 0.43 * front.max(0.).powi(2)),
        ]
    };
    path(p, 24, w, |u| m.at(mala(u)));
    for i in 0..15 {
        let v = mala(i as f64 / 15.);
        if wrathful {
            let a = angle(i, 15);
            let offset = |side: f64, out: f64, z: f64| v_add(v, rot_z([out, side, z], a));
            m.chain(
                p,
                &[
                    offset(-0.027, 0., -0.058),
                    offset(-0.052, 0., 0.015),
                    offset(-0.031, 0.008, 0.057),
                    offset(0.034, 0.008, 0.057),
                    offset(0.052, 0., 0.01),
                    offset(0.024, 0., -0.058),
                    offset(-0.027, 0., -0.058),
                ],
                w,
            );
            for s in [-1., 1.] {
                m.bead(p, offset(s * 0.022, 0.024, 0.004), 0.012, 1.15 * w)
            }
        } else {
            m.bead(p, v, 0.033, w * 1.2)
        }
    }
    for i in 0..9 {
        let a = angle(i, 9);
        let point = |r: f64, t: f64, z: f64| [r * t.cos(), r * 0.67 * t.sin(), z];
        let hem = point(0.58, a + 0.23, -0.32 - 0.13 * a.sin().abs());
        m.chain(
            p,
            &[
                point(0.47, a, 0.13 * h),
                hem,
                point(0.47, a + 0.66, 0.13 * h),
            ],
            w * 0.82,
        );
        if wrathful {
            m.chain(
                p,
                &[
                    point(0.49, a + 0.1, 0.),
                    point(0.53, a + 0.34, -0.12),
                    point(0.53, a + 0.22, -0.14),
                ],
                w,
            )
        }
    }
}
pub fn draw_head(
    p: &mut P<'_>,
    neck: Point,
    gaze_dir: Point,
    up: Point,
    scale: f64,
    wrathful: bool,
    crown_type: Crown,
    w: f64,
) {
    let m = Model(
        Frame {
            origin: neck,
            basis: basis_from(gaze_dir, up),
        },
        scale,
    );
    m.shell(
        p,
        &[
            (0.08, 0.36, 0.41, 0.16),
            (0.37, 0.71, 0.65, 0.08),
            (0.92, 0.94, 0.79, 0.),
            (1.42, 0.87, 0.82, -0.08),
            (1.72, 0.55, 0.55, -0.12),
        ],
        10,
        w,
    );
    for s in [-1., 1.] {
        let eye = [s * 0.4, 0.77, 1.02];
        let inner = [s * 0.13, 0.84, 1.01];
        let outer = [s * 0.7, 0.61, 1.06];
        m.curve(
            p,
            inner,
            [s * 0.38, 0.97, if wrathful { 1.37 } else { 1.17 }],
            outer,
            w,
        );
        m.curve(p, outer, [s * 0.45, 0.88, 0.90], inner, w);
        m.bead(p, eye, 0.065, 1.3 * w);
        m.chain(
            p,
            &[
                [s * 0.11, 0.87, 1.15],
                [s * 0.44, 0.83, if wrathful { 1.42 } else { 1.29 }],
                [s * 0.77, 0.56, 1.24],
            ],
            w * 1.3,
        );
        m.chain(
            p,
            &[
                [s * 0.14, 0.94, 0.72],
                [s * 0.70, 0.68, 0.83],
                [s * 0.55, 0.56, 0.42],
            ],
            w * 0.80,
        );
        m.hoop(
            p,
            [s * 0.92, 0., 0.69],
            [0.12, 0., 0.],
            [0., 0.07, 0.24],
            10,
            w,
        );
        if wrathful {
            m.chain(
                p,
                &[
                    [s * 0.48, 0.74, 0.52],
                    [s * 0.55, 0.90, 0.80],
                    [s * 0.35, 0.82, 0.55],
                ],
                1.2 * w,
            );
        }
    }
    m.chain(
        p,
        &[[0., 0.84, 1.10], [0., 1.05, 0.76], [0.14, 0.88, 0.72]],
        w,
    );
    m.hoop(
        p,
        [0., 0.77, 1.40],
        [0.08, 0., 0.],
        [0., -0.035, 0.14],
        8,
        w,
    );
    let mouth = if wrathful { 0.63 } else { 0.49 };
    m.curve(
        p,
        [-0.41, 0.72, 0.53],
        [0., 1.0, mouth],
        [0.41, 0.72, 0.53],
        w,
    );
    m.curve(
        p,
        [-0.41, 0.72, 0.53],
        [0., 0.96, if wrathful { 0.20 } else { 0.40 }],
        [0.41, 0.72, 0.53],
        w,
    );
    match crown_type {
        Crown::None => (),
        Crown::Ushnisha => m.shell(
            p,
            &[
                (1.61, 0.49, 0.46, -0.1),
                (1.90, 0.38, 0.35, -0.1),
                (2.14, 0.07, 0.07, -0.1),
            ],
            8,
            w,
        ),
        Crown::FiveJewels | Crown::FiveSkulls => {
            m.hoop(p, [0., 0., 1.58], [0.86, 0., 0.], [0., 0.81, 0.], 16, w);
            for i in 0..5 {
                let a = PI * 0.5 + angle(i, 5);
                let radial = polar(1., a, 0.);
                let tan = [-a.sin(), a.cos(), 0.];
                let pt = |dx: f64, r: f64, z: f64| {
                    v_add(v_add(v_mul(radial, r), v_mul(tan, dx)), [0., 0., z])
                };
                if crown_type == Crown::FiveSkulls {
                    m.chain(
                        p,
                        &[
                            pt(-0.12, 0.86, 1.56),
                            pt(-0.23, 0.9, 1.84),
                            pt(-0.17, 0.85, 2.01),
                            pt(0.12, 0.85, 2.03),
                            pt(0.23, 0.9, 1.85),
                            pt(0.1, 0.86, 1.56),
                            pt(-0.12, 0.86, 1.56),
                        ],
                        w,
                    );
                    for x in [-0.09, 0.09] {
                        m.bead(p, pt(x, 0.93, 1.82), 0.052, w);
                    }
                } else {
                    m.chain(
                        p,
                        &[
                            pt(-0.24, 0.83, 1.57),
                            pt(0., 0.95, 2.16),
                            pt(0.24, 0.83, 1.57),
                        ],
                        w,
                    );
                    m.bead(p, pt(0., 0.92, 1.78), 0.10, w);
                }
            }
        }
    }
}
pub fn draw_hand_mudra(
    p: &mut P<'_>,
    wrist: Point,
    dir: Point,
    normal: Point,
    scale: f64,
    mudra: Mudra,
    w: f64,
) {
    let m = Model(
        Frame {
            origin: wrist,
            basis: basis_from(dir, normal),
        },
        scale,
    );
    m.chain(
        p,
        &[
            [-0.12, 0., 0.],
            [-0.25, 0.47, 0.02],
            [0., 0.55, 0.06],
            [0.25, 0.46, 0.02],
            [0.13, 0., 0.],
            [-0.12, 0., 0.],
        ],
        w,
    );
    m.curve(p, [-0.2, 0.42, 0.], [0., 0.21, -0.21], [0.23, 0.41, 0.], w);
    let pinch = [-0.26, 0.68, 0.18];
    for i in 0..4 {
        let x = (i as f64 - 1.5) * 0.135;
        let spread = match mudra {
            Mudra::OpenLotus => 1.9,
            Mudra::OpenEye => 1.5,
            Mudra::Varada => 1.3,
            _ => 1.08,
        };
        let knuckle = [x, 0.46, 0.02];
        let length = 0.53 - (i as f64 - 1.).abs() * 0.07;
        let (mid, end) = match mudra {
            Mudra::Grip => ([x, 0.68, 0.15], [x, 0.48, 0.31]),
            Mudra::Vitarka if i == 0 => ([-0.19, 0.82, 0.09], pinch),
            Mudra::OpenLotus => ([x * 1.45, 0.68, 0.18], [x * spread, 0.46 + length, 0.26]),
            _ => (
                [x * spread, 0.65, 0.08],
                [
                    x * spread,
                    0.46 + length,
                    if mudra == Mudra::Varada { -0.14 } else { 0.02 },
                ],
            ),
        };
        m.chain(p, &[knuckle, mid, end], w)
    }
    let thumb = match mudra {
        Mudra::Vitarka => pinch,
        Mudra::Grip => [0.04, 0.56, 0.28],
        _ => [-0.47, 0.51, 0.1],
    };
    m.chain(p, &[[-0.18, 0.19, 0.], [-0.36, 0.37, 0.19], thumb], w);
    if mudra == Mudra::OpenEye {
        m.hoop(p, [0., 0.31, 0.08], [0.14, 0., 0.], [0., 0.07, 0.], 8, w);
        m.bead(p, [0., 0.31, 0.09], 0.035, w)
    }
}

pub fn draw_scarf_ribbon(
    p: &mut P<'_>,
    anchor_l: Point,
    anchor_r: Point,
    t: f64,
    wind: Point,
    amp: f64,
    w: f64,
) {
    let cross = v_sub(anchor_r, anchor_l);
    let span = v_len(cross).max(0.06);
    let sideways = unit_or(cross, X);
    spline(
        p,
        anchor_l,
        v_add(
            v_lerp(anchor_l, anchor_r, 0.5),
            [0., -0.09 * span, -0.36 * span],
        ),
        anchor_r,
        10,
        w,
    );
    for (s, anchor) in [(-1., anchor_l), (1., anchor_r)] {
        let edge = |u: f64, side: f64| {
            let wave = (TAU * u - t + s).sin();
            let curl = (TAU * 1.5 * u + t).cos();
            let center = v_add(
                anchor,
                v_add(
                    v_mul(sideways, s * span * u * (0.62 + 0.23 * curl)),
                    v_add(
                        v_mul(wind, u * (0.35 + 0.65 * u)),
                        [
                            0.,
                            amp * u * curl,
                            span * u * (0.35 - 1.42 * u) + amp * u * wave,
                        ],
                    ),
                ),
            );
            v_add(
                center,
                v_add(
                    v_mul(sideways, side * span * 0.09 * (1. - 0.65 * u) * curl),
                    [0., 0., side * 0.065 * span * wave],
                ),
            )
        };
        for side in [-1., 1.] {
            path(p, 18, w, |u| edge(u, side))
        }
        for j in 0..=7 {
            let u = j as f64 / 7.;
            line(p, edge(u, -1.), edge(u, 1.), w * 0.65)
        }
    }
}
pub fn draw_flame_aureole(
    p: &mut P<'_>,
    center: Point,
    rx: f64,
    rz: f64,
    t: f64,
    intensity: f64,
    w: f64,
) {
    let heat = intensity.clamp(0., 2.);
    let at = |a: f64, r: f64, depth: f64| {
        v_add(center, [rx * r * a.cos(), depth * rx, rz * r * a.sin()])
    };
    for (r, y) in [(0.96, 0.), (1., -0.09)] {
        path(p, 56, w, |u| at(TAU * u, r, y))
    }
    for i in 0..24 {
        let a = angle(i, 24);
        let flicker = (3. * a + 2. * t).sin();
        let delta = 0.07 + 0.06 * (5. * a - t).sin();
        let tip = at(
            a + delta,
            1. + heat * (0.13 + 0.05 * flicker),
            -0.09 + 0.08 * flicker,
        );
        spline(
            p,
            at(a - 0.10, 0.97, 0.),
            at(a + 0.13, 1.08, -0.22),
            tip,
            4,
            w,
        );
        spline(
            p,
            tip,
            at(a + 0.02, 1.02, 0.08),
            at(a + 0.10, 0.97, -0.08),
            4,
            w * 0.83,
        );
    }
    for s in [-1., 1.] {
        path(p, 22, w * 0.55, |u| {
            let a = TAU * u + t;
            v_add(
                center,
                [
                    s * rx * (0.89 - 0.46 * u + 0.08 * a.sin()),
                    rx * (-0.19 + 0.13 * a.cos()),
                    rz * (0.39 + 0.94 * u),
                ],
            )
        })
    }
}
pub fn draw_lotus_throne(p: &mut P<'_>, center: Point, radius: f64, petals: usize, t: f64, w: f64) {
    let m = Model(
        Frame {
            origin: center,
            basis: basis_from(Y, Z),
        },
        radius,
    );
    m.shell(
        p,
        &[
            (-0.19, 0.72, 0.72, 0.),
            (-0.14, 0.88, 0.88, 0.),
            (0.06, 0.75, 0.75, 0.),
        ],
        16,
        w,
    );
    let n = petals.clamp(3, 32);
    for tier in [0, 1] {
        for i in 0..n {
            let a = angle(i, n) + tier as f64 * PI / n as f64;
            let z = 0.08 - tier as f64 * 0.17;
            let h = 0.18 - tier as f64 * 0.31;
            let tip = polar(1. - 0.06 * tier as f64, a, z + h + 0.014 * (a + t).cos());
            for s in [-1., 1.] {
                m.curve(
                    p,
                    polar(0.69, a + s * PI / n as f64, z),
                    polar(1.09, a + s * PI / n as f64, z + 0.03),
                    tip,
                    w,
                )
            }
        }
    }
}

pub fn draw_vajra(p: &mut P<'_>, grip: Frame, scale: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.24, 0.15, 0.15, 0.),
            (-0.14, 0.08, 0.08, 0.),
            (0., 0.17, 0.17, 0.),
            (0.14, 0.08, 0.08, 0.),
            (0.24, 0.15, 0.15, 0.),
        ],
        8,
        w,
    );
    for s in [-1., 1.] {
        m.chain(p, &[[0., 0., s * 0.24], [0., 0., s]], w);
        for i in 0..4 {
            let a = angle(i, 4);
            m.curve(
                p,
                polar(0.12, a, s * 0.23),
                polar(0.58, a, s * 0.48),
                polar(0.27, a, s * 0.70),
                w,
            );
            m.curve(
                p,
                polar(0.27, a, s * 0.70),
                polar(0.06, a, s * 0.69),
                [0., 0., s],
                w,
            );
        }
    }
}
pub fn draw_phurba(p: &mut P<'_>, grip: Frame, scale: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.26, 0.22, 0.22, 0.),
            (-0.15, 0.14, 0.14, 0.),
            (0., 0.08, 0.08, 0.),
            (0.21, 0.15, 0.15, 0.),
            (0.32, 0.22, 0.22, 0.),
            (0.52, 0.07, 0.07, 0.),
        ],
        6,
        w,
    );
    for i in 0..3 {
        let a = angle(i, 3);
        m.chain(
            p,
            &[
                polar(0.13, a, -0.24),
                polar(0.24, a, -0.41),
                [0., 0., -1.25],
                polar(0.09, a + 1., -0.38),
            ],
            w,
        );
        m.bead(p, polar(0.19, a, 0.35), 0.045, w)
    }
}
pub fn sword_tip(grip: Frame, scale: f64) -> Point {
    Model(grip, scale).at([0.12, 0., 1.62])
}
pub fn draw_flaming_sword(p: &mut P<'_>, grip: Frame, scale: f64, t: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.25, 0.1, 0.10, 0.),
            (0., 0.06, 0.06, 0.),
            (0.19, 0.10, 0.08, 0.),
        ],
        6,
        w,
    );
    m.curve(p, [-0.30, 0., 0.25], [0., 0., 0.09], [0.30, 0., 0.25], w);
    for s in [-1., 1.] {
        m.chain(
            p,
            &[
                [s * 0.13, 0., 0.2],
                [s * 0.12, 0., 0.89],
                [0.06 + s * 0.1, 0., 1.35],
                [0.12, 0., 1.62],
                [0., 0.054 * s, 0.24],
            ],
            w,
        );
        for i in 0..4 {
            let z = 0.34 + 0.26 * i as f64;
            let f = (t + z * 6.).sin();
            m.curve(
                p,
                [s * 0.12, 0., z],
                [s * (0.32 + 0.07 * f), 0.07 * f, z + 0.04],
                [s * 0.15, 0., z + 0.28],
                w * 0.84,
            )
        }
    }
}
pub fn draw_kartika(p: &mut P<'_>, grip: Frame, scale: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.25, 0.12, 0.12, 0.),
            (-0.14, 0.065, 0.065, 0.),
            (0.22, 0.09, 0.09, 0.),
            (0.29, 0.19, 0.16, 0.),
        ],
        6,
        w,
    );
    let beak = [0.89, 0., 0.15];
    m.curve(p, [-0.53, 0., 0.38], [-0.58, 0., 1.20], [0.18, 0., 0.98], w);
    m.curve(p, [0.18, 0., 0.98], [0.85, 0., 0.88], beak, w);
    for s in [-1., 1.] {
        let ridge = [0.08, s * 0.075, 0.55];
        m.curve(p, beak, [0.43, s * 0.08, 0.55], [0., 0., 0.26], w);
        m.chain(p, &[[-0.53, 0., 0.38], ridge, beak], w * 0.72);
    }
}
pub fn kapala_lip(grip: Frame, scale: f64) -> Point {
    Model(grip, scale).at([0., 0.66, 0.43])
}
pub fn draw_kapala(p: &mut P<'_>, grip: Frame, scale: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.12, 0.19, 0.24, 0.),
            (0., 0.34, 0.40, 0.),
            (0.23, 0.50, 0.61, 0.),
            (0.43, 0.55, 0.66, 0.),
        ],
        12,
        w,
    );
    path(p, 24, w * 0.85, |u| {
        m.at([
            0.52 * (TAU * u).cos(),
            0.63 * (TAU * u).sin(),
            0.36 + 0.023 * (TAU * 6. * u).cos(),
        ])
    });
}
pub fn draw_utpala_lotus(p: &mut P<'_>, grip: Frame, scale: f64, bloom: f64, w: f64) {
    let m = Model(grip, scale);
    let open = bloom.clamp(0., 1.);
    m.curve(p, [0., 0., -0.20], [0.22, 0., 0.62], [0., 0., 1.], w);
    m.curve(
        p,
        [0.09, 0., 0.45],
        [-0.44, 0.09, 0.46],
        [-0.35, 0., 0.78],
        w,
    );
    m.curve(
        p,
        [-0.35, 0., 0.78],
        [-0.13, -0.1, 0.72],
        [0.09, 0., 0.45],
        w,
    );
    for i in 0..12 {
        let a = angle(i, 12);
        let size = if i % 2 == 0 { 1. } else { 0.73 };
        let tip = polar(
            (0.12 + 0.42 * open) * size,
            a,
            1. + (0.55 - 0.22 * open) * size,
        );
        for s in [-1., 1.] {
            m.curve(
                p,
                [0., 0., 0.98],
                polar(0.42 * size, a + s * 0.58, 1.13),
                tip,
                w,
            )
        }
    }
    m.bead(p, [0., 0., 1.21], 0.085, w)
}
pub fn draw_khatvanga(p: &mut P<'_>, grip: Frame, scale: f64, w: f64) {
    let m = Model(grip, scale);
    draw_tapered_limb(
        p,
        m.at([0., 0., -0.91]),
        m.at([0., 0., 0.87]),
        0.025 * scale,
        0.023 * scale,
        2,
        w,
    );
    for i in 0..3 {
        let z = 0.62 + 0.14 * i as f64;
        m.shell(
            p,
            &[
                (z, 0.055, 0.05, 0.),
                (z + 0.06, 0.11, 0.09, 0.),
                (z + 0.12, 0.065, 0.06, 0.),
            ],
            6,
            w,
        );
        for x in [-0.045, 0.045] {
            m.bead(p, [x, 0.078, z + 0.065], 0.022, w)
        }
    }
    m.chain(p, &[[0., 0., 0.99], [0., 0., 1.37]], w);
    for s in [-1., 1.] {
        m.curve(
            p,
            [0., 0., 1.02],
            [s * 0.32, 0., 1.03],
            [s * 0.16, 0., 1.31],
            w,
        )
    }
}
pub fn draw_damaru(p: &mut P<'_>, grip: Frame, scale: f64, t: f64, w: f64) {
    let m = Model(grip, scale);
    m.shell(
        p,
        &[
            (-0.57, 0.52, 0.52, 0.),
            (-0.48, 0.49, 0.49, 0.),
            (0., 0.13, 0.13, 0.),
            (0.48, 0.49, 0.49, 0.),
            (0.57, 0.52, 0.52, 0.),
        ],
        10,
        w,
    );
    for i in 0..10 {
        let a = angle(i, 10);
        m.chain(
            p,
            &[
                polar(0.5, a, -0.5),
                polar(0.19, a + 0.3, 0.),
                polar(0.5, a + 0.60, 0.5),
            ],
            w * 0.69,
        )
    }
    for s in [-1., 1.] {
        let end = [
            s * 0.68 * t.cos(),
            s * 0.68 * t.sin(),
            s * 0.44 * (2. * t).sin(),
        ];
        m.curve(p, [0., 0., 0.], v_mul(end, 0.76), end, w);
        m.bead(p, end, 0.084, w)
    }
}
pub fn draw_stupa(p: &mut P<'_>, base: Frame, scale: f64, w: f64) {
    let m = Model(base, scale);
    m.shell(
        p,
        &[
            (0., 0.80, 0.80, 0.),
            (0.14, 0.80, 0.80, 0.),
            (0.16, 0.66, 0.66, 0.),
            (0.3, 0.61, 0.61, 0.),
        ],
        4,
        w,
    );
    m.shell(
        p,
        &[
            (0.30, 0.46, 0.46, 0.),
            (0.49, 0.52, 0.52, 0.),
            (0.73, 0.40, 0.40, 0.),
            (0.87, 0.20, 0.20, 0.),
        ],
        12,
        w,
    );
    m.shell(p, &[(0.86, 0.23, 0.23, 0.), (1.01, 0.22, 0.22, 0.)], 4, w);
    for i in 0..7 {
        let u = i as f64 / 7.;
        let r = 0.19 * (1. - u);
        m.hoop(p, [0., 0., 1. + 0.4 * u], [r, 0., 0.], [0., r, 0.], 10, w)
    }
    m.chain(p, &[[0., 0., 0.99], [0., 0., 1.49]], w);
    m.bead(p, [0., 0., 1.46], 0.05, w)
}
pub fn draw_prayer_flags(
    p: &mut P<'_>,
    a: Point,
    b: Point,
    count: usize,
    t: f64,
    wind: Point,
    w: f64,
) {
    let n = count.clamp(1, 32);
    let span = v_len(v_sub(a, b));
    let size = span / n as f64;
    let rope = |u: f64| v_add(v_lerp(a, b, u), [0., 0., -0.09 * span * (PI * u).sin()]);
    path(p, n * 2, w, rope);
    for i in 0..n {
        let cloth = |x: f64, y: f64| {
            let u = (i as f64 + 0.08 + 0.82 * x) / n as f64;
            let wave = (TAU * 2. * u + t + 2. * x).sin();
            v_add(
                rope(u),
                v_add(
                    v_mul(wind, size * y * (0.45 + 0.22 * wave)),
                    [0., 0.16 * size * y * wave, -size * y * (1.08 + 0.11 * wave)],
                ),
            )
        };
        for x in [0., 1.] {
            line(p, cloth(x, 0.), cloth(x, 1.), w)
        }
        path(p, 4, w, |x| cloth(x, 1.));
        path(p, 4, w * 0.6, |x| cloth(x, 0.60));
    }
}

pub fn draw_quadruped_body(
    p: &mut P<'_>,
    rump: Frame,
    shoulder: Frame,
    beast: Beast,
    scale: f64,
    w: f64,
) {
    // Girth follows haunch, drawn-in flank, rib barrel and withers.
    let girth = [
        (0.66, 0.65),
        (0.97, 0.93),
        (0.77, 0.76),
        (0.98, 1.04),
        (1.02, 1.03),
        (0.72, 0.84),
    ];
    let at = |u: f64, a: f64| {
        let k = u.clamp(0., 1.) * 5.;
        let i = (k as usize).min(4);
        let f = k - i as f64;
        let (x0, z0) = girth[i];
        let (x1, z1) = girth[i + 1];
        let q = [
            a.cos() * (x0 + (x1 - x0) * f) * scale,
            0.,
            a.sin() * (z0 + (z1 - z0) * f) * scale,
        ];
        v_lerp(local_point(rump, q), local_point(shoulder, q), u)
    };
    for j in 0..6 {
        path(p, 12, w * 0.76, |u| at(j as f64 / 5., TAU * u))
    }
    for j in 0..8 {
        path(p, 5, w, |u| at(u, angle(j, 8)))
    }
    match beast {
        Beast::Tigress => {
            for j in 0..7 {
                let u = 0.07 + 0.138 * j as f64;
                for s in [-1., 1.] {
                    for offset in [0., 0.035] {
                        path(p, 6, w, |v| {
                            at(
                                u + 0.055 * (PI * v).sin() + offset * (1. - v),
                                PI * 0.5 + s * v * (1.72 + 0.25 * (j as f64).cos()),
                            )
                        });
                    }
                }
            }
        }
        Beast::SnowLion => {
            for j in 0..18 {
                let a = angle(j, 18);
                spline(
                    p,
                    at(0.98, a),
                    v_add(at(0.84, a + 0.15), v_mul(shoulder.basis.up, 0.20 * scale)),
                    at(0.62, a + 0.28),
                    5,
                    w,
                );
            }
        }
    }
    let tail = Model(rump, scale);
    let at_tail = |u: f64| {
        tail.at([
            0.85 * (PI * u).sin() + 0.40 * (1.8 * PI * u).sin(),
            -2.25 * u - 0.64 * (TAU * u).sin(),
            0.38 + 1.6 * u - 0.55 * (PI * u).sin() + 0.34 * (TAU * u).sin(),
        ])
    };
    for i in 0..10 {
        let u = i as f64 / 10.;
        draw_tapered_limb(
            p,
            at_tail(u),
            at_tail(u + 0.1),
            scale * (0.17 - 0.11 * u),
            scale * (0.159 - 0.11 * u),
            2,
            w * 0.84,
        )
    }
    if beast == Beast::SnowLion {
        for i in 0..7 {
            let a = angle(i, 7);
            spline(
                p,
                at_tail(0.89),
                v_add(at_tail(1.), v_mul(polar(1., a, 0.5), scale * 0.35)),
                tail.at([0., -2.17, 2.52]),
                4,
                w,
            );
        }
    }
}
pub fn draw_quadruped_leg(p: &mut P<'_>, leg: Ik2, paw: Frame, beast: Beast, scale: f64, w: f64) {
    let hock = v_lerp(leg.joint, leg.end, 0.64);
    let hock = v_add(hock, v_mul(paw.basis.forward, -0.23 * scale));
    draw_tapered_limb(p, leg.root, leg.joint, 0.49 * scale, 0.31 * scale, 3, w);
    draw_tapered_limb(p, leg.joint, hock, 0.30 * scale, 0.14 * scale, 2, w);
    draw_tapered_limb(p, hock, leg.end, 0.15 * scale, 0.16 * scale, 2, w);
    let m = Model(paw, scale);
    m.shell(
        p,
        &[
            (0., 0.30, 0.49, 0.19),
            (0.15, 0.33, 0.42, 0.17),
            (0.26, 0.17, 0.21, 0.),
        ],
        8,
        w,
    );
    for x in [-0.20, 0., 0.20] {
        m.curve(p, [x, 0.24, 0.23], [x, 0.59, 0.24], [x, 0.65, 0.03], w);
        if beast == Beast::SnowLion {
            m.chain(p, &[[x, 0.53, 0.12], [x, 0.74, 0.01]], w);
        }
    }
}
pub fn draw_quadruped_head(
    p: &mut P<'_>,
    neck: Frame,
    beast: Beast,
    scale: f64,
    jaw_open: f64,
    w: f64,
) {
    let m = Model(neck, scale);
    let jaw = jaw_open.clamp(0., 1.);
    m.shell(
        p,
        &[
            (-0.02, 0.43, 0.50, 0.),
            (0.37, 0.78, 0.72, 0.),
            (0.79, 0.72, 0.64, -0.03),
            (1.02, 0.43, 0.42, -0.1),
        ],
        10,
        w,
    );
    for s in [-1., 1.] {
        m.chain(
            p,
            &[
                [s * 0.36, -0.18, 0.86],
                [s * 0.75, -0.31, 1.39],
                [s * 0.78, -0.03, 0.76],
                [s * 0.36, -0.18, 0.86],
            ],
            w,
        );
        m.curve(
            p,
            [s * 0.14, 0.62, 0.67],
            [s * 0.42, 0.88, 0.92],
            [s * 0.62, 0.36, 0.67],
            w,
        );
        m.bead(p, [s * 0.38, 0.63, 0.66], 0.07, w * 1.35);
        m.curve(
            p,
            [s * 0.52, 0.42, 0.48],
            [s * 0.86, 1.18, 0.29],
            [0., 1.06, 0.27],
            w,
        );
        m.chain(
            p,
            &[
                [s * 0.41, 0.93, 0.33],
                [s * 0.38, 1.04, 0.03 - 0.16 * jaw],
                [s * 0.28, 1.01, 0.29],
            ],
            w,
        );
        m.curve(
            p,
            [s * 0.63, 0.18, 0.24],
            [s * 0.49, 0.63, -0.08 - 0.46 * jaw],
            [s * 0.23, 1.03 - 0.14 * jaw, 0.16 - 0.54 * jaw],
            w,
        );
        for j in 0..3 {
            let h = j as f64 * 0.10;
            m.curve(
                p,
                [s * 0.48, 0.76, 0.32 + h],
                [s * 0.86, 0.93, 0.33 + h],
                [s * (1.01 + 0.10 * h), 0.94, 0.22 + h],
                w * 0.67,
            );
        }
        let locks = if beast == Beast::SnowLion { 9 } else { 3 };
        for j in 0..locks {
            let u = j as f64 / locks as f64;
            m.curve(
                p,
                [s * (0.45 + 0.23 * u), 0.22, 0.90 - u],
                [s * (1.19 - 0.16 * u), -0.05, 1. - u],
                [s * (0.88 - 0.19 * u), -0.37, 0.68 - 1.08 * u],
                w,
            )
        }
    }
    m.chain(
        p,
        &[
            [-0.22, 1., 0.48],
            [0., 1.14, 0.32],
            [0.22, 1., 0.48],
            [-0.22, 1., 0.48],
        ],
        w,
    );
    m.curve(
        p,
        [-0.23, 1.03 - 0.14 * jaw, 0.16 - 0.54 * jaw],
        [0., 1.14 - 0.14 * jaw, 0.10 - 0.54 * jaw],
        [0.23, 1.03 - 0.14 * jaw, 0.16 - 0.54 * jaw],
        w,
    );
}
pub fn draw_wing(
    p: &mut P<'_>,
    shoulder: Point,
    elbow: Point,
    wrist: Point,
    tip: Point,
    feather_back: Point,
    side: Side,
    spread: f64,
    scale: f64,
    w: f64,
) {
    draw_tapered_limb(p, shoulder, elbow, scale * 0.17, scale * 0.11, 3, w);
    draw_tapered_limb(p, elbow, wrist, scale * 0.11, scale * 0.065, 2, w);
    let sign = if side == Side::Left { -1. } else { 1. };
    let back = unit_or(feather_back, [0., -1., 0.]);
    let leading = |u: f64| {
        if u < 0.44 {
            v_lerp(shoulder, elbow, u / 0.44)
        } else if u < 0.72 {
            v_lerp(elbow, wrist, (u - 0.44) / 0.28)
        } else {
            v_lerp(wrist, tip, (u - 0.72) / 0.28)
        }
    };
    path(p, 25, w * 1.1, leading);
    for i in 0..14 {
        let u = (i as f64 + 0.3) / 14.;
        let root = leading(u);
        let width = v_mul(v_sub(leading((u + 0.065).min(1.)), root), 0.95);
        let length = scale * (0.62 + 0.55 * (PI * u).sin()) * (0.56 + 0.44 * spread.clamp(0., 1.));
        let end = v_add(
            root,
            v_add(
                v_mul(back, length),
                [sign * length * u * 0.64, 0., -0.16 * length],
            ),
        );
        let mid = v_lerp(root, end, 0.53);
        for edge in [-0.48, 0.62] {
            spline(p, root, v_add(mid, v_mul(width, edge * 2.)), end, 4, w)
        }
        line(p, root, end, w * 0.56);
    }
}
/// Spine runs from head to tail. Transport each section to the next tangent
/// to keep the dorsal seam continuous around tight coils.
pub fn draw_serpent(p: &mut P<'_>, spine: &[Point], r_head: f64, r_tail: f64, w: f64) {
    if spine.len() < 2 {
        return;
    }
    let mut normal = X;
    let mut previous: Option<[crate::camera::ProjectedPt; 8]> = None;
    for (i, &center) in spine.iter().enumerate() {
        let u = i as f64 / (spine.len() - 1) as f64;
        let r = r_head + (r_tail - r_head) * u;
        let tangent = v_sub(
            spine[(i + 1).min(spine.len() - 1)],
            spine[i.saturating_sub(1)],
        );
        let b = basis_from(tangent, normal);
        normal = b.up;
        let hoop = i % 2 == 0 || i + 1 == spine.len();
        let mut section = [crate::camera::ProjectedPt::default(); 8];
        for j in (0..8).step_by(if hoop { 1 } else { 2 }) {
            let (s, c) = angle(j, 8).sin_cos();
            let pt = v_add(center, v_add(v_mul(b.up, r * c), v_mul(b.right, r * s)));
            section[j] = p.project_cached(pt);
        }
        if hoop {
            p.projected_path(section.iter().chain(section.first()), w * 0.74);
        }
        if let Some(prev) = &previous {
            for j in (0..8).step_by(2) {
                p.seg3_proj(&prev[j], &section[j], w);
            }
        }
        previous = Some(section);
    }
}
pub fn draw_skeleton_limb(p: &mut P<'_>, a: Point, b: Point, radius: f64, w: f64) {
    let axis = v_sub(b, a);
    let basis = basis_from(axis, Z);
    for (j, (u, r)) in [(0.04, 0.95), (0.42, 0.37), (0.91, 0.70), (0.98, 0.89)]
        .into_iter()
        .enumerate()
    {
        let c = v_lerp(a, b, u);
        ring(
            p,
            c,
            v_mul(basis.right, r * radius),
            v_mul(basis.up, r * radius * 0.75),
            w,
            6,
        );
        if j == 0 {
            for s in [-1., 1.] {
                bead(
                    p,
                    v_add(c, v_mul(basis.right, 0.58 * s * radius)),
                    radius * 0.47,
                    w,
                )
            }
        }
    }
    for i in 0..4 {
        let (s, c) = angle(i, 4).sin_cos();
        let dir = v_add(v_mul(basis.right, c), v_mul(basis.up, s * 0.75));
        let bone = |u, r| v_add(v_lerp(a, b, u), v_mul(dir, r * radius));
        p.poly3(
            &[
                bone(0.04, 0.95),
                bone(0.42, 0.37),
                bone(0.91, 0.70),
                bone(0.98, 0.89),
            ],
            w,
            false,
        );
    }
}
pub fn draw_skeleton_ribcage(
    p: &mut P<'_>,
    pelvis: Point,
    chest: Point,
    forward: Point,
    scale: f64,
    w: f64,
) {
    jointed_ribcage(p, pelvis, chest, forward, scale, 0., w)
}
pub(super) fn jointed_ribcage(
    p: &mut P<'_>,
    pelvis: Point,
    chest: Point,
    forward: Point,
    scale: f64,
    scatter: f64,
    w: f64,
) {
    if scale <= EPS {
        return;
    }
    let spine = v_sub(chest, pelvis);
    let m = Model(upright(pelvis, spine, forward), scale);
    let h = v_len(spine) / scale;
    for i in 0..9 {
        let u = i as f64 / 8.;
        m.bead(
            p,
            [
                0.12 * scatter * (TAU * u).sin(),
                -0.19 + 0.07 * (TAU * u).sin(),
                (h + 0.38 * scatter) * u,
            ],
            0.063,
            w,
        )
    }
    for s in [-1., 1.] {
        let half_pelvis = Model(
            Frame {
                origin: m.at([s * 0.26 * scatter, 0., -0.16 * scatter]),
                ..m.0
            },
            scale,
        );
        half_pelvis.chain(
            p,
            &[
                [0., 0.06, -0.22],
                [s * 0.43, 0.20, -0.05],
                [s * 0.53, -0.12, 0.20],
                [s * 0.20, -0.27, 0.11],
                [0., -0.16, 0.02],
                [0., 0.06, -0.22],
            ],
            w,
        );
        let clavicle = Model(
            Frame {
                origin: m.at([s * 0.20 * scatter, 0., 0.39 * scatter]),
                ..m.0
            },
            scale,
        );
        clavicle.curve(
            p,
            [0., 0.21, h],
            [s * 0.32, 0.38, h * 1.11],
            [s * 0.59, -0.02, h],
            w,
        );
        for j in 0..7 {
            let u = j as f64 / 6.;
            let width = 0.33 + 0.24 * (PI * (0.09 + 0.79 * u)).sin();
            let z = h * (0.34 + 0.61 * u);
            let loose = (scatter * (1.4 + 0.24 * u) - 0.25 * u).clamp(0., 1.);
            let displacement = [
                s * (0.37 + 0.26 * u) * loose,
                0.25 * (TAU * u).cos() * loose,
                (0.68 * u - 0.19) * loose,
            ];
            path(p, 10, w, |v| {
                let a = PI * v;
                m.at(v_add(
                    displacement,
                    [
                        s * width * a.sin(),
                        -0.24 * a.cos(),
                        z - 0.18 * a.sin() - 0.05 * v,
                    ],
                ))
            })
        }
    }
    m.chain(
        p,
        &[[0., 0.24, 0.40 * h], [0., 0.27, 0.85 * h], [0., 0.21, h]],
        w,
    )
}
pub fn draw_skeleton_skull(p: &mut P<'_>, neck: Frame, scale: f64, jaw_open: f64, w: f64) {
    let m = Model(neck, scale);
    let drop = jaw_open.clamp(0., 1.) * 0.4;
    m.shell(
        p,
        &[
            (0.59, 0.61, 0.62, -0.05),
            (0.97, 0.91, 0.76, -0.07),
            (1.42, 0.84, 0.72, -0.13),
            (1.70, 0.48, 0.43, -0.14),
        ],
        10,
        w,
    );
    for s in [-1., 1.] {
        m.hoop(
            p,
            [s * 0.39, 0.64, 1.01],
            [0.29, -s * 0.12, 0.04],
            [0., 0.02, 0.24],
            10,
            w * 1.2,
        );
        m.chain(
            p,
            &[
                [s * 0.74, 0.39, 0.82],
                [s * 0.65, 0.68, 0.65],
                [s * 0.36, 0.74, 0.53],
                [s * 0.21, 0.78, 0.56],
            ],
            w,
        );
        m.chain(
            p,
            &[
                [s * 0.72, 0.10, 0.67],
                [s * 0.65, 0.24, 0.24 - drop],
                [s * 0.31, 0.64, 0.18 - drop],
                [0., 0.71, 0.17 - drop],
            ],
            w,
        );
        for j in 0..3 {
            let x = s * (0.08 + 0.12 * j as f64);
            m.chain(p, &[[x, 0.75, 0.59], [x, 0.76, 0.46]], w);
            m.chain(p, &[[x, 0.69, 0.21 - drop], [x, 0.74, 0.31 - drop]], w)
        }
    }
    m.chain(
        p,
        &[
            [-0.13, 0.78, 0.67],
            [0., 0.81, 0.9],
            [0.13, 0.78, 0.67],
            [-0.13, 0.78, 0.67],
        ],
        w,
    )
}
