use std::cell::RefCell;
use std::collections::HashMap;
use std::f64::consts::SQRT_2;
use std::sync::{Arc, Mutex, OnceLock};

use crate::camera::{
    clamp, smoothstep, CamState, GeomBuf, MathParams, ProjOpts, ProjectedPt, Projector3D,
    PHI_CONST, PI, TAU,
};

type Point = [f64; 3];
type PlanPoint = [f64; 2];

const ORIGIN: PlanPoint = [0.0, 0.0];
const EAST: PlanPoint = [1.0, 0.0];
const SIDES: [PlanPoint; 4] = [EAST, [0.0, 1.0], [-1.0, 0.0], [0.0, -1.0]];
const SIGNS: [f64; 2] = [-1.0, 1.0];
const TALA_COUNTS: [usize; 5] = [5, 9, 13, 14, 15];
const WELL_COUNTS: [usize; 5] = [7, 10, 13, 14, 15];

#[derive(Clone, Copy, Default)]
#[repr(u8)]
enum Group {
    #[default]
    Normal,
    Plan,
    Relief,
    Ceiling,
}

// Like Float32Array in the source, retain double precision until each line is stored.
struct Segment {
    a: [f32; 3],
    b: [f32; 3],
    weight: f32,
    angle: f32,
    group: Group,
}

#[derive(Default)]
struct Mesh {
    segments: Vec<Segment>,
    group: Group,
}

impl Mesh {
    fn line(&mut self, a: Point, b: Point, weight: f64) {
        self.segments.push(Segment {
            a: a.map(|v| v as f32),
            b: b.map(|v| v as f32),
            weight: weight as f32,
            angle: (a[1] + b[1]).atan2(a[0] + b[0]) as f32,
            group: self.group,
        });
    }

    fn path(&mut self, points: &[Point], weight: f64) {
        self.open_path(points, weight);
        if let (Some(&first), Some(&last)) = (points.first(), points.last()) {
            self.line(last, first, weight);
        }
    }

    fn open_path(&mut self, points: &[Point], weight: f64) {
        for pair in points.windows(2) {
            self.line(pair[0], pair[1], weight);
        }
    }

    fn ribs(&mut self, a: &[Point], b: &[Point], weight: f64, stride: usize) {
        for (&a, &b) in a.iter().zip(b).step_by(stride) {
            self.line(a, b, weight);
        }
    }
}

struct IndexedSegment {
    a: usize,
    b: usize,
    angle: usize,
    weight: f32,
    group: Group,
}

struct Scene {
    vertices: Box<[[f32; 3]]>,
    angles: Box<[f32]>,
    segments: Box<[IndexedSegment]>,
    reflection: Box<[Segment]>,
    center: f64,
    half_height: f64,
    radius: f64,
}

impl Scene {
    fn new(mesh: Mesh, low: f64, high: f64) -> Self {
        Self::with_parts(mesh, low, high, &[], Mesh::default())
    }

    fn with_parts(
        mesh: Mesh,
        low: f64,
        high: f64,
        shared: &'static [Segment],
        reflection: Mesh,
    ) -> Self {
        let center = (low + high) / 2.0;
        // Index once when constructing the cached mesh. Keep signed zero and
        // the original segment order for reflections and harmonic modulation.
        let mut vertices = Vec::new();
        let mut angles = Vec::new();
        let mut vertex_ids = HashMap::new();
        let mut angle_ids = HashMap::new();
        let mut vertex = |pt: [f32; 3]| {
            *vertex_ids.entry(pt.map(f32::to_bits)).or_insert_with(|| {
                vertices.push(pt);
                vertices.len() - 1
            })
        };
        let segments = shared
            .iter()
            .chain(&mesh.segments)
            .map(|s| IndexedSegment {
                a: vertex(s.a),
                b: vertex(s.b),
                weight: s.weight,
                group: s.group,
                angle: *angle_ids.entry(s.angle.to_bits()).or_insert_with(|| {
                    angles.push(s.angle);
                    angles.len() - 1
                }),
            })
            .collect();
        let mut radius_sq = 0.0_f64;
        for pt in &vertices {
            let [x, y, z] = pt.map(f64::from);
            let dz = z - center;
            radius_sq = radius_sq.max(x * x + y * y + dz * dz);
        }
        Self {
            vertices: vertices.into_boxed_slice(),
            angles: angles.into_boxed_slice(),
            segments,
            reflection: reflection.segments.into_boxed_slice(),
            center,
            half_height: (high - low) / 2.0,
            radius: radius_sq.sqrt(),
        }
    }
}

fn fraction(i: usize, n: usize) -> f64 {
    i as f64 / n as f64
}

