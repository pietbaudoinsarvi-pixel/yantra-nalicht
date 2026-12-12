// Hogere-Dimensionale Bloemen (4D / 5D / 6D / ∞D Botanische Heilige Geometrie) in pure Rust
// 0 = 4D Clifford-Lotus, 1 = Hyper-Orchidee C², 2 = Calabi-Yau Roos (z₁ⁿ + z₂ⁿ = 1),
// 3 = 4D Zonnebloem Parastichy (8/13/21), 4 = 5D Passiebloem (Passiflora), 5 = ∞D Kristal-Dahlia.

use crate::camera::{
    CamState, GeomBuf, MathParams, ProjOpts, ProjectedPt, Projector3D, PHI_CONST, PI, TAU,
};

use crate::dimensies::geometry::{angle, line, mark, model_math, polar, Point};

const PRIMES: [f64; 12] = [
    2.0, 3.0, 5.0, 7.0, 11.0, 13.0, 17.0, 19.0, 23.0, 29.0, 31.0, 37.0,
];

/// Three fixed rotations mix W into each spatial axis before perspective.
struct FlowerRotation([(f64, f64); 3]);

impl FlowerRotation {
    fn new(xw: f64, yz: f64) -> Self {
        Self([
            (0.41 * xw.sin()).sin_cos(),
            (0.34 * (yz + 0.38).sin()).sin_cos(),
            (0.32 * (xw - yz + 0.65).sin()).sin_cos(),
        ])
    }

    fn project(&self, x: f64, y: f64, z: f64, w: f64, d4: f64) -> Point {
        let rotate = |a, b, (s, c)| (a * c - b * s, a * s + b * c);
        let (x, w) = rotate(x, w, self.0[0]);
        let (y, w) = rotate(y, w, self.0[1]);
        let (z, w) = rotate(z, w, self.0[2]);
        let k = d4 / (d4 - w).max(0.45);
        [x * k, y * k, z * k]
    }
}

fn trace(p: &mut Projector3D<'_>, steps: usize, w: f64, point: impl Fn(f64) -> Point) {
    p.curve(steps, w, false, point);
}

fn floral_base(p: &mut Projector3D<'_>, id: u32, t: f64) {
    let (sepals, reach, rise, stem_bend) = match id {
        0 => (8, 0.48, -0.07, 0.09),
        1 => (3, 0.52, -0.02, 0.18),
        2 => (5, 0.57, -0.04, 0.13),
        3 => (13, 0.67, -0.10, 0.11),
        4 => (5, 0.56, -0.09, 0.15),
        _ => (9, 0.61, -0.08, 0.10),
    };

    let stem = |u: f64, a: f64| {
        let r = 0.036 + 0.044 * u.powi(3);
        let x = -stem_bend * (1.0 - u).powi(2) + 0.040 * (TAU * u).sin();
        let y = 0.068 * (PI * u).sin() - 0.05 * (1.0 - u);
        [x + r * a.cos(), y + r * a.sin(), -0.58 + (0.50 + rise) * u]
    };
    for j in 0..7 {
        trace(p, 18, 0.51, |u| {
            stem(
                u,
                angle(j, 7) + (if id == 3 { 1.3 } else { 0.30 }) * TAU * u,
            )
        });
    }
    for j in 0..6 {
        trace(p, 24, 0.37, |a| stem(j as f64 / 5.0, TAU * a));
    }
    for j in 0..sepals {
        let a = angle(j, sepals) + 0.02 * t;
        for side in [-1.0, 0.0, 1.0] {
            trace(p, 12, if side == 0.0 { 0.35 } else { 0.54 }, |u| {
                let arch = (PI * u).sin();
                let r = 0.075 + (reach - 0.075) * u;
                let twist = a + 0.18 * u * u + side * 0.72 * PI / sepals as f64 * arch;
                let z = rise - 0.14 + 0.12 * arch - (0.12 + 0.04 * (3.0 * a).sin()) * u * u
                    + 0.042 * side * side * arch;
                polar(r, twist, z)
            });
        }
    }
}

