//! Animated sculpture for the six wisdom worlds. Coordinates are Z-up,
//! facing +Y. A single phase drives both the figures and their effects.
use crate::camera::{MathParams, PHI_CONST, PI, TAU};
use crate::tibet_rig::{
    basis_from, draw_flame_aureole, draw_flaming_sword, draw_hand_mudra, draw_head,
    draw_lotus_throne, draw_prayer_flags, draw_quadruped_body, draw_quadruped_head,
    draw_quadruped_leg, draw_scarf_ribbon, draw_stupa, draw_tapered_limb, draw_torso,
    draw_utpala_lotus, line, local_point, ring, rot_x, rot_y, rot_z, smoothstep, solve_ik2,
    sword_tip, tibet_clock, v_add, v_lerp, v_mul, v_sub, v_unit, Beast, Crown, Frame, Ik2, Layer,
    Mudra, Point, P,
};

const X: Point = [1., 0., 0.];
const Y: Point = [0., 1., 0.];
const Z: Point = [0., 0., 1.];

pub(crate) struct Pose {
    phase: f64,
    world: World,
}

enum World {
    Manjushri {
        body: Figure,
        sword: Ik2,
    },
    Chenrezig {
        body: Figure,
        bow: f64,
    },
    Tara {
        body: Figure,
        reach: Ik2,
        step: f64,
    },
    Kalachakra,
    Milarepa {
        body: Figure,
        listen: f64,
        flight: f64,
    },
    Yama {
        bite: f64,
    },
    Empty,
}

#[derive(Clone, Copy)]
struct Figure {
    pelvis: Point,
    chest: Point,
    neck: Point,
    gaze: Point,
    scale: f64,
}

impl Figure {
    fn new(pelvis: Point, scale: f64, yaw: f64, nod: f64, breath: f64) -> Self {
        let gaze = rot_z(rot_x(Y, nod), yaw);
        let chest = v_add(pelvis, [0., -0.035 * scale, scale * (0.50 + breath)]);
        Self {
            pelvis,
            chest,
            neck: v_add(chest, v_mul(Z, 0.10 * scale)),
            gaze,
            scale,
        }
    }

    fn shoulder(self, side: f64) -> Point {
        v_add(self.chest, v_mul(self.right(), side * 0.235 * self.scale))
    }

    fn right(self) -> Point {
        basis_from(self.gaze, Z).right
    }

    fn arm(self, side: f64, target: Point) -> Ik2 {
        let root = self.shoulder(side);
        let pole = v_add(root, [side * self.scale * 0.45, 0.10, -0.36]);
        solve_ik2(root, target, pole, 0.34 * self.scale, 0.32 * self.scale)
    }

    fn torso(self, p: &mut P<'_>, wrathful: bool, w: f64) {
        draw_torso(
            p,
            self.pelvis,
            self.chest,
            self.gaze,
            self.right(),
            self.scale,
            wrathful,
            w,
        );
    }

    fn head(self, p: &mut P<'_>, crown: Crown, wrathful: bool, w: f64) {
        draw_head(
            p,
            self.neck,
            self.gaze,
            Z,
            0.135 * self.scale,
            wrathful,
            crown,
            w,
        );
    }

    fn scarf(self, p: &mut P<'_>, time: f64, w: f64) {
        draw_scarf_ribbon(
            p,
            self.shoulder(-1.),
            self.shoulder(1.),
            time,
            [0.26, -0.34, 0.18],
            0.22,
            w,
        );
    }
}

pub(crate) fn sample(geo_id: u32, t: f64, math: MathParams) -> Pose {
    let period = match geo_id {
        6 | 10 => 10.8,
        7 => 11.6,
        8 => 10.,
        9 => 12.,
        11 => 10.4,
        _ => {
            return Pose {
                phase: 0.,
                world: World::Empty,
            }
        }
    };
    let phase = tibet_clock(t, period, math);
    let breath = 0.018 * (2. * TAU * phase).sin();
    let world = match geo_id {
        6 => {
            let body = manjushri_body(phase);
            World::Manjushri {
                body,
                sword: sword_arm(body, phase),
            }
        }
        7 => {
            let bow = envelope(phase, 0.74, 0.82, 0.89, 0.99);
            let body = Figure::new([0., 0., -0.22], 0.88, 0., -0.35 * bow, breath);
            World::Chenrezig { body, bow }
        }
        8 => {
            let step = envelope(phase, 0.23, 0.43, 0.89, 1.);
            let body = Figure::new(
                [0.04 * step, 0., -0.18 - 0.03 * step],
                0.92,
                -0.08 * step,
                0.04,
                breath,
            );
            let reach = body.arm(1., tara_reach(body, phase));
            World::Tara { body, reach, step }
        }
        9 => World::Kalachakra,
        10 => {
            let listen = envelope(phase, 0.20, 0.30, 0.48, 0.60);
            let flight = envelope(phase, 0.49, 0.65, 0.65, 0.87);
            let crossing = envelope(phase, 0.49, 0.68, 0.70, 0.87);
            let body = Figure::new(
                [-0.54 + 1.02 * crossing, 0.04, -0.32 + 0.89 * flight],
                0.89,
                -0.17 * listen,
                -0.12 * listen,
                breath,
            );
            World::Milarepa {
                body,
                listen,
                flight,
            }
        }
        11 => World::Yama {
            bite: envelope(phase, 0.24, 0.37, 0.59, 0.90),
        },
        _ => unreachable!(),
    };
    Pose { phase, world }
}

pub(crate) fn draw(p: &mut P<'_>, pose: &Pose, layer: Layer) {
    let f = pose.phase;
    match pose.world {
        World::Manjushri { body, sword } => manjushri(p, f, body, sword, layer),
        World::Chenrezig { body, bow } => chenrezig(p, f, body, bow, layer),
        World::Tara { body, reach, step } => tara(p, f, body, reach, step, layer),
        World::Kalachakra => kalachakra(p, f, layer),
        World::Milarepa {
            body,
            listen,
            flight,
        } => milarepa(p, f, body, listen, flight, layer),
        World::Yama { bite } => yama(p, f, bite, layer),
        World::Empty => {}
    }
}

fn envelope(f: f64, start: f64, on: f64, off: f64, end: f64) -> f64 {
    smoothstep(start, on, f) * (1. - smoothstep(off, end, f))
}

fn path(p: &mut P<'_>, steps: usize, w: f64, at: impl Fn(f64) -> Point) {
    if w <= 0.001 {
        return;
    }
    p.curve(steps, w, false, at);
}

fn chain(p: &mut P<'_>, points: &[Point], w: f64) {
    p.poly3(points, w, false);
}

fn bead(p: &mut P<'_>, [x, y, z]: Point, radius: f64, w: f64) {
    if w > 0.001 {
        p.dot3(x, y, z, radius, w);
    }
}

fn oval(p: &mut P<'_>, center: Point, u: Point, v: Point, n: usize, w: f64) {
    if w > 0.001 {
        ring(p, center, u, v, w, n);
    }
}

fn frame(origin: Point, forward: Point, up: Point) -> Frame {
    Frame {
        origin,
        basis: basis_from(forward, up),
    }
}

fn upright(origin: Point) -> Frame {
    frame(origin, Y, Z)
}

fn bezier(a: Point, b: Point, c: Point, t: f64) -> Point {
    v_lerp(v_lerp(a, b, t), v_lerp(b, c, t), t)
}

fn limb(p: &mut P<'_>, ik: Ik2, width: f64, w: f64) {
    draw_tapered_limb(p, ik.root, ik.joint, width, width * 0.72, 2, w);
    draw_tapered_limb(p, ik.joint, ik.end, width * 0.72, width * 0.46, 2, w);
}