fn lerp(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

fn orbit(n: usize, phase: f64, radius: impl Fn(f64, usize) -> f64) -> Vec<PlanPoint> {
    (0..n)
        .map(|i| {
            let a = phase + TAU * i as f64 / n as f64;
            let r = radius(a, i);
            let (sin, cos) = a.sin_cos();
            [r * cos, r * sin]
        })
        .collect()
}

fn lift_loop(plan: &[PlanPoint], [x, y]: PlanPoint, z: f64, r: f64) -> Vec<Point> {
    plan.iter()
        .map(|&[px, py]| [x + px * r, y + py * r, z])
        .collect()
}

fn local([x, y]: PlanPoint, [nx, ny]: PlanPoint, u: f64, v: f64, z: f64) -> Point {
    [x + nx * v - ny * u, y + ny * v + nx * u, z]
}

fn oriented_rect(center: PlanPoint, face: PlanPoint, [u, v]: PlanPoint, z: f64) -> [Point; 4] {
    [
        local(center, face, -u, -v, z),
        local(center, face, u, -v, z),
        local(center, face, u, v, z),
        local(center, face, -u, v, z),
    ]
}

fn rectangle(center: PlanPoint, half: PlanPoint, z: f64) -> [Point; 4] {
    oriented_rect(center, EAST, half, z)
}

fn oriented_box(
    mesh: &mut Mesh,
    center: PlanPoint,
    face: PlanPoint,
    half: PlanPoint,
    [z0, z1]: [f64; 2],
    weight: f64,
) {
    let foot = oriented_rect(center, face, half, z0);
    let top = oriented_rect(center, face, half, z1);
    mesh.path(&foot, weight);
    mesh.path(&top, weight);
    mesh.ribs(&foot, &top, weight, 1);
}

fn box_mesh(mesh: &mut Mesh, center: PlanPoint, half: PlanPoint, heights: [f64; 2], weight: f64) {
    oriented_box(mesh, center, EAST, half, heights, weight);
}

fn peak(mesh: &mut Mesh, center: PlanPoint, radius: f64, [z, eave, top]: [f64; 3], weight: f64) {
    let foot = rectangle(center, [radius; 2], z);
    let roof = rectangle(center, [radius; 2], eave);
    mesh.path(&foot, weight);
    mesh.path(&roof, weight);
    mesh.ribs(&foot, &roof, weight, 1);
    for p in roof {
        mesh.line(p, [center[0], center[1], top], weight);
    }
}

fn around(
    mesh: &mut Mesh,
    center: PlanPoint,
    profile: &[[f64; 2]],
    n: usize,
    weight: f64,
    rib_stride: usize,
    phase: f64,
) {
    let plan = orbit(n, phase, |_, _| 1.0);
    let mut previous = Vec::new();
    for &[z, r] in profile {
        let ring = lift_loop(&plan, center, z, r);
        mesh.path(&ring, weight);
        mesh.ribs(&previous, &ring, weight * 0.68, rib_stride);
        previous = ring;
    }
}

fn arch(
    mesh: &mut Mesh,
    point: impl Fn(f64, f64) -> Point,
    half_width: f64,
    [z, jamb, rise]: [f64; 3],
    weight: f64,
    steps: usize,
) {
    let mut previous = point(half_width, z + jamb);
    mesh.line(point(half_width, z), previous, weight);
    for i in 1..=steps {
        let (sin, cos) = (PI * i as f64 / steps as f64).sin_cos();
        let next = point(half_width * cos, z + jamb + rise * sin);
        mesh.line(previous, next, weight);
        previous = next;
    }
    mesh.line(previous, point(-half_width, z), weight);
}

// Vastu Purusha: drie vakbanden rond een open kern.
fn vastu_field(mesh: &mut Mesh, n: usize) {
    let a = n as f64 / 2.0;
    let c = a - 3.0;
    let depths = [-0.62, -0.36, -0.14];
    let weights = [0.34, 0.28, 0.22];
    for i in 0..n {
        for j in 0..n {
            let x = i as f64 + 0.5 - a;
            let y = j as f64 + 0.5 - a;
            let band = (x.abs().max(y.abs()) - c).floor();
            if band >= 0.0 {
                let band = band as usize;
                box_mesh(mesh, [x, y], [0.46; 2], [depths[band], 0.0], weights[band]);
            }
        }
    }

    let z = 0.015;
    let mut marma = Vec::new();
    for v in [-c, 0.0, c] {
        mesh.line([-a, v, z], [a, v, z], 0.36);
        mesh.line([v, -a, z], [v, a, z], 0.36);
        for d in [-2.0 * c, 0.0, 2.0 * c] {
            for side in SIGNS {
                for point @ [x, y] in [[v, side * (d - v)], [d - side * v, v]] {
                    if x.abs().max(y.abs()) <= a - 0.12 {
                        // Map replacement preserves insertion order, including for signed zero.
                        if let Some(position) = marma.iter().position(|&p| p == point) {
                            marma[position] = point;
                        } else {
                            marma.push(point);
                        }
                    }
                }
            }
        }
    }
    for d in [-2.0 * c, 0.0, 2.0 * c] {
        let x0 = (-a).max(d - a);
        let x1 = a.min(d + a);
        for side in SIGNS {
            mesh.line([x0, side * (d - x0), z], [x1, side * (d - x1), z], 0.27);
        }
    }
    let octagon = orbit(8, 0.0, |_, _| 1.0);
    for center in marma {
        mesh.path(&lift_loop(&octagon, center, z, 0.12), 0.69);
    }

    let outer = c + 0.32;
    let inner = c + 0.16;
    let wall_mid = (outer + inner) / 2.0;
    let wall_half = (outer - inner) / 2.0;
    for face @ [nx, ny] in SIDES.into_iter().skip(1) {
        let half = if nx != 0.0 { inner } else { outer };
        oriented_box(
            mesh,
            [nx * wall_mid, ny * wall_mid],
            face,
            [half, wall_half],
            [0.0, 1.30],
            0.57,
        );
    }
    for side in SIGNS {
        box_mesh(
            mesh,
            [wall_mid, side * (inner + 0.5) / 2.0],
            [(inner - 0.5) / 2.0, wall_half],
            [0.0, 1.30],
            0.57,
        );
    }
    mesh.group = Group::Relief;
    mesh.line([0.0; 3], [0.0, 0.0, 3.85], 0.82);
    mesh.group = Group::Normal;
}

fn vastu_gates(mesh: &mut Mesh, n: usize, count: usize) {
    for i in 0..count {
        let (ny, nx) = (TAU * i as f64 / count as f64).sin_cos();
        let r = n as f64 / (2.0 * nx.abs().max(ny.abs())) + 0.28;
        let (x, y) = (r * nx, r * ny);
        let cardinal = i * 4 % count == 0;
        let w = if cardinal { 0.57 } else { 0.40 };
        for side in SIGNS {
            oriented_box(
                mesh,
                [x - ny * side * 0.29, y + nx * side * 0.29],
                [nx, ny],
                [0.05, 0.12],
                [0.0, 0.52],
                w,
            );
        }
        let center = [x, y];
        let face = [nx, ny];
        oriented_box(mesh, center, face, [0.34, 0.12], [0.52, 0.64], w);
        if cardinal {
            mesh.line(
                local(center, face, -0.24, 0.0, 0.0),
                local(center, face, 0.24, 0.0, 0.0),
                w,
            );
        }
    }
}

fn vastu_roof(mesh: &mut Mesh, n: usize, depth: usize) {
    let steps = 2 * depth + 5;
    let mut previous = Vec::new();
    for i in 0..=steps {
        let u = fraction(i, steps);
        let plan = orbit(32, 0.0, |a, _| {
            let (sin, cos) = a.sin_cos();
            let square = 1.0 / cos.abs().max(sin.abs());
            let octagon = (PI / 8.0).cos() / (a - (a / (PI / 4.0)).round() * PI / 4.0).cos();
            lerp(square, octagon, u)
        });
        let r = (n as f64 / 2.0 - 3.0 + 0.32) * (1.0 - u).powf(1.42) + 0.09 * u;
        let ring = lift_loop(&plan, ORIGIN, 1.30 + 2.55 * u, r);
        mesh.path(&ring, if i == 0 { 0.67 } else { 0.43 });
        mesh.group = Group::Relief;
        mesh.ribs(&previous, &ring, 0.30, 1);
        previous = ring;
    }
}

// Kandariya: saptaratha of navaratha, met geneste urusringa-spitsen op de rekha.
fn ratha_plan(nine: bool) -> Vec<PlanPoint> {
    let (breaks, walls): (&[f64], &[f64]) = if nine {
        (
            &[-0.62, -0.49, -0.32, -0.16, 0.16, 0.32, 0.49, 0.62],
            &[0.72, 0.77, 0.83, 0.91, 1.0, 0.91, 0.83, 0.77, 0.72],
        )
    } else {
        (
            &[-0.58, -0.39, -0.18, 0.18, 0.39, 0.58],
            &[0.72, 0.80, 0.89, 1.0, 0.89, 0.80, 0.72],
        )
    };
    let mut plan = Vec::new();
    for face in SIDES {
        let point = |u, v| {
            let [x, y, _] = local(ORIGIN, face, u, v, 0.0);
            [x, y]
        };
        plan.push(point(-0.72, 0.72));
        for (&u, wall) in breaks.iter().zip(walls.windows(2)) {
            plan.push(point(u, wall[0]));
            plan.push(point(u, wall[1]));
        }
    }
    plan
}

fn rekha(u: f64) -> f64 {
    1.0 - 0.89 * (0.12 * u + 0.88 * u * u)
}

fn urusringa(
    mesh: &mut Mesh,
    depth: usize,
    generation: usize,
    [x, y, z]: Point,
    angle: f64,
    base: f64,
    height: f64,
) {
    let sides = if generation == 1 { 8 } else { 4 };
    let offset = PI / sides as f64;
    let shape = orbit(sides, angle + offset, |_, _| 1.0 / offset.cos());
    let bands = [0, 7, 4, 2, 1, 1][generation];
    let steps = [0, 12, 5, if depth > 3 { 2 } else { 3 }, 1, 1][generation];
    let w = [0.0, 0.46, 0.31, 0.23, 0.16, 0.12][generation];
    if generation < 4 {
        for i in 0..bands {
            let u = fraction(i, bands - 1);
            mesh.path(
                &lift_loop(&shape, [x, y], z + height * u, base * rekha(u)),
                w,
            );
        }
    }
    for k in 0..if generation < 4 { 4 } else { 2 } {
        let [dx, dy] = shape[k * sides / 4];
        let mut previous = [x + dx * base, y + dy * base, z];
        for i in 1..=steps {
            let u = fraction(i, steps);
            let r = base * rekha(u);
            let next = [x + dx * r, y + dy * r, z + height * u];
            mesh.line(previous, next, w);
            previous = next;
        }
    }
    if generation < depth {
        let u = if generation == 1 { 0.21 } else { 0.24 };
        let child_base = 0.44 * base;
        let child_height = (if generation == 1 { 0.48 } else { 0.51 }) * height;
        let reach = base * rekha(u) * (if sides == 8 { 1.0 } else { SQRT_2 }) - 0.45 * child_base;
        for side in SIGNS {
            let direction = angle + side * PI / 4.0;
            let (sin, cos) = direction.sin_cos();
            urusringa(
                mesh,
                depth,
                generation + 1,
                [x + reach * cos, y + reach * sin, z + height * u],
                direction,
                child_base,
                child_height,
            );
        }
    }
}

fn kandariya_tower(mesh: &mut Mesh, nine: bool, depth: usize) {
    let plan = ratha_plan(nine);
    let mut previous = Vec::new();
    for (i, [z, r]) in [
        [0.0, 1.16],
        [0.07, 1.14],
        [0.15, 1.02],
        [0.46, 1.0],
        [0.72, 1.0],
    ]
    .into_iter()
    .enumerate()
    {
        let ring = lift_loop(&plan, ORIGIN, z, r);
        mesh.path(&ring, if i == 0 { 0.76 } else { 0.53 });
        mesh.ribs(&previous, &ring, 0.37, if depth > 3 { 3 } else { 2 });
        previous = ring;
    }
    let levels: &[f64] = if nine {
        &[0.25, 0.60, 1.0]
    } else {
        &[0.10, 0.25, 0.40, 0.60, 0.80, 1.0]
    };
    for &u in levels {
        mesh.path(&lift_loop(&plan, ORIGIN, 0.72 + 2.28 * u, rekha(u)), 0.49);
    }

    let steps = match depth {
        5 => 8,
        4 => 11,
        _ => 16,
    };
    for (i, (face_plan, face @ [nx, ny])) in
        plan.chunks_exact(plan.len() / 4).zip(SIDES).enumerate()
    {
        for &[x, y] in &face_plan[..6] {
            let mut previous = [x, y, 0.72];
            for j in 1..=steps {
                let u = fraction(j, steps);
                let r = rekha(u);
                let next = [x * r, y * r, 0.72 + 2.28 * u];
                mesh.line(previous, next, 0.46);
                previous = next;
            }
        }
        for [u, b, height] in [[0.12, 0.26, 0.52], [0.53, 0.155, 0.29]] {
            let r = rekha(u) - 0.45 * b;
            urusringa(
                mesh,
                depth,
                1,
                [r * nx, r * ny, 0.72 + 2.28 * u],
                i as f64 * PI / 2.0,
                b,
                2.28 * height,
            );
        }
        for u in [0.83, 0.88] {
            for offset in [-0.10, 0.0, 0.10] {
                arch(
                    mesh,
                    |s, z| {
                        let r = rekha((z - 0.72) / 2.28);
                        local(ORIGIN, face, (offset + s) * r, r + 0.007, z)
                    },
                    0.032,
                    [0.72 + 2.28 * u, 0.008 * 2.28, 0.025 * 2.28],
                    0.22,
                    4,
                );
            }
        }
    }

    mesh.path(&rectangle(ORIGIN, [0.28; 2], 0.15), 0.42);
    for face in SIDES.into_iter().skip(1) {
        mesh.path(
            &[
                local(ORIGIN, face, -0.28, 0.28, 0.15),
                local(ORIGIN, face, 0.28, 0.28, 0.15),
                local(ORIGIN, face, 0.28, 0.28, 0.54),
                local(ORIGIN, face, -0.28, 0.28, 0.54),
            ],
            0.42,
        );
    }
    for [x0, x1, z] in [
        [-0.28, -0.11, 0.15],
        [0.11, 0.28, 0.15],
        [-0.11, 0.11, 0.38],
    ] {
        mesh.path(
            &[
                [0.28, x0, z],
                [0.28, x1, z],
                [0.28, x1, 0.54],
                [0.28, x0, 0.54],
            ],
            0.42,
        );
    }
    mesh.group = Group::Relief;
    mesh.line([0.0, 0.0, 0.15], [0.0, 0.0, 3.44], 0.58);
    mesh.group = Group::Normal;
}

fn amalaka(mesh: &mut Mesh, n: usize, profile: &[[f64; 3]], weight: f64) {
    let mut previous = Vec::new();
    for &[z, r, fluting] in profile {
        let plan = orbit(2 * n, 0.0, |_, i| {
            r + fluting * if i % 2 == 0 { 1.0 } else { -1.0 }
        });
        let ring = lift_loop(&plan, ORIGIN, z, 1.0);
        mesh.path(&ring, weight);
        mesh.ribs(&previous, &ring, weight * 0.68, 2);
        previous = ring;
    }
}

fn kandariya_crown(mesh: &mut Mesh, n: usize) {
    amalaka(
        mesh,
        n,
        &[
            [3.00, 0.10, 0.008],
            [3.04, 0.158, 0.01264],
            [3.13, 0.158, 0.01264],
            [3.19, 0.084, 0.00672],
        ],
        0.60,
    );
    around(
        mesh,
        ORIGIN,
        &[
            [3.19, 0.084],
            [3.24, 0.104],
            [3.31, 0.078],
            [3.38, 0.034],
            [3.44, 0.012],
        ],
        16,
        0.63,
        2,
        0.0,
    );
}

// Dravida: tala's met drie soorten hara-daken, binnen twee muren.
fn barrel(
    mesh: &mut Mesh,
    center: PlanPoint,
    face: PlanPoint,
    half @ [u, v]: PlanPoint,
    [z, height]: [f64; 2],
    weight: f64,
    fine: bool,
) {
    mesh.path(&oriented_rect(center, face, half, z), weight);
    let steps = if fine { 5 } else { 3 };
    for end in SIGNS {
        let mut previous = local(center, face, end * u, v, z);
        for i in 1..=steps {
            let (sin, cos) = (PI * i as f64 / steps as f64).sin_cos();
            let (r, top) = (v * cos, z + height * sin);
            let next = local(center, face, end * u, r, top);
            mesh.line(previous, next, weight);
            if end == 1.0 && i < steps {
                mesh.line(next, local(center, face, -u, r, top), weight);
            }
            previous = next;
        }
    }
}

fn gopuram(mesh: &mut Mesh, center @ [x, y]: PlanPoint, face @ [nx, ny]: PlanPoint) {
    for side in SIGNS {
        oriented_box(
            mesh,
            [x - ny * 0.33 * side, y + nx * 0.33 * side],
            face,
            [0.15, 0.21],
            [0.0, 0.42],
            0.53,
        );
    }
    oriented_box(mesh, center, face, [0.48, 0.21], [0.42, 0.54], 0.53);
    let mut foot = oriented_rect(center, face, [0.48, 0.21], 0.54);
    for j in 0..9 {
        let z = 0.54 + 0.22 * (j + 1) as f64;
        let r = 1.0 - 0.62 * j as f64 / 9.0;
        let upper = oriented_rect(center, face, [0.48 * r * 0.96, 0.21 * r * 0.96], z);
        let next = oriented_rect(
            center,
            face,
            [0.48 * (r - 0.62 / 9.0), 0.21 * (r - 0.62 / 9.0)],
            z,
        );
        mesh.path(&foot, 0.49);
        mesh.ribs(&foot, &upper, 0.36, 1);
        mesh.ribs(&upper, &next, 0.38, 1);
        foot = next;
    }
    barrel(
        mesh,
        center,
        face,
        [0.48 * 0.38, 0.21 * 0.38],
        [2.52, 0.14],
        0.56,
        true,
    );
}

fn dravida_court(mesh: &mut Mesh) {
    for [a, b, top, opening] in [[2.70, 1.90, 0.25, 0.20], [3.45, 2.50, 0.36, 0.48]] {
        for face @ [nx, ny] in SIDES {
            let (normal, tangent) = if nx != 0.0 { (a, b) } else { (b, a) };
            for side in SIGNS {
                let corner = |z| local(ORIGIN, face, side * tangent, normal, z);
                let jamb = |z| local(ORIGIN, face, side * opening, normal, z);
                mesh.line(corner(0.0), jamb(0.0), 0.33);
                mesh.line(corner(top), jamb(top), 0.44);
                mesh.line(jamb(0.0), jamb(top), 0.37);
                if side == 1.0 {
                    mesh.line(corner(0.0), corner(top), 0.37);
                }
            }
            if a == 3.45 {
                gopuram(mesh, [nx * normal, ny * normal], face);
            }
        }
    }
    mesh.path(&rectangle([1.72, 0.0], [0.48, 0.40], 0.0), 0.44);
    mesh.path(&rectangle([1.72, 0.0], [0.48, 0.40], 0.56), 0.49);
    for i in -2..=2 {
        for j in -1..=1 {
            let center = [1.72 + 0.16 * f64::from(i), 0.32 * f64::from(j)];
            let foot = rectangle(center, [0.035; 2], 0.0);
            let top = rectangle(center, [0.035; 2], 0.56);
            mesh.ribs(&foot, &top, 0.31, 1);
            mesh.path(&top, 0.31);
        }
    }
}

fn dravida_tower(mesh: &mut Mesh, count: usize) {
    let dz_total = 1.0 - 0.91_f64.powi(count as i32);
    let z = |j| 0.72 + 3.0 * (1.0 - 0.91_f64.powi(j as i32)) / dz_total;
    let width = |j| 0.23 + 0.77 * (1.0 - fraction(j, count)).powf(1.08);
    let base = rectangle(ORIGIN, [1.12; 2], 0.0);
    mesh.path(&base, 0.76);
    mesh.ribs(&base, &rectangle(ORIGIN, [1.0; 2], 0.72), 0.49, 1);
    for j in 0..count {
        let low = z(j);
        let delta = z(j + 1) - low;
        let b = width(j);
        let mut previous: Option<[Point; 4]> = None;
        for [v, r] in [[0.0, 1.0], [0.18, 0.99], [0.72, 0.97], [1.0, 0.97]] {
            let ring = rectangle(ORIGIN, [b * r; 2], low + delta * v);
            mesh.path(&ring, if v == 0.0 || v == 1.0 { 0.63 } else { 0.32 });
            if let Some(previous) = &previous {
                mesh.ribs(previous, &ring, 0.36, 1);
            }
            previous = Some(ring);
        }
        if let Some(previous) = previous {
            mesh.ribs(
                &previous,
                &rectangle(ORIGIN, [width(j + 1); 2], z(j + 1)),
                0.37,
                1,
            );
        }
        let fine = j < 5.min(16 - count);
        let hara = low + 0.20 * delta;
        for sx in SIGNS {
            for sy in SIGNS {
                peak(
                    mesh,
                    [sx * 0.88 * b, sy * 0.88 * b],
                    0.135 * b,
                    [hara, hara + 0.24 * delta, hara + 0.56 * delta],
                    0.28,
                );
            }
        }
        for face @ [nx, ny] in SIDES {
            barrel(
                mesh,
                [nx * b, ny * b],
                face,
                [0.22 * b, 0.12 * b],
                [hara + 0.16 * delta, 0.34 * delta],
                0.29,
                fine,
            );
            for side in SIGNS {
                arch(
                    mesh,
                    |s, z| local(ORIGIN, face, side * 0.43 * b + s, b * 1.012, z),
                    0.055 * b,
                    [hara, 0.12 * delta, 0.19 * delta],
                    0.23,
                    if fine { 4 } else { 2 },
                );
            }
        }
    }
}

fn dravida_crown(mesh: &mut Mesh, n: usize) {
    around(
        mesh,
        ORIGIN,
        &[
            [3.72, 0.23],
            [3.81, 0.23],
            [3.95, 0.28],
            [4.13, 0.24],
            [4.28, 0.10],
        ],
        8,
        0.66,
        1,
        PI / 8.0,
    );
    around(
        mesh,
        ORIGIN,
        &[[4.28, 0.10], [4.36, 0.13], [4.47, 0.07], [4.56, 0.014]],
        n,
        0.66,
        n.div_ceil(8) * if n == 8 { 2 } else { 1 },
        PI / 8.0,
    );
}

// Hoysala: vereniging van gedraaide vierkanten en een uitgekraagd lotusplafond.
fn star_index(order: usize) -> usize {
    if order == 0 {
        4
    } else {
        ((order + 2) / 4).clamp(1, 8)
    }
}

fn star_plan(n: usize) -> Vec<PlanPoint> {
    let (sin, cos) = (PI / n as f64).sin_cos();
    let valley = 1.0 / (cos + sin);
    orbit(2 * n, 0.0, |_, i| if i % 2 == 0 { 1.0 } else { valley })
}

fn petals(
    mesh: &mut Mesh,
    n: usize,
    steps: usize,
    [r0, r1]: [f64; 2],
    [x, y]: PlanPoint,
    point: impl Fn(f64, f64, f64) -> Point,
    weight: f64,
) {
    for k in 0..n {
        let mid = TAU * k as f64 / n as f64;
        let mut previous = None;
        for i in 0..=steps {
            let u = fraction(i, steps);
            let wave = (PI * u).sin();
            let a = mid + (2.0 * u - 1.0) * PI / n as f64;
            let r = lerp(r0, r1, wave);
            let (sin, cos) = a.sin_cos();
            let next = point(x + r * cos, y + r * sin, wave);
            if let Some(previous) = previous {
                mesh.line(previous, next, weight);
            }
            previous = Some(next);
        }
    }
}

fn hoysala_ceiling(mesh: &mut Mesh) {
    mesh.group = Group::Ceiling;
    let center = [0.10, 0.0];
    let mut previous = Vec::new();
    for j in 0..9 {
        let a = 0.60 * 0.69_f64.powi(j);
        let z = 0.77 + 0.045 * f64::from(j);
        let phase = f64::from(j) * PI / 4.0;
        let ring = lift_loop(
            &orbit(4, PI / 4.0 + phase, |_, _| 1.0),
            center,
            z,
            a * SQRT_2,
        );
        mesh.path(&ring, 0.46);
        mesh.ribs(&previous, &ring, 0.28, 1);
        previous = ring;
    }
    petals(
        mesh,
        16,
        10,
        [0.13, 0.39],
        center,
        |x, y, wave| [x, y, 0.98 - 0.08 * wave],
        0.68,
    );
    petals(
        mesh,
        8,
        10,
        [0.035, 0.14],
        center,
        |x, y, wave| [x, y, 0.95 - 0.11 * wave],
        0.71,
    );
    around(
        mesh,
        center,
        &[[1.13, 0.030], [1.05, 0.075], [0.97, 0.062], [0.91, 0.018]],
        32,
        0.62,
        2,
        0.0,
    );
}

fn hoysala_hall(mesh: &mut Mesh, column_sides: usize) {
    box_mesh(mesh, [0.10, 0.0], [0.69, 0.70], [0.0, 0.14], 0.47);
    box_mesh(mesh, [0.10, 0.0], [0.69, 0.70], [1.20, 1.26], 0.53);
    box_mesh(mesh, [-0.785, 0.0], [0.19, 0.235], [0.14, 0.65], 0.35);
    for side in SIGNS {
        box_mesh(
            mesh,
            [0.05, side * 0.795],
            [0.225, 0.19],
            [0.14, 0.65],
            0.35,
        );
    }
    let grid = [-0.55, -0.22, 0.22, 0.55];
    for (i, x) in grid.into_iter().enumerate() {
        for (j, y) in grid.into_iter().enumerate() {
            if i == 0 || j == 0 || i == 3 || j == 3 {
                around(
                    mesh,
                    [0.10 + x, y],
                    &[
                        [0.14, 0.070],
                        [0.20, 0.070],
                        [0.27, 0.042],
                        [0.68, 0.042],
                        [0.77, 0.062],
                    ],
                    column_sides,
                    0.32,
                    column_sides / 4,
                    0.0,
                );
            }
        }
    }
    hoysala_ceiling(mesh);
}

fn hoysala_shrines(mesh: &mut Mesh, plan: &[PlanPoint], depth: usize) {
    let roof_z = [0.63, 0.88, 1.11, 1.30];
    let roof_r = [1.06, 0.81, 0.56, 0.34];
    for [x, y, r] in [[-1.52, 0.0, 0.56], [0.05, 1.45, 0.48], [0.05, -1.45, 0.48]] {
        let center = [x, y];
        let mut previous = Vec::new();
        for [z, scale] in [
            [0.0, 1.18],
            [0.10, 1.18],
            [0.18, 1.05],
            [0.56, 1.0],
            [0.63, 1.06],
        ] {
            let ring = lift_loop(plan, center, z, r * scale);
            mesh.path(&ring, if z == 0.0 || z == 0.63 { 0.70 } else { 0.44 });
            if z == 0.56 {
                mesh.ribs(&previous, &ring, 0.40, 2);
            }
            previous = ring;
        }
        for i in 1..=depth {
            let u = fraction(3 * i, depth);
            let j = 2.min(u as usize);
            let z = lerp(roof_z[j], roof_z[j + 1], u - j as f64);
            let scale = lerp(roof_r[j], roof_r[j + 1], u - j as f64);
            let ring = lift_loop(plan, center, z, r * scale);
            mesh.path(&ring, 0.57);
            if i <= 2 {
                mesh.ribs(&previous, &ring, 0.44, 2);
            }
            previous = ring;
        }
        if x < 0.0 {
            let friezes = 5 - 2 * depth.saturating_sub(3);
            for k in 1..=friezes {
                let u = fraction(k, friezes + 1);
                mesh.path(
                    &lift_loop(
                        plan,
                        center,
                        lerp(0.18, 0.56, u),
                        r * (lerp(1.05, 1.0, u) + 0.03),
                    ),
                    0.24,
                );
            }
        }
        around(
            mesh,
            center,
            &[[1.30, 0.34 * r], [1.38, 0.26 * r], [1.48, 0.05 * r]],
            12,
            0.68,
            3,
            0.0,
        );
    }
}

// Chand Baori: drie trapwanden, galerijen aan de noordkant en een spiegelvlak.
const BASIN_Z: f64 = -0.104 * 13.0;
const BASIN_HALF: f64 = 0.94 * (1.45 - 0.079 * 13.0);

fn basin_corners() -> [Point; 4] {
    rectangle(ORIGIN, [BASIN_HALF; 2], BASIN_Z)
}

fn well_gallery(mesh: &mut Mesh, a: f64, z: f64) {
    for side in SIGNS {
        box_mesh(
            mesh,
            [side * 0.75 * a, a + 0.10],
            [0.045; 2],
            [z, z + 0.16],
            0.43,
        );
    }
    box_mesh(
        mesh,
        [0.0, a + 0.10],
        [0.045, 0.75 * a + 0.045],
        [z + 0.16, z + 0.20],
        0.52,
    );
    for i in [-1.0, 0.0, 1.0] {
        arch(
            mesh,
            |s, h| [i * 0.50 * a + s, a + 0.055, h],
            0.045,
            [z + 0.045, 0.055, 0.035],
            0.46,
            4,
        );
        let center @ [x, y] = [i * 0.57 * a, a + 0.22];
        box_mesh(mesh, center, [0.031; 2], [z, z + 0.075], 0.32);
        let lower = rectangle(center, [0.042; 2], z + 0.075);
        let upper = rectangle(center, [0.034; 2], z + 0.10);
        mesh.path(&lower, 0.35);
        mesh.path(&upper, 0.35);
        mesh.ribs(&lower, &upper, 0.33, 1);
        for p in upper {
            mesh.line(p, [x, y, z + 0.15], 0.38);
        }
    }
}

fn well(mut mesh: Mesh, count: usize) -> Scene {
    let mut reflection = Mesh::default();
    let dz = -BASIN_Z / count as f64;
    let da = 0.079 * 13.0 / count as f64;
    let (full, half) = if count > 13 { (3, 7) } else { (5, 11) };
    let mut previous: Option<[Point; 4]> = None;
    for j in 0..=count {
        let a = 1.45 - da * j as f64;
        let z = -dz * j as f64;
        let ring = rectangle(ORIGIN, [a; 2], z);
        mesh.path(&ring, if j == 0 { 0.70 } else { 0.44 });
        if let Some(previous) = previous {
            mesh.ribs(&previous, &ring, 0.38, 1);
        }
        previous = Some(ring);
        if j == count {
            break;
        }
        if j % 2 == 0 {
            well_gallery(&mut mesh, a, z);
        }
        for face in [SIDES[0], SIDES[2], SIDES[3]] {
            for side in SIGNS {
                let edge = |v, s, h| {
                    let r = a - da * v;
                    local(
                        ORIGIN,
                        face,
                        r * (side * (0.65 - 0.48 * v) + s * 0.14),
                        r,
                        h,
                    )
                };
                for k in 0..7 {
                    let (v, u) = (fraction(k, 7), fraction(k + 1, 7));
                    let (top, next) = (z - dz * v, z - dz * u);
                    let mut left = edge(u, -1.0, top);
                    let mut right = edge(u, 1.0, top);
                    mesh.line(edge(v, -1.0, top), left, 0.24);
                    mesh.line(edge(v, 1.0, top), right, 0.24);
                    if j < full || (j < half && k % 2 == 0) {
                        mesh.line(left, edge(u, -1.0, next), 0.29);
                    }
                    if j < full || (j < half && k % 2 != 0) {
                        mesh.line(right, edge(u, 1.0, next), 0.29);
                    }
                    mesh.line(left, right, 0.43);
                    if j >= count - 4 && k >= 2 {
                        left[2] = 2.0 * BASIN_Z - top;
                        right[2] = left[2];
                        reflection.line(left, right, 0.43 * 0.15);
                    }
                }
            }
        }
    }
    mesh.path(&basin_corners(), 0.67);
    Scene::with_parts(mesh, BASIN_Z, 0.20, &[], reflection)
}

// Maha Meru: Huets 43 kamers, met 69 knopen en 142 unieke randen.
const HUET_BINDU_Y: f64 = 0.520610516490960;
const MAP_CENTER_Y: f64 = (0.5 - HUET_BINDU_Y) * 1.32;
const HUET_TRIANGLES: [[f64; 3]; 9] = [
    [0.0, 0.667700000000000, 0.471037907179454],
    [1.0, 0.398122826804229, 0.489511022941914],
    [0.165437787467674, 0.768727942751789, 0.324624039363709],
    [0.265073995313144, 0.603341989099629, 0.162971049731975],
    [0.462700000000000, 0.887036735965963, 0.260811847471763],
    [0.667700000000000, 0.165437787467674, 0.233276123872312],
    [0.887036735965963, 0.265073995313144, 0.357292201769686],
    [0.768727942751789, 0.462700000000000, 0.159953646412466],
    [0.398122826804229, 0.550934409190493, 0.113835584897685],
];

fn huet_edges() -> Vec<[PlanPoint; 2]> {
    const EPS: f64 = 1e-10;
    let mut sides = Vec::with_capacity(27);
    let mut nodes: Vec<PlanPoint> = Vec::with_capacity(69);
    let mut add_node = |point @ [x, y]: PlanPoint| {
        if !nodes.iter().any(|&[px, py]| {
            let (dx, dy) = (x - px, y - py);
            dx * dx + dy * dy <= EPS * EPS
        }) {
            nodes.push(point);
        }
    };
    for [apex, base, half] in HUET_TRIANGLES {
        let [a, b, c] = [[0.0, apex], [-half, base], [half, base]];
        sides.extend([[a, b], [b, c], [c, a]]);
        for point in [a, b, c] {
            add_node(point);
        }
    }
    for (i, &[[ax, ay], [bx, by]]) in sides.iter().enumerate() {
        let (dx, dy) = (bx - ax, by - ay);
        for &[[cx, cy], [ex, ey]] in &sides[..i] {
            let (vx, vy) = (ex - cx, ey - cy);
            let det = dx * vy - dy * vx;
            if det.abs() <= EPS {
                continue;
            }
            let t = ((cx - ax) * vy - (cy - ay) * vx) / det;
            let u = ((cx - ax) * dy - (cy - ay) * dx) / det;
            if t.min(u) >= -EPS && t.max(u) <= 1.0 + EPS {
                add_node([ax + t * dx, ay + t * dy]);
            }
        }
    }

    let mut edges = Vec::with_capacity(142);
    let mut cuts = Vec::new();
    for [[ax, ay], [bx, by]] in sides {
        let (dx, dy) = (bx - ax, by - ay);
        let length_sq = dx * dx + dy * dy;
        let tolerance = EPS * length_sq.sqrt();
        cuts.clear();
        for (id, &[x, y]) in nodes.iter().enumerate() {
            let (px, py) = (x - ax, y - ay);
            let t = (px * dx + py * dy) / length_sq;
            if (-EPS..=1.0 + EPS).contains(&t) && (px * dy - py * dx).abs() <= tolerance {
                cuts.push((t, id));
            }
        }
        cuts.sort_by(|a, b| a.0.total_cmp(&b.0));
        for pair in cuts.windows(2) {
            let (a, b) = (pair[0].1, pair[1].1);
            // Keep the source Map's insertion order and the latest edge direction.
            if let Some(edge) = edges
                .iter_mut()
                .find(|edge| **edge == [a, b] || **edge == [b, a])
            {
                *edge = [a, b];
            } else {
                edges.push([a, b]);
            }
        }
    }
    debug_assert_eq!(nodes.len(), 69);
    debug_assert_eq!(edges.len(), 142);
    edges
        .into_iter()
        .map(|[a, b]| [nodes[a], nodes[b]])
        .collect()
}

const MERU_TOP: f64 = 3.48;
const MERU_PROFILE: [[f64; 2]; 14] = [
    [0.0, MERU_TOP],
    [0.026, 3.33],
    [0.057, 3.27],
    [0.085, 3.03],
    [0.13, 2.95],
    [0.30, 2.50],
    [0.50, 1.56],
    [0.61, 1.0],
    [0.638, 0.92],
    [0.666, 0.35],
    [0.74, 0.27],
    [0.80, 0.15],
    [0.91, 0.06],
    [1.0, 0.0],
];

fn meru_height(q: f64) -> f64 {
    for pair in MERU_PROFILE.windows(2) {
        let [[a, z0], [b, z1]] = [pair[0], pair[1]];
        if q <= b {
            return lerp(z0, z1, (q - a) / (b - a));
        }
    }
    0.0
}

fn meru_radius(q: f64, m: f64) -> f64 {
    1.48 * q * (1.0 + smoothstep(0.66, 0.93, q) * (1.0 / m - 1.0))
}

fn meru_lift(x: f64, y: f64) -> Point {
    // The map stays within a few model units, so squaring cannot overflow.
    let r = (x * x + y * y).sqrt();
    if r <= 1e-12 {
        return [x, y, MERU_TOP];
    }
    let m = x.abs().max(y.abs()) / r;
    let (mut lo, mut hi) = (0.0, 1.0);
    for _ in 0..32 {
        let q = (lo + hi) / 2.0;
        if meru_radius(q, m) < r {
            lo = q;
        } else {
            hi = q;
        }
    }
    [x, y, meru_height((lo + hi) / 2.0)]
}

fn meru_map() -> Box<[Segment]> {
    let mut mesh = Mesh {
        segments: Vec::with_capacity(1014),
        group: Group::Plan,
    };
    for [[ax, ay], [bx, by]] in huet_edges() {
        let mut previous = meru_lift(1.32 * ax, 1.32 * (ay - HUET_BINDU_Y));
        for i in 1..=3 {
            let u = fraction(i, 3);
            let next = meru_lift(
                1.32 * lerp(ax, bx, u),
                1.32 * (lerp(ay, by, u) - HUET_BINDU_Y),
            );
            mesh.line(previous, next, 0.77);
            previous = next;
        }
    }
    let circle = orbit(64, 0.0, |_, _| 1.0);
    for (i, r) in [0.965, 1.025, 1.085].into_iter().enumerate() {
        let ring: Vec<_> = circle
            .iter()
            .map(|&[x, y]| meru_lift(r * x, MAP_CENTER_Y + r * y))
            .collect();
        mesh.path(&ring, 0.43 - 0.06 * i as f64);
    }
    let center = [0.0, MAP_CENTER_Y];
    let lift = |x, y, _| meru_lift(x, y);
    petals(&mut mesh, 8, 12, [0.685, 0.775], center, lift, 0.51);
    petals(&mut mesh, 16, 12, [0.80, 0.935], center, lift, 0.45);
    for (i, a) in [1.17, 1.23, 1.29].into_iter().enumerate() {
        let gate = 0.10 + 0.02 * i as f64;
        let neck = 0.52 * gate;
        let out = 0.07 + 0.015 * i as f64;
        let outline = [
            [-a, 0.0],
            [-neck, 0.0],
            [-neck, 0.45 * out],
            [-gate, 0.45 * out],
            [-gate, out],
            [gate, out],
            [gate, 0.45 * out],
            [neck, 0.45 * out],
            [neck, 0.0],
            [a, 0.0],
        ];
        for [nx, ny] in SIDES {
            let path =
                outline.map(|[u, v]| meru_lift(nx * (a + v) - ny * u, ny * (a + v) + nx * u));
            mesh.open_path(&path, 0.51 - i as f64 * 0.06);
        }
    }
    mesh.segments.into_boxed_slice()
}

fn meru_tower(mesh: &mut Mesh, depth: usize) {
    mesh.group = Group::Relief;
    let mut levels: Vec<_> = MERU_PROFILE[1..].iter().map(|&[q, _]| q).collect();
    levels.extend_from_slice(&[0.18, 0.40, 0.57, 0.86][..depth - 1]);
    levels.sort_by(f64::total_cmp);
    let circle = orbit(72, 0.0, |_, _| 1.0);
    let mut previous = vec![[0.0, 0.0, MERU_TOP]; 72];
    for q in levels {
        let z = meru_height(q);
        let ring: Vec<_> = circle
            .iter()
            .map(|&[x, y]| {
                let r = meru_radius(q, x.abs().max(y.abs()));
                [r * x, r * y, z]
            })
            .collect();
        mesh.path(&ring, if q >= 0.61 { 0.63 } else { 0.53 });
        mesh.ribs(&previous, &ring, 0.35, 3);
        previous = ring;
    }
}

// Angkor Wat: lotus-prasats, drie galerijen, Preah Poan en de westelijke Naga-processieweg.
const KHMER_PLAN: [PlanPoint; 20] = [
    [1.00, -0.46],
    [1.00, 0.46],
    [0.76, 0.46],
    [0.76, 0.76],
    [0.46, 0.76],
    [0.46, 1.00],
    [-0.46, 1.00],
    [-0.46, 0.76],
    [-0.76, 0.76],
    [-0.76, 0.46],
    [-1.00, 0.46],
    [-1.00, -0.46],
    [-0.76, -0.46],
    [-0.76, -0.76],
    [-0.46, -0.76],
    [-0.46, -1.00],
    [0.46, -1.00],
    [0.46, -0.76],
    [0.76, -0.76],
    [0.76, -0.46],
];

fn angkor_prasat(
    mesh: &mut Mesh,
    center @ [cx, cy]: PlanPoint,
    [z_base, radius, height]: [f64; 3],
    tiers: usize,
    weight: f64,
) {
    let mut previous = Vec::new();
    for i in 0..=tiers {
        let u = fraction(i, tiers);
        let rho = if u < 0.999 {
            (1.0 - u.powf(1.48)).powf(0.62).max(0.08)
        } else {
            0.06
        };
        let z = z_base + height * u;
        let ring = lift_loop(&KHMER_PLAN, center, z, radius * rho);
        mesh.path(&ring, weight * if i == 0 { 1.1 } else { 0.95 - 0.25 * u });
        mesh.ribs(&previous, &ring, weight * 0.56, 2);
        previous = ring;
    }
    let apex = [cx, cy, z_base + height * 1.11];
    for point in previous.into_iter().step_by(4) {
        mesh.line(point, apex, weight * 0.92);
    }
}

fn angkor_gallery(
    mesh: &mut Mesh,
    half @ [hx, hy]: PlanPoint,
    [z0, z1]: [f64; 2],
    wall: f64,
    weight: f64,
) {
    let foot = rectangle(ORIGIN, half, z0);
    let top = rectangle(ORIGIN, half, z1);
    mesh.path(&foot, weight * 0.86);
    mesh.path(&top, weight);
    mesh.path(
        &rectangle(ORIGIN, [hx - wall, hy - wall], z0),
        weight * 0.62,
    );
    mesh.path(
        &rectangle(ORIGIN, [hx - wall, hy - wall], z1),
        weight * 0.78,
    );
    mesh.ribs(&foot, &top, weight * 0.8, 1);
    let ridge = z1 + wall * 0.82;
    mesh.path(
        &rectangle(ORIGIN, [hx - wall * 0.5, hy - wall * 0.5], ridge),
        weight * 0.88,
    );
    for [nx, ny] in SIDES {
        let center = [nx * hx, ny * hy];
        let half = if nx.abs() > 0.5 {
            [wall * 1.6, wall * 0.85]
        } else {
            [wall * 0.85, wall * 1.6]
        };
        box_mesh(mesh, center, half, [z0, z1 + wall * 1.1], weight * 0.85);
        peak(
            mesh,
            center,
            wall * 0.95,
            [z1 + wall * 1.0, z1 + wall * 1.5, z1 + wall * 2.4],
            weight * 0.76,
        );
    }
    for sx in SIGNS {
        for sy in SIGNS {
            peak(
                mesh,
                [sx * hx, sy * hy],
                wall * 0.75,
                [z1, z1 + wall * 0.65, z1 + wall * 1.55],
                weight * 0.64,
            );
        }
    }
}

fn angkor_stair(mesh: &mut Mesh, face: PlanPoint, steps: usize) {
    let (r_in, r_out) = (0.74, 1.06);
    let (z_low, z_high) = (0.26, 0.74);
    let half_width = 0.11;
    let weight = 0.64;
    let point = |s, r, z| local(ORIGIN, face, s, r, z);
    for i in 0..=steps {
        let u = fraction(i, steps);
        let r = lerp(r_out, r_in, u);
        let z = lerp(z_low, z_high, u);
        mesh.line(
            point(-half_width, r, z),
            point(half_width, r, z),
            weight * 0.62,
        );
    }
    for s in [-half_width, half_width] {
        mesh.line(
            point(s, r_out, z_low),
            point(s, r_in, z_high),
            weight * 0.88,
        );
    }
}

fn angkor(mesh: &mut Mesh, satellites: usize, depth: usize) {
    // Kosmische gracht, Naga-balustrades en bibliotheken aan de westzijde.
    mesh.path(&rectangle(ORIGIN, [2.86, 2.32], 0.0), 0.44);
    mesh.path(&rectangle(ORIGIN, [2.52, 2.04], 0.0), 0.38);
    mesh.path(&rectangle(ORIGIN, [2.70, 2.18], -0.02), 0.22);
    for y in [-0.17, 0.17] {
        mesh.line([-2.86, y, 0.04], [-2.08, y, 0.04], 0.72);
        mesh.line([-2.86, y, 0.11], [-2.08, y, 0.11], 0.48);
    }
    for k in 0..=6 {
        let x = lerp(-2.82, -2.14, fraction(k, 6));
        mesh.line([x, -0.17, 0.04], [x, 0.17, 0.04], 0.34);
    }
    for y in [-0.78, 0.78] {
        box_mesh(mesh, [-1.70, y], [0.22, 0.12], [0.0, 0.24], 0.46);
        peak(mesh, [-1.70, y], 0.14, [0.24, 0.32, 0.48], 0.40);
    }

    angkor_gallery(mesh, [2.08, 1.68], [0.02, 0.28], 0.12, 0.54);
    box_mesh(mesh, ORIGIN, [1.38, 1.16], [0.02, 0.26], 0.46);
    angkor_gallery(mesh, [1.34, 1.12], [0.26, 0.52], 0.10, 0.62);
    box_mesh(mesh, [-1.70, 0.0], [0.36, 0.16], [0.04, 0.28], 0.54);
    box_mesh(mesh, [-1.70, 0.0], [0.14, 0.36], [0.04, 0.28], 0.54);

    // Bakan-terras met axiale kruisgalerijen en vier kardinale trappen.
    box_mesh(mesh, ORIGIN, [0.78; 2], [0.26, 0.74], 0.70);
    mesh.path(&rectangle(ORIGIN, [0.72; 2], 0.74), 0.76);
    box_mesh(mesh, ORIGIN, [0.72, 0.12], [0.74, 0.98], 0.52);
    box_mesh(mesh, ORIGIN, [0.12, 0.72], [0.74, 0.98], 0.52);
    for face in SIDES {
        angkor_stair(mesh, face, 5 + depth);
    }

    angkor_prasat(mesh, ORIGIN, [0.74, 0.30, 1.92], 4 + depth, 0.86);
    let sub_tiers = 3 + depth.min(4);
    for i in 0..satellites {
        let a = fraction(i, satellites) * TAU + PI / 4.0;
        let (sin, cos) = a.sin_cos();
        let center = if satellites == 4 {
            [cos.signum() * 0.62, sin.signum() * 0.62]
        } else {
            [cos * 0.70, sin * 0.70]
        };
        angkor_prasat(mesh, center, [0.74, 0.19, 1.24], sub_tiers, 0.72);
    }
}

fn order_or(order: usize, default: usize) -> usize {
    if order == 0 {
        default
    } else {
        order
    }
}

fn sym_order(math: MathParams) -> usize {
    if math.sym_override < 3 {
        0
    } else {
        math.sym_override.min(32) as usize
    }
}

struct Star {
    plan: Vec<PlanPoint>,
    inner: Vec<Point>,
    outer: Vec<Point>,
}

fn star(index: usize) -> &'static Star {
    static STARS: [OnceLock<Star>; 8] = [const { OnceLock::new() }; 8];
    STARS[index - 1].get_or_init(|| {
        let plan = star_plan(index * 4);
        let inner = lift_loop(&plan, ORIGIN, -0.046, 0.77);
        let outer = lift_loop(&plan, ORIGIN, 0.046, 0.91);
        Star { plan, inner, outer }
    })
}