fn stamens(p: &mut Projector3D<'_>, id: u32, t: f64, math: MathParams) {
    let (count, inner, outer, base) = match id {
        0 => (18, 0.042, 0.19, 0.06),
        1 => (5, 0.034, 0.11, 0.11),
        2 => (12, 0.05, 0.21, 0.10),
        3 => (19, 0.028, 0.19, 0.28),
        4 => (5, 0.05, 0.20, 0.21),
        _ => (13, 0.039, 0.18, 0.12),
    };
    for j in 0..count {
        let a = j as f64 * math.golden_angle * PI / 180.0 + 0.10 * t;
        let f = j as f64 / (count - 1) as f64;
        let rotation = FlowerRotation::new(t * 0.23, a + t * 0.15);
        let filament = |s: f64| {
            let bow = (PI * s).sin();
            let r = inner + (outer - inner) * f.sqrt() * s + 0.035 * bow;
            let [x, y, z] = polar(r, a + 0.22 * bow, base + (0.62 - 0.17 * f - base) * s);
            let fold = rotation.project(x, y, z, 0.21 * (s * PI + a - 0.3 * t).sin(), 2.8);
            std::array::from_fn(|i| [x, y, z][i] * (1.0 - bow) + fold[i] * bow)
        };
        trace(p, 12, 0.55 + 0.23 * (1.0 - f), filament);
        let tip = filament(1.0);
        let [x, y, z] = tip;
        p.ring_basis(
            x,
            y,
            z - 0.012,
            0.010 * a.cos(),
            0.010 * a.sin(),
            0.0,
            0.0,
            0.0,
            0.012,
            0.59,
            10,
            0.0,
        );
        mark(p, tip, 0.010 + 0.004 * (1.0 - f), 0.93);
    }
}

#[inline]
fn c_pow(re: f64, im: f64, p: f64) -> (f64, f64) {
    let r = re.hypot(im);
    if r < 1e-9 {
        return (0.0, 0.0);
    }
    let th = im.atan2(re);
    let rp = r.powf(p);
    (rp * (th * p).cos(), rp * (th * p).sin())
}

