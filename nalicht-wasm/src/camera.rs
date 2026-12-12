// 3D / 4D / ∞D Camera, Niet-Euclidische Ruimtekromming (H³ <-> R³ <-> S³),
// Wiskundige Basiseenheden & Zero-Copy Buffer-Projector in pure Rust.

use core::f64::consts::PI as PI64;

pub const PI: f64 = PI64;
pub const TAU: f64 = PI64 * 2.0;
pub const PHI_CONST: f64 = 1.6180339887498948482;
pub const GOLDEN_ANGLE_DEG: f64 = 137.50776405003785;

pub const MAX_SEGS: usize = 12_000;
pub const MAX_CIRS: usize = 8_000;

/// Eén vooraf gealloceerd geometrie-kanaal in WASM lineair geheugen.
/// WebGL2 leest deze `f32`-slices rechtstreeks zonder kopieën (zero-copy!).
pub struct GeomBuf {
    pub seg: Vec<f32>,       // MAX_SEGS * 5: [x1, y1, x2, y2, w]
    pub seg_depth: Vec<f32>, // MAX_SEGS * 2: [z1, z2]
    pub cir: Vec<f32>,       // MAX_CIRS * 4: [cx, cy, r, w]
    pub cir_depth: Vec<f32>, // MAX_CIRS * 1: [z]
    pub seg_count: usize,
    pub cir_count: usize,
    pub has_depth: bool,
    pub verloren: usize,
}

impl GeomBuf {
    pub fn new() -> Self {
        Self {
            seg: vec![0.0; MAX_SEGS * 5],
            seg_depth: vec![0.45; MAX_SEGS * 2],
            cir: vec![0.0; MAX_CIRS * 4],
            cir_depth: vec![0.45; MAX_CIRS],
            seg_count: 0,
            cir_count: 0,
            has_depth: false,
            verloren: 0,
        }
    }

    pub fn clear(&mut self) {
        self.seg_count = 0;
        self.cir_count = 0;
        self.has_depth = false;
        self.verloren = 0;
    }

    pub fn copy_from(&mut self, src: &GeomBuf) {
        let sc = src.seg_count.min(MAX_SEGS);
        let cc = src.cir_count.min(MAX_CIRS);
        self.seg[..sc * 5].copy_from_slice(&src.seg[..sc * 5]);
        self.seg_depth[..sc * 2].copy_from_slice(&src.seg_depth[..sc * 2]);
        self.cir[..cc * 4].copy_from_slice(&src.cir[..cc * 4]);
        self.cir_depth[..cc].copy_from_slice(&src.cir_depth[..cc]);
        self.seg_count = sc;
        self.cir_count = cc;
        self.has_depth = src.has_depth;
        self.verloren = src.verloren;
    }
}

#[derive(Clone, Copy, Debug)]
pub struct CamState {
    pub yaw: f64,
    pub pitch: f64,
    pub roll: f64,
    pub zoom: f64,
    pub persp: f64,
    pub relief: f64,
    pub turntable_z: bool, // true = Z-up (tempels, bloemen, Z-up goden), false = Y-up
    pub hyper_plane: u32,  // 0 = xw, 1 = yw, 2 = zw
    pub meta_flow_mode: u32, // 0 = uit, 1 = wierook, 2 = inkt-water, 3 = plasma, 4 = nevel, 5 = vloeibaar-goud
    pub meta_flow_amt: f64,  // 0.0..=1.0 (3D divergentievrije Beltrami + symmetrische meta-geometrie stroming)
    pub meta_flow_time: f64,
}