fn build_scene(id: usize, order: usize, depth: usize) -> Scene {
    let mut mesh = Mesh::default();
    match id {
        0 => {
            let n = if order == 8 { 8 } else { 9 };
            vastu_field(&mut mesh, n);
            vastu_gates(&mut mesh, n, order_or(order, 8));
            vastu_roof(&mut mesh, n, depth);
            Scene::new(mesh, -0.24, 3.85)
        }
        1 => {
            kandariya_tower(&mut mesh, order >= 9, depth);
            kandariya_crown(&mut mesh, order_or(order, 32));
            Scene::new(mesh, 0.0, 3.44)
        }
        2 => {
            dravida_court(&mut mesh);
            dravida_tower(&mut mesh, TALA_COUNTS[depth - 1]);
            dravida_crown(&mut mesh, order_or(order, 8));
            Scene::new(mesh, 0.0, 4.56)
        }
        3 => {
            hoysala_shrines(&mut mesh, &star(order).plan, depth);
            hoysala_hall(&mut mesh, if order >= 7 && depth >= 4 { 8 } else { 12 });
            Scene::new(mesh, 0.0, 1.48)
        }
        4 => well(mesh, WELL_COUNTS[depth - 1]),
        5 => {
            static MAP: OnceLock<Box<[Segment]>> = OnceLock::new();
            let map = MAP.get_or_init(meru_map);
            meru_tower(&mut mesh, depth);
            amalaka(
                &mut mesh,
                order_or(order, 24),
                &[
                    [3.01, 0.101, 0.0],
                    [3.06, 0.146, 0.010],
                    [3.14, 0.147, 0.010],
                    [3.21, 0.100, 0.0],
                ],
                0.68,
            );
            Scene::with_parts(mesh, 0.0, MERU_TOP, map, Mesh::default())
        }
        _ => {
            // Angkor uses the zero-based recursion index for its tier counts.
            angkor(&mut mesh, order, depth - 1);
            Scene::new(mesh, 0.0, 2.88)
        }
    }
}