fn bouw_lotus_4d(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.78, 1.22);
    let base_n = if math.sym_override >= 3 {
        math.sym_override.clamp(9, 16) as usize
    } else {
        12
    };
    let tiers = math.recursion.clamp(2, 5) as usize;
    for tier in 0..3 {
        trace(p, 64, 0.37, |s| {
            let a = TAU * s;
            let phase = a * 6.0 + 0.27 * t + angle(tier, 3);
            polar(
                0.20 + 0.11 * tier as f64 + 0.024 * phase.cos(),
                a,
                -0.15 + 0.043 * tier as f64 + 0.10 * phase.sin(),
            )
        });
    }
    let a_xw = t * 0.24;
    let a_yz = 0.35 + 0.18 * (t * 0.19).sin();
    let rotation = FlowerRotation::new(a_xw, a_yz);
    let hp = math.harmonic_p.max(1) as f64;

    let mut left_pts = [[0.0; 3]; 11];
    let mut right_pts = [[0.0; 3]; 11];
    let mut spine_pts = [[0.0; 3]; 6];

    for tier in 0..tiers {
        let n_petals = ((base_n as f64) * (0.65 + 0.22 * tier as f64))
            .round()
            .max(5.0) as usize;
        let eta_base = 0.42 + (tier as f64 / tiers.max(1) as f64) * 0.58;
        let petal_len = (0.34 + 0.15 * tier as f64) * phi_ratio;
        let sign = if tier % 2 == 0 { 1.0 } else { -1.0 };
        let phase_off = tier as f64 * (PI / n_petals as f64) + t * 0.06 * sign;
        let steps = if tier == 4 { 8 } else { 10 };

        for i in 0..n_petals {
            let ang0 = (i as f64 / n_petals as f64) * TAU + phase_off;
            let w_blade =
                (0.54 - tier as f64 * 0.06) * (0.85 + 0.15 * (t * 1.1 + i as f64 * hp * 0.3).sin());

            for s_idx in 0..=steps {
                let s = s_idx as f64 / steps as f64;
                let arch = (s * PI).sin();
                let ruffle = 0.09 * (s * PI * hp + t * 0.8 + i as f64).sin() * s;
                let eta = eta_base + s * petal_len;
                let spread = (0.24 / (n_petals as f64 / 8.0).sqrt())
                    * arch.powf(0.78)
                    * (1.0 + 0.15 * ruffle);
                let r1 = 0.56 * eta.sin();
                let r2 = 0.56 * eta.cos();

                let mk_pt = |d_ang: f64, d_w: f64| -> [f64; 3] {
                    let th1 = ang0 + d_ang;
                    let th2 = s * PI * 0.85 + tier as f64 * 0.65 + d_w + t * 0.18;
                    let tier_fraction = tier as f64 / (tiers - 1) as f64;
                    let radius = 0.10
                        + 0.17 * tier_fraction
                        + (0.27 + 0.28 * tier_fraction) * phi_ratio * s
                        + 0.16 * r1 * arch;
                    let x4 = radius * th1.cos();
                    let y4 = radius * th1.sin();
                    let z4 = -0.10 - 0.05 * tier_fraction
                        + (0.60 - 0.35 * tier_fraction) * s * s
                        + arch * (0.14 + 0.17 * r2 * th2.cos())
                        + 0.35 * ruffle;
                    let w4 = r2 * th2.sin() * arch + ruffle * 0.4;
                    rotation.project(x4, y4, z4, w4, 2.7)
                };

                left_pts[s_idx] = mk_pt(-spread, 0.08 * arch);
                right_pts[s_idx] = mk_pt(spread, 0.08 * arch);
                if s_idx % 2 == 0 {
                    spine_pts[s_idx / 2] = mk_pt(0.0, -0.04 * arch);
                }
            }
            p.poly3(&left_pts[..=steps], w_blade, false);
            p.poly3(&right_pts[..=steps], w_blade, false);
            p.poly3(&spine_pts[..=steps / 2], w_blade * 0.52, false);
        }
    }
}

