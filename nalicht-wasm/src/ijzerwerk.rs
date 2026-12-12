//! Zes Y-up vakwerken. Alle maten en laspunten hieronder liggen in wereldruimte.
use crate::camera::{
    clamp, smoothstep, CamState, GeomBuf, MathParams, ProjOpts, Projector3D, MAX_SEGS, PHI_CONST,
    PI, TAU,
};

type V = [f64; 3];
type V4 = [f64; 4];
const O: V = [0.0; 3];
const _: () = assert!(MAX_SEGS >= 4200);

fn add(a: V, b: V) -> V {
    std::array::from_fn(|i| a[i] + b[i])
}

fn sub(a: V, b: V) -> V {
    std::array::from_fn(|i| a[i] - b[i])
}

fn scale(a: V, s: f64) -> V {
    a.map(|x| x * s)
}

fn mix(a: V, b: V, t: f64) -> V {
    add(a, scale(sub(b, a), t))
}

fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn norm_sq(v: V) -> f64 {
    dot(v, v)
}

fn rotate_y([x, y, z]: V, angle: f64) -> V {
    let (s, c) = angle.sin_cos();
    [c * x + s * z, y, c * z - s * x]
}

fn rod(p: &mut Projector3D, a: V, b: V, weight: f64) {
    if norm_sq(sub(a, b)) > 1e-18 {
        p.seg3(a[0], a[1], a[2], b[0], b[1], b[2], weight);
    }
}

fn rivet(p: &mut Projector3D, v: V, r: f64) {
    p.dot3(v[0], v[1], v[2], r, 0.80);
}

fn sign(bits: usize, axis: usize) -> f64 {
    if bits & (1 << axis) == 0 {
        -1.0
    } else {
        1.0
    }
}

#[derive(Clone, Copy)]
enum Form {
    Cube,
    Truncated,
    Cuboct,
    Oct,
    Chiral,
    Star,
}
use Form::*;

// Een knoop is (kubushoek, uitgaande as). De drie punten bij iedere hoek
// vormen een driehoek. De twaalf oorspronkelijke kubusribben sluiten die aan.
// Bij rectificatie ontmoeten twee punten elkaar precies op ieder ribmidden.
// Daarna schuift dat midden naar een cyclisch gekozen octaëdertop.
impl Form {
    fn orbit(self, odd: bool) -> V {
        let v = match self {
            Cube => [1.0, 1.0, 1.0],
            Truncated => [1.0 / (1.0 + 2.0_f64.sqrt()), 1.0, 1.0],
            Cuboct => [0.0, 1.0, 1.0],
            Oct => [0.0, 1.0, 0.0],
            // Twee tegengesteld gewonden driehoekskransen op de kubusdiagonalen.
            Chiral if odd => [0.67, 0.38, 1.0],
            Chiral => [0.67, 1.0, 0.38],
            // Zes lange punten boven vier naar binnen gevouwen driehoeken.
            Star if odd => return [0.27, 0.37, 0.22],
            Star => [0.0, 1.0, 0.0],
        };
        scale(v, 1.0 / dot(v, v).sqrt())
    }
}

struct Shape {
    orbit: [V; 2],
}

fn morph(sequence: &[Form], phase: f64) -> Shape {
    let u = phase.rem_euclid(sequence.len() as f64);
    let i = u.floor() as usize % sequence.len();
    let a = sequence[i];
    let b = sequence[(i + 1) % sequence.len()];
    let blend = smoothstep(0.0, 1.0, u.fract());
    Shape {
        orbit: [false, true].map(|odd| mix(a.orbit(odd), b.orbit(odd), blend)),
    }
}

impl Shape {
    fn vertex(&self, index: usize) -> V {
        let corner = index / 3;
        let axis = index % 3;
        let v = self.orbit[(corner.count_ones() % 2) as usize];
        std::array::from_fn(|j| sign(corner, j) * v[(j + 3 - axis) % 3])
    }
}

#[derive(Clone, Copy, Default)]
struct Edge {
    a: usize,
    b: usize,
    length: f64,
}