struct CacheEntry {
    key: (usize, usize),
    scene: Arc<Scene>,
}

fn scene(id: usize, order: usize, depth: usize) -> Option<Arc<Scene>> {
    // Two recent variants per temple. The cached meshes contain geometry only.
    static CACHE: [Mutex<[Option<CacheEntry>; 2]>; 7] = [const { Mutex::new([None, None]) }; 7];
    let variants = CACHE.get(id)?;
    let order = match id {
        2 => order_or(order, 8),
        3 => star_index(order),
        4 => 0, // Symmetry changes the water ripples live, independent of solid geometry.
        5 => order_or(order, 24),
        6 => order_or(order, 4).min(8),
        _ => order,
    };
    let key = (order, depth);
    let mut recent = variants
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    if let Some(position) = recent
        .iter()
        .position(|entry| entry.as_ref().is_some_and(|entry| entry.key == key))
    {
        recent.swap(0, position);
        return recent[0].as_ref().map(|entry| Arc::clone(&entry.scene));
    }
    let scene = Arc::new(build_scene(id, order, depth));
    recent[1] = recent[0].take();
    recent[0] = Some(CacheEntry {
        key,
        scene: Arc::clone(&scene),
    });
    Some(scene)
}

#[derive(Clone, Copy)]
struct Harmonics {
    p: f64,
    q: f64,
    phase: f64,
}

