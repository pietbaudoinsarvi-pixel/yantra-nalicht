// Hogere-Dimensionale Bloemen (4D / 5D / 6D / ∞D Botanische Heilige Geometrie) in pure Rust
// 0 = 4D Clifford-Lotus, 1 = Hyper-Orchidee C², 2 = Calabi-Yau Roos (z₁ⁿ + z₂ⁿ = 1),
// 3 = 4D Zonnebloem Parastichy (8/13/21), 4 = 5D Passiebloem (Passiflora), 5 = ∞D Kristal-Dahlia.

use crate::camera::{CamState, GeomBuf, MathParams, ProjOpts, Projector3D, PHI_CONST, PI, TAU};

const PRIMES: [f64; 12] = [2.0, 3.0, 5.0, 7.0, 11.0, 13.0, 17.0, 19.0, 23.0, 29.0, 31.0, 37.0];

#[inline]
fn rot_proj_4d(x: f64, y: f64, z: f64, w: f64, a_xw: f64, a_yz: f64, d4: f64) -> [f64; 3] {
    let (s1, c1) = a_xw.sin_cos();
    let (s2, c2) = a_yz.sin_cos();
    let rx = x * c1 - w * s1;
    let rw = x * s1 + w * c1;
    let ry = y * c2 - z * s2;
    let rz = y * s2 + z * c2;
    let k = d4 / (d4 - rw).max(0.45);
    [rx * k, ry * k, rz * k]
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
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.7, 1.35);
    let base_n = if math.sym_override >= 3 {
        math.sym_override.min(20) as usize
    } else {
        12
    };
    let tiers = math.recursion.clamp(2, 5) as usize;
    let a_xw = t * 0.24;
    let a_yz = 0.35 + 0.18 * (t * 0.19).sin();
    let hp = math.harmonic_p.max(1) as f64;

    let mut left_pts = Vec::with_capacity(18);
    let mut right_pts = Vec::with_capacity(18);
    let mut spine_pts = Vec::with_capacity(10);

    for tier in 0..tiers {
        let n_petals = ((base_n as f64) * (0.65 + 0.22 * tier as f64)).round().max(5.0) as usize;
        let eta_base = 0.42 + (tier as f64 / tiers.max(1) as f64) * 0.58;
        let petal_len = (0.34 + 0.15 * tier as f64) * phi_ratio;
        let sign = if tier % 2 == 0 { 1.0 } else { -1.0 };
        let phase_off = tier as f64 * (PI / n_petals as f64) + t * 0.06 * sign;
        let steps = 16usize;

        for i in 0..n_petals {
            let ang0 = (i as f64 / n_petals as f64) * TAU + phase_off;
            let w_blade = (0.54 - tier as f64 * 0.06) * (0.85 + 0.15 * (t * 1.1 + i as f64 * hp * 0.3).sin());
            left_pts.clear();
            right_pts.clear();
            spine_pts.clear();

            for s_idx in 0..=steps {
                let s = s_idx as f64 / steps as f64;
                let arch = (s * PI).sin();
                let ruffle = 0.09 * (s * PI * hp + t * 0.8 + i as f64).sin() * s;
                let eta = eta_base + s * petal_len;
                let spread = (0.24 / (n_petals as f64 / 8.0).sqrt()) * arch.powf(0.78) * (1.0 + 0.15 * ruffle);
                let r1 = 0.56 * eta.sin();
                let r2 = 0.56 * eta.cos();

                let mk_pt = |d_ang: f64, d_w: f64| -> [f64; 3] {
                    let th1 = ang0 + d_ang;
                    let th2 = s * PI * 0.85 + tier as f64 * 0.65 + d_w + t * 0.18;
                    let x4 = r1 * th1.cos();
                    let y4 = r1 * th1.sin();
                    let z4 = r2 * th2.cos() + 0.24 * arch - 0.14;
                    let w4 = r2 * th2.sin() + ruffle * 0.4;
                    rot_proj_4d(x4, y4, z4, w4, a_xw, a_yz, 2.7)
                };

                left_pts.push(mk_pt(-spread, 0.08 * arch));
                right_pts.push(mk_pt(spread, 0.08 * arch));
                if s_idx % 2 == 0 {
                    spine_pts.push(mk_pt(0.0, -0.04 * arch));
                }
            }
            p.poly3(&left_pts, w_blade, false);
            p.poly3(&right_pts, w_blade, false);
            p.poly3(&spine_pts, w_blade * 0.52, false);
        }
    }

    let g_rad = math.golden_angle * PI / 180.0;
    for k in 0..55 {
        let f = (k as f64 + 0.5) / 55.0;
        let r = 0.24 * f.sqrt();
        let a = k as f64 * g_rad + t * 0.12;
        let p_base = rot_proj_4d(r * 0.5 * a.cos(), r * 0.5 * a.sin(), -0.05, 0.1 * (f * PI).cos(), a_xw, a_yz, 2.7);
        let p_tip = rot_proj_4d(r * a.cos(), r * a.sin(), 0.16 + 0.12 * (1.0 - f), 0.22 * (f * PI + t * 0.4).sin(), a_xw, a_yz, 2.7);
        p.seg3(p_base[0], p_base[1], p_base[2], p_tip[0], p_tip[1], p_tip[2], 0.34);
        p.dot3(p_tip[0], p_tip[1], p_tip[2], 0.011, 0.78);
    }
    p.dot3(0.0, 0.0, 0.04, 0.024, 1.0);
}