// Zes vaste aansluitingen. Hun indices veranderen nooit tijdens een morph.
#[derive(Clone, Copy, Default)]
struct Ports([V; 6]);

const SOCKETS: [usize; 6] = [14, 11, 3, 18, 7, 16];

struct Steel {
    shoes: usize, // Aantal geklonken flensplaten, verdeeld naar werkelijke staaflengte.
    flange: f64,  // Afstand tot de doorlopende binnenflens als fractie van de celstraal.
    weight: f64,
    rivet: f64,
}

fn draw_morph_cell(
    p: &mut Projector3D,
    shape: Shape,
    place: impl Fn(V) -> V,
    steel: Steel,
) -> Ports {
    let nodes: [V; 24] = std::array::from_fn(|i| place(shape.vertex(i)));
    let projected = nodes.map(|v| p.project_cached(v));
    let center = place(O);
    let mut weld = [0; 24];
    for (i, &v) in nodes.iter().enumerate() {
        weld[i] = (0..i)
            .find(|&j| norm_sq(sub(v, nodes[j])) < 1e-18)
            .unwrap_or(i);
        if steel.flange > 0.0 && weld[i] == i {
            rod(p, v, mix(v, center, steel.flange), steel.weight * 0.55);
        }
        // De 24 boutkoppen zitten op de uiteinden van de staven. Wanneer
        // ribben samenvallen, verdelen de koppen zich rond de gedeelde las.
        let corner = i / 3;
        let axis = i % 3;
        let axial = nodes[3 * (corner ^ (1 << axis)) + axis];
        let step = if sign(corner, axis) == sign(corner, (axis + 2) % 3) {
            2
        } else {
            1
        };
        let bevel = nodes[3 * corner + (axis + step) % 3];
        let axial_len = norm_sq(sub(axial, v)).sqrt();
        let bevel_len = norm_sq(sub(bevel, v)).sqrt();
        let balance = (axial_len - bevel_len) / (axial_len + bevel_len).max(1e-12);
        let towards = if balance > 0.0 { axial } else { bevel };
        rivet(p, mix(v, towards, 0.065 * balance.abs()), steel.rivet);
    }

    let mut seen = [0u32; 24];
    let mut edges = [Edge::default(); 36];
    let mut count = 0;
    let mut length = 0.0;
    let mut join = |a: usize, b: usize| {
        let (a, b) = (weld[a], weld[b]);
        if a == b || seen[a] & (1 << b) != 0 {
            return;
        }
        seen[a] |= 1 << b;
        seen[b] |= 1 << a;
        let d = sub(nodes[a], nodes[b]);
        let l = dot(d, d).sqrt();
        edges[count] = Edge { a, b, length: l };
        count += 1;
        length += l;
    };
    for c in 0..8 {
        for axis in 0..3 {
            join(3 * c + axis, 3 * c + (axis + 1) % 3);
            if c & (1 << axis) == 0 {
                join(3 * c + axis, 3 * (c ^ (1 << axis)) + axis);
            }
        }
    }

    // Eén doorlopende maatverdeling over de ribben. Bij een laspunt krimpt
    // een passerende plaat tot nul en groeit op de volgende staaf weer aan.
    let pitch = length / steel.shoes.max(1) as f64;
    let mut offset = 0.0;
    let mut station = 0;
    for edge in &edges[..count] {
        let (a, b) = (nodes[edge.a], nodes[edge.b]);
        if norm_sq(sub(a, b)) > 1e-18 {
            p.seg3_proj(&projected[edge.a], &projected[edge.b], steel.weight);
        }
        if steel.flange > 0.0 {
            rod(
                p,
                mix(a, center, steel.flange),
                mix(b, center, steel.flange),
                steel.weight * 0.75,
            );
        }
        let direction = scale(sub(b, a), 1.0 / edge.length);
        let inward = sub(center, a);
        let normal = sub(inward, scale(direction, dot(inward, direction)));
        let depth = dot(normal, normal).sqrt().max(1e-12);
        let end = offset + edge.length;
        while station < steel.shoes {
            let at = (station as f64 + 0.5) * pitch;
            if at >= end {
                break;
            }
            let s = at - offset;
            let half = (0.50 * pitch).min(s).min(edge.length - s);
            let inset = scale(normal, (0.26 * half / depth).min(0.13));
            let foot = add(a, scale(direction, s));
            let left = add(foot, scale(direction, -half));
            let right = add(foot, scale(direction, half));
            let lip_a = mix(left, foot, 0.34);
            let lip_b = mix(right, foot, 0.34);
            let (path, middle_weight) = if steel.flange > 0.0 {
                (
                    [
                        left,
                        mix(lip_a, center, steel.flange),
                        right,
                        mix(lip_b, center, steel.flange),
                    ],
                    0.43,
                )
            } else {
                ([left, add(lip_a, inset), add(lip_b, inset), right], 0.60)
            };
            let mut previous = p.project_cached(path[0]);
            for (pair, factor) in path.windows(2).zip([0.52, middle_weight, 0.52]) {
                let next = p.project_cached(pair[1]);
                if norm_sq(sub(pair[0], pair[1])) > 1e-18 {
                    p.seg3_proj(&previous, &next, steel.weight * factor);
                }
                previous = next;
            }
            station += 1;
        }
        offset = end;
    }
    Ports(SOCKETS.map(|i| nodes[i]))
}