fn bouw_orchidee(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.7, 1.4);
    let hp = math.harmonic_p.max(1) as f64;
    let hq = math.harmonic_q.max(1) as f64;
    let a_xw = 0.32 * (t * 0.22).sin();
    let a_yz = 0.22 * (t * 0.18).cos();
    let rotation = FlowerRotation::new(a_xw, a_yz);

    let draw_petal = |p: &mut Projector3D<'_>,
                      base_ang: f64,
                      len: f64,
                      width: f64,
                      tilt_z: f64,
                      ruffle_amp: f64,
                      w_col: f64,
                      phase_w: f64| {
        let (s_a, c_a) = base_ang.sin_cos();
        let u_steps = 18usize;
        let v_lines = [-1.0_f64, -0.5, 0.0, 0.5, 1.0];
        let mut grid = [[ProjectedPt::default(); 19]; 5];
        for (curve, vn) in grid.iter_mut().zip(v_lines) {
            for ui in 0..=u_steps {
                let u = ui as f64 / u_steps as f64;
                let env = (u.powf(0.72) * PI).sin();
                let lx = u * len * phi_ratio;
                let ly = vn * width * env * (1.0 + 0.18 * (u * PI * 2.0).sin());
                let ruffle = ruffle_amp * vn * vn * (u * PI * (hp + 1.0) + t * 0.9).sin() * u;
                let lz = -0.13 + (tilt_z + 0.48) * u * u + 0.19 * env - 0.32 * ly * ly + ruffle;
                let x4 = (lx * c_a - ly * s_a) * 0.78;
                let y4 = (lx * s_a + ly * c_a) * 0.78;
                let z4 = lz * 0.78;
                let w4 = 0.28 * (u * PI + phase_w + t * 0.35).sin() * (0.4 + 0.6 * vn.abs());
                curve[ui] = p.project_cached(rotation.project(x4, y4, z4, w4, 2.75));
            }
            p.projected_path(
                curve.iter(),
                if vn.abs() > 0.9 { w_col } else { w_col * 0.52 },
            );
        }
        let mut ui = 3;
        while ui < u_steps {
            p.projected_path(grid.iter().map(|row| &row[ui]), w_col * 0.34);
            ui += 3;
        }
    };

    for i in 0..3 {
        let a = PI * 0.5 + (i as f64 * TAU) / 3.0;
        draw_petal(p, a, 0.86, 0.22, -0.08, 0.05, 0.58, i as f64 * 1.1);
    }
    draw_petal(p, 0.46, 0.80, 0.34, 0.22, 0.09, 0.72, 0.6);
    draw_petal(p, PI - 0.46, 0.80, 0.34, 0.22, 0.09, 0.72, -0.6);

    let n_u = 14usize;
    let n_v = 14usize;
    let lip_rotation = FlowerRotation::new(a_xw * 1.4, a_yz);
    let r_max = 0.88;
    let mut pts = [[ProjectedPt::default(); 15]; 15];
    for iu in 0..=n_u {
        let u = -r_max + (2.0 * r_max * iu as f64) / n_u as f64;
        for iv in (0..=n_v).step_by(if iu % 2 == 0 { 1 } else { 2 }) {
            let v = -r_max + (2.0 * r_max * iv as f64) / n_v as f64;
            let ex = (u - (u * u * u) / 3.0 + u * v * v) * 0.32;
            let ey = (v - (v * v * v) / 3.0 + v * u * u) * 0.32 - 0.32;
            let ez = (u * u - v * v) * 0.28 + 0.04 + 0.28 * v * v;
            let ew = 0.24 * ((u * u + v * v) * hq * 0.5 + t * 0.5).sin();
            pts[iu][iv] = p.project_cached(lip_rotation.project(ex, ey, ez, ew, 2.7));
        }
    }
    for iu in (0..=n_u).step_by(2) {
        p.projected_path(&pts[iu], 0.48);
    }
    for iv in (0..=n_v).step_by(2) {
        p.projected_path(pts.iter().map(|row| &row[iv]), 0.42);
    }

    for k in 0..12 {
        let a = (k as f64 / 12.0) * TAU + t * 0.2;
        let p1 = rotation.project(0.06 * a.cos(), 0.06 * a.sin(), 0.02, 0.0, 2.65);
        let p2 = rotation.project(
            0.14 * a.cos(),
            0.14 * a.sin() + 0.08,
            0.30,
            0.18 * a.sin(),
            2.65,
        );
        p.seg3(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.62);
        p.dot3(p2[0], p2[1], p2[2], 0.012, 0.85);
    }
    p.dot3(0.0, 0.04, 0.18, 0.026, 1.0);
}