fn bouw_orchidee(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.7, 1.4);
    let hp = math.harmonic_p.max(1) as f64;
    let hq = math.harmonic_q.max(1) as f64;
    let a_xw = 0.32 * (t * 0.22).sin();
    let a_yz = 0.22 * (t * 0.18).cos();

    let draw_petal = |p: &mut Projector3D<'_>, base_ang: f64, len: f64, width: f64, tilt_z: f64, ruffle_amp: f64, w_col: f64, phase_w: f64| {
        let (s_a, c_a) = base_ang.sin_cos();
        let u_steps = 18usize;
        let v_lines = [-1.0_f64, -0.5, 0.0, 0.5, 1.0];
        let mut grid: Vec<Vec<[f64; 3]>> = Vec::with_capacity(5);
        for &vn in &v_lines {
            let mut curve = Vec::with_capacity(u_steps + 1);
            for ui in 0..=u_steps {
                let u = ui as f64 / u_steps as f64;
                let env = (u.powf(0.72) * PI).sin();
                let lx = u * len * phi_ratio;
                let ly = vn * width * env * (1.0 + 0.18 * (u * PI * 2.0).sin());
                let ruffle = ruffle_amp * vn * vn * (u * PI * (hp + 1.0) + t * 0.9).sin() * u;
                let lz = tilt_z * u * u + 0.16 * (u * u - ly * ly * 2.2) + ruffle;
                let x4 = (lx * c_a - ly * s_a) * 0.78;
                let y4 = (lx * s_a + ly * c_a) * 0.78;
                let z4 = lz * 0.78;
                let w4 = 0.28 * (u * PI + phase_w + t * 0.35).sin() * (0.4 + 0.6 * vn.abs());
                curve.push(rot_proj_4d(x4, y4, z4, w4, a_xw, a_yz, 2.75));
            }
            p.poly3(&curve, if vn.abs() > 0.9 { w_col } else { w_col * 0.52 }, false);
            grid.push(curve);
        }
        let mut rib = Vec::with_capacity(5);
        let mut ui = 3;
        while ui < u_steps {
            rib.clear();
            for row in &grid {
                rib.push(row[ui]);
            }
            p.poly3(&rib, w_col * 0.34, false);
            ui += 3;
        }
    };

    for i in 0..3 {
        let a = PI * 0.5 + (i as f64 * TAU) / 3.0;
        draw_petal(p, a, 0.86, 0.22, -0.18, 0.05, 0.58, i as f64 * 1.1);
    }
    draw_petal(p, 0.46, 0.80, 0.34, 0.10, 0.09, 0.72, 0.6);
    draw_petal(p, PI - 0.46, 0.80, 0.34, 0.10, 0.09, 0.72, -0.6);

    let n_u = 14usize;
    let n_v = 14usize;
    let r_max = 0.88;
    let mut pts = vec![vec![[0.0; 3]; n_v + 1]; n_u + 1];
    for iu in 0..=n_u {
        let u = -r_max + (2.0 * r_max * iu as f64) / n_u as f64;
        for iv in 0..=n_v {
            let v = -r_max + (2.0 * r_max * iv as f64) / n_v as f64;
            let ex = (u - (u * u * u) / 3.0 + u * v * v) * 0.32;
            let ey = (v - (v * v * v) / 3.0 + v * u * u) * 0.32 - 0.32;
            let ez = (u * u - v * v) * 0.24 + 0.18;
            let ew = 0.24 * ((u * u + v * v) * hq * 0.5 + t * 0.5).sin();
            pts[iu][iv] = rot_proj_4d(ex, ey, ez, ew, a_xw * 1.4, a_yz, 2.7);
        }
    }
    for iu in (0..=n_u).step_by(2) {
        p.poly3(&pts[iu], 0.48, false);
    }
    let mut col = Vec::with_capacity(n_u + 1);
    for iv in (0..=n_v).step_by(2) {
        col.clear();
        for iu in 0..=n_u {
            col.push(pts[iu][iv]);
        }
        p.poly3(&col, 0.42, false);
    }

    for k in 0..12 {
        let a = (k as f64 / 12.0) * TAU + t * 0.2;
        let p1 = rot_proj_4d(0.06 * a.cos(), 0.06 * a.sin(), 0.02, 0.0, a_xw, a_yz, 2.65);
        let p2 = rot_proj_4d(0.14 * a.cos(), 0.14 * a.sin() + 0.08, 0.30, 0.18 * a.sin(), a_xw, a_yz, 2.65);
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
    let scale_cy = 0.50 * (math.phi / PHI_CONST).clamp(0.7, 1.4);
    let xi_steps = 8usize;
    let eta_steps = 10usize;
    let rec = math.recursion.clamp(1, 5) as usize;
    let max_sheets = (n * n).min(rec * 6 + 4);

    let mut grid = vec![vec![[0.0; 3]; eta_steps + 1]; xi_steps + 1];
    let mut col = Vec::with_capacity(xi_steps + 1);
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
                let xi = -0.82 + (1.64 * i as f64) / xi_steps as f64;
                let ch_x = xi.cosh();
                let sh_x = xi.sinh();
                for j in 0..=eta_steps {
                    let eta = (PI * 0.5 * j as f64) / eta_steps as f64;
                    let (se, ce) = eta.sin_cos();
                    let (u1, v1) = c_pow(ch_x * ce, sh_x * se, 2.0 / n as f64);
                    let (u2, v2) = c_pow(sh_x * ce, ch_x * se, 2.0 / n as f64);
                    let z1r = u1 * c1 - v1 * s1;
                    let z1i = u1 * s1 + v1 * c1;
                    let z2r = u2 * c2 - v2 * s2;
                    let z2i = u2 * s2 + v2 * c2;
                    let x4 = z1r * scale_cy;
                    let y4 = z2r * scale_cy;
                    let z4 = (ca * z1i + sa * z2i) * scale_cy;
                    let w4 = (-sa * z1i + ca * z2i) * scale_cy;
                    grid[i][j] = rot_proj_4d(x4, y4, z4, w4, a_xw, a_yz, 3.0);
                }
            }
            for i in (0..=xi_steps).step_by(2) {
                let boost = if i == 0 || i == xi_steps { 1.25 } else { 0.72 };
                p.poly3(&grid[i], w_sheet * boost, false);
            }
            for j in (0..=eta_steps).step_by(2) {
                col.clear();
                for i in 0..=xi_steps {
                    col.push(grid[i][j]);
                }
                let boost = if j == 0 || j == eta_steps { 1.25 } else { 0.65 };
                p.poly3(&col, w_sheet * boost, false);
            }
        }
    }
    p.dot3(0.0, 0.0, 0.0, 0.022, 0.95);
}