fn hand(p: &mut P<'_>, ik: Ik2, dir: Point, mudra: Mudra, scale: f64, w: f64) {
    draw_hand_mudra(p, ik.end, dir, Y, scale, mudra, w);
}

fn crossed_leg(p: &mut P<'_>, body: Figure, side: f64, w: f64) {
    let s = body.scale;
    let hip = v_add(body.pelvis, [side * 0.13 * s, 0., -0.025]);
    let ankle = v_add(body.pelvis, [-side * 0.15 * s, 0.32 * s, -0.10 * s]);
    let pole = v_add(hip, [side * 0.7, 0.19, -0.12]);
    let ik = solve_ik2(hip, ankle, pole, 0.31 * s, 0.34 * s);
    limb(p, ik, 0.10 * s, w);
    draw_tapered_limb(
        p,
        ik.end,
        v_add(ik.end, [-side * 0.13 * s, 0.04, 0.02]),
        0.041 * s,
        0.024 * s,
        2,
        w,
    );
}

fn seated(p: &mut P<'_>, body: Figure, crown: Crown, w: f64) {
    body.torso(p, false, w);
    body.head(p, crown, false, w);
    for side in [-1., 1.] {
        crossed_leg(p, body, side, w);
    }
}

fn gem(p: &mut P<'_>, center: Point, r: f64, spin: f64, w: f64) {
    let high = v_add(center, v_mul(Z, 1.60 * r));
    let low = v_add(center, v_mul(Z, -1.35 * r));
    for i in 0..6 {
        let a = spin + TAU * i as f64 / 6.;
        let c = v_add(center, [r * a.cos(), r * a.sin(), 0.]);
        let next = v_add(
            center,
            [r * (a + TAU / 6.).cos(), r * (a + TAU / 6.).sin(), 0.],
        );
        chain(p, &[high, c, low], w);
        line(p, c, next, 0.72 * w);
    }
    bead(p, center, r * 0.25, 1.3 * w);
}

// Short light syllables in the XZ plane, made of the same points as the sparks.
fn syllable(p: &mut P<'_>, text: &[u8], center: Point, size: f64, w: f64) {
    if w <= 0.001 {
        return;
    }
    let left = -(text.len() as f64 * 4. - 2.) * 0.5;
    for (index, letter) in text.iter().enumerate() {
        let rows = match letter {
            b'A' => [2, 5, 7, 5, 5],
            b'D' => [6, 5, 5, 5, 6],
            b'E' => [7, 4, 6, 4, 7],
            b'H' => [5, 5, 7, 5, 5],
            b'I' => [7, 2, 2, 2, 7],
            b'M' => [5, 7, 7, 5, 5],
            b'N' => [5, 7, 7, 7, 5],
            b'O' => [7, 5, 5, 5, 7],
            b'P' => [6, 5, 6, 4, 4],
            b'U' => [5, 5, 5, 5, 7],
            _ => continue,
        };
        for (row, bits) in rows.into_iter().enumerate() {
            for col in 0..3 {
                if bits & (4 >> col) != 0 {
                    // Bij frontaal aanzicht (yaw ≈ π) wijst scherm-rechts langs -X.
                    let x = -size * (left + 4. * index as f64 + col as f64);
                    let z = size * (2. - row as f64);
                    bead(p, v_add(center, [x, 0., z]), 0.59 * size, w);
                }
            }
        }
    }
}

// Manjushri: lift, cleave, open the book, then the lion's roar.
const SWORD_SCALE: f64 = 0.38;
const IMPACT: f64 = 0.319;

fn manjushri_body(f: f64) -> Figure {
    Figure::new(
        [0., 0., -0.16],
        0.91,
        0.,
        0.03,
        0.018 * (2. * TAU * f).sin(),
    )
}

fn sword_arm(body: Figure, f: f64) -> Ik2 {
    let raise = smoothstep(0., 0.23, f);
    let strike = smoothstep(0.255, IMPACT, f);
    let follow = smoothstep(IMPACT, 0.368, f);
    let recover = smoothstep(0.39, 0.73, f);
    let rest = v_add(body.chest, [0.39, 0.16, -0.11]);
    let windup = v_lerp(rest, v_add(body.neck, [0.30, 0.08, 0.38]), raise);
    let contact = v_add(body.chest, [0.29, 0.27, 0.36]);
    let finish = v_add(body.chest, [0.08, 0.35, -0.13]);
    let wrist = v_lerp(v_lerp(windup, contact, strike), finish, follow);
    body.arm(1., v_lerp(wrist, rest, recover))
}

fn sword_frame(wrist: Point, f: f64) -> Frame {
    let rest = smoothstep(0.39, 0.73, f);
    let raise = smoothstep(0., 0.23, f) * (1. - rest);
    let slash = smoothstep(0.255, IMPACT, f) * (1. - rest);
    let follow = smoothstep(IMPACT, 0.368, f) * (1. - rest);
    let up = rot_y(
        rot_x(Z, -0.26 - 0.13 * slash),
        0.58 - 0.4 * raise - 2.76 * slash - 0.41 * follow,
    );
    frame(wrist, [0., up[2], -up[1]], up)
}

fn manjushri(p: &mut P<'_>, f: f64, body: Figure, sword: Ik2, layer: Layer) {
    let lotus_hand = body.arm(-1., v_add(body.chest, [-0.40, 0.18, -0.12]));
    let book_open = envelope(f, 0.48, 0.61, 0.76, 0.96);
    let grip = sword_frame(sword.end, f);
    let flower = v_add(lotus_hand.end, [-0.11, 0.04, 0.38]);
    if layer == Layer::A {
        seated(p, body, Crown::FiveJewels, 0.83);
        body.scarf(p, TAU * f, 0.45);
        draw_lotus_throne(p, [0., 0., -0.40], 0.63, 16, TAU * f, 0.70);
        limb(p, sword, 0.055, 0.92);
        limb(p, lotus_hand, 0.055, 0.83);
        hand(p, sword, grip.basis.up, Mudra::Grip, 0.12, 0.9);
        hand(p, lotus_hand, Z, Mudra::Vitarka, 0.12, 0.8);
        path(p, 14, 0.64, |u| {
            bezier(lotus_hand.end, v_add(flower, [-0.10, 0., -0.14]), flower, u)
        });
        return;
    }
    draw_flaming_sword(p, grip, SWORD_SCALE, 6. * TAU * f, 1.08);
    let at = |time| {
        let wrist = sword_arm(manjushri_body(time), time).end;
        sword_tip(sword_frame(wrist, time), SWORD_SCALE)
    };
    let knot = at(IMPACT);
    let trail = envelope(f, 0.266, IMPACT, 0.362, 0.47);
    if trail > 0.001 {
        let to = f.min(0.368);
        let from = (to - 0.082).max(0.255);
        let tips: [Point; 33] = std::array::from_fn(|i| at(from + (to - from) * i as f64 / 32.));
        for i in 0..4 {
            let depth = i as f64 * 0.012;
            let offset = [0., depth, depth * 0.45];
            let w = trail * (1.30 - i as f64 * 0.22);
            p.polyline(tips.iter().map(|&tip| v_add(tip, offset)), w, false);
        }
    }
    let split = smoothstep(IMPACT, 0.43, f);
    let knot_w = (1. - smoothstep(0.39, 0.52, f)).max(smoothstep(0.94, 1., f));
    let separation = split * (1. - smoothstep(0.91, 0.99, f));
    for j in 0..2 {
        let side = j as f64 * 2. - 1.;
        path(p, 32, 0.49 * knot_w, |u| {
            let a = PI * (j as f64 + u);
            let r = 0.15 + 0.035 * (5. * a + TAU * f).cos();
            v_add(
                knot,
                [
                    r * (3. * a).cos() + side * separation * 0.36,
                    0.05 * (5. * a).sin() + 0.10 * separation,
                    r * (3. * a).sin() - separation * 0.1,
                ],
            )
        });
        for i in 0..12 {
            let a = i as f64 * TAU / (PHI_CONST * PHI_CONST);
            let r = separation * (0.11 + 0.016 * i as f64);
            bead(
                p,
                v_add(
                    knot,
                    [
                        side * (separation * 0.34 + r * a.cos()),
                        r * a.sin(),
                        r * (2. * a).sin(),
                    ],
                ),
                0.011,
                1.3 * split * trail,
            );
        }
    }
    draw_utpala_lotus(
        p,
        upright(v_add(flower, [0., 0., -0.22])),
        0.22,
        0.13 + 0.87 * book_open,
        0.86,
    );
    book(p, v_add(flower, [0.01, 0.10, 0.30]), f, book_open);

    let roar = envelope(f, 0.75, 0.83, 0.88, 0.99);
    let muzzle = snow_lion(p, [0.04, -0.06, -0.83], 0.55, TAU * f, 0., roar);
    let sound = smoothstep(0.83, 0.98, f);
    oval(
        p,
        v_add(muzzle, [0., 0.34 * sound, 0.12 * sound]),
        v_mul(X, 0.04 + 0.41 * sound),
        v_mul(Z, 0.03 + 0.34 * sound),
        32,
        envelope(f, 0.82, 0.86, 0.91, 0.99),
    );
}

