// Yantra Nalicht · Pure Rust WebAssembly Engine (Zero-Copy naar WebGL2)
// Beheert alle vooraf gealloceerde 3D-geometriebuffers in WASM lineair geheugen.
//
// Buffer-slots:
// 0 = A (Hoofdvorm A)
// 1 = B (Hoofdvorm B / Tweede grootheid)
// 2 = DUO (4D Clifford-duoprisma)
// 3 = TREE (Laag 0 Kern: Sefirot / Bindu)
// 4 = PERIF (Laag 2 Periferie)
// 5 = MIX_B (Tijdelijke buffer voor tweede grootheid)
// 6 = MIX_OUT (Tijdelijke output voor 3D-morph / harmonie-modulatie)
// 7 = IN_2D (Staging-buffer waarin klassieke 2D Yantra's/Sefirot worden opgetild naar 3D)

pub mod bloemen;
pub mod bron3d;
pub mod camera;
pub mod creatief;
pub mod dimensies;
pub mod goden;
pub mod ijzerwerk;
pub mod tempels;
pub mod tibet_rig;
pub mod tibet_wisdom;
pub mod tibet_wrathful;

use std::cell::RefCell;

use camera::{CamState, GeomBuf, MathParams, ProjOpts, Projector3D, MAX_CIRS, MAX_SEGS};

const NUM_SLOTS: usize = 8;

struct EngineState {
    slots: Vec<GeomBuf>,
    cam: CamState,
    math: MathParams,
}

impl EngineState {
    fn new() -> Self {
        let mut slots = Vec::with_capacity(NUM_SLOTS);
        for _ in 0..NUM_SLOTS {
            slots.push(GeomBuf::new());
        }
        Self {
            slots,
            cam: CamState::default(),
            math: MathParams::default(),
        }
    }
}

thread_local! {
    static ENGINE: RefCell<EngineState> = RefCell::new(EngineState::new());
}

fn with_engine<R>(f: impl FnOnce(&mut EngineState) -> R) -> R {
    ENGINE.with(|e| f(&mut e.borrow_mut()))
}

// =========================================================================
// WASM FFI EXPORTS (Zero-Copy Buffer Pointers & State Setters)
// =========================================================================

#[no_mangle]
pub extern "C" fn wasm_max_segs() -> u32 {
    MAX_SEGS as u32
}

#[no_mangle]
pub extern "C" fn wasm_max_cirs() -> u32 {
    MAX_CIRS as u32
}

#[no_mangle]
pub extern "C" fn wasm_set_camera(
    yaw: f64,
    pitch: f64,
    roll: f64,
    zoom: f64,
    persp: f64,
    relief: f64,
    turntable_z: u32,
    hyper_plane: u32,
) {
    with_engine(|eng| {
        eng.cam = CamState {
            yaw,
            pitch,
            roll,
            zoom,
            persp,
            relief,
            turntable_z: turntable_z != 0,
            hyper_plane,
            meta_flow_mode: eng.cam.meta_flow_mode,
            meta_flow_amt: eng.cam.meta_flow_amt,
            meta_flow_time: eng.cam.meta_flow_time,
        };
    });
}

#[no_mangle]
pub extern "C" fn wasm_set_meta_flow(mode: u32, amt: f64, time: f64) {
    with_engine(|eng| {
        eng.cam.meta_flow_mode = mode;
        eng.cam.meta_flow_amt = amt;
        eng.cam.meta_flow_time = time;
    });
}

#[no_mangle]
pub extern "C" fn wasm_set_math(
    sym_override: u32,
    phi: f64,
    curvature: f64,
    dim_alpha: f64,
    harmonic_p: u32,
    harmonic_q: u32,
    recursion: u32,
    golden_angle: f64,
    prime_clock: f64,
) {
    with_engine(|eng| {
        eng.math = MathParams {
            sym_override,
            phi,
            curvature,
            dim_alpha,
            harmonic_p,
            harmonic_q,
            recursion,
            golden_angle,
            prime_clock,
        };
    });
}

