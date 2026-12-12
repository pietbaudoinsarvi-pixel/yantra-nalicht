// Lichtsmidse Geometrische Transformaties, 2D-naar-3D Lifter & Vrije Grootheden-Kruisbestuiving in pure Rust.

use crate::camera::{
    clamp, CamState, GeomBuf, MathParams, ProjOpts, Projector3D, MAX_CIRS, MAX_SEGS, PI, TAU,
};

/// Bestaande aanroepers krijgen een dubbel kristal, of een open kroon bij een kernmasker.
pub fn lift_2d_buffer(
    src: &GeomBuf,
    dst: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
    dome_lift: f64,
    radial_inner_mask: f64,
) {
    let mode = if radial_inner_mask > 0.0 { 3 } else { 0 };
    lift_2d_volumetric(
        src,
        dst,
        cam,
        math,
        opts,
        mode,
        dome_lift.abs().max(0.52),
        radial_inner_mask,
    );
}

type Point2 = [f64; 2];
type Point3 = [f64; 3];

struct Shell {
    mode: u32,
    amp: f64,
    symmetry: f64,
    mask: f64,
}

fn torus_point(major_angle: f64, minor_angle: f64) -> Point3 {
    let (sv, cv) = minor_angle.sin_cos();
    let (su, cu) = major_angle.sin_cos();
    let radius = 0.56 + 0.28 * cv;
    [radius * cu, radius * su, 0.28 * sv]
}

impl Shell {
    fn pair(&self, [x, y]: Point2) -> [Point3; 2] {
        let r2 = x * x + y * y;
        let upper = match self.mode {
            1 => {
                let rr = 1.15 * 1.15 * r2;
                let k = 0.85 / (1.0 + rr);
                [2.30 * x * k, 2.30 * y * k, (1.0 - rr) * k]
            }
            2 => torus_point(PI * x, PI * (0.5 + y)),
            3 => {
                let u = clamp(
                    (r2.sqrt() - self.mask) / (1.08 - self.mask).max(0.1),
                    0.0,
                    1.0,
                );
                let shoulder = (4.0 * u * (1.0 - u)).sqrt();
                let scallop = 0.92 + 0.08 * (self.symmetry * y.atan2(x)).cos();
                [x, y, self.amp * (0.55 + 0.45 * shoulder) * scallop]
            }
            4 => {
                let vault = (1.0 - r2.sqrt()).max(0.04).sqrt();
                [x, y, self.amp * vault]
            }
            _ => {
                let facets = 1.0 + 0.18 * (self.symmetry * y.atan2(x)).cos();
                [
                    x,
                    y,
                    self.amp * (1.0 - 0.72 * r2).max(0.08).powf(0.65) * facets,
                ]
            }
        };
        let lower = if self.mode == 1 {
            upper.map(|v| -v)
        } else {
            [upper[0], upper[1], -upper[2]]
        };
        [upper, lower]
    }

    fn rib_cost(&self) -> usize {
        match self.mode {
            1 => 0,
            2 => 8,
            3 => 2,
            _ => 1,
        }
    }

    fn rib(&self, p: &mut Projector3D, a: Point2, ends: [Point3; 2], next: [Point3; 2], w: f64) {
        match self.mode {
            1 => {}
            2 => {
                // Volg de torusbuis tot de gespiegelde breedtecirkel.
                let angle = PI * (0.5 + a[1]);
                let equator = (angle / PI).round() * PI;
                let arc = (1..=8).map(|j| {
                    let v = angle + (equator - angle) * j as f64 / 4.0;
                    torus_point(PI * a[0], v)
                });
                p.polyline(std::iter::once(ends[0]).chain(arc), w, false);
            }
            3 => {
                shell_line(p, ends[0], ends[1], w);
                shell_line(p, ends[0], next[1], w * 0.80);
            }
            _ => shell_line(p, ends[0], ends[1], w),
        }
    }