fn book(p: &mut P<'_>, spine: Point, f: f64, open: f64) {
    for side in [-1., 1.] {
        let page = |u: f64, v: f64| {
            let tilt = (1. - open) * 1.34;
            v_add(
                spine,
                [
                    side * 0.16 * u * tilt.cos(),
                    0.09 * v,
                    0.16 * u * tilt.sin() + 0.05 * v + 0.012 * (PI * u).sin(),
                ],
            )
        };
        chain(
            p,
            &[
                page(0., -1.),
                page(1., -1.),
                page(1., 1.),
                page(0., 1.),
                page(0., -1.),
            ],
            0.9,
        );
        for i in 1..=5 {
            let v = -1. + i as f64 / 3.;
            path(p, 5, 0.55 * open, |u| page(0.13 + 0.73 * u, v));
        }
    }
    let rise = ((f - 0.55) / 0.36).clamp(0., 1.);
    syllable(
        p,
        b"DHIH",
        v_add(spine, [0.038 * (PI * rise).sin(), 0.11, 0.10 + 0.41 * rise]),
        0.017,
        1.15 * open * (PI * rise).sin(),
    );
    for i in 0..16 {
        let u = (f * 3. + i as f64 / 16.).fract();
        let a = TAU * (u + i as f64 / PHI_CONST);
        bead(
            p,
            v_add(
                spine,
                [0.14 * u * a.cos(), 0.085 * a.sin(), 0.08 + u * 0.50],
            ),
            0.012,
            open * (PI * u).sin() * 1.3,
        );
    }
}

// Chenrezig: prayer, mala, the palm-eye fan and the lotus tear.
fn chenrezig(p: &mut P<'_>, f: f64, body: Figure, bow: f64, layer: Layer) {
    let heart = v_add(body.chest, [0., 0.19, -0.07]);
    let counting = envelope(f, 0.23, 0.30, 0.47, 0.57);
    let mala_arm = body.arm(
        1.,
        v_add(
            heart,
            [0.41, 0.02, -0.08 + 0.028 * counting * (10. * TAU * f).sin()],
        ),
    );
    let mala_center = v_add(mala_arm.end, [0.035, 0.053, -0.128]);
    if layer == Layer::A {
        body.torso(p, false, 0.90);
        body.head(p, Crown::FiveJewels, false, 0.94);
        draw_lotus_throne(p, [0., 0., -0.84], 0.65, 16, TAU * f, 0.68);
        for side in [-1., 1.] {
            let hip = v_add(body.pelvis, [side * 0.105, 0., 0.]);
            let ankle = [side * 0.16, 0.05, -0.75];
            limb(
                p,
                solve_ik2(hip, ankle, v_add(hip, [0., 0.4, -0.2]), 0.29, 0.29),
                0.076,
                0.85,
            );
            draw_tapered_limb(
                p,
                ankle,
                v_add(ankle, [0., 0.15, -0.013]),
                0.040,
                0.025,
                2,
                0.78,
            );
            let prayer = body.arm(side, v_add(heart, [side * 0.029, 0.035, -0.13]));
            limb(p, prayer, 0.043, 0.88);
            // The opposed palms meet along a common vertical seam.
            draw_hand_mudra(
                p,
                prayer.end,
                [-side * 0.18, 0.04, 1.],
                [side, 0., 0.],
                0.145,
                Mudra::Abhaya,
                0.92,
            );
            let lower = if side > 0. {
                mala_arm
            } else {
                body.arm(side, v_add(heart, [-0.40, 0.04, -0.14]))
            };
            limb(p, lower, 0.044, 0.83);
            hand(
                p,
                lower,
                [side * 0.5, 0.36, 0.52],
                Mudra::Vitarka,
                0.12,
                0.83,
            );
            let blessing = body.arm(side, v_add(body.chest, [side * 0.58, 0.03, 0.12]));
            limb(p, blessing, 0.042, 0.76);
            hand(
                p,
                blessing,
                [side * 0.38, 0., 1.],
                Mudra::Abhaya,
                0.12,
                0.78,
            );
        }

        // Main face + two tiers of three + one three-face rear tier + two capstones.
        for tier in 0..3 {
            for j in -1..=1 {
                let x = f64::from(j) * (0.25 - tier as f64 * 0.045);
                let neck = v_add(
                    body.neck,
                    [x, -0.065 - tier as f64 * 0.02, 0.24 + tier as f64 * 0.18],
                );
                draw_head(
                    p,
                    neck,
                    rot_z(rot_x(Y, -0.18 * bow), -f64::from(j) * 0.50),
                    Z,
                    0.084 - 0.006 * tier as f64,
                    false,
                    Crown::None,
                    0.72,
                );
            }
        }
        let guardian = v_add(body.neck, [0., -0.13, 0.77]);
        draw_head(p, guardian, Y, Z, 0.076, true, Crown::None, 0.78);
        draw_head(
            p,
            v_add(guardian, [0., -0.02, 0.14]),
            Y,
            Z,
            0.080,
            false,
            Crown::Ushnisha,
            0.92,
        );
        return;
    }

    gem(
        p,
        heart,
        0.054 + 0.024 * (1. - smoothstep(0.13, 0.28, f)),
        TAU * f,
        1.1,
    );
    let mala_at = |a: f64| {
        v_add(
            mala_center,
            [0.075 * a.cos(), 0.034 * a.sin(), 0.156 * a.sin()],
        )
    };
    path(p, 32, 0.72, |u| mala_at(TAU * u));
    for i in 0..24 {
        let a = TAU * (i as f64 / 24. + 2. * counting * (f - 0.23));
        bead(p, mala_at(a), 0.009, 0.8 + 0.42 * counting);
    }

    // Six successive waves rotate their six bright marks around the mantra axis.
    let mantra: [&[u8]; 6] = [b"OM", b"MA", b"NI", b"PAD", b"ME", b"HUM"];
    for (i, text) in mantra.into_iter().enumerate() {
        let start = 0.248 + i as f64 * 0.028;
        let age = ((f - start) / 0.235).clamp(0., 1.);
        let w = (PI * age).sin();
        if w > 0.001 {
            let a = TAU * (i as f64 / 6. + 0.58 * age);
            let r = 0.05 + 0.46 * age;
            let center = v_add(
                heart,
                [
                    0.27 * age * a.cos(),
                    0.05 + 0.35 * age,
                    0.25 * age * a.sin(),
                ],
            );
            oval(
                p,
                center,
                v_mul(rot_z(X, 0.35 * a.sin()), r),
                v_mul(Z, r * 0.85),
                34,
                w,
            );
            bead(
                p,
                v_add(center, [r * a.cos(), 0., 0.85 * r * a.sin()]),
                0.019,
                1.4 * w,
            );
            syllable(
                p,
                text,
                v_add(center, [0., 0.024, 0.80 * r]),
                0.011 + 0.009 * age,
                0.95 * w,
            );
        }
    }

    for tier in 0..3 {
        for j in 0..10 {
            let signed = j as f64 / 9. * 2. - 1.;
            let side = signed.signum();
            let delay = 0.023 * tier as f64 + 0.043 * signed.abs();
            let open = envelope(f, 0.44 + delay, 0.61 + delay, 0.77 + delay, 0.91 + delay);
            let a = signed * (0.23 + 1.76 * open);
            let radial = [a.sin(), 0., a.cos()];
            let r = (0.65 + 0.18 * tier as f64) * (0.65 + 0.35 * open);
            let root = v_add(
                body.chest,
                [side * 0.13, -0.19 - tier as f64 * 0.095, -0.08],
            );
            let target = v_add(root, v_add(v_mul(radial, r), [0., -0.12 * (1. - open), 0.]));
            let pole = v_add(root, [side * 0.29, -0.23, -0.26]);
            let reach = 0.56 + 0.105 * tier as f64;
            let arm = solve_ik2(root, target, pole, reach, reach * 0.84);
            let w = 0.055 + 0.80 * open;
            limb(p, arm, 0.030, w);
            hand(p, arm, radial, Mudra::OpenEye, 0.12, w);
        }
    }

    let age = ((f - 0.79) / 0.19).clamp(0., 1.);
    let tear_w = envelope(f, 0.79, 0.814, 0.927, 0.997);
    if tear_w > 0.001 {
        let eye = v_add(body.neck, [0.052, 0.128, 0.095 - 0.026 * bow]);
        let fall = v_add(eye, [0.20 * age * age, 0.29 * age, -0.72 * age * age]);
        let bloom = smoothstep(0.21, 0.76, age);
        let size = 0.04 + 0.12 * bloom;
        bead(p, fall, 0.018, 1.45 * tear_w);
        draw_utpala_lotus(
            p,
            upright(v_sub(fall, v_mul(Z, size))),
            size,
            bloom,
            0.82 * bloom * tear_w,
        );
    }
}