#[no_mangle]
pub extern "C" fn wasm_clear_slot(slot: u32) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].clear());
}

#[no_mangle]
pub extern "C" fn wasm_copy_slot(src: u32, dst: u32) {
    let s = (src as usize).min(NUM_SLOTS - 1);
    let d = (dst as usize).min(NUM_SLOTS - 1);
    if s == d {
        return;
    }
    with_engine(|eng| {
        if s < d {
            let (left, right) = eng.slots.split_at_mut(d);
            right[0].copy_from(&left[s]);
        } else {
            let (left, right) = eng.slots.split_at_mut(s);
            left[d].copy_from(&right[0]);
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_scale_slot_weight(slot: u32, factor: f32) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let b = &mut eng.slots[idx];
        for i in 0..b.seg_count {
            b.seg[i * 5 + 4] *= factor;
        }
        for i in 0..b.cir_count {
            b.cir[i * 4 + 3] *= factor;
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_set_slot_counts(slot: u32, seg_count: u32, cir_count: u32, has_depth: u32) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let b = &mut eng.slots[idx];
        b.seg_count = (seg_count as usize).min(MAX_SEGS);
        b.cir_count = (cir_count as usize).min(MAX_CIRS);
        b.has_depth = has_depth != 0;
    });
}

#[no_mangle]
pub extern "C" fn wasm_seg_ptr(slot: u32) -> *mut f32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].seg.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn wasm_seg_depth_ptr(slot: u32) -> *mut f32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].seg_depth.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn wasm_cir_ptr(slot: u32) -> *mut f32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].cir.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn wasm_cir_depth_ptr(slot: u32) -> *mut f32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].cir_depth.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn wasm_seg_count(slot: u32) -> u32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].seg_count as u32)
}

#[no_mangle]
pub extern "C" fn wasm_cir_count(slot: u32) -> u32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| eng.slots[idx].cir_count as u32)
}

#[no_mangle]
pub extern "C" fn wasm_has_depth(slot: u32) -> u32 {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| if eng.slots[idx].has_depth { 1 } else { 0 })
}

// =========================================================================
// 3D GEOMETRIE-BOUWERS (Tempels, ∞D Ruimtes, 14 Goden, 6 Bloemen, Bindu)
// =========================================================================

fn make_opts(scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64) -> ProjOpts {
    ProjOpts {
        scale,
        weight,
        z_offset,
        extra_torsion_rad: torsion_rad,
        hyper_angle,
        ..ProjOpts::default()
    }
}