fn bouw_zonnebloem_4d(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let g_rad = math.golden_angle * PI / 180.0;
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.75, 1.25);
    let n = 160 + (math.recursion.clamp(1, 5) as usize) * 24;
    let a_xw = t * 0.20;
    let a_yz = 0.25 * (t * 0.16).sin();
    let mut pts = Vec::with_capacity(n);

    for k in 0..n {
        let f = (k as f64 + 0.5) / n as f64;
        let r = 0.64 * f.sqrt();
        let th = k as f64 * g_rad + t * 0.05;
        let dome_z = 0.28 * (f * PI * 0.72).cos() - 0.06;
        let w4 = 0.42 * (f * PI + t * 0.35).sin() * f.sqrt();
        let p3 = rot_proj_4d(r * th.cos(), r * th.sin(), dome_z, w4, a_xw, a_yz, 2.8);
        pts.push(p3);
        if k % 2 == 0 {
            p.dot3(p3[0], p3[1], p3[2], 0.009 + 0.006 * (1.0 - f), 0.58 + 0.35 * (1.0 - f));
        }
    }

    for &(step, w) in &[(8usize, 0.46), (13, 0.56), (21, 0.36)] {
        for k in 0..n.saturating_sub(step) {
            let a = pts[k];
            let b = pts[k + step];
            let pulse = 0.72 + 0.28 * (t * 1.4 - (k as f64 / n as f64) * 8.0).sin();
            p.seg3(a[0], a[1], a[2], b[0], b[1], b[2], w * pulse);
        }
    }

    let ray_count = if math.sym_override >= 3 {
        (math.sym_override as usize * 2).min(42)
    } else {
        34
    };
    let mut left = Vec::with_capacity(9);
    let mut right = Vec::with_capacity(9);
    for i in 0..ray_count {
        let ang = (i as f64 / ray_count as f64) * TAU + t * 0.03;
        let is_outer = i % 2 == 0;
        let r0 = 0.58;
        let r1 = (if is_outer { 0.96 } else { 0.86 }) * phi_ratio;
        let half_spread = (PI / ray_count as f64) * 0.82;
        left.clear();
        right.clear();
        for s_idx in 0..=8 {
            let s = s_idx as f64 / 8.0;
            let rr = r0 + (r1 - r0) * s;
            let bw = half_spread * (s * PI).sin();
            let z_curl = -0.14 - 0.14 * s * s + if is_outer { -0.04 } else { 0.04 };
            let w4 = 0.25 * (s * PI + if is_outer { 0.4 } else { -0.4 }).sin();
            left.push(rot_proj_4d(rr * (ang - bw).cos(), rr * (ang - bw).sin(), z_curl, w4, a_xw, a_yz, 2.8));
            right.push(rot_proj_4d(rr * (ang + bw).cos(), rr * (ang + bw).sin(), z_curl, w4, a_xw, a_yz, 2.8));
        }
        let w = if is_outer { 0.62 } else { 0.46 };
        p.poly3(&left, w, false);
        p.poly3(&right, w, false);
    }
}