fn bouw_calabi_yau_roos(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let n: usize = if math.sym_override >= 3 {
        ((math.sym_override as f64 / 2.0).round() as usize + 2).clamp(3, 9)
    } else {
        (math.harmonic_p as usize).clamp(3, 7)
    };
    let alpha = 0.42 + 0.38 * (t * 0.21).sin();
    let (sa, ca) = alpha.sin_cos();
    let a_xw = t * 0.22;
    let a_yz = t * 0.15 + 0.4;
    let rotation = FlowerRotation::new(a_xw, a_yz);
    let scale_cy = 0.43 * (math.phi / PHI_CONST).clamp(0.8, 1.18);
    let xi_steps = 8usize;
    let eta_steps = 10usize;
    let rec = math.recursion.clamp(1, 5) as usize;
    let max_sheets = (n * n).min(rec * 3 + 5);

    let mut grid = [[ProjectedPt::default(); 11]; 9];
    let powers: [[_; 11]; 9] = std::array::from_fn(|i| {
        let xi = -0.82 + (1.64 * i as f64) / xi_steps as f64;
        let (ch, sh) = (xi.cosh(), xi.sinh());
        std::array::from_fn(|j| {
            let (se, ce) = ((PI * 0.5 * j as f64) / eta_steps as f64).sin_cos();
            (
                c_pow(ch * ce, sh * se, 2.0 / n as f64),
                c_pow(sh * ce, ch * se, 2.0 / n as f64),
            )
        })
    });
    let mut sheet_count = 0usize;

    for k1 in 0..n {
        for k2 in 0..n {
            if sheet_count >= max_sheets {
                break;
            }
            sheet_count += 1;
            let (s1, c1) = (TAU * k1 as f64 / n as f64).sin_cos();
            let (s2, c2) = (TAU * k2 as f64 / n as f64).sin_cos();
            let w_sheet = 0.44 + 0.18 * (t * 0.9 + k1 as f64 * 0.8 - k2 as f64 * 0.6).sin();

            for i in 0..=xi_steps {
                for j in (0..=eta_steps).step_by(if i % 2 == 0 { 1 } else { 2 }) {
                    let ((u1, v1), (u2, v2)) = powers[i][j];
                    let z1r = u1 * c1 - v1 * s1;
                    let z1i = u1 * s1 + v1 * c1;
                    let z2r = u2 * c2 - v2 * s2;
                    let z2i = u2 * s2 + v2 * c2;
                    let x4 = z1r * scale_cy;
                    let y4 = z2r * scale_cy;
                    let z4 = 0.20 + (ca * z1i + sa * z2i) * scale_cy * 0.68;
                    let w4 = (-sa * z1i + ca * z2i) * scale_cy;
                    grid[i][j] = p.project_cached(rotation.project(x4, y4, z4, w4, 3.0));
                }
            }
            for i in (0..=xi_steps).step_by(2) {
                let boost = if i == 0 || i == xi_steps { 1.25 } else { 0.72 };
                p.projected_path(&grid[i], w_sheet * boost);
            }
            for j in (0..=eta_steps).step_by(2) {
                let boost = if j == 0 || j == eta_steps { 1.25 } else { 0.65 };
                p.projected_path(grid.iter().map(|row| &row[j]), w_sheet * boost);
            }
        }
    }
    for j in 0..2 * n {
        let a = angle(j, 2 * n);
        for side in [-1.0, 1.0] {
            trace(p, 12, 0.62, |s| {
                let f = (PI * s).sin();
                let b = a + 0.62 * s + 0.29 * side * f;
                let [x, y, z] = polar(0.11 + 0.48 * f, b, -0.16 + 0.58 * s);
                rotation.project(x, y, z, 0.24 * f * (a + s * TAU).sin(), 3.0)
            });
        }
    }
    p.dot3(0.0, 0.0, 0.0, 0.022, 0.95);
}