struct Rhythm {
    phase: f64,
    phi: f64,
    hp: f64,
    hq: f64,
    order: f64,
    detail: usize,
    golden: f64,
    dim: f64,
}

impl Rhythm {
    fn new(t: f64, m: MathParams) -> Self {
        Self {
            phase: t * 0.42 * clamp(m.prime_clock, 0.2, 2.4),
            phi: clamp(m.phi, 1.05, 2.75) / PHI_CONST,
            hp: m.harmonic_p.clamp(1, 13) as f64,
            hq: m.harmonic_q.clamp(1, 17) as f64,
            order: if m.sym_override == 0 {
                1.0
            } else {
                m.sym_override.clamp(3, 32) as f64 / 6.0
            },
            detail: m.recursion.clamp(1, 5) as usize,
            golden: clamp(m.golden_angle, 110.0, 160.0).to_radians(),
            dim: clamp(m.dim_alpha, 0.35, 2.4),
        }
    }

    fn gradient(&self, [x, y, z]: V) -> f64 {
        let k = 0.6 + 0.2 * (self.hp / 3.0 + self.hq / 5.0);
        (0.24 * x + 0.18 * y + 0.28 * z) * k * self.order.sqrt()
            + 0.35 * norm_sq([x, y, z]).sqrt() * self.dim.sqrt()
            + 0.08 * (self.golden + x * self.hp * 0.3 - z * self.hq * 0.2).sin()
    }
}

const PRECISION: [Form; 5] = [Cube, Truncated, Cuboct, Oct, Chiral];
const DUAL: [Form; 4] = [Cube, Star, Oct, Chiral];
const HYPER: [Form; 4] = [Cube, Cuboct, Oct, Star];

fn precision(p: &mut Projector3D, r: &Rhythm) {
    let shell = draw_morph_cell(
        p,
        morph(&PRECISION, r.phase),
        |v| scale(v, 0.78),
        Steel {
            shoes: 235 + 16 * r.detail,
            flange: 0.045,
            weight: 1.0,
            rivet: 0.011,
        },
    );
    let inner_phase = -r.phase + 0.38 + 0.18 * (r.phase * r.hp / r.hq).sin();
    let liner = draw_morph_cell(
        p,
        morph(&PRECISION, inner_phase),
        |v| {
            scale(
                rotate_y(v, 0.18 * (r.phase * r.order).sin()),
                0.78 * (0.49 + 0.12 * r.phi),
            )
        },
        Steel {
            shoes: 160 + 11 * r.detail,
            flange: 0.04,
            weight: 0.70,
            rivet: 0.008,
        },
    );
    let spin = r.phase * (0.7 + 0.1 * r.dim) + r.golden;
    let core = draw_morph_cell(
        p,
        morph(&HYPER, r.phase * r.order + 0.5),
        |v| scale(rotate_y(v, spin), 0.21),
        Steel {
            shoes: 125 + 6 * r.detail,
            flange: 0.0,
            weight: 0.54,
            rivet: 0.006,
        },
    );
    for i in 0..6 {
        rod(p, shell.0[i], liner.0[i], 0.49);
        rod(p, shell.0[i], liner.0[(i + 2) % 6], 0.25);
        rod(p, liner.0[i], core.0[i], 0.37);
    }
}