// Tara: eight falls converge on the moving palm and lift into two flowers.
fn tara_reach(body: Figure, f: f64) -> Point {
    let sweep = smoothstep(0.47, 0.73, f);
    let out = envelope(f, 0.44, 0.57, 0.80, 0.98);
    let a = -1.02 + 1.94 * sweep;
    v_add(
        body.chest,
        [
            0.34 + 0.33 * out * a.cos(),
            0.20 + 0.1 * out,
            -0.31 + 0.41 * out * a.sin(),
        ],
    )
}

fn tara(p: &mut P<'_>, f: f64, body: Figure, reach: Ik2, step: f64, layer: Layer) {
    let left = body.arm(-1., v_add(body.chest, [-0.38, 0.24, 0.13]));
    let hip = v_add(body.pelvis, [0.13, 0., -0.04]);
    let ankle = v_add(
        body.pelvis,
        v_lerp([-0.15, 0.30, -0.07], [0.43, 0.27, -0.54], step),
    );
    let pole = v_add(hip, [0.75, 0.25, 0.07]);
    let leg = solve_ik2(hip, ankle, pole, 0.34, 0.36);
    let foot = v_add(leg.end, [0.075, 0.09, -0.021]);
    let roots = [
        v_add(left.end, [-0.12, 0.01, 0.16]),
        v_add(body.neck, [0.38, 0.09, -0.10]),
    ];
    let bloom = envelope(f, 0.69, 0.83, 0.91, 1.);
    if layer == Layer::A {
        body.torso(p, false, 0.88);
        body.head(p, Crown::FiveJewels, false, 0.90);
        body.scarf(p, 2. * TAU * f, 0.55);
        crossed_leg(p, body, -1., 0.88);
        limb(p, leg, 0.090, 0.91);
        draw_tapered_limb(p, leg.end, foot, 0.038, 0.024, 2, 0.85);
        draw_lotus_throne(p, [0., -0.05, -0.41], 0.64, 16, TAU * f, 0.72);
        limb(p, left, 0.053, 0.89);
        limb(p, reach, 0.053, 0.94);
        hand(p, left, [-0.16, 0.11, 1.], Mudra::Vitarka, 0.137, 0.90);
        let lift = smoothstep(0.57, 0.73, f) * (1. - smoothstep(0.78, 0.97, f));
        hand(
            p,
            reach,
            [0.52, 0.05, -0.84 + 1.2 * lift],
            Mudra::Varada,
            0.149,
            0.98,
        );
        return;
    }
    let flower_scale = 0.25;
    for root in roots {
        draw_utpala_lotus(p, upright(root), flower_scale, 0.15 + 0.85 * bloom, 0.95);
    }
    path(p, 15, 0.65, |u| {
        bezier(left.end, v_add(roots[0], [-0.12, 0., -0.06]), roots[0], u)
    });
    path(p, 14, 0.52, |u| {
        bezier(
            v_add(body.chest, [0.19, 0.02, -0.47]),
            v_add(roots[1], [0.05, -0.01, -0.23]),
            roots[1],
            u,
        )
    });
    let ground_bloom = envelope(f, 0.27, 0.44, 0.88, 0.98);
    if ground_bloom > 0.001 {
        draw_lotus_throne(
            p,
            [foot[0], foot[1], -0.87 + 0.15 * ground_bloom],
            0.05 + 0.22 * ground_bloom,
            10,
            TAU * f,
            0.9 * ground_bloom,
        );
    }

    let palm = v_add(reach.end, [0.056, 0.059, -0.045]);
    for i in 0..8 {
        let a = TAU * i as f64 / 8.;
        let start = 0.032 * (i as f64 / 7.);
        let catch = 0.52 + 0.012 * i as f64;
        let arrival = 0.79 + 0.007 * i as f64;
        let high = [0.94 * a.cos(), 0.22 + 0.27 * a.sin(), 1.37 + 0.17 * a.cos()];
        let root = roots[i / 4];
        let stamen = v_add(
            root,
            [
                0.035 * a.cos(),
                0.035 * a.sin(),
                1.25 * flower_scale + 0.02 * (2. * a).sin(),
            ],
        );
        let spark_at = |time: f64| {
            let fall = smoothstep(start, catch, time);
            let lift = smoothstep(catch, arrival, time);
            let touch = v_add(
                palm,
                [0.023 * a.cos(), 0.022 * a.sin(), 0.018 * (2. * a).sin()],
            );
            let descent = bezier(
                high,
                v_add(v_lerp(high, touch, 0.55), [-a.cos() * 0.32, 0.05, 0.12]),
                touch,
                fall,
            );
            let ascent = bezier(
                touch,
                v_add(
                    v_lerp(touch, stamen, 0.55),
                    [0.11 * a.cos(), 0.11 * a.sin(), 0.13],
                ),
                stamen,
                lift,
            );
            v_lerp(
                descent,
                ascent,
                smoothstep(catch - 0.014, catch + 0.014, time),
            )
        };
        let w = envelope(f, start, start + 0.06, 0.93, 1.);
        bead(p, spark_at(f), 0.019, 1.55 * w);
        if f < arrival {
            path(p, 9, 0.63 * w, |u| spark_at(f - (1. - u) * 0.045));
        }
    }
    for i in 0..3 {
        let r = 0.52 + 0.067 * i as f64 + 0.012 * (TAU * f).sin();
        oval(
            p,
            v_add(body.chest, [0., -0.20 - 0.02 * i as f64, 0.10]),
            v_mul(X, r),
            v_mul(Z, 1.27 * r),
            52,
            (0.21 - i as f64 * 0.045) * (0.65 + 0.65 * bloom),
        );
    }
}