impl Harmonics {
    fn new(math: MathParams, phase: f64) -> Self {
        Self {
            p: f64::from(math.harmonic_p),
            q: f64::from(math.harmonic_q),
            phase,
        }
    }

    fn weight(self, angle: f64) -> f64 {
        1.0 + 0.095 * (self.p * angle - self.phase).sin()
            + 0.055 * (self.q * angle + 0.73 * self.phase).cos()
    }
}

struct TempleView {
    scale: f64,
    vertical: f64,
    bend: f64,
    breath: f64,
    view_z: f64,
}

impl TempleView {
    fn model_z(&self, z: f64, scene: &Scene) -> f64 {
        let dz = z - scene.center;
        let half = scene.half_height;
        let top = (dz + half) / (2.0 * half);
        (dz + self.bend * dz * (1.0 - dz.abs() / half)) * self.vertical + self.breath * top * top
    }

    fn draw(&self, projector: &mut Projector3D<'_>, scene: &Scene, harmonics: Harmonics) {
        let relief = 1.0 - smoothstep(0.88, 0.995, self.view_z);
        let plan = 0.28 + 0.72 * smoothstep(0.45, 0.98, self.view_z);
        let ceiling = 0.48
            + 0.36 * (1.0 - smoothstep(0.0, 0.90, self.view_z))
            + 0.30 * (1.0 - smoothstep(-0.8, 0.15, self.view_z));
        let scale = self.scale;
        thread_local! {
            static SCRATCH: RefCell<(Vec<ProjectedPt>, Vec<f64>)> = const {
                RefCell::new((Vec::new(), Vec::new()))
            };
        }
        SCRATCH.with_borrow_mut(|(vertices, weights)| {
            vertices.clear();
            vertices.extend(scene.vertices.iter().map(|pt| {
                let [x, y, z] = pt.map(f64::from);
                projector.project_cached([x * scale, y * scale, self.model_z(z, scene) * scale])
            }));
            weights.clear();
            weights.extend(scene.angles.iter().map(|&a| harmonics.weight(f64::from(a))));
            let gains = [1.0, plan, relief, ceiling];
            for s in &scene.segments {
                let weight = f64::from(s.weight) * gains[s.group as usize];
                if weight > 1e-4 {
                    projector.seg3_proj(&vertices[s.a], &vertices[s.b], weight * weights[s.angle]);
                }
            }
        });
    }
}