fn bouw_passiebloem(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let n_tepals = if math.sym_override >= 3 {
        math.sym_override.min(20) as usize
    } else {
        10
    };
    let n_corona = (n_tepals * 5).max(24);
    let hp = math.harmonic_p.max(1) as f64;
    let hq = math.harmonic_q.max(1) as f64;
    let a_xw = t * 0.22;
    let a_yz = 0.30 * (t * 0.17).sin();

    let mut l_pts = Vec::with_capacity(11);
    let mut r_pts = Vec::with_capacity(11);
    let mut m_pts = Vec::with_capacity(6);

    for i in 0..n_tepals {
        let ang = (i as f64 / n_tepals as f64) * TAU + t * 0.025;
        let is_petal = i % 2 == 1;
        let r0 = 0.24;
        let r1 = if is_petal { 0.90 } else { 0.95 };
        let z_base = if is_petal { -0.08 } else { -0.15 };
        let half_a = (PI / n_tepals as f64) * if is_petal { 0.68 } else { 0.56 };
        l_pts.clear();
        r_pts.clear();
        m_pts.clear();
        for s_idx in 0..=10 {
            let s = s_idx as f64 / 10.0;
            let rr = r0 + (r1 - r0) * s;
            let bw = half_a * (s.powf(0.78) * PI).sin();
            let zz = z_base - 0.14 * s * s + 0.04 * (s * PI).sin();
            let w4 = 0.22 * (s * PI + if is_petal { 0.5 } else { -0.5 } + t * 0.3).sin();
            l_pts.push(rot_proj_4d(rr * (ang - bw).cos(), rr * (ang - bw).sin(), zz, w4, a_xw, a_yz, 2.8));
            r_pts.push(rot_proj_4d(rr * (ang + bw).cos(), rr * (ang + bw).sin(), zz, w4, a_xw, a_yz, 2.8));
            if s_idx % 2 == 0 {
                m_pts.push(rot_proj_4d(rr * ang.cos(), rr * ang.sin(), zz + 0.02, w4, a_xw, a_yz, 2.8));
            }
        }
        p.poly3(&l_pts, 0.58, false);
        p.poly3(&r_pts, 0.58, false);
        p.poly3(&m_pts, 0.30, false);
    }

    let mut c_pts = Vec::with_capacity(13);
    for i in 0..n_corona {
        let ang = (i as f64 / n_corona as f64) * TAU - t * 0.04;
        let wave = 0.5 + 0.5 * (ang * hq - t * 1.4).sin();
        c_pts.clear();
        for s_idx in 0..=12 {
            let s = s_idx as f64 / 12.0;
            let rr = 0.18 + 0.58 * s;
            let twist = 0.11 * (s * PI * hp + t * 1.1 + i as f64 * 0.4).sin() * s;
            let zz = 0.02 + 0.12 * (s * PI * 1.2).sin() - 0.16 * s * s;
            let w4 = 0.34 * (s * PI * 2.0 + ang * 2.0 - t * 0.45).sin();
            c_pts.push(rot_proj_4d(rr * (ang + twist).cos(), rr * (ang + twist).sin(), zz, w4, a_xw, a_yz, 2.75));
        }
        p.poly3(&c_pts, 0.36 + 0.28 * wave, false);
        if let Some(&tip) = c_pts.last() {
            p.dot3(tip[0], tip[1], tip[2], 0.008, 0.65 + 0.3 * wave);
        }
    }

    p.ring_xy(0.0, 0.0, 0.02, 0.22, 0.56, 48, 0.0);
    p.ring_xy(0.0, 0.0, 0.04, 0.42, 0.42, 56, 0.0);
    p.seg3(0.0, 0.0, -0.14, 0.0, 0.0, 0.34, 0.78);

    let mut arm = Vec::with_capacity(9);
    for k in 0..5 {
        let a = (k as f64 / 5.0) * TAU + t * 0.08;
        arm.clear();
        for s in 0..=8 {
            let u = s as f64 / 8.0;
            arm.push([0.32 * u * a.cos(), 0.32 * u * a.sin(), 0.24 + 0.08 * (u * PI).sin() - 0.06 * u * u]);
        }
        p.poly3(&arm, 0.68, false);
        if let Some(&tip) = arm.last() {
            p.dot3(tip[0], tip[1], tip[2], 0.020, 0.92);
        }
    }
    for k in 0..3 {
        let a = (k as f64 / 3.0) * TAU - t * 0.06 + PI / 6.0;
        arm.clear();
        for s in 0..=8 {
            let u = s as f64 / 8.0;
            arm.push([0.24 * u * a.cos(), 0.24 * u * a.sin(), 0.34 + 0.20 * (u * PI * 0.72).sin()]);
        }
        p.poly3(&arm, 0.76, false);
        if let Some(&tip) = arm.last() {
            p.dot3(tip[0], tip[1], tip[2], 0.024, 1.0);
        }
    }
}

