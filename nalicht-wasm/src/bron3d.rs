//! Native Bron-geometrie. Sefirot, I Tjing en Indra gebruiken Y-up.
//! Maha Meru en Girih gebruiken Z-up (cam.turntable_z = true).
use crate::camera::{
    clamp, CamState, GeomBuf, MathParams, ProjOpts, Projector3D, PHI_CONST, PI, TAU,
};

type Point = [f64; 3];

const ICO_FACES: [[usize; 3]; 20] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
];

fn on_sphere(v: Point, radius: f64) -> Point {
    let k = radius / (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    v.map(|x| x * k)
}

fn jewel(p: &mut Projector3D, q: Point, r: f64, light: f64) {
    octahedron(p, q, r, light);
    p.dot3(q[0], q[1], q[2], r * 0.32, light * 1.6);
}

/// Y-up. De buitenschil heeft 12 oorspronkelijke hoekpunten en 30 gedeelde randmiddens.
pub fn bouw_indrasnet_3d(
    t: f64,
    periphery_mode: bool,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    let g = PHI_CONST;
    let vertices = [
        [-1., g, 0.],
        [1., g, 0.],
        [-1., -g, 0.],
        [1., -g, 0.],
        [0., -1., g],
        [0., 1., g],
        [0., -1., -g],
        [0., 1., -g],
        [g, 0., -1.],
        [g, 0., 1.],
        [-g, 0., -1.],
        [-g, 0., 1.],
    ];
    let radius = if periphery_mode { 0.88 } else { 0.84 };
    let outer = vertices.map(|v| on_sphere(v, radius));
    let middle = vertices.map(|v| on_sphere(v, 0.52));
    let geodesic = |p: &mut Projector3D, a, b| {
        curve(p, 6, 0.48, |u| on_sphere(mix(a, b, u), radius));
    };
    let inner = octa_points([0.; 3], 0.22);
    if !periphery_mode {
        octahedron(&mut p, [0.; 3], 0.22, 0.70);
        for q in inner {
            jewel(&mut p, q, 0.024, 0.95);
        }
    }
    for (i, &q) in outer.iter().enumerate() {
        let light = 0.80 + 0.18 * (t * 1.2 + i as f64 * 2.4).cos();
        jewel(&mut p, q, 0.033, light);
        if !periphery_mode {
            jewel(&mut p, middle[i], 0.025, light);
            line(&mut p, q, middle[i], 0.26);
            let axis = (0..3)
                .max_by(|&a, &b| q[a].abs().total_cmp(&q[b].abs()))
                .unwrap();
            line(
                &mut p,
                middle[i],
                inner[axis * 2 + usize::from(q[axis] < 0.)],
                0.35,
            );
        }
    }
    let mut seen = [[false; 12]; 12];
    for face in ICO_FACES {
        let mut mids = [[0.; 3]; 3];
        for j in 0..3 {
            let a = face[j];
            let b = face[(j + 1) % 3];
            let mid = on_sphere(mix(outer[a], outer[b], 0.5), radius);
            mids[j] = mid;
            if !seen[a][b] {
                seen[a][b] = true;
                seen[b][a] = true;
                jewel(&mut p, mid, 0.026, 0.79);
                geodesic(&mut p, outer[a], mid);
                geodesic(&mut p, mid, outer[b]);
                if !periphery_mode {
                    line(&mut p, middle[a], middle[b], 0.57);
                    line(&mut p, mid, middle[a], 0.22);
                    line(&mut p, mid, middle[b], 0.22);
                }
            }
        }
        for j in 0..3 {
            geodesic(&mut p, mids[j], mids[(j + 1) % 3]);
        }
    }
}

fn line(p: &mut Projector3D, a: Point, b: Point, weight: f64) {
    p.seg3(a[0], a[1], a[2], b[0], b[1], b[2], weight);
}

fn curve(p: &mut Projector3D, steps: usize, weight: f64, sample: impl Fn(f64) -> Point) {
    let mut prev = sample(0.0);
    for i in 1..=steps {
        let next = sample(i as f64 / steps as f64);
        line(p, prev, next, weight);
        prev = next;
    }
}

fn mix(a: Point, b: Point, u: f64) -> Point {
    std::array::from_fn(|i| a[i] + (b[i] - a[i]) * u)
}

fn polar(r: f64, a: f64, z: f64) -> Point {
    let (s, c) = a.sin_cos();
    [r * c, r * s, z]
}

fn globe(p: &mut Projector3D, [x, y, z]: Point, r: f64, w: f64) {
    p.ring_basis(x, y, z, r, 0., 0., 0., r, 0., w, 32, 0.);
    p.ring_basis(x, y, z, 0., r, 0., 0., 0., r, w, 32, 0.);
    p.ring_basis(x, y, z, 0., 0., r, r, 0., 0., w, 32, 0.);
}

fn octa_points(center: Point, r: f64) -> [Point; 6] {
    std::array::from_fn(|i| {
        let mut v = center;
        v[i / 2] += if i % 2 == 0 { r } else { -r };
        v
    })
}

fn octahedron(p: &mut Projector3D, center: Point, r: f64, w: f64) {
    let v = octa_points(center, r);
    for i in 0..6 {
        for j in (i / 2 + 1) * 2..6 {
            line(p, v[i], v[j], w);
        }
    }
}

// Volg dezelfde knoopindices en paden als fusies/sefirot-data.js.
const TREE: [Point; 11] = [
    [0., 0.82, 0.21],
    [0.46, 0.61, -0.36],
    [-0.46, 0.61, 0.36],
    [0., 0.42, 0.32],
    [0.53, 0.18, -0.28],
    [-0.53, 0.18, 0.28],
    [0., -0.04, 0.20],
    [0.47, -0.34, -0.34],
    [-0.47, -0.34, 0.34],
    [0., -0.57, 0.11],
    [0., -0.82, 0.20],
];
const PATHS: [(usize, usize); 22] = [
    (0, 1),
    (0, 2),
    (0, 6),
    (1, 2),
    (1, 6),
    (1, 4),
    (2, 6),
    (2, 5),
    (4, 5),
    (4, 6),
    (4, 7),
    (5, 6),
    (5, 8),
    (6, 7),
    (6, 9),
    (6, 8),
    (7, 8),
    (7, 9),
    (7, 10),
    (8, 9),
    (8, 10),
    (9, 10),
];

fn tree_arc(i: usize, j: usize, u: f64) -> Point {
    let a = TREE[i];
    let b = TREE[j];
    let mut q = mix(a, b, u);
    // Loodrecht op het pad in het XZ-vlak. Ook dwarsverbindingen buigen uit.
    let dx = b[0] - a[0];
    let dz = b[2] - a[2];
    let bulge = 4.0 * u * (1.0 - u) * 0.18 / dx.hypot(dz).max(0.1);
    q[0] -= dz * bulge;
    q[2] += dx * bulge;
    q
}

/// Y-up. De actieve knoop en de voortgang van de bliksem zijn onafhankelijk.
pub fn bouw_sefirot_3d(
    active_idx: u32,
    bliksem_voortgang: f64,
    t: f64,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    for (i, j) in PATHS {
        curve(&mut p, 16, 0.49, |u| tree_arc(i, j, u));
    }
    // Een fijne schroefdraad per pijler maakt de kolom zichtbaar tussen de bollen.
    for (column, nodes) in [[1, 4, 7].as_slice(), &[2, 5, 8], &[0, 3, 6, 9, 10]]
        .iter()
        .enumerate()
    {
        for pair in nodes.windows(2) {
            curve(&mut p, 24, 0.28, |u| {
                let mut q = mix(TREE[pair[0]], TREE[pair[1]], u);
                let (s, c) = (TAU * (u + column as f64 / 3.)).sin_cos();
                q[0] += 0.042 * c;
                q[2] += 0.042 * s;
                q
            });
        }
    }
    for (i, &[x, y, z]) in TREE.iter().enumerate() {
        let active = i as u32 == active_idx;
        let r = if active { 0.094 } else { 0.061 };
        globe(&mut p, [x, y, z], r, if active { 1.0 } else { 0.62 });
        if active {
            octahedron(&mut p, [x, y, z], r * 0.68, 1.3);
        }
        p.dot3(x, y, z, r * 0.22, 1.45);
    }
    for (y, r) in [(0.66, 0.49), (0.32, 0.59), (-0.15, 0.62), (-0.64, 0.45)] {
        p.ring_basis(0., y, 0., r, 0., 0., 0., 0., r, 0.23, 80, 0.);
    }
    let progress = 10.0 * clamp(bliksem_voortgang, 0., 1.);
    for i in 0..10 {
        let end = clamp(progress - i as f64, 0., 1.);
        if end == 0.0 {
            break;
        }
        curve(&mut p, (end * 16.).ceil() as usize, 1.45, |u| {
            tree_arc(i, i + 1, u * end)
        });
    }
    let i = (progress.floor() as usize).min(9);
    let [x, y, z] = tree_arc(i, i + 1, progress - i as f64);
    p.dot3(x, y, z, 0.021 + 0.004 * (t * 5.).sin(), 2.1);
}

fn hypercube(p: &mut Projector3D, t: f64, math: MathParams) {
    let hp = math.harmonic_p as f64;
    let hq = math.harmonic_q as f64;
    let rotations = [
        0.29 + t * (0.09 + 0.012 * hp),
        0.83 + t * (0.07 + 0.009 * hq),
        1.27 - t * (0.08 + 0.005 * (hp + hq)),
    ]
    .map(f64::sin_cos);
    let vertices: [Point; 64] = std::array::from_fn(|bits| {
        let bit = |k: usize| if bits & (1usize << k) == 0 { -1.0 } else { 1.0 };
        let mut v = [0.; 6];
        for (k, &(s, c)) in rotations.iter().enumerate() {
            v[k] = c * bit(k) - s * bit(k + 3);
            v[k + 3] = s * bit(k) + c * bit(k + 3);
        }
        // De zes kolommen wijzen langs icosaëderassen. De geconjugeerde
        // gulden snede levert een vierde rij loodrecht op de eerste drie.
        let g = PHI_CONST;
        let h = -1.0 / g;
        let k = (2.0 + 2.0 * g * g).sqrt().recip();
        let four = [
            (v[0] - v[1] + g * (v[4] + v[5])) * k,
            (v[2] - v[3] + g * (v[0] + v[1])) * k,
            (v[4] - v[5] + g * (v[2] + v[3])) * k,
            (v[0] - v[1] + h * (v[4] + v[5])) / (2.0 + 2.0 * h * h).sqrt(),
        ];
        let scale = 0.30 / (1.0 - 0.16 * four[3]);
        [four[0] * scale, four[1] * scale, four[2] * scale]
    });
    for (i, &v) in vertices.iter().enumerate() {
        p.dot3(v[0], v[1], v[2], 0.009, 1.12);
        for axis in 0..6 {
            let j = i ^ (1 << axis);
            if j > i {
                line(p, v, vertices[j], 0.50);
            }
        }
    }
}

/// Y-up. Een golvende XZ-hoofdrail draagt de 64 verticale hexagrammen.
pub fn bouw_itjing_3d(
    t: f64,
    periphery_mode: bool,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    if !periphery_mode {
        hypercube(&mut p, t, math);
    }
    let step = TAU / 64.;
    let crown = |a: f64, tube: f64, azimuth: f64| {
        let r = 0.88 + 0.14 * tube.cos();
        let (s, c) = (a + azimuth + t * 0.035).sin_cos();
        [r * c, 0.47 * (2. * a).sin() + 0.14 * tube.sin(), r * s]
    };
    for tube in [-1.4, 1.4] {
        curve(&mut p, 128, 0.32, |u| crown(TAU * u, tube, 0.));
    }
    for pillar in 0..64 {
        let a = pillar as f64 * step;
        // Beide halve cirkels zijn in tegengestelde binaire volgorde gepaard.
        let bits = if pillar < 32 { pillar } else { 95 - pillar };
        let light = if pillar % 32 == (t * 1.4).floor().rem_euclid(32.) as usize {
            1.18
        } else {
            0.68 + 0.12 * (4. * a - t).cos()
        };
        curve(&mut p, 6, 0.26, |u| crown(a, -1.4 + 2.8 * u, 0.));
        for row in 0..6 {
            let tube = -1.4 + 2.8 * row as f64 / 5.;
            let mut rod = |left: f64, right: f64| {
                let corners = [
                    crown(a, tube - 0.052, left * step),
                    crown(a, tube - 0.052, right * step),
                    crown(a, tube + 0.052, right * step),
                    crown(a, tube + 0.052, left * step),
                ];
                p.poly3(&corners, light, true);
            };
            if bits & (1 << row) == 0 {
                rod(-0.39, -0.085);
                rod(0.085, 0.39);
            } else {
                rod(-0.39, 0.39);
            }
        }
    }
}

fn bhupura(p: &mut Projector3D) {
    for side in 0..4 {
        let (s, c) = (side as f64 * PI / 2.).sin_cos();
        let wall = |x: f64, y: f64, z: f64| [c * x - s * y, s * x + c * y, z];
        for r in [0.71, 0.745] {
            for z in [-0.18, -0.13, 0.02] {
                for sign in [-1., 1.] {
                    line(p, wall(sign * 0.09, r, z), wall(sign * r, r, z), 0.50);
                }
            }
            for x in [-r, -0.09, 0.09, r] {
                line(p, wall(x, r, -0.18), wall(x, r, 0.02), 0.58);
            }
        }
        // T-vormige poort op twee stijlen met open doorgang en overstekend dak.
        let roof = [
            (-0.09, 0.71),
            (0.09, 0.71),
            (0.09, 0.79),
            (0.16, 0.79),
            (0.16, 0.88),
            (-0.16, 0.88),
            (-0.16, 0.79),
            (-0.09, 0.79),
        ];
        for z in [-0.025, 0.02] {
            p.poly3(&roof.map(|(x, y)| wall(x, y, z)), 0.80, true);
        }
        for (x, y) in roof {
            line(p, wall(x, y, -0.025), wall(x, y, 0.02), 0.66);
        }
        for x in [-0.12, 0.12] {
            for y in [0.81, 0.86] {
                line(p, wall(x, y, -0.18), wall(x, y, -0.025), 0.70);
            }
        }
    }
}

fn lotus(p: &mut Projector3D, petals: usize, inner: f64, outer: f64, top: f64) {
    let da = TAU / petals as f64;
    for i in 0..petals {
        let a = (i as f64 + 0.5) * da;
        // Drie nerven delen voet en spits. De zijranden krullen om de kelk.
        let leaf = |u: f64, side: f64| {
            let swell = (PI * u).sin();
            polar(
                inner + (outer - inner) * u + 0.035 * swell * (1. - side.abs()),
                a + 0.46 * da * side * swell,
                -0.43 + (top + 0.43) * u * u + 0.07 * swell * (1. - side.abs()),
            )
        };
        for side in [-1., 0., 1.] {
            curve(p, 18, if side == 0. { 0.35 } else { 0.65 }, |u| {
                leaf(u, side)
            });
        }
        for u in [0.36, 0.62, 0.81] {
            for side in [-1., 1.] {
                line(p, leaf(u, 0.), leaf(u + 0.085, side), 0.28);
            }
        }
    }
}

/// Z-up. De lotus en de Bhupura blijven buiten r = 0.56 in de periferie.
pub fn bouw_sriyantra_3d(
    t: f64,
    periphery_mode: bool,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    bhupura(&mut p);
    lotus(&mut p, 16, 0.64, 0.86, 0.56);
    lotus(&mut p, 8, 0.58, 0.73, 0.35);
    for (r, z) in [(0.59, -0.42), (0.65, -0.35), (0.71, -0.18)] {
        p.ring_xy(0., 0., z, r, 0.42, 96, 0.);
    }
    if periphery_mode {
        return;
    }
    for tier in 0..9 {
        let u = tier as f64 / 8.;
        let z = -0.11 + 0.73 * u;
        let r = 0.66 - 0.60 * u;
        let phase = if tier % 2 == 0 { -PI / 2. } else { PI / 2. };
        let triangle = |radius: f64, height: f64| -> [Point; 3] {
            std::array::from_fn(|j| polar(radius, phase + j as f64 * TAU / 3., height))
        };
        let upper = triangle(r, z);
        let lower = triangle(r, z - 0.08);
        p.poly3(&upper, 0.98, true);
        p.poly3(&lower, 0.53, true);
        for j in 0..3 {
            line(&mut p, upper[j], lower[j], 0.70);
            // Verbind iedere hoek met de zijde van de omgekeerde driehoek eronder.
            if tier > 0 {
                line(
                    &mut p,
                    lower[j],
                    polar((r + 0.075) * 0.5, phase + j as f64 * TAU / 3., z - 0.09125),
                    0.53,
                );
            }
        }
    }
    for i in 0..12 {
        let a = i as f64 * TAU / 12.;
        let girdle = polar(0.61, a, -0.18);
        line(&mut p, girdle, [0., 0., -0.42], 0.56);
        line(&mut p, girdle, polar(0.61, a + TAU / 12., -0.18), 0.52);
    }
    globe(&mut p, [0., 0., 0.68], 0.038, 1.10);
    p.dot3(0., 0., 0.68, 0.017 + 0.003 * (2. * t).sin(), 1.80);
}

/// Z-up. De buitenste spitsbogen dragen de vijf terugwijkende muqarnas-etages.
pub fn bouw_girih_3d(
    t: f64,
    periphery_mode: bool,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    let n = if math.sym_override == 0 {
        10
    } else {
        math.sym_override.clamp(3, 32)
    } as usize;
    let da = TAU / n as f64;
    let arch_steps = (120 / n).clamp(5, 16);
    for (r, z) in [(0.84, -0.32), (0.88, -0.27), (0.85, -0.16), (0.78, 0.05)] {
        p.ring_xy(0., 0., z, r, 0.50, 96, 0.);
    }
    for bay in 0..n {
        let a = bay as f64 * da;
        // Gevlochten ruitfries tussen de sokkel en de geboorten van de bogen.
        for tile in 0..3 {
            let mid = a + da * (tile as f64 + 0.5) / 3.;
            for (r, half_height) in [(0.856, 0.055), (0.869, 0.032)] {
                let corners = [
                    polar(r, mid - da / 6., -0.218),
                    polar(r, mid, -0.218 + half_height),
                    polar(r, mid + da / 6., -0.218),
                    polar(r, mid, -0.218 - half_height),
                ];
                p.poly3(&corners, 0.39, true);
            }
        }
        for inset in [0., 0.065] {
            let arch = |u: f64| {
                let d = (2. * u - 1.).abs();
                polar(
                    0.62 + 0.23 * d - inset * 0.45,
                    a + da * u,
                    -0.16 + (0.84 - inset) * (1. - d).sqrt(),
                )
            };
            for half in 0..2 {
                curve(&mut p, arch_steps, 0.76, |u| arch((half as f64 + u) * 0.5));
            }
            line(&mut p, arch(0.), polar(0.85 - inset * 0.45, a, -0.32), 0.70);
            for u in [0.25, 0.5, 0.75] {
                line(&mut p, arch(u), polar(0.78, a + da * u, 0.05), 0.34);
            }
        }
    }
    if periphery_mode {
        return;
    }
    // Grondrand, terugwijkende nissen en de smalle voet van de lantaarn.
    let shell = |u: f64, a: f64| polar(0.075 + 0.73 * (1. - u.powf(1.65)), a, -0.10 + 0.76 * u);
    for tier in 0..5 {
        let lo = tier as f64 / 5.;
        let hi = (tier + 1) as f64 / 5.;
        let shift = if tier % 2 == 0 { 0. } else { da * 0.5 };
        let [r, _, z] = shell(lo, 0.);
        p.ring_xy(0., 0., z, r, 0.36, 80, 0.);
        for bay in 0..n {
            let a = bay as f64 * da + shift;
            let peak = shell(hi, a + da * 0.5);
            let pendant = polar(r - 0.028, a + da * 0.5, z - 0.085);
            for flank in [a, a + da] {
                let foot = shell(lo, flank);
                line(&mut p, foot, pendant, 0.52);
                line(&mut p, pendant, shell(hi, flank), 0.34);
                line(&mut p, foot, peak, 0.70);
            }
            line(
                &mut p,
                pendant,
                polar(r - 0.028, a + da * 0.5, z + 0.05),
                0.76,
            );
            // Tienpuntig stergewelf als gesloten contour op het koepeloppervlak.
            if tier % 2 == 1 {
                continue;
            }
            let star: [Point; 20] = std::array::from_fn(|j| {
                let angle = j as f64 * TAU / 20.;
                let size = if j % 2 == 0 { 1. } else { 0.46 };
                shell(
                    lo + 0.10 + 0.085 * size * angle.sin(),
                    a + da * (0.5 + 0.39 * size * angle.cos()),
                )
            });
            p.poly3(&star, 0.42, true);
        }
    }
    for bay in 0..n {
        for hand in [-1., 1.] {
            curve(&mut p, (240 / n).max(12), 0.49, |u| {
                shell(u, da * (bay as f64 + hand * u * 1.5))
            });
        }
        let a = bay as f64 * da;
        line(&mut p, polar(0.075, a, 0.66), polar(0.057, a, 0.72), 0.78);
    }
    for (r, z) in [(0.075, 0.66), (0.057, 0.72)] {
        p.ring_xy(0., 0., z, r, 0.85 + 0.09 * (t * 1.4).sin(), 48, 0.);
    }
}