// Clip eerst in schermruimte en zoek daarna de echte snijpunten op de 3D-lijn.
fn screen_point(projector: &Projector3D<'_>, [x, y, z]: Point) -> PlanPoint {
    let [vx, vy, vz] = projector.to_view(x, y, z);
    let [px, py, _, _] = projector.proj_view(vx, vy, vz);
    [px, py]
}

struct BasinEdge {
    origin: PlanPoint,
    delta: PlanPoint,
    winding: f64,
}

impl BasinEdge {
    fn distance(&self, [x, y]: PlanPoint) -> f64 {
        let [ax, ay] = self.origin;
        let [ex, ey] = self.delta;
        self.winding * (ex * (y - ay) - ey * (x - ax))
    }
}

fn reflection_end(
    edges: &[BasinEdge; 4],
    screen_at: &impl Fn(f64) -> PlanPoint,
    mut outside: f64,
    mut inside: f64,
) -> f64 {
    for _ in 0..16 {
        let mid = (outside + inside) / 2.0;
        let point = screen_at(mid);
        if edges.iter().all(|edge| edge.distance(point) >= 1e-9) {
            inside = mid;
        } else {
            outside = mid;
        }
    }
    inside
}

fn draw_well_water(
    projector: &mut Projector3D<'_>,
    scene: &Scene,
    view: &TempleView,
    order: usize,
    harmonics: Harmonics,
) {
    let scale = view.scale;
    let z = (BASIN_Z - scene.center) * view.vertical * scale;
    let sides = if order == 0 {
        8
    } else {
        3 + ((order - 3) * 13 + 14) / 29
    };
    for k in 1..=8 {
        let k = f64::from(k);
        let pulse = 0.8 + 0.2 * (harmonics.phase * 1.7 - k * 0.65).sin();
        projector.ring_xy(
            0.0,
            0.0,
            z,
            0.04 * k * scale,
            (0.21 + 0.12 * pulse) * harmonics.weight(k),
            sides,
            0.0,
        );
    }
    let fade = smoothstep(0.02, 0.38, view.view_z);
    if fade <= 1e-4 {
        return;
    }
    let screen =
        basin_corners().map(|[x, y, _]| screen_point(projector, [x * scale, y * scale, z]));
    let [[ax, ay], [bx, by], [cx, cy], _] = screen;
    let area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if area == 0.0 {
        return;
    }
    let edges: [BasinEdge; 4] = std::array::from_fn(|i| {
        let origin @ [x, y] = screen[i];
        let [nx, ny] = screen[(i + 1) % screen.len()];
        BasinEdge {
            origin,
            delta: [nx - x, ny - y],
            winding: area.signum(),
        }
    });
    'reflection: for segment in &scene.reflection {
        let [x, y, z] = segment.a.map(f64::from);
        let [bx, by, _] = segment.b.map(f64::from);
        let (x, y, z) = (
            x * scale,
            y * scale,
            (z - scene.center) * view.vertical * scale,
        );
        let (dx, dy) = (bx * scale - x, by * scale - y);
        let point_at = |u| [x + dx * u, y + dy * u, z];
        let screen_at = |u| screen_point(projector, point_at(u));
        let a = screen_at(0.0);
        let b = screen_at(1.0);
        let (mut lo, mut hi) = (0.0_f64, 1.0_f64);
        for edge in &edges {
            let a = edge.distance(a);
            let b = edge.distance(b);
            if a < 0.0 && b < 0.0 {
                continue 'reflection;
            }
            if a < 0.0 {
                lo = lo.max(a / (a - b));
            }
            if b < 0.0 {
                hi = hi.min(a / (a - b));
            }
        }
        if lo >= hi {
            continue;
        }
        let (mut u, mut v) = (0.0, 1.0);
        if lo > 0.0 || hi < 1.0 {
            let mid = (lo + hi) / 2.0;
            let point = screen_at(mid);
            if edges.iter().any(|edge| edge.distance(point) < 1e-9) {
                continue;
            }
            if lo > 0.0 {
                u = reflection_end(&edges, &screen_at, 0.0, mid);
            }
            if hi < 1.0 {
                v = reflection_end(&edges, &screen_at, 1.0, mid);
            }
        }
        let [ax, ay, _] = point_at(u);
        let [bx, by, _] = point_at(v);
        let weight = f64::from(segment.weight) * fade * harmonics.weight(f64::from(segment.angle));
        projector.seg3(ax, ay, z, bx, by, z, weight);
    }
}

