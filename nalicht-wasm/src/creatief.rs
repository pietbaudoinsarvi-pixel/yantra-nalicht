// Lichtsmidse Geometrische Transformaties, 2D-naar-3D Lifter & Vrije Grootheden-Kruisbestuiving in pure Rust.

use crate::camera::{
    clamp, CamState, GeomBuf, MathParams, ProjOpts, Projector3D, MAX_CIRS, MAX_SEGS, PI, TAU,
};

/// Lift een bestaande 2D-buffer (bijv. 24 Yantra's of Sefirot) naar echte 3D-ruimte
/// met camera, niet-Euclidische ruimtekromming κ, torsie, 4D-hyperrotatie en optioneel radiaal kernmasker.
pub fn lift_2d_buffer(
    src: &GeomBuf,
    dst: &mut GeomBuf,
    cam: CamState,
    math: MathParams,
    opts: ProjOpts,
    dome_lift: f64,
    radial_inner_mask: f64,
) {
    let is_flat_identity = cam.yaw.abs() < 1e-4
        && cam.pitch.abs() < 1e-4
        && cam.roll.abs() < 1e-4
        && (cam.zoom - 1.0).abs() < 1e-4
        && math.curvature.abs() < 1e-4
        && opts.extra_torsion_rad.abs() < 1e-5
        && opts.hyper_angle.abs() < 1e-5
        && dome_lift.abs() < 1e-4
        && radial_inner_mask <= 0.0
        && !opts.append
        && (opts.scale - 1.0).abs() < 1e-5
        && (opts.weight - 1.0).abs() < 1e-5;

    if is_flat_identity {
        dst.copy_from(src);
        let zn = clamp(0.5 - opts.z_offset * 0.32, 0.0, 1.0) as f32;
        dst.seg_depth[..dst.seg_count * 2].fill(zn);
        dst.cir_depth[..dst.cir_count].fill(zn);
        dst.has_depth = true;
        return;
    }

    let tilted = cam.pitch.abs() > 0.08
        || cam.yaw.abs() > 0.08
        || math.curvature.abs() > 0.04
        || opts.extra_torsion_rad.abs() > 0.04
        || opts.hyper_angle.abs() > 0.04;

    let mut p = Projector3D::new(dst, cam, math, opts);

    for i in 0..src.seg_count {
        let o = i * 5;
        let x1 = src.seg[o] as f64;
        let y1 = src.seg[o + 1] as f64;
        let x2 = src.seg[o + 2] as f64;
        let y2 = src.seg[o + 3] as f64;
        let mut w = src.seg[o + 4] as f64;

        if radial_inner_mask > 0.0 {
            let mr = (0.5 * (x1 + x2)).hypot(0.5 * (y1 + y2));
            if mr < radial_inner_mask * 0.72 {
                continue;
            }
            if mr < radial_inner_mask {
                let u = (mr - radial_inner_mask * 0.72) / (radial_inner_mask * 0.28);
                w *= u * u * (3.0 - 2.0 * u);
            }
        }
        let z1 = dome_lift * (1.0 - (x1 * x1 + y1 * y1).min(1.5));
        let z2 = dome_lift * (1.0 - (x2 * x2 + y2 * y2).min(1.5));
        p.seg3(x1, y1, z1, x2, y2, z2, w);
    }

    for i in 0..src.cir_count {
        let o = i * 4;
        let cx = src.cir[o] as f64;
        let cy = src.cir[o + 1] as f64;
        let r = src.cir[o + 2] as f64;
        let w = src.cir[o + 3] as f64;
        if radial_inner_mask > 0.0 && (cx.hypot(cy) + r * 0.5) < radial_inner_mask * 0.75 {
            continue;
        }
        let cz = dome_lift * (1.0 - (cx * cx + cy * cy).min(1.5));
        if tilted && r > 0.045 {
            let steps = ((r * 52.0).round() as usize).clamp(18, 56);
            p.ring_xy(cx, cy, cz, r, w * 0.86, steps, 0.0);
        } else {
            p.dot3(cx, cy, cz, r, w);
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
    let sample_pts = |buf: &GeomBuf, target_n: usize| -> Vec<[f64; 2]> {
        let mut pts = Vec::with_capacity(target_n);
        if buf.seg_count > 0 {
            let step = (buf.seg_count / target_n.max(1)).max(1);
            let mut i = 0;
            while i < buf.seg_count && pts.len() < target_n {
                let o = i * 5;
                pts.push([
                    0.5 * (buf.seg[o] + buf.seg[o + 2]) as f64,
                    0.5 * (buf.seg[o + 1] + buf.seg[o + 3]) as f64,
                ]);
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
                pts.push([buf.cir[o] as f64 + ang.cos() * r, buf.cir[o + 1] as f64 + ang.sin() * r]);
                i += step;
            }
        }
        pts.sort_by(|a, b| a[1].atan2(a[0]).total_cmp(&b[1].atan2(b[0])));
        pts
    };

    let a_pts = sample_pts(buf_a, n_a);
    let b_pts = sample_pts(buf_b, n_b);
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
        for j in 0..a_pts.len() {
            if sc >= MAX_SEGS { break; }
            let p1 = proj(a_pts[j], b_pts[k]);
            let p2 = proj(a_pts[(j + 1) % a_pts.len()], b_pts[k]);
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
        }
        k += stride_b;
    }

    let stride_a = (a_pts.len() / 8).max(1);
    let mut j = 0;
    while j < a_pts.len() {
        for k in 0..b_pts.len() {
            if sc >= MAX_SEGS { break; }
            let p1 = proj(a_pts[j], b_pts[k]);
            let p2 = proj(a_pts[j], b_pts[(k + 1) % b_pts.len()]);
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