fn grid_index(n: usize, [x, y, z]: [usize; 3]) -> usize {
    x + n * (y + n * z)
}

// 8 kerncellen, 6 poorten (één per buitenvlak), 24 randbruggen en 8 torens.
fn city_class(q: [usize; 3]) -> Option<usize> {
    let rim = q.map(|i| i == 0 || i == 3);
    let shell = rim.iter().filter(|&&b| b).count();
    if shell == 1 {
        let axis = rim.iter().position(|&b| b)?;
        let lane = if q[axis] == 0 { 1 } else { 2 };
        if q[(axis + 1) % 3] != lane || q[(axis + 2) % 3] != lane {
            return None;
        }
    }
    Some(shell)
}

fn grid(p: &mut Projector3D, r: &Rhythm, id: u32) {
    let city = id == 4;
    let n = if city { 4 } else { 3 };
    let mut ports = [None; 64];
    for z in 0..n {
        for y in 0..n {
            for x in 0..n {
                let q = [x, y, z];
                let class = if city {
                    let Some(k) = city_class(q) else { continue };
                    k
                } else {
                    0
                };
                let v = q.map(|i| i as f64 - (n - 1) as f64 * 0.5);
                let g = r.gradient(v);
                let shape = match id {
                    2 => {
                        let spiral = (v[2].atan2(v[0]) + 0.4 * v[1] * r.hq).sin();
                        let parity = ((x + y + z + 1) % 2) as f64;
                        morph(
                            &DUAL,
                            r.phase
                                + 2.0 * parity
                                + (PI * r.phase).sin() * 0.30 * (0.72 * g + 0.50 * spiral).tanh(),
                        )
                    }
                    4 => {
                        let families = [
                            [Star, Cuboct],
                            [Truncated, Oct],
                            [Chiral, Cube],
                            [Oct, Truncated],
                        ];
                        morph(&families[class], r.phase + 0.17 * g + 0.13 * class as f64)
                    }
                    _ => morph(&[Cube, Truncated, Cuboct, Oct, Chiral, Star], r.phase + g),
                };
                let stagger = (x + z) % 2;
                let center = if id == 2 {
                    // Honingraat met drie even lange bruggen onder 120 graden per binnenknoop.
                    let side = 0.45;
                    [
                        side * 3.0_f64.sqrt() * 0.5 * v[0],
                        0.53 * v[1],
                        side * (1.5 * v[2] + 0.5 * (stagger as f64 - 0.5)),
                    ]
                } else {
                    scale(v, if city { 0.42 } else { 0.51 })
                };
                let radius = (if city { 0.187 } else { 0.246 }) * (0.90 + 0.10 * r.phi);
                let steel = Steel {
                    flange: 0.0,
                    shoes: if city {
                        11 + r.detail
                    } else {
                        19 + 2 * r.detail
                    },
                    weight: if city && class == 0 { 0.67 } else { 0.86 },
                    rivet: if city { 0.006 } else { 0.007 },
                };
                let cell = draw_morph_cell(
                    p,
                    shape,
                    |v| {
                        let point = add(center, scale(v, radius));
                        if id == 2 {
                            rotate_y(point, PI * 0.25)
                        } else {
                            point
                        }
                    },
                    steel,
                );
                for axis in 0..3 {
                    if q[axis] == 0 || (id == 2 && axis == 2 && stagger == 1) {
                        continue;
                    }
                    let mut prev = q;
                    prev[axis] -= 1;
                    if let Some(Ports(a)) = ports[grid_index(n, prev)] {
                        rod(p, a[2 * axis + 1], cell.0[2 * axis], 0.72);
                        if r.detail >= 3 {
                            rod(p, a[(2 * axis + 3) % 6], cell.0[(2 * axis + 2) % 6], 0.35);
                        }
                    }
                }
                ports[grid_index(n, q)] = Some(cell);
            }
        }
    }
}