fn bouw_zonnebloem_4d(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let g_rad = math.golden_angle * PI / 180.0;
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.83, 1.17);
    let n = 142 + math.recursion as usize * 18;
    let a_xw = t * 0.20;
    let a_yz = 0.25 * (t * 0.16).sin();
    let rotation = FlowerRotation::new(a_xw, a_yz);
    let mut pts = [ProjectedPt::default(); 142 + 5 * 18];

    for k in 0..n {
        let f = (k as f64 + 0.5) / n as f64;
        let r = 0.60 * f.sqrt();
        let th = k as f64 * g_rad + t * 0.05;
        let dome_z = 0.33 - 0.43 * f.powf(0.77);
        let w = 0.25 * (f * TAU + t * 0.35).sin() * f.sqrt();
        let xyz = rotation.project(r * th.cos(), r * th.sin(), dome_z, w, 2.8);
        pts[k] = p.project_cached(xyz);
        if k % 2 == 0 {
            p.dot3_proj(&pts[k], 0.009 + 0.006 * (1.0 - f), 0.58 + 0.35 * (1.0 - f));
        }
    }

    for (step, w) in [(8, 0.46), (13, 0.56), (21, 0.36)] {
        for k in 0..n - step {
            let pulse = 0.72 + 0.28 * (t * 1.4 - (k as f64 / n as f64) * 8.0).sin();
            p.seg3_proj(&pts[k], &pts[k + step], w * pulse);
        }
    }

    // The receptacle widens from the stem to the rim of the seed head.
    let receptacle = |a: f64, u: f64| {
        let r = 0.077 + 0.523 * u.powf(0.83);
        let b = a + 0.32 * u;
        let z = -0.405 + 0.305 * u + 0.026 * (8.0 * b).cos() * (PI * u).sin();
        polar(r, b, z)
    };
    for j in 0..12 {
        trace(p, 12, 0.48, |s| receptacle(angle(j, 12), s));
    }
    for u in [0.20, 0.43, 0.69, 1.0] {
        trace(p, 40, 0.46, |a| receptacle(TAU * a, u));
    }

    let ray_count = if math.sym_override >= 3 {
        (math.sym_override as usize * 2).clamp(18, 34)
    } else {
        34
    };
    for i in 0..ray_count {
        let a = angle(i, ray_count) + t * 0.03;
        let outer = i % 2 == 0;
        let tilt = if outer { 0.44 } else { 0.58 };
        let length = if outer { 0.39 } else { 0.29 } * phi_ratio;
        let ray = |u: f64, side: f64| {
            let bow = (PI * u).sin();
            let b = a + 0.12 * u * u + side * 0.89 * PI / ray_count as f64 * bow;
            let r = 0.57 + length * (1.19 * u - 0.19 * u.powi(3));
            let z = -0.09 + tilt * u * u + 0.073 * bow + side * side * 0.045 * bow;
            let [x, y, z] = polar(r, b, z);
            rotation.project(x, y, z, 0.20 * bow * (a + t * 0.4).sin(), 3.35)
        };
        for side in [-1.0, 1.0] {
            trace(p, 10, if outer { 0.68 } else { 0.53 }, |s| ray(s, side));
        }
        if outer {
            trace(p, 10, 0.38, |s| ray(s, 0.0));
            for u in [0.34, 0.66] {
                line(p, ray(u, -1.0), ray(u, 1.0), 0.32);
            }
        }
    }
}