#[no_mangle]
pub extern "C" fn wasm_bouw_tempel(
    slot: u32, id: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        tempels::bouw_tempel(id, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_tempel_periferie(
    slot: u32, soort: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        tempels::bouw_tempel_periferie(soort, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, 0.0));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_dimensie(
    slot: u32, id: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        dimensies::bouw_dimensie(id, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_god(
    slot: u32, id: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        goden::bouw_god(id, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_bloem(
    slot: u32, id: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        bloemen::bouw_bloem(id, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_ijzerwerk(
    slot: u32, id: u32, t: f64, scale: f64, weight: f64, z_offset: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        ijzerwerk::bouw_ijzerwerk(id, t, &mut eng.slots[idx], cam, math, make_opts(scale, weight, z_offset, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_tibet(
    slot_a: u32,
    slot_b: u32,
    geo_id: u32,
    t: f64,
    scale: f64,
    weight: f64,
    z_offset: f64,
    torsion_rad: f64,
    hyper_angle: f64,
) {
    let a = slot_a as usize;
    let b = slot_b as usize;
    if a >= NUM_SLOTS || b >= NUM_SLOTS || a == b || geo_id >= 12 {
        return;
    }
    if !(t.is_finite()
        && scale.is_finite()
        && weight.is_finite()
        && z_offset.is_finite()
        && torsion_rad.is_finite()
        && hyper_angle.is_finite())
    {
        return;
    }
    with_engine(|eng| {
        if scale <= 0.0 || weight <= 0.0 {
            eng.slots[a].clear();
            eng.slots[b].clear();
            return;
        }
        let mut cam = eng.cam;
        cam.turntable_z = true;
        let mut math = eng.math;
        let curv = if math.curvature.is_finite() {
            0.18 * math.curvature.clamp(-1.5, 1.5)
        } else {
            0.0
        };
        math.curvature = curv;
        let opts = make_opts(scale, weight, z_offset, torsion_rad, hyper_angle);

        if geo_id < 6 {
            let pose = tibet_wrathful::sample(geo_id, t, math);
            {
                let mut p = Projector3D::new(&mut eng.slots[a], cam, math, opts);
                tibet_wrathful::draw(&mut p, &pose, tibet_rig::Layer::A);
            }
            {
                let mut p = Projector3D::new(&mut eng.slots[b], cam, math, opts);
                tibet_wrathful::draw(&mut p, &pose, tibet_rig::Layer::B);
            }
        } else {
            let pose = tibet_wisdom::sample(geo_id, t, math);
            {
                let mut p = Projector3D::new(&mut eng.slots[a], cam, math, opts);
                tibet_wisdom::draw(&mut p, &pose, tibet_rig::Layer::A);
            }
            {
                let mut p = Projector3D::new(&mut eng.slots[b], cam, math, opts);
                tibet_wisdom::draw(&mut p, &pose, tibet_rig::Layer::B);
            }
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_bindu(
    slot: u32, t: f64, weight: f64, torsion_rad: f64, hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        creatief::bouw_bindu_kern(t, &mut eng.slots[idx], cam, math, make_opts(1.0, weight, 0.0, torsion_rad, hyper_angle));
    });
}

#[no_mangle]
pub extern "C" fn wasm_bouw_sefirot_3d(
    slot: u32,
    active_idx: u32,
    bliksem: f64,
    t: f64,
    scale: f64,
    weight: f64,
    z_offset: f64,
    torsion_rad: f64,
    hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        bron3d::bouw_sefirot_3d(
            active_idx,
            bliksem,
            t,
            &mut eng.slots[idx],
            cam,
            math,
            make_opts(scale, weight, z_offset, torsion_rad, hyper_angle),
        );
    });
}

/// kind_id: 0 = itjing Q6 (Y-up), 1 = sriyantra Meru (Z-up), 2 = girih Muqarnas (Z-up), 3 = indrasnet (Y-up)
#[no_mangle]
pub extern "C" fn wasm_bouw_bron_3d(
    slot: u32,
    kind_id: u32,
    t: f64,
    periphery_mode: u32,
    append: u32,
    scale: f64,
    weight: f64,
    z_offset: f64,
    torsion_rad: f64,
    hyper_angle: f64,
) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    let periph = periphery_mode != 0;
    let mut opts = make_opts(scale, weight, z_offset, torsion_rad, hyper_angle);
    opts.append = append != 0;
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        match kind_id {
            0 => bron3d::bouw_itjing_3d(t, periph, &mut eng.slots[idx], cam, math, opts),
            1 => bron3d::bouw_sriyantra_3d(t, periph, &mut eng.slots[idx], cam, math, opts),
            2 => bron3d::bouw_girih_3d(t, periph, &mut eng.slots[idx], cam, math, opts),
            _ => bron3d::bouw_indrasnet_3d(t, periph, &mut eng.slots[idx], cam, math, opts),
        }
    });
}

// =========================================================================
// 2D-NAAR-3D VOLUMETRISCHE SCULPTOR & LICHTSMIDSE / GROOTHEDEN-MENGER EXPORTS
// =========================================================================

#[no_mangle]
pub extern "C" fn wasm_lift_2d_volumetric(
    src_slot: u32,
    dst_slot: u32,
    mode: u32,
    relief_amp: f64,
    z_plane: f64,
    radial_inner_mask: f64,
    torsion_rad: f64,
    hyper_angle: f64,
) {
    let s = (src_slot as usize).min(NUM_SLOTS - 1);
    let d = (dst_slot as usize).min(NUM_SLOTS - 1);
    if s == d {
        return;
    }
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        let opts = make_opts(1.0, 1.0, z_plane, torsion_rad, hyper_angle);
        if s < d {
            let (left, right) = eng.slots.split_at_mut(d);
            creatief::lift_2d_volumetric(&left[s], &mut right[0], cam, math, opts, mode, relief_amp, radial_inner_mask);
        } else {
            let (left, right) = eng.slots.split_at_mut(s);
            creatief::lift_2d_volumetric(&right[0], &mut left[d], cam, math, opts, mode, relief_amp, radial_inner_mask);
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_lift_2d(
    src_slot: u32,
    dst_slot: u32,
    z_plane: f64,
    dome_lift: f64,
    radial_inner_mask: f64,
    torsion_rad: f64,
    hyper_angle: f64,
) {
    let s = (src_slot as usize).min(NUM_SLOTS - 1);
    let d = (dst_slot as usize).min(NUM_SLOTS - 1);
    if s == d {
        return;
    }
    with_engine(|eng| {
        let (cam, math) = (eng.cam, eng.math);
        let opts = make_opts(1.0, 1.0, z_plane, torsion_rad, hyper_angle);
        if s < d {
            let (left, right) = eng.slots.split_at_mut(d);
            creatief::lift_2d_buffer(&left[s], &mut right[0], cam, math, opts, dome_lift, radial_inner_mask);
        } else {
            let (left, right) = eng.slots.split_at_mut(s);
            creatief::lift_2d_buffer(&right[0], &mut left[d], cam, math, opts, dome_lift, radial_inner_mask);
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_fractale_echos(slot: u32, count: u32, scale_step: f64, twist_rad: f64, fade: f64) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| creatief::pas_fractale_echos_toe(&mut eng.slots[idx], count, scale_step, twist_rad, fade));
}

#[no_mangle]
pub extern "C" fn wasm_chladni(slot: u32, amt: f64, mode: u32, t: f64) {
    let idx = (slot as usize).min(NUM_SLOTS - 1);
    with_engine(|eng| creatief::pas_chladni_vorm_toe(&mut eng.slots[idx], amt, mode, t));
}

#[no_mangle]
pub extern "C" fn wasm_morph_3d(slot_a: u32, slot_b: u32, out_slot: u32, u: f64, swirl_amp: f64) {
    let a = (slot_a as usize).min(NUM_SLOTS - 1);
    let b = (slot_b as usize).min(NUM_SLOTS - 1);
    let o = (out_slot as usize).min(NUM_SLOTS - 1);
    if o == a || o == b {
        return;
    }
    with_engine(|eng| {
        // Veilige borrow via raw pointers op disjuncte indices (a != o && b != o)
        let ptr = eng.slots.as_mut_ptr();
        unsafe {
            let ba = &*ptr.add(a);
            let bb = &*ptr.add(b);
            let bo = &mut *ptr.add(o);
            creatief::morph_buffers_3d(ba, bb, u, bo, swirl_amp);
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_harmonie_mod(slot_a: u32, slot_b: u32, out_slot: u32, mix_amt: f64, t: f64) {
    let a = (slot_a as usize).min(NUM_SLOTS - 1);
    let b = (slot_b as usize).min(NUM_SLOTS - 1);
    let o = (out_slot as usize).min(NUM_SLOTS - 1);
    if o == a || o == b {
        return;
    }
    with_engine(|eng| {
        let hp = eng.math.harmonic_p;
        let hq = eng.math.harmonic_q;
        let ptr = eng.slots.as_mut_ptr();
        unsafe {
            let ba = &*ptr.add(a);
            let bb = &*ptr.add(b);
            let bo = &mut *ptr.add(o);
            creatief::moduleer_harmonie(ba, bb, mix_amt, t, bo, hp, hq);
        }
    });
}

#[no_mangle]
pub extern "C" fn wasm_duoprisma_4d(
    slot_a: u32, slot_b: u32, out_slot: u32, tau: f64, n_a: u32, n_b: u32, weight: f64, scale: f64,
) {
    let a = (slot_a as usize).min(NUM_SLOTS - 1);
    let b = (slot_b as usize).min(NUM_SLOTS - 1);
    let o = (out_slot as usize).min(NUM_SLOTS - 1);
    if o == a || o == b {
        return;
    }
    with_engine(|eng| {
        let ptr = eng.slots.as_mut_ptr();
        unsafe {
            let ba = &*ptr.add(a);
            let bb = &*ptr.add(b);
            let bo = &mut *ptr.add(o);
            creatief::bouw_duoprisma_4d(ba, bb, bo, tau, n_a as usize, n_b as usize, weight, scale);
        }
    });
}

// =========================================================================
// RUST UNIT TESTS (Alle 7 Tempels, 3 ∞D Ruimtes, 14 Goden, 6 Bloemen & Mixer)
// =========================================================================
#[cfg(test)]
mod tests {
    use super::*;

    fn assert_clean_buf(b: &GeomBuf, label: &str) {
        assert!(b.seg_count > 0 || b.cir_count > 0, "{label}: lege buffer");
        assert!(b.seg_count <= MAX_SEGS, "{label}: seg_count overflow");
        assert!(b.cir_count <= MAX_CIRS, "{label}: cir_count overflow");
        for &v in &b.seg[..b.seg_count * 5] {
            assert!(v.is_finite(), "{label}: niet-eindige segmentwaarde");
        }
        for &v in &b.seg_depth[..b.seg_count * 2] {
            assert!(v.is_finite() && (0.0..=1.0).contains(&v), "{label}: ongeldige diepte {v}");
        }
        for &v in &b.cir[..b.cir_count * 4] {
            assert!(v.is_finite(), "{label}: niet-eindige cirkelwaarde");
        }
    }

    #[test]
    fn alle_7_tempels_en_periferieen_renderen_schoon() {
        let mut buf = GeomBuf::new();
        let cam = CamState { yaw: 0.58, pitch: 1.05, turntable_z: true, ..CamState::default() };
        let math = MathParams::default();
        for id in 0..7 {
            tempels::bouw_tempel(id, 3.2, &mut buf, cam, math, ProjOpts::default());
            assert_clean_buf(&buf, &format!("tempel {id}"));
        }
        for soort in 0..3 {
            tempels::bouw_tempel_periferie(soort, 3.2, &mut buf, cam, math, ProjOpts::default());
            assert_clean_buf(&buf, &format!("tempel_periferie {soort}"));
        }
    }

    #[test]
    fn alle_3_oneindigheden_renderen_schoon() {
        let mut buf = GeomBuf::new();
        let cam = CamState { yaw: 0.45, pitch: 0.40, ..CamState::default() };
        let math = MathParams::default();
        for id in 0..3 {
            dimensies::bouw_dimensie(id, 4.1, &mut buf, cam, math, ProjOpts::default());
            assert_clean_buf(&buf, &format!("dimensie {id}"));
        }
    }

    #[test]
    fn alle_14_goden_renderen_schoon() {
        let mut buf = GeomBuf::new();
        let cam = CamState { yaw: 0.42, pitch: 0.55, turntable_z: true, ..CamState::default() };
        let math = MathParams::default();
        for id in 0..14 {
            goden::bouw_god(id, 4.5, &mut buf, cam, math, ProjOpts::default());
            assert_clean_buf(&buf, &format!("god {id}"));
        }
    }

    #[test]
    fn alle_6_bloemen_renderen_schoon_met_kromming() {
        let mut buf = GeomBuf::new();
        let cam = CamState { yaw: 0.44, pitch: 0.72, turntable_z: true, ..CamState::default() };
        let math = MathParams { curvature: -0.85, phi: 1.92, golden_angle: 137.508, ..MathParams::default() };
        for id in 0..6 {
            bloemen::bouw_bloem(id, 3.8, &mut buf, cam, math, ProjOpts::default());
            assert_clean_buf(&buf, &format!("bloem {id}"));
        }
    }

    #[test]
    fn grootheden_menger_en_creatieve_bewerkingen_werken() {
        let mut a = GeomBuf::new();
        let mut b = GeomBuf::new();
        let mut out = GeomBuf::new();
        let cam = CamState { yaw: 0.5, pitch: 0.8, turntable_z: true, ..CamState::default() };
        let math = MathParams::default();
        tempels::bouw_tempel(6, 2.0, &mut a, cam, math, ProjOpts::default()); // Angkor Wat
        bloemen::bouw_bloem(0, 2.0, &mut b, cam, math, ProjOpts::default());  // 4D Clifford-Lotus
        creatief::morph_buffers_3d(&a, &b, 0.5, &mut out, 0.25);
        assert_clean_buf(&out, "morph_3d");
        creatief::moduleer_harmonie(&a, &b, 0.6, 2.0, &mut out, 3, 5);
        assert_clean_buf(&out, "harmonie_mod");
        creatief::bouw_duoprisma_4d(&a, &b, &mut out, 0.6, 16, 14, 0.12, 0.92);
        assert_clean_buf(&out, "duoprisma_4d");
        creatief::pas_chladni_vorm_toe(&mut a, 0.7, 5, 2.0);
        creatief::pas_fractale_echos_toe(&mut a, 2, 0.618, 0.24, 0.68);
        assert_clean_buf(&a, "chladni_plus_echos");
    }

    #[test]
    fn alle_12_tibet_werelden_leven_en_blijven_schoon() {
        let cam = CamState {
            yaw: 3.10,
            pitch: 1.20,
            zoom: 1.02,
            persp: 0.78,
            turntable_z: true,
            ..CamState::default()
        };
        let math = MathParams::default();
        wasm_set_camera(cam.yaw, cam.pitch, cam.roll, cam.zoom, cam.persp, cam.relief, 1, 0);
        wasm_set_math(
            math.sym_override,
            math.phi,
            math.curvature,
            math.dim_alpha,
            math.harmonic_p,
            math.harmonic_q,
            math.recursion,
            math.golden_angle,
            math.prime_clock,
        );
        for id in 0..12 {
            let mut prev_sig = 0.0_f64;
            let mut moved = false;
            for &t in &[0.8_f64, 3.4, 6.0, 8.6, 10.4] {
                wasm_bouw_tibet(0, 1, id, t, 0.98, 1.0, 0.0, 0.0, 0.0);
                with_engine(|eng| {
                    let ba = &eng.slots[0];
                    let bb = &eng.slots[1];
                    assert_clean_buf(ba, &format!("tibet {id} A t={t}"));
                    assert_clean_buf(bb, &format!("tibet {id} B t={t}"));
                    assert_eq!(ba.verloren, 0, "tibet {id} A t={t}: verloren segs {}", ba.verloren);
                    assert_eq!(bb.verloren, 0, "tibet {id} B t={t}: verloren segs {}", bb.verloren);
                    let sig: f64 = ba.seg[..ba.seg_count.min(40) * 5]
                        .iter()
                        .chain(bb.seg[..bb.seg_count.min(40) * 5].iter())
                        .map(|&v| v as f64)
                        .sum();
                    if t > 1.0 && (sig - prev_sig).abs() > 1e-3 {
                        moved = true;
                    }
                    prev_sig = sig;
                });
            }
            assert!(moved, "tibet {id}: geen zichtbare beweging tussen fasen!");
        }
    }
}