// Een vaste, orthonormale kanteling brengt de ringas naar de ruimtediagonaal.
// Zo houdt de ronde torusbuis zijn doorsnede én hebben X, Y en Z vergelijkbare span.
fn tilt([x, y, z]: V) -> V {
    let a = std::f64::consts::FRAC_1_SQRT_2;
    let b = 1.0 / 3.0_f64.sqrt();
    [
        a * x + b * y - a * b * z,
        b * y + 2.0 * a * b * z,
        -a * x + b * y - a * b * z,
    ]
}

fn vault(p: &mut Projector3D, r: &Rhythm, override_n: u32) {
    let n = if override_n == 0 {
        12
    } else {
        override_n.clamp(3, 32) as usize
    };
    let tube = 0.28 * (0.90 + 0.10 * r.phi);
    let segments_per_cell = (2950 + 95 * r.detail) / (3 * n);
    let shoes = (segments_per_cell.saturating_sub(36) / 3).max(usize::from(r.detail >= 4));
    let mut ports = [[Ports::default(); 3]; 32];
    for (i, section) in ports[..n].iter_mut().enumerate() {
        let u = TAU * i as f64 / n as f64;
        let (su, cu) = u.sin_cos();
        for (j, port) in section.iter_mut().enumerate() {
            let v = TAU * j as f64 / 3.0 + 0.22;
            let (sv, cv) = v.sin_cos();
            let radial = 0.62 + tube * cv;
            let center = [radial * cu, tube * sv, radial * su];
            let wave = r.hp * u + r.hq * v;
            let phase =
                r.phase + 0.71 * r.dim.sqrt() * wave.sin() + 0.42 * (u - v + r.golden).cos();
            let sequence = [Cube, Cuboct, Chiral, Star];
            let half_u = (radial * (PI / n as f64).sin() * 0.83).min(0.27);
            *port = draw_morph_cell(
                p,
                morph(&sequence, phase),
                |[x, y, z]| {
                    let radial_shift = -y * 0.22 * sv + z * 0.15 * cv;
                    tilt(add(
                        center,
                        [
                            radial_shift * cu - x * half_u * su,
                            y * 0.22 * cv + z * 0.15 * sv,
                            radial_shift * su + x * half_u * cu,
                        ],
                    ))
                },
                Steel {
                    shoes,
                    flange: 0.0,
                    weight: 0.88,
                    rivet: 0.007,
                },
            );
        }
    }
    for i in 0..n {
        for j in 0..3 {
            let a = ports[i][j].0;
            let b = ports[(i + 1) % n][j].0;
            let c = ports[i][(j + 1) % 3].0;
            rod(p, a[1], b[0], 0.91);
            rod(p, a[3], c[2], 0.74);
            rod(p, a[5], b[5], 0.45);
            if r.detail >= 3 {
                rod(p, a[1], ports[(i + 1) % n][(j + 1) % 3].0[2], 0.36);
            }
        }
    }
}

struct Project4 {
    xw: (f64, f64),
    yz: (f64, f64),
    perspective: f64,
}

impl Project4 {
    fn point(&self, [x, y, z, w]: V4) -> V {
        let (s, c) = self.xw;
        let (sy, cy) = self.yz;
        let k = 0.78 / (1.0 - self.perspective * (s * x + c * w));
        scale([c * x - s * w, cy * y - sy * z, sy * y + cy * z], k)
    }
}