fn animation_time(t: f64, clock: f64) -> f64 {
    let time = t * if clock.is_finite() { clock } else { 1.0 };
    if time.abs() < f64::MAX / TAU {
        time
    } else {
        0.0
    }
}

fn live_phi(phi: f64) -> f64 {
    if phi.is_nan() {
        PHI_CONST
    } else {
        phi
    }
}

fn prepare_projection(buf: &mut GeomBuf, cam: CamState, math: MathParams, opts: ProjOpts) -> bool {
    // Bound the products in the projector, including its squared 4D coordinates
    // and the final conversion to f32. Angles go directly through sin/cos.
    let relief = if opts.use_relief { cam.relief } else { 1.0 };
    let safe = [cam.yaw, cam.pitch, cam.roll, cam.persp, opts.hyper_angle]
        .into_iter()
        .all(f64::is_finite)
        && [
            cam.zoom,
            relief,
            math.curvature,
            opts.scale,
            opts.weight,
            opts.z_offset,
            opts.extra_torsion_rad,
            opts.focal_dist,
            opts.guard_lim,
        ]
        .into_iter()
        .all(|value| value.abs() <= 1e5);
    if !safe {
        if !opts.append {
            buf.clear();
        }
        buf.has_depth = true;
    }
    safe
}

/// id:
/// 0 = vastu, 1 = kandariya, 2 = brihadeeswarar, 3 = hoysala,
/// 4 = chandbaori, 5 = mahameru, 6 = angkor
pub fn bouw_tempel(
    id: u32,
    t: f64,
    buf: &mut GeomBuf,
    mut cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    if !prepare_projection(buf, cam, math, opts) {
        return;
    }
    let view_z = if cam.turntable_z {
        cam.pitch.cos()
    } else {
        cam.pitch.cos() * cam.yaw.cos()
    };
    if id == 5 {
        let flat = smoothstep(0.985, 1.0, view_z);
        if flat > 0.0 {
            cam.persp *= 1.0 - flat;
            // The source's flattened camera uses the default turntable.
            cam.turntable_z = false;
        }
    }
    if cam.zoom == 0.0 {
        cam.zoom = 1.0;
    }
    let mut projector = Projector3D::new(buf, cam, math, opts);
    let depth = math.recursion.clamp(1, 5) as usize;
    let order = sym_order(math);
    let Some(scene) = scene(id as usize, order, depth) else {
        return;
    };
    let time = animation_time(t, math.prime_clock);
    let phi = clamp(live_phi(math.phi), 1.05, 2.618) / PHI_CONST;
    let vertical = phi.powf(0.58);
    let bend = if id <= 1 { 0.22 * (phi - 1.0) } else { 0.0 };
    let (breath, headroom) = if id == 5 {
        (0.035 * (TAU * time / 6.4).sin(), 0.035)
    } else {
        (0.0, 0.0)
    };
    let scale = 0.918 / (scene.radius * (vertical * (1.0 + bend.abs())).max(1.0) + headroom);
    let view = TempleView {
        scale,
        vertical,
        bend,
        breath,
        view_z,
    };
    view.draw(&mut projector, &scene, Harmonics::new(math, time * 0.85));
    match id {
        4 => draw_well_water(
            &mut projector,
            &scene,
            &view,
            order,
            Harmonics::new(math, time),
        ),
        5 => projector.dot3(
            0.0,
            0.0,
            (scene.half_height * vertical + breath) * scale,
            0.014,
            0.90,
        ),
        6 => projector.dot3(0.0, 0.0, scene.half_height * vertical * scale, 0.016, 0.95),
        _ => {}
    }
}