fn bouw_passiebloem(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let n_tepals = if math.sym_override >= 3 {
        math.sym_override.clamp(7, 20) as usize
    } else {
        10
    };
    let n_corona = (n_tepals * 5).max(24);
    let hp = math.harmonic_p.max(1) as f64;
    let hq = math.harmonic_q.max(1) as f64;
    let a_xw = t * 0.22;
    let a_yz = 0.30 * (t * 0.17).sin();
    let rotation = FlowerRotation::new(a_xw, a_yz);

    let mut l_pts = [[0.0; 3]; 11];
    let mut r_pts = [[0.0; 3]; 11];
    let mut m_pts = [[0.0; 3]; 6];

    for i in 0..n_tepals {
        let ang = (i as f64 / n_tepals as f64) * TAU + t * 0.025;
        let is_petal = i % 2 == 1;
        let r0 = 0.24;
        let r1 = if is_petal { 0.90 } else { 0.95 };
        let z_base = if is_petal { -0.08 } else { -0.15 };
        let half_a = (PI / n_tepals as f64) * if is_petal { 0.68 } else { 0.56 };

        for s_idx in 0..=10 {
            let s = s_idx as f64 / 10.0;
            let rr = r0 + (r1 - r0) * s;
            let bw = half_a * (s.powf(0.78) * PI).sin();
            let lift = if is_petal { 0.50 } else { 0.28 };
            let zz = z_base + lift * s * s + 0.12 * (s * PI).sin();
            let w4 = 0.22 * (s * PI + if is_petal { 0.5 } else { -0.5 } + t * 0.3).sin();
            l_pts[s_idx] =
                rotation.project(rr * (ang - bw).cos(), rr * (ang - bw).sin(), zz, w4, 2.8);
            r_pts[s_idx] =
                rotation.project(rr * (ang + bw).cos(), rr * (ang + bw).sin(), zz, w4, 2.8);
            if s_idx % 2 == 0 {
                m_pts[s_idx / 2] =
                    rotation.project(rr * ang.cos(), rr * ang.sin(), zz + 0.02, w4, 2.8);
            }
        }
        p.poly3(&l_pts, 0.58, false);
        p.poly3(&r_pts, 0.58, false);
        p.poly3(&m_pts, 0.30, false);
    }

    let mut c_pts = [[0.0; 3]; 13];
    for i in 0..n_corona {
        let ang = (i as f64 / n_corona as f64) * TAU - t * 0.04;
        let wave = 0.5 + 0.5 * (ang * hq - t * 1.4).sin();

        for s_idx in 0..=12 {
            let s = s_idx as f64 / 12.0;
            let rr = 0.18 + 0.58 * s;
            let twist = 0.11 * (s * PI * hp + t * 1.1 + i as f64 * 0.4).sin() * s;
            let z = 0.02 + 0.23 * (s * PI * 0.78).sin() + 0.12 * s * s * wave;
            let w = 0.31 * (s * TAU + ang * 2.0 - t * 0.45).sin();
            let v = 0.19 * (s * TAU + ang - 0.21 * t).cos() * s;
            let (s5, c5) = (0.50 * (ang + t * 0.19).sin()).sin_cos();
            let w4 = c5 * w - s5 * v;
            let zz = z + 0.42 * (s5 * w + c5 * v);
            c_pts[s_idx] = rotation.project(
                rr * (ang + twist).cos(),
                rr * (ang + twist).sin(),
                zz,
                w4,
                2.75,
            );
        }
        p.poly3(&c_pts, 0.36 + 0.28 * wave, false);
        let [x, y, z] = c_pts[12];
        p.dot3(x, y, z, 0.008, 0.65 + 0.3 * wave);
    }

    p.ring_xy(0.0, 0.0, 0.02, 0.22, 0.56, 48, 0.0);
    p.ring_xy(0.0, 0.0, 0.04, 0.42, 0.42, 56, 0.0);
    for j in 0..5 {
        trace(p, 20, 0.62, |s| {
            polar(
                0.046 + 0.033 * (PI * s).sin(),
                angle(j, 5) + PI * s,
                -0.14 + 0.51 * s,
            )
        });
    }

    let mut arm = [[0.0; 3]; 9];
    for k in 0..5 {
        let a = (k as f64 / 5.0) * TAU + t * 0.08;

        for s in 0..=8 {
            let u = s as f64 / 8.0;
            arm[s] = [
                0.32 * u * a.cos(),
                0.32 * u * a.sin(),
                0.24 + 0.08 * (u * PI).sin() - 0.06 * u * u,
            ];
        }
        p.poly3(&arm, 0.68, false);
        let [x, y, z] = arm[8];
        p.dot3(x, y, z, 0.020, 0.92);
    }
    for k in 0..3 {
        let a = (k as f64 / 3.0) * TAU - t * 0.06 + PI / 6.0;

        for s in 0..=8 {
            let u = s as f64 / 8.0;
            arm[s] = [
                0.24 * u * a.cos(),
                0.24 * u * a.sin(),
                0.36 + 0.23 * (u * PI * 0.72).sin(),
            ];
        }
        p.poly3(&arm, 0.76, false);
        let [x, y, z] = arm[8];
        p.dot3(x, y, z, 0.024, 1.0);
    }
}