fn hyper(p: &mut Projector3D, r: &Rhythm) {
    const A: f64 = 0.52;
    const PRIMES: [f64; 8] = [2., 3., 5., 7., 11., 13., 17., 19.];
    let projection = Project4 {
        xw: (0.32 + r.phase * 0.39).sin_cos(),
        yz: (0.18 + r.phase * 0.29).sin_cos(),
        perspective: 0.28 + 0.09 * r.dim,
    };
    let corners: [V4; 16] = std::array::from_fn(|i| std::array::from_fn(|k| A * sign(i, k)));
    let vertices = corners.map(|v| projection.point(v));
    // De 24-cel bestaat uit de 16 Q4-hoeken en de 8 punten op de vier assen.
    // 32 Q4-ribben + 8*8 incidenties = alle 96 ribben, elk precies eenmaal.
    for (i, &v) in vertices.iter().enumerate() {
        for k in 0..4 {
            if i & (1 << k) == 0 {
                rod(p, v, vertices[i ^ (1 << k)], 0.83);
            }
        }
        let prime = PRIMES[i % 8];
        let phase = r.phase
            + (r.golden * prime).sin() * 0.4 * r.order.sqrt()
            + 0.26 * (r.phase * 0.06 * prime + r.hp * 0.2).sin();
        let size = 0.16 + 0.026 * r.phi;
        let cell = draw_morph_cell(
            p,
            morph(&HYPER, phase),
            |[x, y, z]| {
                // Drie orthonormale Hadamard-richtingen in het 4D-raakvlak
                // loodrecht op deze hoekstraal. Ook de subcel roteert in XW en YZ.
                let tangent = [x + y + z, x - y - z, -x + y - z, -x - y + z];
                projection.point(std::array::from_fn(|k| {
                    corners[i][k] + 0.5 * size * sign(i, k) * tangent[k]
                }))
            },
            Steel {
                shoes: 17 + 2 * r.detail,
                flange: 0.0,
                weight: 0.67,
                rivet: 0.006,
            },
        );
        rod(p, cell.0[0], v, 0.46);
        rod(p, v, cell.0[1], 0.46);
        rivet(p, v, 0.009);
    }
    for (f, &prime) in PRIMES.iter().enumerate() {
        let axis = f / 2;
        let side = sign(f, 0);
        let mut facet = [0.0; 4];
        facet[axis] = side * A;
        let hub = projection.point(facet);
        let apex = projection.point(facet.map(|x| 2.0 * x));
        let phase =
            r.phase + 0.14 * prime + 0.31 * (r.phase * prime * 0.05 + r.hq * r.golden).sin();
        // Elke kooi gebruikt de drie vrije coördinaten van haar eigen kubusfacet.
        let cell = draw_morph_cell(
            p,
            morph(&HYPER, phase),
            |q| {
                let mut v = facet;
                for k in 0..3 {
                    v[(axis + 1 + k) % 4] = q[k] * A * (0.58 + 0.08 * r.phi);
                }
                projection.point(v)
            },
            Steel {
                shoes: 30 + 2 * r.detail,
                flange: 0.0,
                weight: 0.90,
                rivet: 0.008,
            },
        );
        for (i, &v) in vertices.iter().enumerate() {
            if sign(i, axis) == side {
                rod(p, apex, v, 0.39);
            }
        }
        rod(p, apex, hub, 0.67);
        rod(p, hub, cell.0[0], 0.53);
        rod(p, hub, cell.0[1], 0.53);
        rivet(p, apex, 0.011);
    }
}

/// Zes 3D-ijzerwerken in oplopende complexiteit.
/// 0 precisiecel, 1 golfraster, 2 duaal honingraatraster, 3 torusgewelf,
/// 4 polymorf stadsraster, 5 hyperkristal van tesseract en 24-cel.
pub fn bouw_ijzerwerk(
    id: u32,
    t: f64,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(
        buf,
        CamState {
            turntable_z: false,
            ..cam
        },
        math,
        opts,
    );
    let rhythm = Rhythm::new(t, math);
    match id {
        0 => precision(&mut p, &rhythm),
        1 | 2 | 4 => grid(&mut p, &rhythm, id),
        3 => vault(&mut p, &rhythm, math.sym_override),
        5 => hyper(&mut p, &rhythm),
        _ => {}
    }
}