// Kalachakra: successive sand terraces, two figures, counter-rotation and sweep.
fn kalachakra(p: &mut P<'_>, f: f64, layer: Layer) {
    let rise = smoothstep(0.25, 0.48, f);
    let sweep = smoothstep(0.74, 0.99, f);
    let appearance = rise * (1. - smoothstep(0.74, 0.91, f));
    let spin = TAU * smoothstep(0.48, 0.77, f);
    let ground = -0.81;
    if layer == Layer::A {
        let stupa_w = envelope(f, 0.24, 0.46, 0.76, 0.98);
        if stupa_w > 0.001 {
            let base = frame([0., 0., ground], rot_z(Y, -spin), Z);
            draw_stupa(p, base, 0.43, 0.86 * stupa_w);
        }
        let monks = 1. - 0.95 * envelope(f, 0.22, 0.29, 0.72, 0.80);
        for side in [-1., 1.] {
            sand_monk(p, f, side, ground, monks);
        }
        if appearance <= 0.001 {
            return;
        }

        let center = [0., 0., ground - 0.24 + 1.00 * rise - 0.44 * sweep];
        let body = Figure::new(center, 0.82, spin, 0.02, 0.013 * (4. * TAU * f).sin());
        body.torso(p, true, appearance);
        let neck = v_add(body.neck, [0., 0., 0.042]);
        for i in 0..4 {
            let dir = rot_z(Y, spin + TAU * i as f64 / 4.);
            draw_head(
                p,
                v_add(neck, v_mul(dir, 0.081)),
                dir,
                Z,
                0.090,
                i % 2 == 1,
                Crown::FiveJewels,
                0.88 * appearance,
            );
        }
        for side in [-1., 1.] {
            let hip = v_add(center, rot_z([side * 0.12, 0., 0.], spin));
            let foot = v_add(center, rot_z([side * 0.45, side * 0.17, -0.40], spin));
            let pole = v_add(center, rot_z([side * 0.45, 0.52, -0.15], spin));
            limb(p, solve_ik2(hip, foot, pole, 0.28, 0.30), 0.076, appearance);
        }

        let partner_pos = v_add(center, rot_z([0.13, 0.24, -0.015], spin));
        let partner = Figure::new(partner_pos, 0.64, spin + PI + 0.38, 0.09, 0.);
        partner.torso(p, false, 0.84 * appearance);
        partner.head(p, Crown::FiveJewels, false, 0.95 * appearance);
        for side in [-1., 1.] {
            let arm = partner.arm(
                side,
                v_add(body.chest, rot_z([side * 0.15, -0.12, 0.05], spin)),
            );
            limb(p, arm, 0.034, 0.83 * appearance);
            hand(
                p,
                arm,
                rot_z([side * 0.22, -0.78, 0.29], spin),
                Mudra::OpenLotus,
                0.092,
                0.78 * appearance,
            );
        }
        let embrace = body.arm(1., v_add(partner.chest, rot_z([0.11, 0.12, -0.21], spin)));
        limb(p, embrace, 0.053, 0.93 * appearance);
        hand(
            p,
            embrace,
            rot_z([-0.5, 0., 0.4], spin),
            Mudra::Grip,
            0.108,
            0.87 * appearance,
        );

        for fan in 0..2 {
            for i in 0..8 {
                let side = if i < 4 { -1. } else { 1. };
                let index = i % 4;
                let start = 0.278 + 0.020 * index as f64 + 0.021 * fan as f64;
                let open = smoothstep(start, start + 0.035, f);
                let angle =
                    side * (0.25 + 0.22 * index as f64 + (0.41 + 0.26 * index as f64) * open);
                let dir = rot_z([angle.sin(), -0.12 - 0.20 * fan as f64, angle.cos()], spin);
                let root = v_add(
                    body.shoulder(side),
                    rot_z([0., -0.13 - fan as f64 * 0.13, -fan as f64 * 0.095], spin),
                );
                let tip = v_add(root, v_mul(dir, 0.26 + 0.43 * open + 0.09 * fan as f64));
                let pole = v_add(root, rot_z([side * 0.22, -0.24, -0.27], spin));
                let arm = solve_ik2(root, tip, pole, 0.40, 0.42);
                let w = appearance * (0.46 + 0.51 * open);
                limb(p, arm, 0.041 - 0.006 * fan as f64, w);
                hand(p, arm, dir, Mudra::Grip, 0.104, w);
                line(p, arm.end, v_add(arm.end, v_mul(dir, 0.17)), w);
                bead(p, v_add(arm.end, v_mul(dir, 0.17)), 0.012, w);
            }
        }
        return;
    }

    for tier in 0..6 {
        let start = 0.008 + 0.034 * tier as f64;
        let fill = smoothstep(start, start + 0.097, f);
        let radius = 1.4 - tier as f64 * 0.18;
        let z = ground + tier as f64 * 0.038;
        let w = fill * (1. - sweep);
        for quadrant in 0..4 {
            let a = TAU * quadrant as f64 / 4.;
            let sand = |u: f64| {
                let a = a - PI * 0.25 + u * PI * 0.5 + 2.8 * sweep;
                let r = radius * (1. - 0.94 * sweep);
                [r * a.cos(), r * a.sin(), z + 0.18 * sweep * (4. * a).sin()]
            };
            path(p, 22, 0.78 * w, |u| sand(u * fill));
            if w > 0.001 {
                for j in 0..14 {
                    let u = (j as f64 + 0.5) / 14.;
                    let grain = v_add(sand(u * fill), [0., 0., 0.012 * (j as f64 * 2.39996).sin()]);
                    bead(p, grain, 0.006 + 0.003 * fill, 0.8 * w);
                }
            }
        }
    }

    let gates = smoothstep(0.06, 0.29, f) * (1. - sweep);
    if gates > 0.001 {
        for quarter in 0..4 {
            let a = TAU * quarter as f64 / 4. + 2.8 * sweep;
            for inset in [0., 0.075, 0.15] {
                let pt = |x, y, z| rot_z([x * (1. - sweep), y * (1. - sweep), ground + z], a);
                let r = 0.90 - inset;
                let throat = 0.19 - inset * 0.45;
                chain(
                    p,
                    &[
                        pt(0., r, 0.04),
                        pt(r, r, 0.04),
                        pt(r, throat, 0.04),
                        pt(r + 0.25, throat, 0.074),
                        pt(r + 0.25, -throat, 0.074),
                        pt(r, -throat, 0.04),
                        pt(r, -r, 0.04),
                    ],
                    gates * 0.82,
                );
                line(
                    p,
                    pt(r + 0.13, throat, 0.04),
                    pt(r + 0.13, throat, 0.20),
                    gates * 0.76,
                );
            }
        }
    }

    let wheel = envelope(f, 0.40, 0.54, 0.74, 0.95);
    let center = [0., -0.46, ground + 0.76];
    for r in [0.72, 0.79, 0.86] {
        oval(
            p,
            center,
            v_mul(X, r),
            v_mul([0., 0.22, 0.96], r),
            52,
            0.65 * wheel,
        );
    }
    if wheel > 0.001 {
        for i in 0..24 {
            let a = TAU * i as f64 / 24. - spin;
            let unit = [a.cos(), 0.22 * a.sin(), 0.96 * a.sin()];
            line(
                p,
                v_add(center, v_mul(unit, 0.86)),
                v_add(center, v_mul(unit, 0.78 - 0.06 * (i % 2) as f64)),
                wheel,
            );
        }
    }

    let plume = envelope(f, 0.745, 0.86, 0.945, 0.999);
    for stream in 0..4 {
        let spiral = |u: f64| {
            let a = TAU * (stream as f64 / 4. + 1.75 * u + 1.9 * sweep);
            let r = (1.36 - 1.31 * u) * (1. - 0.82 * sweep);
            [r * a.cos(), r * a.sin(), ground + sweep * 1.95 * u * u]
        };
        path(p, 44, plume * 0.84, spiral);
        for j in 0..28 {
            let u = (j as f64 / 28. + 2. * sweep).fract();
            bead(
                p,
                spiral(u),
                0.008 + 0.009 * u,
                1.2 * plume * (PI * u).sin(),
            );
        }
    }

    let pouring = 1. - smoothstep(0.205, 0.31, f);
    for side in [-1., 1.] {
        let tool = sand_tool(side, f, ground);
        let target = [
            side * (1.33 - 0.98 * smoothstep(0.025, 0.26, f)),
            side * 0.08,
            ground + 0.04,
        ];
        for j in 0..3 {
            let arc = |u: f64| {
                bezier(
                    tool.1,
                    v_add(v_lerp(tool.1, target, 0.55), [0., 0.041 * j as f64, 0.09]),
                    target,
                    u,
                )
            };
            path(p, 14, 0.61 * pouring, arc);
            for k in 0..10 {
                let u = (k as f64 / 10. + 6. * f + 0.04 * j as f64).fract();
                bead(p, arc(u), 0.009, pouring * (PI * u).sin());
            }
        }
    }
}