    // Knip een koorde exact op de open cilindrische kern, ook bij twee snijpunten.
    fn intervals(&self, a: Point2, b: Point2) -> [(f64, f64); 2] {
        let uncut = [(0.0, 1.0), (1.0, 1.0)];
        if self.mask <= 0.0 {
            return uncut;
        }
        let dx = b[0] - a[0];
        let dy = b[1] - a[1];
        let len2 = dx * dx + dy * dy;
        let c = a[0] * a[0] + a[1] * a[1] - self.mask * self.mask;
        if len2 < 1e-18 {
            return if c < 0.0 { [(0.0, 0.0); 2] } else { uncut };
        }
        let dot = a[0] * dx + a[1] * dy;
        let disc = dot * dot - len2 * c;
        if disc <= 0.0 {
            return uncut;
        }
        let h = disc.sqrt();
        [
            (0.0, clamp((-dot - h) / len2, 0.0, 1.0)),
            (clamp((-dot + h) / len2, 0.0, 1.0), 1.0),
        ]
    }

    fn stroke(&self, p: &mut Projector3D, a: Point2, b: Point2, w: f64, steps: usize, rib: bool) {
        for (lo, hi) in self.intervals(a, b) {
            if hi <= lo {
                continue;
            }
            let at = |u: f64| [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
            let mut last = self.pair(at(lo));
            let mut projected = last.map(|pt| p.project_cached(pt));
            for j in 1..=steps {
                let next = self.pair(at(lo + (hi - lo) * j as f64 / steps as f64));
                let end = next.map(|pt| p.project_cached(pt));
                p.seg3_proj(&projected[0], &end[0], w);
                p.seg3_proj(&projected[1], &end[1], w * 0.74);
                projected = end;
                if rib && j == 1 {
                    self.rib(p, at(lo), last, next, w * 0.52);
                }
                last = next;
            }
        }
    }

    fn ring(&self, p: &mut Projector3D, center: Point2, radius: f64, w: f64, steps: usize) {
        // Een gecentreerde stereografische parallel blijft een exacte XY-cirkel.
        if self.mode == 1 && center == [0.0; 2] && radius >= self.mask {
            let pair = self.pair([radius, 0.0]);
            for (side, q) in pair.iter().enumerate() {
                p.ring_xy(
                    0.0,
                    0.0,
                    q[2],
                    q[0].abs(),
                    if side == 0 { w } else { w * 0.74 },
                    steps,
                    0.0,
                );
            }
            return;
        }
        // Overige broncirkels volgen met ieder omtrekpunt hun lokale 3D-schil.
        let mut last = [center[0] + radius, center[1]];
        for j in 1..=steps {
            let (s, c) = (TAU * j as f64 / steps as f64).sin_cos();
            let next = [center[0] + c * radius, center[1] + s * radius];
            self.stroke(p, last, next, w, 1, (j - 1) % 8 == 0);
            last = next;
        }
    }
}

fn shell_line(p: &mut Projector3D, a: Point3, b: Point3, w: f64) {
    p.seg3(a[0], a[1], a[2], b[0], b[1], b[2], w);
}

// Verdeel een krap append-budget over de hele bron. Beide zijden van een vorm
// worden samen geselecteerd, ook wanneer het bronbestand al 12.000 lijnen telt.
struct LiftBudget {
    available: usize,
    demand: usize,
    credit: u64,
}

impl LiftBudget {
    fn admits(&mut self, cost: usize) -> bool {
        if self.available >= self.demand {
            return true;
        }
        self.credit += cost as u64 * self.available as u64;
        let price = cost as u64 * self.demand as u64;
        if self.credit < price {
            return false;
        }
        self.credit -= price;
        true
    }
}

/// Z-up sculptor. Modi 0..4 zijn kristal, Riemann-sfeer, torus, kroon en gewelf.
/// Een nulamplitude kiest het vormspecifieke reliëf (0.65 voor het gewelf, anders 0.52).
pub fn lift_2d_volumetric(
    src: &GeomBuf,
    dst: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
    mode: u32,
    relief_amp: f64,
    radial_inner_mask: f64,
) {
    let shell = Shell {
        mode,
        amp: if relief_amp.abs() > 0.0001 {
            relief_amp.abs()
        } else if mode == 4 {
            0.65
        } else {
            0.52
        },
        symmetry: if math.sym_override == 0 {
            8
        } else {
            math.sym_override.clamp(3, 32)
        } as f64,
        mask: if mode == 3 && radial_inner_mask <= 0.0 {
            0.50
        } else {
            radial_inner_mask.max(0.0)
        },
    };
    let line_room = MAX_SEGS - if opts.append { dst.seg_count } else { 0 };
    let dot_room = MAX_CIRS - if opts.append { dst.cir_count } else { 0 };
    let segments = &src.seg[..src.seg_count * 5];
    let circles = &src.cir[..src.cir_count * 4];
    let rib_cost = shell.rib_cost();
    let segment_info = |i: usize, s: &[f32]| {
        let a = [s[0] as f64, s[1] as f64];
        let b = [s[2] as f64, s[3] as f64];
        let steps = (((a[0] - b[0]).hypot(a[1] - b[1]) * 6.).ceil() as usize).clamp(1, 16);
        let rib = i % 8 == 0;
        let pieces = shell
            .intervals(a, b)
            .iter()
            .filter(|&&(lo, hi)| hi > lo)
            .count();
        (
            a,
            b,
            steps,
            rib,
            pieces * (2 * steps + usize::from(rib) * rib_cost),
        )
    };
    let ring_info = |r: f64, dist: f64| {
        let steps = ((r * 72.).ceil() as usize).clamp(24, 96);
        // Bij een rakende maskergrens kan zelfs elke koorde in twee stukken vallen.
        let sagitta = r * (1.0 - (PI / steps as f64).cos());
        let can_split = shell.mask > 0.0 && (dist - r).abs() <= shell.mask + sagitta;
        let cost = 2 * steps + steps.div_ceil(8) * rib_cost;
        (steps, if can_split { 2 * cost } else { cost })
    };
    let mut demand: usize = segments
        .chunks_exact(5)
        .enumerate()
        .map(|(i, s)| segment_info(i, s).4)
        .sum();
    let mut dot_count = 0;
    for c in circles.chunks_exact(4) {
        let r = c[2] as f64;
        let dist = (c[0] as f64).hypot(c[1] as f64);
        if r > 0.045 && dist + r >= shell.mask {
            demand += ring_info(r, dist).1;
        } else if r > 0.0 && r <= 0.045 && dist >= shell.mask {
            dot_count += 1;
        }
    }
    let mut p = Projector3D::new(dst, cam, math, opts);
    // De antipode van een equator ligt zelf op de equator. Twee meridianen
    // houden ook zo'n bron herkenbaar als een gesloten astrolabium.
    let meridians = mode == 1 && shell.mask == 0.0 && demand + dot_count > 0 && line_room >= 160;
    if meridians {
        p.ring_basis(0., 0., 0., 0.85, 0., 0., 0., 0., 0.85, 0.24, 64, 0.);
        p.ring_basis(0., 0., 0., 0., 0.85, 0., 0., 0., 0.85, 0.24, 64, 0.);
    }
    let mut lines = LiftBudget {
        available: line_room - usize::from(meridians) * 128,
        demand,
        credit: 0,
    };
    let mut dots = LiftBudget {
        available: dot_room / 2,
        demand: dot_count,
        credit: 0,
    };
    for (i, s) in segments.chunks_exact(5).enumerate() {
        let (a, b, steps, rib, cost) = segment_info(i, s);
        if cost > 0 && lines.admits(cost) {
            shell.stroke(&mut p, a, b, s[4] as f64, steps, rib);
        }
    }
    for c in circles.chunks_exact(4) {
        let [x, y, r, w] = [c[0], c[1], c[2], c[3]].map(f64::from);
        let dist = x.hypot(y);
        if r > 0.045 {
            if dist + r < shell.mask {
                continue;
            }
            let (steps, cost) = ring_info(r, dist);
            if lines.admits(cost) {
                shell.ring(&mut p, [x, y], r, w, steps);
            }
        } else if r > 0.0 && dist >= shell.mask && dots.admits(1) {
            let [a, b] = shell.pair([x, y]);
            p.dot3(a[0], a[1], a[2], r, w);
            p.dot3(b[0], b[1], b[2], r, w * 0.74);
        }
    }
}

/// Voeg zelfgelijkvormige fractale echo's (op basis van gulden snede / echo_schaal) toe aan een buffer.
pub fn pas_fractale_echos_toe(buf: &mut GeomBuf, count: u32, scale_step: f64, twist_rad: f64, fade: f64) {
    let n_echo = count.min(6) as usize;
    if n_echo == 0 || (buf.seg_count == 0 && buf.cir_count == 0) {
        return;
    }
    let orig_seg = buf.seg_count;
    let orig_cir = buf.cir_count;
    let avail_seg = MAX_SEGS.saturating_sub(orig_seg);
    let avail_cir = MAX_CIRS.saturating_sub(orig_cir);
    let budget_seg = avail_seg / n_echo;
    let budget_cir = avail_cir / n_echo;
    if budget_seg < 16 && budget_cir < 8 {
        return;
    }

    let stride_seg = ((orig_seg + budget_seg.max(1) - 1) / budget_seg.max(1)).max(1);
    let stride_cir = ((orig_cir + budget_cir.max(1) - 1) / budget_cir.max(1)).max(1);

    let mut sc = orig_seg;
    let mut cc = orig_cir;

    for e in 1..=n_echo {
        let s = scale_step.powi(e as i32) as f32;
        let w_mul = fade.powi(e as i32) as f32;
        let ang = e as f64 * twist_rad;
        let ca = ang.cos() as f32;
        let sa = ang.sin() as f32;
        let z_shift = (e as f32 * 0.06).min(0.35);

        let mut i = 0;
        while i < orig_seg && sc < MAX_SEGS {
            let src = i * 5;
            let dst = sc * 5;
            let x1 = buf.seg[src];
            let y1 = buf.seg[src + 1];
            let x2 = buf.seg[src + 2];
            let y2 = buf.seg[src + 3];
            buf.seg[dst] = (x1 * ca - y1 * sa) * s;
            buf.seg[dst + 1] = (x1 * sa + y1 * ca) * s;
            buf.seg[dst + 2] = (x2 * ca - y2 * sa) * s;
            buf.seg[dst + 3] = (x2 * sa + y2 * ca) * s;
            buf.seg[dst + 4] = buf.seg[src + 4] * w_mul;
            let ds = i * 2;
            let dd = sc * 2;
            buf.seg_depth[dd] = (buf.seg_depth[ds] + z_shift).min(1.0);
            buf.seg_depth[dd + 1] = (buf.seg_depth[ds + 1] + z_shift).min(1.0);
            sc += 1;
            i += stride_seg;
        }

        let mut j = 0;
        while j < orig_cir && cc < MAX_CIRS {
            let src = j * 4;
            let dst = cc * 4;
            let cx = buf.cir[src];
            let cy = buf.cir[src + 1];
            buf.cir[dst] = (cx * ca - cy * sa) * s;
            buf.cir[dst + 1] = (cx * sa + cy * ca) * s;
            buf.cir[dst + 2] = (buf.cir[src + 2] * s).max(0.002);
            buf.cir[dst + 3] = buf.cir[src + 3] * w_mul;
            buf.cir_depth[cc] = (buf.cir_depth[j] + z_shift).min(1.0);
            cc += 1;
            j += stride_cir;
        }
    }

    buf.seg_count = sc;
    buf.cir_count = cc;
}

/// 3D Geodetische Morph tussen twee buffers (A <-> B) met diepte-interpolatie.
pub fn morph_buffers_3d(buf_a: &GeomBuf, buf_b: &GeomBuf, u: f64, out: &mut GeomBuf, swirl_amp: f64) {
    out.clear();
    out.has_depth = true;
    let u = clamp(u, 0.0, 1.0);
    let s = (u * u * (3.0 - 2.0 * u)) as f32;
    let inv = 1.0 - s;
    let swirl = ((s as f64 * PI).sin() * swirl_amp) as f32;
    let c_sw = swirl.cos();
    let s_sw = swirl.sin();

    let n_seg = buf_a.seg_count.max(buf_b.seg_count).min(MAX_SEGS);
    for i in 0..n_seg {
        let (ax1, ay1, ax2, ay2, aw, az1, az2) = if buf_a.seg_count > 0 {
            let idx = i % buf_a.seg_count;
            let o = idx * 5;
            (buf_a.seg[o], buf_a.seg[o + 1], buf_a.seg[o + 2], buf_a.seg[o + 3], buf_a.seg[o + 4], buf_a.seg_depth[idx * 2], buf_a.seg_depth[idx * 2 + 1])
        } else {
            (0.0, 0.0, 0.0, 0.0, 0.0, 0.45, 0.45)
        };
        let (bx1, by1, bx2, by2, bw, bz1, bz2) = if buf_b.seg_count > 0 {
            let idx = i % buf_b.seg_count;
            let o = idx * 5;
            (buf_b.seg[o], buf_b.seg[o + 1], buf_b.seg[o + 2], buf_b.seg[o + 3], buf_b.seg[o + 4], buf_b.seg_depth[idx * 2], buf_b.seg_depth[idx * 2 + 1])
        } else {
            (0.0, 0.0, 0.0, 0.0, 0.0, 0.45, 0.45)
        };
        let x1 = ax1 * inv + bx1 * s;
        let y1 = ay1 * inv + by1 * s;
        let x2 = ax2 * inv + bx2 * s;
        let y2 = ay2 * inv + by2 * s;
        let o = i * 5;
        out.seg[o] = x1 * c_sw - y1 * s_sw;
        out.seg[o + 1] = x1 * s_sw + y1 * c_sw;
        out.seg[o + 2] = x2 * c_sw - y2 * s_sw;
        out.seg[o + 3] = x2 * s_sw + y2 * c_sw;
        out.seg[o + 4] = aw * inv + bw * s;
        out.seg_depth[i * 2] = az1 * inv + bz1 * s;
        out.seg_depth[i * 2 + 1] = az2 * inv + bz2 * s;
    }
    out.seg_count = n_seg;

    let n_cir = buf_a.cir_count.max(buf_b.cir_count).min(MAX_CIRS);
    for i in 0..n_cir {
        let (ax, ay, ar, aw, az) = if buf_a.cir_count > 0 {
            let idx = i % buf_a.cir_count;
            let o = idx * 4;
            (buf_a.cir[o], buf_a.cir[o + 1], buf_a.cir[o + 2], buf_a.cir[o + 3], buf_a.cir_depth[idx])
        } else {
            (0.0, 0.0, 0.002, 0.0, 0.45)
        };
        let (bx, by, br, bw, bz) = if buf_b.cir_count > 0 {
            let idx = i % buf_b.cir_count;
            let o = idx * 4;
            (buf_b.cir[o], buf_b.cir[o + 1], buf_b.cir[o + 2], buf_b.cir[o + 3], buf_b.cir_depth[idx])
        } else {
            (0.0, 0.0, 0.002, 0.0, 0.45)
        };
        let cx = ax * inv + bx * s;
        let cy = ay * inv + by * s;
        let o = i * 4;
        out.cir[o] = cx * c_sw - cy * s_sw;
        out.cir[o + 1] = cx * s_sw + cy * c_sw;
        out.cir[o + 2] = (ar * inv + br * s).max(0.002);
        out.cir[o + 3] = aw * inv + bw * s;
        out.cir_depth[i] = az * inv + bz * s;
    }
    out.cir_count = n_cir;
}

/// Harmonie-Modulatie: gebruikt het radiale spectrum van buf_b om buf_a live te boetseren!
pub fn moduleer_harmonie(
    buf_a: &GeomBuf,
    buf_b: &GeomBuf,
    mix_amt: f64,
    t: f64,
    out: &mut GeomBuf,
    harmonic_p: u32,
    harmonic_q: u32,
) {
    let m = clamp(mix_amt, 0.0, 1.0);
    if m < 1e-4 || buf_b.seg_count == 0 {
        out.copy_from(buf_a);
        return;
    }

    let mut bins = [0.0_f64; 32];
    let step_b = (buf_b.seg_count / 160).max(1);
    let mut i = 0;
    while i < buf_b.seg_count {
        let o = i * 5;
        let mx = 0.5 * (buf_b.seg[o] + buf_b.seg[o + 2]) as f64;
        let my = 0.5 * (buf_b.seg[o + 1] + buf_b.seg[o + 3]) as f64;
        let ang = my.atan2(mx);
        let bin = ((((ang + PI) / TAU) * 32.0).floor() as isize).rem_euclid(32) as usize;
        bins[bin] += mx.hypot(my) * (0.4 + (buf_b.seg[o + 4] as f64).min(1.5));
        i += step_b;
    }
    let max_b = bins.iter().copied().fold(1e-4_f64, f64::max);
    for b in &mut bins {
        *b /= max_b;
    }

    let hp = harmonic_p.max(1) as f64;
    let hq = harmonic_q.max(1) as f64;
    let sample_mod = |x: f64, y: f64| -> (f64, f64, f64) {
        let r = x.hypot(y);
        let a = y.atan2(x);
        let f_bin = (((a + PI) / TAU) * 32.0).rem_euclid(32.0);
        let i0 = (f_bin.floor() as usize) % 32;
        let i1 = (i0 + 1) % 32;
        let fr = f_bin - f_bin.floor();
        let env = bins[i0] * (1.0 - fr) + bins[i1] * fr;
        let wave = 1.0 + m * 0.28 * (env - 0.5) + m * 0.14 * (hp * a + hq * r * 2.5 - t * 1.1).sin();
        let d_ang = m * 0.24 * (env - 0.45) * (hq * r - t * 0.7).cos();
        let (s, c) = d_ang.sin_cos();
        ((x * c - y * s) * wave, (x * s + y * c) * wave, 0.75 + 0.55 * env)
    };

    out.clear();
    out.has_depth = true;
    for i in 0..buf_a.seg_count {
        let o = i * 5;
        let (nx1, ny1, e1) = sample_mod(buf_a.seg[o] as f64, buf_a.seg[o + 1] as f64);
        let (nx2, ny2, e2) = sample_mod(buf_a.seg[o + 2] as f64, buf_a.seg[o + 3] as f64);
        out.seg[o] = nx1 as f32;
        out.seg[o + 1] = ny1 as f32;
        out.seg[o + 2] = nx2 as f32;
        out.seg[o + 3] = ny2 as f32;
        out.seg[o + 4] = buf_a.seg[o + 4] * (1.0 - m * 0.3 + m * 0.35 * (e1 + e2)) as f32;
        out.seg_depth[i * 2] = buf_a.seg_depth[i * 2];
        out.seg_depth[i * 2 + 1] = buf_a.seg_depth[i * 2 + 1];
    }
    out.seg_count = buf_a.seg_count;

    for i in 0..buf_a.cir_count {
        let o = i * 4;
        let (nx, ny, e) = sample_mod(buf_a.cir[o] as f64, buf_a.cir[o + 1] as f64);
        out.cir[o] = nx as f32;
        out.cir[o + 1] = ny as f32;
        out.cir[o + 2] = (buf_a.cir[o + 2] as f64 * (0.85 + 0.3 * e)) as f32;
        out.cir[o + 3] = buf_a.cir[o + 3];
        out.cir_depth[i] = buf_a.cir_depth[i];
    }
    out.cir_count = buf_a.cir_count;
}

/// 4D Clifford-Duoprisma tussen twee willekeurige buffers in Rust.
pub fn bouw_duoprisma_4d(
    buf_a: &GeomBuf,
    buf_b: &GeomBuf,
    out: &mut GeomBuf,
    tau: f64,
    n_a: usize,
    n_b: usize,
    weight: f64,
    scale: f64,
) {
    out.clear();
    out.has_depth = true;
    thread_local! {
        static SAMPLES: std::cell::RefCell<[Vec<AngularSample>; 2]> = const {
            std::cell::RefCell::new([Vec::new(), Vec::new()])
        };
    }
    SAMPLES.with_borrow_mut(|[a, b]| {
        sample_points(buf_a, n_a, a);
        sample_points(buf_b, n_b, b);
        draw_duoprism(a, b, out, tau, weight, scale);
    });
}

struct AngularSample {
    point: Point2,
    angle: f64,
    order: usize,
}

fn sample_points(buf: &GeomBuf, target_n: usize, pts: &mut Vec<AngularSample>) {
    pts.clear();
    pts.reserve(target_n.min(buf.seg_count + buf.cir_count));
    let push = |pts: &mut Vec<AngularSample>, point: Point2| {
        pts.push(AngularSample {
            point,
            angle: point[1].atan2(point[0]),
            order: pts.len(),
        });
    };
    if buf.seg_count > 0 {
        let step = (buf.seg_count / target_n.max(1)).max(1);
        let mut i = 0;
        while i < buf.seg_count && pts.len() < target_n {
            let o = i * 5;
            push(
                pts,
                [
                    0.5 * (buf.seg[o] + buf.seg[o + 2]) as f64,
                    0.5 * (buf.seg[o + 1] + buf.seg[o + 3]) as f64,
                ],
            );
            i += step;
        }
    }
    if pts.len() < target_n && buf.cir_count > 0 {
        let rem = target_n - pts.len();
        let step = (buf.cir_count / rem.max(1)).max(1);
        let mut i = 0;
        while i < buf.cir_count && pts.len() < target_n {
            let o = i * 4;
            let ang = (i as f64 * 2.399963) % TAU;
            let r = buf.cir[o + 2] as f64;
            push(
                pts,
                [
                    buf.cir[o] as f64 + ang.cos() * r,
                    buf.cir[o + 1] as f64 + ang.sin() * r,
                ],
            );
            i += step;
        }
    }
    pts.sort_unstable_by(|a, b| a.angle.total_cmp(&b.angle).then(a.order.cmp(&b.order)));
}

fn draw_duoprism(
    a_pts: &[AngularSample],
    b_pts: &[AngularSample],
    out: &mut GeomBuf,
    tau: f64,
    weight: f64,
    scale: f64,
) {
    if a_pts.len() < 3 || b_pts.len() < 3 {
        return;
    }
    let (st, ct) = tau.sin_cos();
    let proj = |p: [f64; 2], q: [f64; 2]| -> [f64; 3] {
        let x = (ct * p[0] + st * q[0]) * scale;
        let y = (ct * p[1] + st * q[1]) * scale;
        let d = (ct * q[0] - st * p[0]).hypot(ct * q[1] - st * p[1]);
        [x, y, d]
    };

    let mut sc = 0usize;
    let mut cc = 0usize;
    let stride_b = (b_pts.len() / 8).max(1);
    let mut k = 0;
    while k < b_pts.len() {
        let first = proj(a_pts[0].point, b_pts[k].point);
        let mut p1 = first;
        for j in 0..a_pts.len() {
            if sc >= MAX_SEGS {
                break;
            }
            let p2 = if j + 1 == a_pts.len() {
                first
            } else {
                proj(a_pts[j + 1].point, b_pts[k].point)
            };
            let d = 0.5 * (p1[2] + p2[2]);
            let w = weight * (0.45 + 0.55 / (1.0 + d * 1.4));
            let o = sc * 5;
            out.seg[o] = p1[0] as f32;
            out.seg[o + 1] = p1[1] as f32;
            out.seg[o + 2] = p2[0] as f32;
            out.seg[o + 3] = p2[1] as f32;
            out.seg[o + 4] = w as f32;
            let zn = clamp(0.25 + d * 0.45, 0.0, 1.0) as f32;
            out.seg_depth[sc * 2] = zn;
            out.seg_depth[sc * 2 + 1] = zn;
            sc += 1;
            p1 = p2;
        }
        k += stride_b;
    }

    let stride_a = (a_pts.len() / 8).max(1);
    let mut j = 0;
    while j < a_pts.len() {
        let first = proj(a_pts[j].point, b_pts[0].point);
        let mut p1 = first;
        for k in 0..b_pts.len() {
            if sc >= MAX_SEGS {
                break;
            }
            let p2 = if k + 1 == b_pts.len() {
                first
            } else {
                proj(a_pts[j].point, b_pts[k + 1].point)
            };
            let d = 0.5 * (p1[2] + p2[2]);
            let w = weight * (0.45 + 0.55 / (1.0 + d * 1.4));
            let o = sc * 5;
            out.seg[o] = p1[0] as f32;
            out.seg[o + 1] = p1[1] as f32;
            out.seg[o + 2] = p2[0] as f32;
            out.seg[o + 3] = p2[1] as f32;
            out.seg[o + 4] = w as f32;
            let zn = clamp(0.25 + d * 0.45, 0.0, 1.0) as f32;
            out.seg_depth[sc * 2] = zn;
            out.seg_depth[sc * 2 + 1] = zn;
            sc += 1;
            if cc < 72 && d < 0.42 && k % 2 == 0 {
                let co = cc * 4;
                out.cir[co] = p1[0] as f32;
                out.cir[co + 1] = p1[1] as f32;
                out.cir[co + 2] = (0.007 + 0.011 * (1.0 - d)) as f32;
                out.cir[co + 3] = (w * 1.9) as f32;
                out.cir_depth[cc] = zn;
                cc += 1;
            }
            p1 = p2;
        }
        j += stride_a;
    }
    out.seg_count = sc;
    out.cir_count = cc;
}

/// Klankkristal (Chladni staande-golf knooplijnen-aantrekking rechtstreeks op lijn-eindpunten).
pub fn pas_chladni_vorm_toe(buf: &mut GeomBuf, amt: f64, mode: u32, t: f64) {
    if amt < 0.002 || buf.seg_count == 0 {
        return;
    }
    let m = mode.max(1) as f64;
    let n = m + 2.0 + (mode % 3) as f64;
    let pull = amt * 0.14 * (0.85 + 0.15 * (t * 1.4).sin());

    let shift = |x: f64, y: f64| -> (f64, f64) {
        let mpx = m * PI * x;
        let npx = n * PI * x;
        let mpy = m * PI * y;
        let npy = n * PI * y;
        let f = mpx.cos() * npy.cos() - npx.cos() * mpy.cos();
        let fx = -m * PI * mpx.sin() * npy.cos() + n * PI * npx.sin() * mpy.cos();
        let fy = -n * PI * mpx.cos() * npy.sin() + m * PI * npx.cos() * mpy.sin();
        let g2 = fx * fx + fy * fy + 1.5;
        let step = (f / g2) * pull;
        (x - fx * step, y - fy * step)
    };

    for i in 0..buf.seg_count {
        let o = i * 5;
        let (x1, y1) = shift(buf.seg[o] as f64, buf.seg[o + 1] as f64);
        let (x2, y2) = shift(buf.seg[o + 2] as f64, buf.seg[o + 3] as f64);
        buf.seg[o] = x1 as f32;
        buf.seg[o + 1] = y1 as f32;
        buf.seg[o + 2] = x2 as f32;
        buf.seg[o + 3] = y2 as f32;
    }
}

/// Bindu-kern builder in 3D.
pub fn bouw_bindu_kern(t: f64, buf: &mut GeomBuf, cam: CamState, math: MathParams, opts: ProjOpts) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    p.dot3(0.0, 0.0, 0.0, 0.028 + 0.006 * (t * 2.4).sin(), 1.15);
    p.ring_xy(0.0, 0.0, 0.0, 0.075, 0.52, 40, 0.0);
    p.ring_xy(0.0, 0.0, 0.0, 0.145, 0.26, 48, 0.0);
}