fn bouw_dahlia_inf(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let alpha = math.dim_alpha.clamp(0.35, 2.2);
    let g_rad = math.golden_angle * PI / 180.0;
    let tiers = math.recursion.clamp(2, 5) as usize;
    let hp = math.harmonic_p.max(1) as f64;
    let total = 36 + tiers * 14;
    let a_xw = t * 0.19;
    let a_yz = t * 0.13;
    let rotation = FlowerRotation::new(a_xw, a_yz);
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.82, 1.18);

    let mut upper = [[0.0; 3]; 9];
    let mut lower = [[0.0; 3]; 9];

    for k in 0..total {
        let f = (k + 1) as f64 / total as f64;
        let spec_scale = f.powf(0.52 / alpha.sqrt());
        let freq = PRIMES[k % PRIMES.len()].sqrt();
        let ang = k as f64 * g_rad + t * 0.04 * freq * 0.12;
        let r0 = 0.055 + 0.28 * spec_scale;
        let len = (0.15 + 0.40 * spec_scale) * phi_ratio;
        let z_base = -0.16 + 0.15 * (1.0 - spec_scale);
        let tube_w = 0.045 + 0.055 * spec_scale;
        let breath = 0.08 * (t * 0.42 * freq + k as f64 * 0.5).sin();
        let (s_a, c_a) = ang.sin_cos();
        let tx = -s_a;
        let ty = c_a;

        let steps = 8usize;
        for s_idx in 0..=steps {
            let s = s_idx as f64 / steps as f64;
            let arch = (s * PI).sin();
            let rr = r0 + len * s;
            let roll = tube_w * arch.powf(0.72) * (1.0 + 0.25 * (s * PI * hp).cos());
            let zz = z_base + (0.59 - 0.39 * spec_scale) * s * s + 0.14 * arch + breath * s;
            let w4 = 0.36
                * (s * PI + t * 0.18 * freq + k as f64 * 0.3).sin()
                * (1.0 / (1.0 + (k % 8) as f64)).powf(alpha * 0.5);
            upper[s_idx] = rotation.project(
                rr * c_a + tx * roll,
                rr * s_a + ty * roll,
                zz + 0.03 * arch,
                w4,
                2.85,
            );
            lower[s_idx] = rotation.project(
                rr * c_a - tx * roll,
                rr * s_a - ty * roll,
                zz - 0.03 * arch,
                -w4 * 0.6,
                2.85,
            );
        }
        let w_line = 0.44 + 0.36 * (1.0 - f);
        p.poly3(&upper, w_line, false);
        p.poly3(&lower, w_line * 0.85, false);
        for s in [steps / 2, steps] {
            let [x, y, z] = upper[s];
            let [u, v, w] = lower[s];
            p.poly3(
                &[
                    [x, y, z],
                    [(x + u) * 0.5, (y + v) * 0.5, (z + w) * 0.5 - 0.040],
                    [u, v, w],
                ],
                w_line * 0.78,
                false,
            );
        }
    }
    p.dot3(0.0, 0.0, 0.22, 0.025, 1.0);
    p.ring_xy(0.0, 0.0, 0.18, 0.09, 0.64, 32, 0.0);
}

pub fn bouw_bloem(
    id: u32,
    t: f64,
    buf: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    let math = model_math(math);
    let t_eff = t * math.prime_clock;
    let id = if id <= 5 { id } else { 0 };
    floral_base(&mut p, id, t_eff);
    stamens(&mut p, id, t_eff, math);
    match id {
        0 => bouw_lotus_4d(t_eff, &mut p, math),
        1 => bouw_orchidee(t_eff, &mut p, math),
        2 => bouw_calabi_yau_roos(t_eff, &mut p, math),
        3 => bouw_zonnebloem_4d(t_eff, &mut p, math),
        4 => bouw_passiebloem(t_eff, &mut p, math),
        5 => bouw_dahlia_inf(t_eff, &mut p, math),
        _ => unreachable!(),
    }
}