fn sand_tool(side: f64, f: f64, ground: f64) -> (Point, Point) {
    let wrist = [
        side * 1.09,
        -0.08,
        ground + 0.44 + 0.023 * (25. * TAU * f).sin(),
    ];
    (wrist, v_add(wrist, [-side * 0.21, 0.03, -0.20]))
}

fn sand_monk(p: &mut P<'_>, f: f64, side: f64, ground: f64, w: f64) {
    let pelvis = [side * 1.32, -0.18, ground + 0.17];
    let mut body = Figure::new(pelvis, 0.49, side * PI * 0.45, -0.55, 0.);
    body.chest = v_add(body.chest, [-side * 0.17, 0.02, -0.04]);
    body.neck = v_add(body.chest, [-side * 0.09, 0.02, 0.025]);
    seated(p, body, Crown::None, w * 0.76);
    let (a, b) = sand_tool(side, f, ground);
    for (hand_side, offset) in [(-1., [0., 0.03, 0.]), (1., [0., -0.035, -0.015])] {
        let target = v_add(a, offset);
        let root = body.shoulder(hand_side);
        let arm = solve_ik2(
            root,
            target,
            v_add(root, [side * 0.10, 0., -0.25]),
            0.185,
            0.19,
        );
        limb(p, arm, 0.034, w);
        hand(p, arm, v_sub(b, a), Mudra::Grip, 0.068, w);
    }
    if f > 0.72 {
        let rake = envelope(f, 0.72, 0.83, 0.94, 1.);
        draw_tapered_limb(
            p,
            a,
            v_add(b, [-side * 0.16, 0.11, -0.15 * rake]),
            0.009,
            0.006,
            2,
            w,
        );
    } else {
        draw_tapered_limb(p, a, b, 0.018, 0.006, 3, w);
    }
}

// The two snow lions share the same four-leg rig. The roar pitches the neck;
// a leap folds the forelegs and extends the hind legs independently.
fn snow_lion(p: &mut P<'_>, center: Point, size: f64, time: f64, leap: f64, roar: f64) -> Point {
    let beast = Beast::SnowLion;
    let direction = rot_z(Y, -1.02);
    let pivot = frame(center, direction, Z);
    let at = |q| local_point(pivot, v_mul(q, size));
    let rump = frame(at([0., -0.51, 0.02]), rot_x(direction, -0.12 * leap), Z);
    let shoulders = frame(at([0., 0.42, 0.04 + 0.23 * leap]), direction, Z);
    let head_dir = v_unit(v_add(direction, [0., 0., 0.20 + 0.60 * roar + 0.32 * leap]));
    let head = frame(
        at([0., 0.62, 0.19 + 0.19 * roar + 0.13 * leap]),
        head_dir,
        Z,
    );
    draw_quadruped_body(p, rump, shoulders, beast, 0.25 * size, 0.78);
    draw_quadruped_head(
        p,
        head,
        beast,
        0.26 * size,
        0.12 + 0.86 * roar + 0.20 * leap,
        0.92,
    );

    for front in [-1., 1.] {
        for side in [-1., 1.] {
            let stride = (time * 2. + front * side * PI * 0.5).sin();
            let root = at([0.17 * side, 0.41 * front, 0.09 * front * leap]);
            let target = at([
                0.22 * side,
                front * 0.42 + leap * (0.25 * stride - 0.22),
                -0.40 + leap * (0.16 + 0.13 * front + 0.07 * stride),
            ]);
            let pole = at([0.25 * side, front * 0.65, -0.29]);
            let leg = solve_ik2(root, target, pole, 0.27 * size, 0.26 * size);
            draw_quadruped_leg(
                p,
                leg,
                frame(leg.end, direction, Z),
                beast,
                0.24 * size,
                0.78,
            );
        }
    }

    for j in 0..15 {
        let a = TAU * j as f64 / 15.;
        let curl = |u: f64| {
            let a = a + 0.42 * u;
            let flutter = (3. * a + 5. * time - 6. * u).sin() * roar;
            let r = 0.26 + 0.12 * (PI * u).sin() + 0.052 * flutter * u;
            local_point(
                head,
                v_mul([r * a.cos(), 0.04 - 0.50 * u, 0.14 + r * a.sin()], size),
            )
        };
        path(p, 8, 0.59 + 0.26 * roar, curl);
    }

    local_point(head, v_mul([0., 0.29, 0.06], size))
}