fn bouw_dahlia_inf(t: f64, p: &mut Projector3D<'_>, math: MathParams) {
    let alpha = math.dim_alpha.clamp(0.35, 2.2);
    let g_rad = math.golden_angle * PI / 180.0;
    let tiers = math.recursion.clamp(2, 5) as usize;
    let hp = math.harmonic_p.max(1) as f64;
    let total = 36 + tiers * 18;
    let a_xw = t * 0.19;
    let a_yz = t * 0.13;
    let phi_ratio = (math.phi / PHI_CONST).clamp(0.7, 1.4);

    let mut upper = Vec::with_capacity(11);
    let mut lower = Vec::with_capacity(11);

    for k in 0..total {
        let f = (k + 1) as f64 / total as f64;
        let spec_scale = f.powf(0.52 / alpha.sqrt());
        let freq = PRIMES[k % PRIMES.len()].sqrt();
        let ang = k as f64 * g_rad + t * 0.04 * freq * 0.12;
        let r0 = 0.08 + 0.42 * spec_scale;
        let len = (0.18 + 0.34 * spec_scale) * phi_ratio;
        let z_base = 0.34 * (1.0 - spec_scale) - 0.14;
        let tube_w = 0.045 + 0.055 * spec_scale;
        let breath = 0.08 * (t * 0.42 * freq + k as f64 * 0.5).sin();
        let (s_a, c_a) = ang.sin_cos();
        let tx = -s_a;
        let ty = c_a;

        upper.clear();
        lower.clear();
        let steps = 10usize;
        for s_idx in 0..=steps {
            let s = s_idx as f64 / steps as f64;
            let arch = (s * PI).sin();
            let rr = r0 + len * s;
            let roll = tube_w * arch.powf(0.72) * (1.0 + 0.25 * (s * PI * hp).cos());
            let zz = z_base + (0.16 * (1.0 - f) - 0.22 * f) * s * s + 0.08 * arch + breath * s;
            let w4 = 0.36 * (s * PI + t * 0.18 * freq + k as f64 * 0.3).sin()
                * (1.0 / (1.0 + (k % 8) as f64)).powf(alpha * 0.5);
            upper.push(rot_proj_4d(rr * c_a + tx * roll, rr * s_a + ty * roll, zz + 0.03 * arch, w4, a_xw, a_yz, 2.85));
            lower.push(rot_proj_4d(rr * c_a - tx * roll, rr * s_a - ty * roll, zz - 0.03 * arch, -w4 * 0.6, a_xw, a_yz, 2.85));
        }
        let w_line = 0.44 + 0.36 * (1.0 - f);
        p.poly3(&upper, w_line, false);
        p.poly3(&lower, w_line * 0.85, false);
        let tu = upper[steps];
        let tl = lower[steps];
        p.seg3(tu[0], tu[1], tu[2], tl[0], tl[1], tl[2], w_line * 1.1);
    }
    p.dot3(0.0, 0.0, 0.22, 0.025, 1.0);
    p.ring_xy(0.0, 0.0, 0.18, 0.09, 0.64, 32, 0.0);
}

pub fn bouw_bloem(id: u32, t: f64, buf: &mut GeomBuf, cam: CamState, math: MathParams, opts: ProjOpts) {
    let mut p = Projector3D::new(buf, cam, math, opts);
    let t_eff = t * math.prime_clock;
    match id {
        0 => bouw_lotus_4d(t_eff, &mut p, math),
        1 => bouw_orchidee(t_eff, &mut p, math),
        2 => bouw_calabi_yau_roos(t_eff, &mut p, math),
        3 => bouw_zonnebloem_4d(t_eff, &mut p, math),
        4 => bouw_passiebloem(t_eff, &mut p, math),
        5 => bouw_dahlia_inf(t_eff, &mut p, math),
        _ => bouw_lotus_4d(t_eff, &mut p, math),
    }
}