impl Default for CamState {
    fn default() -> Self {
        Self {
            yaw: 0.0,
            pitch: 0.0,
            roll: 0.0,
            zoom: 1.0,
            persp: 0.55,
            relief: 1.0,
            turntable_z: false,
            hyper_plane: 0,
            meta_flow_mode: 0,
            meta_flow_amt: 0.0,
            meta_flow_time: 0.0,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct MathParams {
    pub sym_override: u32,  // 0 = volg wereld, 3..=32 = override N
    pub phi: f64,           // 1.05..=2.75
    pub curvature: f64,     // -1.5..=+1.5 (H³ <-> R³ <-> S³)
    pub dim_alpha: f64,     // 0.35..=2.40
    pub harmonic_p: u32,    // 1..=13
    pub harmonic_q: u32,    // 1..=17
    pub recursion: u32,     // 1..=5
    pub golden_angle: f64,  // 110..=160 graden
    pub prime_clock: f64,   // 0.2..=2.4
}

impl Default for MathParams {
    fn default() -> Self {
        Self {
            sym_override: 0,
            phi: PHI_CONST,
            curvature: 0.0,
            dim_alpha: 1.0,
            harmonic_p: 3,
            harmonic_q: 5,
            recursion: 3,
            golden_angle: GOLDEN_ANGLE_DEG,
            prime_clock: 1.0,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct ProjOpts {
    pub scale: f64,
    pub weight: f64,
    pub append: bool,
    pub z_offset: f64,
    pub extra_torsion_rad: f64,
    pub hyper_angle: f64,
    pub focal_dist: f64,
    pub guard_lim: f64,
    pub use_relief: bool,
}

impl Default for ProjOpts {
    fn default() -> Self {
        Self {
            scale: 1.0,
            weight: 1.0,
            append: false,
            z_offset: 0.0,
            extra_torsion_rad: 0.0,
            hyper_angle: 0.0,
            focal_dist: 2.40,
            guard_lim: 3.2,
            use_relief: true,
        }
    }
}

#[inline]
pub fn clamp(x: f64, lo: f64, hi: f64) -> f64 {
    x.max(lo).min(hi)
}

#[inline]
pub fn smoothstep(lo: f64, hi: f64, x: f64) -> f64 {
    let u = clamp((x - lo) / (hi - lo), 0.0, 1.0);
    u * u * (3.0 - 2.0 * u)
}

#[inline]
pub fn build_cam_matrix(yaw: f64, pitch: f64, roll: f64, turntable_z: bool) -> [f64; 9] {
    let (sy, cy) = yaw.sin_cos();
    let (sx, cx) = pitch.sin_cos();
    let (sz, cz) = roll.sin_cos();
    if turntable_z {
        let a00 = cy;
        let a01 = -sy;
        let a10 = cx * sy;
        let a11 = cx * cy;
        let a12 = sx;
        let a20 = -sx * sy;
        let a21 = -sx * cy;
        let a22 = cx;
        [
            cz * a00 - sz * a10, cz * a01 - sz * a11, -sz * a12,
            sz * a00 + cz * a10, sz * a01 + cz * a11,  cz * a12,
            a20,                 a21,                  a22,
        ]
    } else {
        [
            cz * cy - sz * sx * sy, -sz * cx, cz * sy + sz * sx * cy,
            sz * cy + cz * sx * sy,  cz * cx, sz * sy - cz * sx * cy,
            -cx * sy,                sx,      cx * cy,
        ]
    }
}

#[inline]
fn apply_curvature(x: f64, y: f64, z: f64, kappa: f64) -> [f64; 3] {
    let r2 = x * x + y * y + z * z;
    let r = r2.sqrt();
    if r < 1e-6 {
        return [x, y, z];
    }
    if kappa < 0.0 {
        let k = -kappa;
        let kr = k * r;
        let scale = kr.tanh() / kr;
        let saddle = 0.14 * k * (x * x - y * y) / (1.0 + r2);
        [x * scale * 1.18, y * scale * 1.18, (z * scale + saddle) * 1.12]
    } else {
        let k = kappa;
        let denom = 1.0 + 0.36 * k * r2;
        let dome_z = (z - 0.28 * k * (x * x + y * y)) / denom;
        let s = (1.0 + 0.22 * k) / denom.sqrt();
        [x * s, y * s, dome_z]
    }
}

#[inline]
fn apply_hyper_rot(x: f64, y: f64, z: f64, w: f64, (s, c): (f64, f64), plane: u32) -> [f64; 4] {
    match plane {
        1 => [x, y * c - w * s, z, y * s + w * c],
        2 => [x, y, z * c - w * s, z * s + w * c],
        _ => [x * c - w * s, y, z, x * s + w * c],
    }
}

#[inline]
fn clip_guard_2d(
    x1: f64, y1: f64, z1: f64,
    x2: f64, y2: f64, z2: f64,
    lim: f64,
) -> Option<[f64; 6]> {
    let mut t0 = 0.0_f64;
    let mut t1 = 1.0_f64;
    let dx = x2 - x1;
    let dy = y2 - y1;
    let p = [-dx, dx, -dy, dy];
    let q = [x1 + lim, lim - x1, y1 + lim, lim - y1];
    for i in 0..4 {
        if p[i].abs() < 1e-12 {
            if q[i] < 0.0 {
                return None;
            }
        } else {
            let r = q[i] / p[i];
            if p[i] < 0.0 {
                if r > t1 { return None; }
                if r > t0 { t0 = r; }
            } else {
                if r < t0 { return None; }
                if r < t1 { t1 = r; }
            }
        }
    }
    Some([
        x1 + t0 * dx, y1 + t0 * dy, z1 + t0 * (z2 - z1),
        x1 + t1 * dx, y1 + t1 * dy, z1 + t1 * (z2 - z1),
    ])
}

/// 3D Meta-Geometrie: divergentievrije Beltrami ABC-eigenstroming + N-voudige symmetrische wervel (RK2).
/// Vervormt de 3D-ruimte zelf glad en topologie-behoudend zodat de geometrie meebeweegt als levende vloeistof.
struct MetaFlow {
    k_wave: f64,
    swirl_gain: f64,
    abc_gain: f64,
    buoy_gain: f64,
    ph1: f64,
    ph2: f64,
    ph3: f64,
    n_sym: f64,
    hp: f64,
    hq: f64,
    step: f64,
}

impl MetaFlow {
    fn new(cam: CamState, math: MathParams) -> Option<Self> {
        if cam.meta_flow_mode == 0 || !(cam.meta_flow_amt > 1e-4) {
            return None;
        }
        let (k_wave, omega, swirl_gain, abc_gain, buoy_gain) = match cam.meta_flow_mode {
            1 => (2.3, 0.72, 0.42, 0.48, 0.24), // Wierook: zachte opwaartse krullen
            2 => (2.0, 0.55, 0.78, 0.36, -0.05), // Inkt in Water: zijdezachte N-voudige symmetriewervel
            3 => (3.4, 1.35, 0.62, 0.82, 0.08),  // Plasma: energetische Beltrami-filamenten
            4 => (1.6, 0.44, 0.52, 0.50, 0.03),  // Nevel: brede kosmische ademhalingsgolven
            _ => (2.8, 0.92, 0.85, 0.56, -0.08), // Vloeibaar Metaal: coherente kwikgolven langs symmetrie-assen
        };
        let ph1 = cam.meta_flow_time * omega;
        let breath = 0.62 + 0.38 * (cam.meta_flow_time * 0.48).sin();
        Some(Self {
            k_wave,
            swirl_gain,
            abc_gain,
            buoy_gain,
            ph1,
            ph2: ph1 * 0.78 + 1.1,
            ph3: ph1 * 0.61 + 2.3,
            n_sym: if math.sym_override >= 3 {
                math.sym_override.min(16) as f64
            } else {
                6.0
            },
            hp: math.harmonic_p.max(1) as f64,
            hq: math.harmonic_q.max(1) as f64,
            step: clamp(cam.meta_flow_amt, 0.0, 1.0) * 0.22 * breath,
        })
    }

    fn apply(&self, x: f64, y: f64, z: f64) -> [f64; 3] {
        let Self {
            k_wave,
            swirl_gain,
            abc_gain,
            buoy_gain,
            ph1,
            ph2,
            ph3,
            n_sym,
            hp,
            hq,
            step,
        } = *self;
        let vel = |px: f64, py: f64, pz: f64| -> [f64; 3] {
            // 1. Exact divergentievrije ABC Beltrami-stroming (div v = 0, curl v = k v)
            let bx = (k_wave * pz + ph1).sin() + 0.82 * (k_wave * py - ph2).cos();
            let by = (k_wave * px + ph2).sin() + 0.82 * (k_wave * pz - ph3).cos();
            let bz = (k_wave * py + ph3).sin() + 0.82 * (k_wave * px - ph1).cos();
            // 2. Symmetrie-behoudende 3D azimuthale & harmonische meta-wervel
            let r2 = px * px + py * py;
            let r = r2.sqrt();
            let ang = py.atan2(px);
            let omega_swirl = swirl_gain * (hp * pz * 1.4 - ph1).cos() / (1.0 + 0.65 * r2);
            let sym_wave =
                0.26 * swirl_gain * (n_sym * ang - hq * pz * 0.7 + ph2).sin() / (1.0 + 0.8 * r2);
            let vx =
                abc_gain * bx - omega_swirl * py + sym_wave * (if r > 1e-4 { px / r } else { 0.0 });
            let vy =
                abc_gain * by + omega_swirl * px + sym_wave * (if r > 1e-4 { py / r } else { 0.0 });
            let vz = abc_gain * bz
                + buoy_gain * (1.0 + 0.45 * (n_sym * ang - ph1).cos()) / (1.0 + 0.7 * r2);
            [vx, vy, vz]
        };

        let v1 = vel(x, y, z);
        let v2 = vel(
            x + 0.5 * step * v1[0],
            y + 0.5 * step * v1[1],
            z + 0.5 * step * v1[2],
        );
        [x + step * v2[0], y + step * v2[1], z + step * v2[2]]
    }
}

/// Camera and screen coordinates of a world vertex. Near-plane intersections
/// are segment-specific and never overwrite the shared endpoint.
#[derive(Clone, Copy, Default)]
pub struct ProjectedPt {
    view: [f64; 3],
    screen: [f64; 4],
    valid: bool,
    inside: bool,
}

pub struct Projector3D<'a> {
    buf: &'a mut GeomBuf,
    mat: [f64; 9],
    scale: f64,
    weight: f64,
    zoom: f64,
    focal: f64,
    relief: f64,
    z_offset: f64,
    kappa: f64,
    torsion: f64,
    hyper_rotation: (f64, f64),
    hyper_plane: u32,
    has_deformation: bool,
    has_relief: bool,
    has_curv: bool,
    has_torsion: bool,
    has_hyper: bool,
    guard_lim: f64,
    meta_flow: Option<MetaFlow>,
}

impl<'a> Projector3D<'a> {
    pub fn new(buf: &'a mut GeomBuf, cam: CamState, math: MathParams, opts: ProjOpts) -> Self {
        if !opts.append {
            buf.clear();
        }
        buf.has_depth = true;
        let mat = build_cam_matrix(cam.yaw, cam.pitch, cam.roll, cam.turntable_z);
        let meta_flow = MetaFlow::new(cam, math);
        let has_hyper = opts.hyper_angle.abs() > 1e-5;
        let has_torsion = opts.extra_torsion_rad.abs() > 1e-5;
        let has_curv = math.curvature.abs() > 1e-4;
        Self {
            buf,
            mat,
            scale: opts.scale,
            weight: opts.weight,
            zoom: cam.zoom,
            focal: opts.focal_dist / clamp(cam.persp, 0.0, 1.0).max(0.04),
            relief: if opts.use_relief { cam.relief } else { 1.0 },
            z_offset: opts.z_offset,
            kappa: math.curvature,
            torsion: opts.extra_torsion_rad,
            hyper_rotation: if has_hyper {
                opts.hyper_angle.sin_cos()
            } else {
                (0.0, 1.0)
            },
            hyper_plane: cam.hyper_plane,
            has_relief: opts.use_relief && cam.relief != 1.0,
            has_deformation: has_torsion || has_hyper || has_curv || meta_flow.is_some(),
            has_torsion,
            has_curv,
            has_hyper,
            guard_lim: opts.guard_lim,
            meta_flow,
        }
    }

    #[inline]
    pub fn to_view(&self, wx: f64, wy: f64, wz: f64) -> [f64; 3] {
        let x = wx * self.scale;
        let y = wy * self.scale;
        let mut z = wz * self.scale;
        if self.has_relief {
            z *= self.relief;
        }
        z += self.z_offset;

        let [x, y, z] = if self.has_deformation {
            self.deform(x, y, z)
        } else {
            [x, y, z]
        };
        let m = &self.mat;
        [
            m[0] * x + m[1] * y + m[2] * z,
            m[3] * x + m[4] * y + m[5] * z,
            m[6] * x + m[7] * y + m[8] * z,
        ]
    }

    #[inline(never)]
    fn deform(&self, mut x: f64, mut y: f64, mut z: f64) -> [f64; 3] {
        if let Some(flow) = &self.meta_flow {
            let f = flow.apply(x, y, z);
            x = f[0];
            y = f[1];
            z = f[2];
        }

        if self.has_torsion {
            let r = x.hypot(y);
            let ang = self.torsion * (0.45 * z + 0.38 * r);
            let (st, ct) = ang.sin_cos();
            let tx = x * ct - y * st;
            let ty = x * st + y * ct;
            x = tx;
            y = ty;
        }

        if self.has_hyper {
            let w0 = 0.55 * (x * x + y * y + z * z - 0.65);
            let h = apply_hyper_rot(x, y, z, w0, self.hyper_rotation, self.hyper_plane);
            let w_persp = 1.0 / (1.35 - 0.32 * h[3]).max(0.42);
            x = h[0] * w_persp;
            y = h[1] * w_persp;
            z = h[2] * w_persp;
        }

        if self.has_curv {
            let k = apply_curvature(x, y, z, self.kappa);
            x = k[0];
            y = k[1];
            z = k[2];
        }

        [x, y, z]
    }

    #[inline]
    pub fn proj_view(&self, vx: f64, vy: f64, vz: f64) -> [f64; 4] {
        let d = self.focal;
        let denom = (d - vz).max(0.35);
        let p_factor = d / denom;
        let sx = vx * p_factor * self.zoom;
        let sy = vy * p_factor * self.zoom;
        let z_norm = clamp(0.5 - vz * 0.36, 0.0, 1.0);
        [sx, sy, z_norm, p_factor]
    }

    #[inline]
    pub fn seg3(&mut self, x1: f64, y1: f64, z1: f64, x2: f64, y2: f64, z2: f64, w: f64) {
        if self.buf.seg_count >= MAX_SEGS {
            self.buf.verloren += 1;
            return;
        }
        if !w.is_finite() || w <= 1e-4 {
            return;
        }
        let a = self.project_cached([x1, y1, z1]);
        let b = self.project_cached([x2, y2, z2]);
        if a.valid && b.valid {
            self.write_segment(&a, &b, w);
        }
    }

    #[inline(never)]
    pub fn project_cached(&self, [x, y, z]: [f64; 3]) -> ProjectedPt {
        let valid = x.is_finite() && y.is_finite() && z.is_finite();
        let view = self.to_view(x, y, z);
        let screen = self.proj_view(view[0], view[1], view[2]);
        let inside = view[2] <= self.focal - 0.35
            && screen[0].abs() <= self.guard_lim
            && screen[1].abs() <= self.guard_lim;
        ProjectedPt {
            view,
            screen,
            valid,
            inside,
        }
    }

    #[inline]
    fn intersect_near(&self, a: [f64; 3], b: [f64; 3], near: f64) -> [f64; 4] {
        let t = (near - a[2]) / (b[2] - a[2]);
        self.proj_view(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), near)
    }

    pub fn seg3_proj(&mut self, a: &ProjectedPt, b: &ProjectedPt, w: f64) {
        if self.buf.seg_count >= MAX_SEGS {
            self.buf.verloren += 1;
            return;
        }
        if !a.valid || !b.valid || !w.is_finite() || w <= 1e-4 {
            return;
        }
        self.write_segment(a, b, w);
    }

    #[inline(never)]
    fn write_segment(&mut self, a: &ProjectedPt, b: &ProjectedPt, w: f64) {
        let (c, factors) = if a.inside && b.inside {
            let (x, y) = (a.screen, b.screen);
            // Preserve the original guard interpolation (t=1) and f32 rounding.
            (
                [
                    x[0],
                    x[1],
                    x[2],
                    x[0] + (y[0] - x[0]),
                    x[1] + (y[1] - x[1]),
                    x[2] + (y[2] - x[2]),
                ],
                x[3] + y[3],
            )
        } else {
            let Some(clipped) = self.clip_segment(a, b) else {
                return;
            };
            clipped
        };
        let sc = self.buf.seg_count;
        let avg_z = 0.5 * (c[2] + c[5]);
        let depth_fade = 0.34 + 0.86 * (1.0 - avg_z);
        let pf_clamp = clamp(0.5 * factors, 0.45, 1.55);
        let final_w = w * self.weight * depth_fade * (0.68 + 0.32 * pf_clamp);

        let o = sc * 5;
        self.buf.seg[o..o + 5].copy_from_slice(&[
            c[0] as f32,
            c[1] as f32,
            c[3] as f32,
            c[4] as f32,
            final_w as f32,
        ]);
        let d = sc * 2;
        self.buf.seg_depth[d..d + 2].copy_from_slice(&[c[2] as f32, c[5] as f32]);
        self.buf.seg_count = sc + 1;
    }

    #[inline(never)]
    fn clip_segment(&self, a: &ProjectedPt, b: &ProjectedPt) -> Option<([f64; 6], f64)> {
        let near = self.focal - 0.35;
        let (mut p1, mut p2) = (a.screen, b.screen);
        if a.view[2] > near {
            if b.view[2] > near {
                return None;
            }
            p1 = self.intersect_near(a.view, b.view, near);
        } else if b.view[2] > near {
            p2 = self.intersect_near(b.view, a.view, near);
        }
        let c = clip_guard_2d(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], self.guard_lim)?;
        Some((c, p1[3] + p2[3]))
    }

    pub fn projected_path<'p>(
        &mut self,
        points: impl IntoIterator<Item = &'p ProjectedPt>,
        w: f64,
    ) {
        let mut points = points.into_iter();
        let Some(mut prev) = points.next() else {
            return;
        };
        for next in points {
            self.seg3_proj(prev, next, w);
            prev = next;
        }
    }

    pub fn curve(&mut self, steps: usize, w: f64, closed: bool, at: impl Fn(f64) -> [f64; 3]) {
        if steps == 0 {
            return;
        }
        let first = self.project_cached(at(0.0));
        let mut previous = first;
        let end = if closed { steps - 1 } else { steps };
        for i in 1..=end {
            let next = self.project_cached(at(i as f64 / steps as f64));
            self.seg3_proj(&previous, &next, w);
            previous = next;
        }
        if closed {
            self.seg3_proj(&previous, &first, w);
        }
    }

    pub fn poly3(&mut self, pts: &[[f64; 3]], w: f64, closed: bool) {
        self.polyline(pts.iter().copied(), w, closed);
    }

    pub fn polyline(&mut self, points: impl IntoIterator<Item = [f64; 3]>, w: f64, closed: bool) {
        let mut points = points.into_iter();
        let Some(first) = points.next() else { return };
        let Some(second) = points.next() else { return };
        let first = self.project_cached(first);
        let mut prev = self.project_cached(second);
        self.seg3_proj(&first, &prev, w);
        let mut close = false;
        for point in points {
            let next = self.project_cached(point);
            self.seg3_proj(&prev, &next, w);
            prev = next;
            close = closed;
        }
        if close {
            self.seg3_proj(&prev, &first, w);
        }
    }

    fn ring_samples(
        &mut self,
        steps: usize,
        phase: f64,
        w: f64,
        point: impl Fn(f64, f64) -> [f64; 3],
    ) {
        // Many worlds share these phase-zero rings. Include the original 2*pi
        // sample so seams retain their exact position even under nonlinear flow.
        use std::sync::OnceLock;
        static CIRCLES: [OnceLock<Box<[(f64, f64)]>>; 97] = [const { OnceLock::new() }; 97];
        let angle = |i: usize| phase + (i as f64 / steps as f64) * TAU;
        if phase == 0.0 && steps < CIRCLES.len() {
            let samples =
                CIRCLES[steps].get_or_init(|| (0..=steps).map(|i| angle(i).sin_cos()).collect());
            self.polyline(samples.iter().map(|&(s, c)| point(s, c)), w, false);
        } else {
            self.polyline(
                (0..=steps).map(|i| {
                    let (s, c) = angle(i).sin_cos();
                    point(s, c)
                }),
                w,
                false,
            );
        }
    }

    pub fn ring_xy(&mut self, cx: f64, cy: f64, cz: f64, r: f64, w: f64, steps: usize, phase: f64) {
        if r <= 1e-4 || steps < 3 {
            return;
        }
        self.ring_samples(steps, phase, w, |s, c| [cx + c * r, cy + s * r, cz]);
    }

    pub fn ring_basis(
        &mut self,
        cx: f64, cy: f64, cz: f64,
        ux: f64, uy: f64, uz: f64,
        vx: f64, vy: f64, vz: f64,
        w: f64, steps: usize, phase: f64,
    ) {
        if steps < 3 {
            return;
        }
        self.ring_samples(steps, phase, w, |s, c| {
            [
                cx + ux * c + vx * s,
                cy + uy * c + vy * s,
                cz + uz * c + vz * s,
            ]
        });
    }

    #[inline]
    pub fn dot3(&mut self, x: f64, y: f64, z: f64, r: f64, w: f64) {
        self.dot3_proj(&self.project_cached([x, y, z]), r, w);
    }

    pub fn dot3_proj(&mut self, pt: &ProjectedPt, r: f64, w: f64) {
        if self.buf.cir_count >= MAX_CIRS {
            self.buf.verloren += 1;
            return;
        }
        if !pt.valid || !r.is_finite() || r <= 0.0 || !w.is_finite() {
            return;
        }
        let p = pt.screen;
        if pt.view[2] > self.focal - 0.35
            || p[0].abs() > self.guard_lim
            || p[1].abs() > self.guard_lim
        {
            return;
        }
        let sr = clamp(r * self.scale * p[3] * self.zoom, 0.002, 0.45);
        let depth_fade = 0.45 + 0.65 * (1.0 - p[2]);
        let cc = self.buf.cir_count;
        let o = cc * 4;
        self.buf.cir[o..o + 4].copy_from_slice(&[
            p[0] as f32,
            p[1] as f32,
            sr as f32,
            (w * self.weight * depth_fade) as f32,
        ]);
        self.buf.cir_depth[cc] = p[2] as f32;
        self.buf.cir_count = cc + 1;
    }
}