fn milarepa(p: &mut P<'_>, f: f64, body: Figure, listen: f64, flight: f64, layer: Layer) {
    let home = [-0.54, 0.04, -0.59];
    let mouth = v_add(body.neck, v_add(v_mul(body.gaze, 0.116), [0., 0., 0.066]));
    let ridge = |u: f64| {
        let x = -1.52 + 3.03 * u;
        let z = -0.77
            + 0.24 * (1. - (3.2 * (u - 0.70)).abs()).max(0.)
            + 0.059 * (87. * u).sin()
            + 0.035 * (199. * u + 1.2).sin();
        [x, -0.23 - 0.14 * (TAU * u).sin(), z]
    };
    if layer == Layer::A {
        seated(p, body, Crown::None, 0.94);
        body.scarf(p, 2. * TAU * f, 0.51);
        let ear = v_add(body.neck, [0.195, -0.025, 0.145]);
        let rest = v_add(body.pelvis, [0.13, 0.30, 0.018]);
        let singing = body.arm(1., v_lerp(rest, ear, listen));
        limb(p, singing, 0.052, 0.89);
        hand(
            p,
            singing,
            [-0.38, 0.16, 0.30 + 0.70 * listen],
            Mudra::OpenLotus,
            0.141,
            0.93,
        );
        let free = body.arm(-1., v_add(body.pelvis, [-0.12, 0.30, 0.054]));
        limb(p, free, 0.054, 0.89);
        hand(p, free, [0.67, 0.45, 0.15], Mudra::OpenLotus, 0.115, 0.89);

        // Cotton drapes from shoulder to hem, with wind strongest at the free edge.
        for j in 0..8 {
            let d = j as f64 / 7.;
            path(p, 22, 0.42, |u| {
                let top = v_lerp(body.shoulder(-1.), body.chest, d);
                let hem = v_add(body.pelvis, [-0.39 + 0.74 * d, 0.27, -0.14]);
                let wave = 0.042 * (3. * TAU * f + 6. * d - 7. * u).sin() * u * u;
                v_add(
                    bezier(top, v_add(body.chest, [0.07, 0.21, -0.32]), hem, u),
                    [0.5 * wave, wave, flight * 0.07 * u * u],
                )
            });
        }
        for band in 0..6 {
            let band = band as f64;
            path(p, 47, 0.53 - band * 0.058, |u| {
                let a = PI * u;
                let jag = 0.031 * (13. * a + band).sin() + 0.019 * (22. * a).sin();
                v_add(
                    home,
                    [
                        (0.62 + 0.04 * band + jag) * a.cos(),
                        -0.15 - 0.079 * band,
                        (0.97 + 0.035 * band + jag) * a.sin() - 0.15,
                    ],
                )
            });
        }
        for i in 0..5 {
            path(p, 75, 0.60 - 0.08 * i as f64, |u| {
                v_add(
                    ridge(u),
                    [0.008 * i as f64, -0.095 * i as f64, -0.07 * i as f64],
                )
            });
        }
        oval(
            p,
            v_add(home, [0., 0.01, -0.025]),
            v_mul(X, 0.46),
            v_mul(Y, 0.33),
            40,
            0.59,
        );
        return;
    }

    let heat = envelope(f, 0.00, 0.10, 0.23, 0.46);
    for stream in 0..3 {
        let at = |u: f64| {
            let rise = u * smoothstep(0.007, 0.20, f);
            let a = TAU * (2.35 * rise - 4. * f + stream as f64 / 3.);
            let radius = (0.15 - 0.104 * rise) * (1. + 0.13 * (13. * a).sin());
            v_add(
                body.pelvis,
                [radius * a.cos(), 0.025 + radius * a.sin(), 0.72 * rise],
            )
        };
        path(p, 55, 1.15 * heat, at);
        for j in 0..12 {
            let u = (j as f64 / 12. + 4. * f).fract();
            bead(p, at(u), 0.014, heat * (PI * u).sin());
        }
    }
    let melt = smoothstep(0.065, 0.29, f) * (1. - smoothstep(0.87, 0.997, f));
    for i in 0..72 {
        let a = TAU * i as f64 / 72.;
        let r = 0.49 + 0.13 * melt + 0.04 * (3. * a).sin();
        let drift = melt * (0.19 + 0.12 * (13. * a).sin());
        let frost = v_add(home, [r * a.cos(), r * a.sin(), drift]);
        bead(p, frost, 0.011 * (1. - 0.6 * melt), 0.82 * (1. - melt));
    }

    for j in 0..3 {
        let age = ((f - (0.255 + 0.056 * j as f64)) / 0.22).clamp(0., 1.);
        let w = (PI * age).sin();
        let center = v_add(mouth, v_mul(body.gaze, 0.48 * age));
        let r = 0.025 + 0.63 * age;
        path(p, 63, 1.13 * w, |u| {
            let a = TAU * u;
            let harmonic = r * (1. + 0.045 * ((j + 3) as f64 * a - 5. * age).sin());
            v_add(
                center,
                [
                    harmonic * a.cos(),
                    0.12 * harmonic * a.sin(),
                    0.82 * harmonic * a.sin(),
                ],
            )
        });
    }
    let flags = 0.22 + 0.73 * listen;
    draw_prayer_flags(
        p,
        [-1.46, -0.03, 0.95],
        [0.03, -0.11, 0.66],
        9,
        3. * TAU * f,
        [0.23, 0.68, 0.16],
        flags,
    );
    draw_prayer_flags(
        p,
        [0.03, -0.11, 0.66],
        [1.50, -0.13, 0.86],
        9,
        3. * TAU * f,
        [0.23, 0.68, 0.16],
        flags,
    );

    let jump = envelope(f, 0.51, 0.67, 0.67, 0.85);
    let lion_pos = [body.pelvis[0] + 0.52, 0.36, -0.59 + 0.48 * jump];
    let muzzle = snow_lion(p, lion_pos, 0.49, TAU * f, jump, 0.);
    let toss = envelope(f, 0.59, 0.73, 0.73, 0.86);
    let jewel = v_add(muzzle, [0.18 * toss, 0.08, 0.065 + 0.51 * toss]);
    let show = envelope(f, 0.51, 0.61, 0.79, 0.86);
    if show > 0.001 {
        gem(p, jewel, 0.071, 6. * TAU * f, show);
        draw_flame_aureole(p, jewel, 0.085, 0.15, 5. * TAU * f, toss, show * 0.72);
    }
}

// Yama: both the jaw and claw tips follow the deforming wheel rim.
const WHEEL_CENTER: Point = [0., 0.32, -0.20];

fn wheel_point(r: f64, a: f64, depth: f64, bite: f64) -> Point {
    let (s, c) = a.sin_cos();
    let crease = bite * (0.052 * (6. * a).cos() + 0.032 * (12. * a + 0.6).cos());
    let squeezed = r * (1. - 0.11 * bite + crease);
    v_add(
        WHEEL_CENTER,
        [
            squeezed * c,
            depth + 0.071 * bite * (5. * a).sin() * r,
            squeezed * s * (1. - 0.15 * bite) + 0.044 * bite,
        ],
    )
}