fn vastu_periphery(
    projector: &mut Projector3D<'_>,
    height: f64,
    count: usize,
    harmonics: Harmonics,
) {
    const OUTER: f64 = 0.61;
    const INNER: f64 = OUTER * 7.0 / 9.0;
    for [half, weight] in [[INNER, 0.38], [0.55, 0.27], [OUTER, 0.47]] {
        let base_r = rectangle(ORIGIN, [half; 2], -height * 0.45);
        let top_r = rectangle(ORIGIN, [half; 2], height * 0.45);
        projector.poly3(&base_r, weight * 0.72, true);
        projector.poly3(&top_r, weight, true);
        for (&a, &b) in base_r.iter().zip(top_r.iter()) {
            projector.seg3(a[0], a[1], a[2], b[0], b[1], b[2], weight * 0.65);
        }
    }
    for face in SIDES {
        for i in 1..=8 {
            let u = OUTER * (2.0 * i as f64 / 9.0 - 1.0);
            let [ax, ay, az] = local(ORIGIN, face, u, INNER, 0.0);
            let [bx, by, bz] = local(ORIGIN, face, u, OUTER, 0.0);
            projector.seg3(ax, ay, az, bx, by, bz, 0.24);
        }
    }
    projector.ring_xy(0.0, 0.0, -height, 0.875, 0.30, 64, 0.0);
    projector.ring_basis(
        0.0, 0.0, 0.0, 0.912, 0.0, height, 0.0, 0.912, 0.0, 0.29, 64, 0.0,
    );
    for i in 0..count {
        let angle = TAU * i as f64 / count as f64;
        let (y, x) = angle.sin_cos();
        let r = 0.55 / x.abs().max(y.abs());
        let w = harmonics.weight(angle);
        projector.seg3(r * x, r * y, 0.0, 0.875 * x, 0.875 * y, -height, 0.32 * w);
        projector.dot3(0.875 * x, 0.875 * y, -height, 0.010, 0.54 * w);
    }
}

fn hoysala_periphery(projector: &mut Projector3D<'_>, index: usize, height: f64, harmonics: Harmonics) {
    let Star { inner, outer, .. } = star(index);
    for (points, z, w) in [
        (inner, -height * 0.65, 0.28),
        (inner, height * 0.65, 0.38),
        (outer, -height * 0.50, 0.42),
        (outer, height * 0.50, 0.55),
    ] {
        projector.polyline(points.iter().map(|&[x, y, _]| [x, y, z]), w, true);
    }
    for i in (0..outer.len()).step_by(2) {
        let w = harmonics.weight(TAU * i as f64 / outer.len() as f64);
        let a = [inner[i][0], inner[i][1], height * 0.65];
        let b = [outer[i][0], outer[i][1], height * 0.50];
        let b_lo = [b[0], b[1], -height * 0.50];
        projector.seg3(a[0], a[1], a[2], b[0], b[1], b[2], 0.34 * w);
        projector.seg3(b_lo[0], b_lo[1], b_lo[2], b[0], b[1], b[2], 0.36 * w);
        projector.dot3(b[0], b[1], b[2], 0.009, 0.52 * w);
    }
}

fn angkor_periphery(projector: &mut Projector3D<'_>, height: f64, harmonics: Harmonics) {
    for [hx, hy, z, w] in [
        [0.94, 0.82, -height, 0.44],
        [0.84, 0.73, -height * 0.5, 0.36],
        [0.68, 0.59, 0.0, 0.52],
        [0.62, 0.54, height * 0.4, 0.40],
    ] {
        projector.poly3(&rectangle(ORIGIN, [hx, hy], z), w, true);
    }
    for y in [-0.07, 0.07] {
        projector.seg3(-0.94, y, -height * 0.5, -0.68, y, 0.0, 0.68);
    }
    for [nx, ny] in SIDES {
        let (gx, gy) = (nx * 0.68, ny * 0.59);
        let w = harmonics.weight(gy.atan2(gx));
        projector.dot3(gx, gy, height, 0.016, 0.74 * w);
    }
    for sx in SIGNS {
        for sy in SIGNS {
            let w = harmonics.weight(sy.atan2(sx));
            projector.dot3(sx * 0.68, sy * 0.59, height * 0.8, 0.013, 0.62 * w);
            projector.seg3(
                sx * 0.68,
                sy * 0.59,
                0.0,
                sx * 0.84,
                sy * 0.73,
                -height * 0.5,
                0.28 * w,
            );
        }
    }
}

/// soort:
/// 0 = vastu-ring, 1 = hoysala-ster, 2 = angkor-ring
pub fn bouw_tempel_periferie(
    soort: u32,
    t: f64,
    buf: &mut GeomBuf,
    mut cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    if !prepare_projection(buf, cam, math, opts) {
        return;
    }
    if cam.zoom == 0.0 {
        cam.zoom = 1.0;
    }
    let mut projector = Projector3D::new(buf, cam, math, opts);
    let order = sym_order(math);
    let harmonics = Harmonics::new(math, animation_time(t, math.prime_clock) * 0.85);
    let height = 0.24 * clamp(live_phi(math.phi) / PHI_CONST, 0.65, 1.62);
    match soort {
        0 => vastu_periphery(&mut projector, height, order_or(order, 8), harmonics),
        1 => hoysala_periphery(&mut projector, star_index(order), height, harmonics),
        2 => angkor_periphery(&mut projector, height, harmonics),
        _ => {}
    }
}