fn yama(p: &mut P<'_>, f: f64, bite: f64, layer: Layer) {
    let spin = TAU * (f - 0.24 * smoothstep(0.26, 0.58, f) + 0.24 * smoothstep(0.72, 0.94, f));
    let moon = [1.22, 0.20, 1.16];
    let dawn = envelope(f, 0.49, 0.59, 0.80, 0.98);
    if layer == Layer::A {
        let body = Figure::new([0., -0.27, -0.70], 1.68, 0., 0., 0.016 * (TAU * f).sin());
        body.torso(p, true, 0.88);
        buffalo(p, wheel_point(0.92, PI * 0.5, 0., bite), bite);
        for side in [-1., 1.] {
            let a = if side > 0. { 0.22 } else { PI - 0.22 };
            let hold = wheel_point(0.94, a, 0.041, bite);
            let root = v_add(body.chest, [side * 0.43, -0.07, 0.05]);
            let wrist = v_add(hold, [side * (0.14 - 0.061 * bite), -0.11, 0.09]);
            let arm = solve_ik2(
                root,
                wrist,
                v_add(root, [side * 0.85, -0.27, 0.03]),
                0.51,
                0.51,
            );
            limb(p, arm, 0.155, 0.96);
            draw_hand_mudra(p, arm.end, [-side, 0.57, -0.20], Z, 0.28, Mudra::Grip, 1.04);
            for j in 0..4 {
                let offset = (j as f64 - 1.5) * 0.066;
                let tip = wheel_point(
                    0.95 - 0.10 * bite - 0.035 * (j % 2) as f64,
                    a + offset,
                    0.12,
                    bite,
                );
                let knuckle = v_add(v_lerp(wrist, tip, 0.64), [side * 0.071, 0.09, 0.03]);
                path(p, 10, 1.2, |u| {
                    bezier(v_add(wrist, [0., 0., offset]), knuckle, tip, u)
                });
                line(p, tip, v_add(tip, [-0.046 * side, -0.022, -0.021]), 1.22);
            }
        }
        return;
    }

    for i in 0..5 {
        let r = [0.22, 0.32, 0.77, 0.93, 1.0][i];
        for depth in [-0.025, 0.025] {
            path(p, 92, if i == 3 { 1.05 } else { 0.69 }, |u| {
                wheel_point(r, TAU * u, depth, bite)
            });
        }
    }
    for i in 0..6 {
        let a = TAU * i as f64 / 6. + spin;
        line(
            p,
            wheel_point(0.30, a, 0., bite),
            wheel_point(0.78, a, 0., bite),
            0.87,
        );
        let arc = |u: f64| {
            let r = 0.45 + 0.26 * (PI * u).sin();
            wheel_point(r, a + (0.14 + 0.77 * u), 0.068 * (PI * u).sin(), bite)
        };
        path(p, 18, 0.71, arc);
        for j in 0..=i {
            let angle = a + 0.30 + 0.10 * j as f64;
            let radius = 0.57 + 0.035 * (j % 2) as f64;
            let at = wheel_point(radius, angle, 0.078, bite);
            let size = 0.037 - 0.003 * j as f64;
            oval(
                p,
                at,
                v_mul([angle.cos(), 0.12, angle.sin()], size),
                v_mul([-angle.sin(), 0., angle.cos()], size * 0.64),
                12,
                0.76,
            );
        }
    }

    for i in 0..3 {
        let a = 2. * spin + TAU * i as f64 / 3.;
        let spiral = |u: f64| wheel_point(0.035 + 0.248 * u, a + 3.3 * u, 0.08 + 0.05 * u, bite);
        path(p, 25, 0.96, spiral);
        let tip = spiral(1.);
        bead(p, tip, 0.024, 1.06);
        for side in [-1., 1.] {
            let ear = wheel_point(0.245, a + 3.3 + side * 0.096, 0.15, bite);
            chain(p, &[spiral(0.90), ear, tip], 0.82);
        }
    }

    let release_time = 0.57;
    let release_spin = TAU * (release_time - 0.24 * smoothstep(0.26, 0.58, release_time));
    let release_index = 9;
    let release_angle = release_spin + TAU * release_index as f64 / 12.;
    let detachment = envelope(f, release_time, 0.61, 0.86, 0.98);
    for j in 0..12 {
        let a = spin + TAU * j as f64 / 12.;
        let w = if j == release_index {
            0.94 * (1. - detachment)
        } else {
            0.94
        };
        path(p, 22, w, |u| {
            let a2 = TAU * u;
            wheel_point(
                0.862 + 0.050 * a2.cos(),
                a + 0.14 * a2.sin(),
                0.042 * (a2 + PI * (j % 2) as f64).sin(),
                bite,
            )
        });
    }

    if dawn > 0.001 {
        let small = Figure::new([0.99, 0.21, 0.62], 0.40, 0.16, 0.06, 0.);
        seated(p, small, Crown::Ushnisha, dawn);
        draw_lotus_throne(
            p,
            v_add(small.pelvis, [0., 0., -0.095]),
            0.23,
            10,
            TAU * f,
            0.75 * dawn,
        );
        let pointer = small.arm(1., v_add(small.chest, [0.175, 0.025, 0.13]));
        limb(p, pointer, 0.028, dawn);
        hand(
            p,
            pointer,
            v_sub(moon, pointer.end),
            Mudra::Vitarka,
            0.071,
            dawn,
        );
        for r in [0.115, 0.145] {
            oval(p, moon, v_mul(X, r), v_mul(Z, r), 44, dawn);
        }
        bead(p, moon, 0.095, dawn * 1.15);
    }
    let escape = smoothstep(release_time, 0.83, f);
    let release_bite = envelope(release_time, 0.24, 0.37, 0.59, 0.90);
    let origin = wheel_point(0.862, release_angle, 0., release_bite);
    let flight = |u| bezier(origin, [1.27, 0.48, 0.59], moon, u);
    path(p, 34, detachment * 0.93, |u| flight(escape * u));
    bead(
        p,
        flight(escape),
        (0.021 + 0.014 * escape) * (1. - 0.6 * smoothstep(0.85, 0.92, f)),
        1.65 * detachment,
    );
}

fn buffalo(p: &mut P<'_>, rim: Point, bite: f64) {
    let skull = [0., -0.08, rim[2] + 0.31 + 0.08 * (1. - bite)];
    draw_head(
        p,
        v_add(skull, [0., -0.01, -0.13]),
        Y,
        Z,
        0.243,
        true,
        Crown::FiveSkulls,
        0.96,
    );
    let upper = [0., rim[1] + 0.01, rim[2] + 0.040 + 0.105 * (1. - bite)];
    let lower = [0., rim[1] + 0.025, rim[2] - 0.043 - 0.08 * (1. - bite)];
    for j in 0..3 {
        let k = j as f64;
        oval(
            p,
            v_add(upper, [0., -0.034 * k, 0.022 * k]),
            v_mul(X, 0.235 - 0.032 * k),
            [0., 0.03, 0.061 - 0.009 * k],
            28,
            1.0 - 0.1 * k,
        );
        oval(
            p,
            v_add(lower, [0., -0.025 * k, -0.016 * k]),
            v_mul(X, 0.210 - 0.03 * k),
            [0., 0.035, 0.040],
            26,
            0.84,
        );
    }
    for side in [-1., 1.] {
        let horn = |u: f64| {
            v_add(
                skull,
                [
                    side * (0.18 + 0.51 * u + 0.066 * (PI * u).sin()),
                    -0.04 + 0.24 * u * u,
                    0.22 + 0.14 * u + 0.22 * u * u,
                ],
            )
        };
        for j in 0..9 {
            let u = j as f64 / 9.;
            draw_tapered_limb(
                p,
                horn(u),
                horn(u + 1. / 9.),
                0.089 * (1. - u) + 0.007,
                0.089 * (1. - u - 1. / 9.) + 0.007,
                2,
                0.95,
            );
        }
        let hinge = v_add(skull, [side * 0.195, 0.012, -0.041]);
        let nostril = v_add(upper, [side * 0.103, 0.036, 0.021]);
        let tusk = v_add(lower, [side * 0.164, 0.036, 0.008]);
        path(p, 15, 0.98, |u| {
            bezier(hinge, v_add(lower, [side * 0.30, -0.10, -0.049]), tusk, u)
        });
        path(p, 14, 1.21, |u| {
            bezier(
                tusk,
                v_add(tusk, [side * 0.091, 0.054, 0.048]),
                v_add(tusk, [side * 0.111, 0.025, 0.162]),
                u,
            )
        });
        oval(
            p,
            nostril,
            [0.041, -side * 0.006, -side * 0.011],
            [0., 0.008, 0.020],
            18,
            1.03,
        );
    }
    // Three lit pupils, including the vertical eye under the skull crown.
    for side in [-1., 1.] {
        let eye = v_add(skull, [side * 0.114, 0.205, 0.126]);
        oval(
            p,
            eye,
            [0.056, 0., side * 0.023],
            [0., 0.025, 0.033],
            20,
            1.19,
        );
        bead(p, eye, 0.019, 1.41);
    }
    let third = v_add(skull, [0., 0.218, 0.212]);
    oval(p, third, [0.031, 0.01, 0.], [0., -0.01, 0.057], 22, 1.22);
    bead(p, third, 0.017, 1.52);
}
