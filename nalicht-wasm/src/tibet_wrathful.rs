//! Both colour channels consume the same world-space pose. All choreography
//! uses normalized cycle time; drawing a channel never advances a simulation.
use crate::camera::MathParams;
use crate::tibet_rig::*;
use core::f64::consts::{PI, TAU};

const Y: Point = [0., 1., 0.];
const Z: Point = [0., 0., 1.];
const GROUND: f64 = -0.78;
const PERIOD: [f64; 6] = [10.4, 10., 10.4, 9.6, 11., 10.];

#[derive(Clone, Copy)]
struct Rhythm {
    phase: f64,
    angle: f64,
    ornaments: usize,
    detail: usize,
    phi: f64,
    resonance: f64,
}
impl Rhythm {
    fn ornament_angle(self) -> f64 {
        self.angle + 0.14 * self.resonance
    }
    fn pulse(self, center: f64, width: f64) -> f64 {
        phase_pulse(self.phase, center, width)
    }
    fn window(self, a: f64, b: f64) -> f64 {
        phase_window(self.phase, a, b)
    }
    fn gate(self, a: f64, b: f64) -> f64 {
        smoothstep(a, b, self.phase)
    }
}
#[derive(Clone, Copy)]
struct Body {
    frame: Frame,
    height: f64,
}
impl Body {
    fn at(self, v: Point) -> Point {
        local_point(self.frame, v)
    }
    fn dir(self, v: Point) -> Point {
        mat_vec(basis_matrix(self.frame.basis), v)
    }
    fn chest(self) -> Point {
        self.at([0., 0., self.height])
    }
    fn neck(self) -> Point {
        self.at([0., 0., self.height + 0.035])
    }
}
#[derive(Clone, Copy)]
struct Arm {
    ik: Ik2,
    palm: Frame,
    grip: Frame,
}
const HAND: f64 = 0.105;
fn frame(origin: Point, forward: Point, up: Point) -> Frame {
    Frame {
        origin,
        basis: basis_from(forward, up),
    }
}
fn body(origin: Point, yaw: f64, pitch: f64, height: f64) -> Body {
    Body {
        frame: frame(
            origin,
            rot_z(rot_x(Y, pitch), yaw),
            rot_z(rot_x(Z, pitch), yaw),
        ),
        height,
    }
}
fn prop_frame(origin: Point, shaft: Point, front: Point) -> Frame {
    // Keep +Z exactly on the shaft even when the supplied front is oblique.
    let b = basis_from(shaft, front);
    frame(origin, b.up, b.forward)
}
fn arm(body: Body, shoulder: Point, target: Point, pole: Point, shaft: Point, length: f64) -> Arm {
    let ik = solve_ik2(
        body.at(shoulder),
        body.at(target),
        body.at(pole),
        length,
        length * 0.94,
    );
    let palm = frame(ik.end, v_sub(ik.end, ik.joint), body.frame.basis.forward);
    let grip = prop_frame(
        local_point(palm, [0., 0.52 * HAND, 0.12 * HAND]),
        body.dir(shaft),
        body.frame.basis.forward,
    );
    Arm { ik, palm, grip }
}
fn leg(b: Body, s: f64, target: Point, pole: Point, length: f64) -> Ik2 {
    solve_ik2(
        b.at([s * 0.112, 0., 0.]),
        target,
        b.at(pole),
        length,
        length,
    )
}
fn render_arm(p: &mut P<'_>, a: Arm, r: f64, mudra: Mudra, w: f64) {
    draw_tapered_limb(p, a.ik.root, a.ik.joint, r, r * 0.74, 3, w);
    draw_tapered_limb(p, a.ik.joint, a.ik.end, r * 0.78, r * 0.42, 3, w);
    draw_hand_mudra(
        p,
        a.palm.origin,
        a.palm.basis.forward,
        a.palm.basis.up,
        HAND,
        mudra,
        w,
    )
}
fn render_leg(p: &mut P<'_>, leg: Ik2, forward: Point, r: f64, w: f64) {
    draw_tapered_limb(p, leg.root, leg.joint, r, r * 0.71, 3, w);
    draw_tapered_limb(p, leg.joint, leg.end, r * 0.72, r * 0.40, 3, w);
    let foot = frame(leg.end, forward, Z);
    let heel = local_point(foot, [0., -0.032, 0.031]);
    let toes = local_point(foot, [0., 0.10, 0.008]);
    draw_tapered_limb(p, heel, toes, r * 0.47, r * 0.39, 3, w);
}
fn render_body(p: &mut P<'_>, b: Body, scale: f64, wrathful: bool) {
    draw_torso(
        p,
        b.frame.origin,
        b.chest(),
        b.frame.basis.forward,
        b.frame.basis.right,
        scale,
        wrathful,
        1.,
    );
}
fn render_face(p: &mut P<'_>, b: Body, gaze: Point, r: f64) {
    draw_head(
        p,
        b.neck(),
        gaze,
        b.frame.basis.up,
        r,
        true,
        Crown::FiveSkulls,
        1.1,
    )
}
fn streamers(p: &mut P<'_>, b: Body, r: Rhythm, wind: Point, amp: f64) {
    draw_scarf_ribbon(
        p,
        b.at([-0.15, 0., b.height]),
        b.at([0.15, 0., b.height]),
        r.ornament_angle(),
        wind,
        amp,
        0.94,
    )
}
fn ground_ring(p: &mut P<'_>, c: Point, r: f64, w: f64) {
    if r > 0.001 && w > 0.001 {
        ring(p, c, [r, 0., 0.], [0., r, 0.], w, 40)
    }
}
// A wavefront expands after contact and loses weight as it dissipates.
fn shock(p: &mut P<'_>, center: Point, phase: f64, birth: f64, life: f64, radius: f64) {
    let age = (phase - birth) / life;
    if (0.0..1.).contains(&age) {
        ground_ring(
            p,
            center,
            radius * (0.05 + 0.95 * age),
            1.35 * (1. - age).powi(2),
        )
    }
}
fn sparks(p: &mut P<'_>, c: Point, r: Rhythm, power: f64, fall: bool) {
    if power < 0.003 {
        return;
    }
    for i in 0..r.ornaments {
        let a = angle(i, r.ornaments) + 0.3 * r.ornament_angle().sin();
        let age = (r.phase * 3. + i as f64 / r.phi).fract();
        let z = if fall {
            0.35 - 0.64 * age * age
        } else {
            0.35 * age - 0.18 * age * age
        };
        let v = v_add(c, polar(0.06 + 0.52 * age, a, z));
        bead(p, v, (0.003 + 0.006 * (1. - age)) * power, 1.15 * power);
        line(
            p,
            v,
            v_add(v, polar(0.024, a, if fall { -0.03 } else { 0.02 })),
            power * (1. - age),
        )
    }
}

struct Drolo {
    rider: Body,
    arms: [Arm; 2],
    legs: [Ik2; 2],
    rump: Frame,
    shoulder: Frame,
    neck: Frame,
    paws: [Ik2; 4],
    roar: f64,
    strike: Point,
}
const SPIKE: f64 = 0.32;
const IMPACT_POINT: Point = [-0.06, 0.41, GROUND];
fn drolo(r: Rhythm) -> Drolo {
    let crouch = r.window(0., 0.26);
    let launch = r.gate(0.23, 0.61);
    let air = 4. * launch * (1. - launch);
    let impact = r.pulse(0.635, 0.082);
    let roar = r.window(0.74, 1.);
    let travel = launch - r.gate(0.74, 1.);
    let tiger = body(
        [
            -0.21 + 0.39 * travel,
            0.07 * travel,
            -0.46 - 0.075 * crouch + 0.40 * air,
        ],
        -0.77,
        -0.16 * crouch + 0.28 * air - 0.12 * impact,
        0.,
    );
    let rump = frame(
        tiger.at([0., -0.37, 0.]),
        rot_z(tiger.frame.basis.forward, 0.32 * r.angle.sin()),
        tiger.frame.basis.up,
    );
    let shoulder = Frame {
        origin: tiger.at([0., 0.29, 0.055]),
        basis: tiger.frame.basis,
    };
    let neck = frame(
        tiger.at([0., 0.42, 0.07]),
        tiger.dir(rot_x(Y, 0.23 * roar)),
        tiger.frame.basis.up,
    );
    let paws = std::array::from_fn(|i| {
        let s = if i % 2 == 0 { -1. } else { 1. };
        let front = if i < 2 { 1. } else { -1. };
        let root = tiger.at([s * 0.116, front * 0.29, 0.016]);
        let mut target = tiger.at([
            s * (0.16 + 0.025 * air),
            front * (0.38 + 0.10 * crouch - 0.16 * air) + s * 0.056,
            0.,
        ]);
        target[2] = GROUND + 0.47 * air + 0.075 * air * (1. + s * front);
        // Walk back to the start in diagonal pairs after landing. Each planted
        // paw stays behind as the body crosses it.
        let step = r.gate(
            0.74 + 0.045 * (1. + s * front),
            0.90 + 0.045 * (1. + s * front),
        );
        let shift = r.gate(0.74, 1.) - step;
        target[0] += 0.39 * shift;
        target[1] += 0.07 * shift;
        target[2] += 0.085 * (PI * step).sin();
        solve_ik2(
            root,
            target,
            tiger.at([s * 0.21, front * 0.09, -0.22]),
            0.25,
            0.25,
        )
    });
    let rider = body(
        tiger.at([0., -0.03, 0.18]),
        -0.45 + 0.22 * air,
        -0.04 - 0.19 * impact,
        0.31,
    );
    let legs = std::array::from_fn(|i| {
        let s = 2. * i as f64 - 1.;
        leg(
            rider,
            s,
            tiger.at([s * 0.19, s * 0.22, -0.105]),
            [s * 0.39, 0.18, -0.09],
            0.26,
        )
    });
    let mut arms = [
        arm(
            rider,
            [0.19, 0., 0.29],
            [0.42, 0.11, 0.45 + 0.19 * impact],
            [0.64, -0.09, 0.36],
            [0.16, 0., 1.],
            0.28,
        ),
        arm(
            rider,
            [-0.19, 0., 0.29],
            [-0.36, 0.25, 0.27 + 0.20 * air - 0.39 * impact],
            [-0.63, -0.04, 0.22],
            [-0.19 + 0.36 * impact, -0.12, 1.],
            0.30,
        ),
    ];
    // Work back from the fixed impact point through blade, grip and palm to
    // the wrist. The IK still preserves both bone lengths throughout the stab.
    let shaft = arms[1].grip.basis.up;
    let stab_palm = basis_from(v_mul(shaft, -1.), rider.frame.basis.forward);
    let palm_offset = [0., 0.52 * HAND, 0.12 * HAND];
    let impact_grip = v_add(IMPACT_POINT, v_mul(shaft, 1.25 * SPIKE));
    let impact_wrist = v_sub(impact_grip, mat_vec(basis_matrix(stab_palm), palm_offset));
    let left = &mut arms[1];
    left.ik = solve_ik2(
        left.ik.root,
        v_lerp(left.ik.end, impact_wrist, impact),
        rider.at([-0.63, -0.04, 0.22]),
        0.30,
        0.282,
    );
    left.palm = frame(
        left.ik.end,
        v_lerp(left.palm.basis.forward, stab_palm.forward, impact),
        v_lerp(left.palm.basis.up, stab_palm.up, impact),
    );
    left.grip.origin = local_point(left.palm, palm_offset);
    let strike = Model(left.grip, SPIKE).at([0., 0., -1.25]);
    Drolo {
        rider,
        arms,
        legs,
        rump,
        shoulder,
        neck,
        paws,
        roar,
        strike,
    }
}
fn draw_drolo(p: &mut P<'_>, d: &Drolo, r: Rhythm, layer: Layer) {
    let b = d.rider;
    if layer == Layer::A {
        render_body(p, b, 0.83, true);
        render_face(p, b, b.frame.basis.forward, 0.11);
        for l in d.legs {
            render_leg(p, l, b.frame.basis.forward, 0.076, 1.)
        }
        for a in d.arms {
            render_arm(p, a, 0.054, Mudra::Grip, 1.)
        }
        draw_vajra(p, d.arms[0].grip, 0.14, 1.35);
        draw_phurba(p, d.arms[1].grip, SPIKE, 1.35);
        streamers(p, b, r, [-0.45, -0.18, 0.08], 0.12);
        let leap = r.window(0.22, 0.62);
        let mantle = |side: f64, u: f64| {
            let fold = (side * 2. * PI + 5. * u - r.ornament_angle()).cos();
            b.at([
                side * (0.15 + 0.12 * u) - 0.20 * u * leap,
                -0.075 - u * (0.12 + 0.28 * leap) + 0.029 * u * fold,
                b.height - (0.30 - 0.18 * leap) * u + 0.05 * u * fold,
            ])
        };
        for i in 0..7 {
            path(p, 8, 0.80, |u| mantle(i as f64 / 3. - 1., u))
        }
        for hem in [0.87, 1.] {
            path(p, 20, 1.04, |s| mantle(2. * s - 1., hem))
        }
        for i in 0..11 {
            let a = angle(i, 11);
            let q = polar(0.083, a, b.height + 0.20);
            let tip = b.at(v_add(
                q,
                [0.045 * a.cos(), -0.07, 0.09 + 0.038 * (a + r.angle).sin()],
            ));
            spline(
                p,
                b.at(q),
                b.at(v_add(q, [0.08 * a.cos(), 0.05 * a.sin(), 0.055])),
                tip,
                5,
                1.05,
            );
        }
    } else {
        draw_quadruped_body(p, d.rump, d.shoulder, Beast::Tigress, 0.18, 1.);
        for leg in d.paws {
            draw_quadruped_leg(
                p,
                leg,
                frame(leg.end, d.shoulder.basis.forward, Z),
                Beast::Tigress,
                0.125,
                1.,
            )
        }
        draw_quadruped_head(p, d.neck, Beast::Tigress, 0.215, 0.12 + 0.88 * d.roar, 1.14);
        draw_flame_aureole(
            p,
            b.at([0., -0.28, 0.22]),
            0.66,
            0.72,
            r.ornament_angle(),
            0.7 + 0.4 * d.roar,
            0.68,
        );
        let leap = r.window(0.22, 0.62);
        for i in 0..4 {
            path(p, 18, leap, |u| {
                local_point(
                    d.rump,
                    [
                        0.045 * (TAU * u + r.angle + i as f64).sin(),
                        -u * (0.28 + 0.09 * i as f64),
                        0.04 * i as f64 - 0.26 * u * u + 0.05 * u * (8. * u + r.angle).cos(),
                    ],
                )
            })
        }
        let hit = r.pulse(0.64, 0.08);
        let source = Model(d.arms[0].grip, 0.14).at(Z);
        for i in 0..3 {
            let end = v_add(
                source,
                [
                    0.27 + 0.13 * i as f64,
                    0.07 * i as f64,
                    0.23 - 0.18 * i as f64,
                ],
            );
            path(p, 5 + r.detail, hit * 1.5, |u| {
                v_add(
                    v_lerp(source, end, u),
                    [
                        0.,
                        0.04 * (PI * u).sin() * (31. * u).cos(),
                        0.052 * (PI * u).sin() * (22. * u + r.angle).cos(),
                    ],
                )
            })
        }
        for birth in [0.635, 0.66] {
            shock(p, IMPACT_POINT, r.phase, birth, 0.17, 0.48)
        }
        bead(p, d.strike, 0.017 * hit, 1.7 * hit);
        sparks(p, d.neck.origin, r, d.roar, true)
    }
}

struct Mahakala {
    body: Body,
    arms: [Arm; 6],
    legs: [Ik2; 2],
}
fn mahakala(r: Rhythm) -> Mahakala {
    let windup = r.pulse(0.083, 0.082);
    let stamp = r.pulse(0.19, 0.082);
    let sweep = r.gate(0.25, 0.48) - r.gate(0.53, 0.77);
    let inhale = r.window(0.75, 1.);
    let b = body(
        [
            0.03 + 0.07 * stamp,
            0.,
            -0.31 + 0.05 * windup - 0.07 * stamp,
        ],
        -0.42 * sweep,
        0.09 * inhale,
        0.37 + 0.036 * inhale,
    );
    let legs = std::array::from_fn(|i| {
        let s = 2. * i as f64 - 1.;
        leg(
            b,
            s,
            [
                s * 0.36,
                s * 0.12,
                GROUND + if i == 1 { 0.24 * windup } else { 0. },
            ],
            [s * 0.41, 0.31, -0.19],
            0.33,
        )
    });
    let arms = std::array::from_fn(|i| {
        let s = if i % 2 == 0 { 1. } else { -1. };
        let tier = (i / 2) as f64;
        let fan = r.pulse(0.615 + 0.022 * tier + 0.009 * (i % 2) as f64, 0.13);
        let mut target = [
            s * (0.39 + 0.10 * tier + 0.10 * fan),
            0.11 - 0.12 * tier,
            0.17 + 0.19 * tier + (tier - 0.5) * 0.13 * fan,
        ];
        let mut shaft = [s * 0.32, 0., 1.];
        if i == 0 {
            let a = -1.05 + 2.35 * sweep;
            target = [
                0.25 + 0.33 * a.sin(),
                0.13 + 0.30 * a.cos(),
                0.22 + 0.08 * sweep,
            ];
            shaft = [a.cos(), -a.sin(), 0.20]
        }
        if i == 1 {
            target = [
                -0.35 + 0.10 * inhale,
                0.19,
                0.19 + 0.32 * sweep + 0.18 * inhale,
            ];
            shaft = [0., -0.1, 1.]
        }
        let arc = -0.73 + 0.94 * tier;
        target = v_lerp(
            target,
            [
                s * (0.19 + 0.52 * arc.cos()),
                0.08 - 0.09 * tier,
                0.32 + 0.51 * arc.sin(),
            ],
            fan,
        );
        arm(
            b,
            [
                s * (0.19 - 0.013 * tier),
                -0.042 * tier,
                0.30 + 0.033 * tier,
            ],
            target,
            [s * 0.56, -0.28, 0.06 + 0.17 * tier],
            shaft,
            0.30,
        )
    });
    Mahakala {
        body: b,
        arms,
        legs,
    }
}
fn trident(p: &mut P<'_>, grip: Frame) {
    let m = Model(grip, 0.47);
    draw_tapered_limb(
        p,
        m.at([0., 0., -0.93]),
        m.at([0., 0., 0.74]),
        0.012,
        0.01,
        2,
        1.,
    );
    m.chain(p, &[[0., 0., 0.7], [0., 0., 1.28]], 1.35);
    for s in [-1., 1.] {
        spline(
            p,
            m.at([0., 0., 0.71]),
            m.at([s * 0.44, 0., 0.78]),
            m.at([s * 0.23, 0., 1.17]),
            8,
            1.22,
        )
    }
}
fn draw_mahakala(p: &mut P<'_>, d: &Mahakala, r: Rhythm, layer: Layer) {
    let b = d.body;
    if layer == Layer::A {
        render_body(p, b, 1.02, true);
        render_face(p, b, b.frame.basis.forward, 0.147);
        for l in d.legs {
            render_leg(p, l, b.frame.basis.forward, 0.095, 1.1)
        }
        for (i, &a) in d.arms.iter().enumerate() {
            render_arm(
                p,
                a,
                0.061,
                if i < 4 { Mudra::Grip } else { Mudra::Abhaya },
                1.,
            )
        }
    } else {
        let blade = d.arms[0].grip;
        let cup = d.arms[1].grip;
        let drum = d.arms[3].grip;
        draw_kartika(p, blade, 0.23, 1.35);
        draw_kapala(p, cup, 0.24, 1.24);
        trident(p, d.arms[2].grip);
        draw_damaru(p, drum, 0.16, r.angle * 4., 1.18);
        let slash = r.window(0.245, 0.515);
        // Trace the actual outer edge through recent wrist orientations.
        if slash > 0.001 {
            for edge in [0.16, 0.24] {
                path(p, 16, slash, |u| {
                    let past = mahakala(Rhythm {
                        phase: r.phase - (1. - u) * 0.065,
                        ..r
                    });
                    Model(past.arms[0].grip, 0.23).at([0.89, 0., edge])
                })
            }
        }
        for birth in [0.565, 0.608, 0.65] {
            let age = (r.phase - birth) / 0.105;
            if (0.0..1.).contains(&age) {
                let radius = 0.07 + age * 0.30;
                ring(
                    p,
                    local_point(drum, [0., 0., 0.095 + age * 0.10]),
                    v_mul(drum.basis.right, radius),
                    v_mul(drum.basis.forward, radius),
                    (1. - age) * 1.25,
                    32,
                )
            }
        }
        let stamp = r.pulse(0.215, 0.11);
        let foot = [0.36, 0.12, GROUND];
        for i in 0..r.ornaments {
            let a = angle(i, r.ornaments);
            let at = |rad, ang| v_add(foot, polar(rad, ang, 0.));
            p.poly3(
                &[
                    foot,
                    at(0.10, a),
                    at(0.19, a + 0.20),
                    at(0.36 + 0.07 * a.sin(), a - 0.12),
                ],
                stamp,
                false,
            );
            line(p, at(0.19, a + 0.20), at(0.27, a + 0.43), stamp * 0.72)
        }
        let breath = r.window(0.75, 1.);
        let halo = [0., -0.30, 0.0];
        let lip = kapala_lip(cup, 0.24);
        draw_flame_aureole(
            p,
            halo,
            0.88 - 0.13 * breath,
            0.85 - 0.12 * breath,
            r.ornament_angle(),
            1.1 - 0.61 * breath,
            0.85,
        );
        for i in 0..r.ornaments {
            let a = angle(i, r.ornaments);
            let from = v_add(halo, [0.84 * a.cos(), 0., 0.82 * a.sin()]);
            let curl = |u: f64| {
                v_add(
                    v_lerp(from, lip, u),
                    v_mul(polar(0.11, a + TAU * u + r.angle, 0.18), (PI * u).sin()),
                )
            };
            let age = (r.phase * 5. + i as f64 / r.phi).fract();
            path(p, 5 + r.detail, breath, |u| {
                curl((age - 0.15 * (1. - u)).max(0.))
            });
            bead(p, curl(age), 0.009 * breath, 1.4 * breath);
        }
        for i in 0..5 {
            let a = angle(i, 5);
            spline(
                p,
                local_point(cup, polar(0.07, a, 0.08)),
                local_point(cup, polar(0.14, a + r.angle, 0.15)),
                local_point(cup, polar(0.06, a + 1., 0.23 - 0.12 * breath)),
                6,
                0.77,
            )
        }
    }
}

struct Yogini {
    body: Body,
    arms: [Arm; 2],
    legs: [Ik2; 2],
    staff: Frame,
    gaze: Point,
    mouth: Point,
}
const CUP: f64 = 0.185;
fn yogini(r: Rhythm) -> Yogini {
    let spin = TAU * r.gate(0., 0.25);
    let drink = r.gate(0.235, 0.32) - r.gate(0.44, 0.52);
    let ascent = r.gate(0.48, 0.74) - r.gate(0.76, 1.);
    let b = body(
        [
            0.065 * (spin).sin(),
            0.044 * (1. - spin.cos()),
            -0.27 + 0.40 * ascent,
        ],
        spin + 0.25 * r.angle.sin(),
        0.10 + 0.15 * drink,
        0.32 + 0.045 * ascent,
    );
    let look = b.dir(rot_x(Y, 0.31 + 0.65 * drink));
    let face = frame(b.neck(), look, b.frame.basis.up);
    let mouth = Model(face, 0.112).at([0., 0.84, 0.51]);
    let mut arms = [
        arm(
            b,
            [0.17, 0., 0.30],
            [0.46, 0.07, 0.21 + 0.34 * ascent],
            [0.46, -0.18, 0.30],
            [0.82, 0.10, 0.57],
            0.28,
        ),
        arm(
            b,
            [-0.17, 0., 0.30],
            v_lerp([-0.41, 0.18, 0.24], [-0.11, 0.17, 0.51], drink),
            [-0.44, 0.13, 0.48],
            [-0.28, 0., 1.],
            0.26,
        ),
    ];
    // Tilt the bowl around the grip. The lip pours toward the raised mouth.
    let toward = v_unit(v_sub(mouth, arms[1].grip.origin));
    arms[1].grip.basis = basis_from(
        v_lerp(b.frame.basis.forward, toward, drink),
        v_lerp(Z, b.dir([0.8, 0.1, 0.55]), drink),
    );
    let legs = [
        leg(
            b,
            1.,
            [0., 0., GROUND + 0.35 * ascent],
            [0.24, 0.22, -0.25],
            0.30,
        ),
        leg(
            b,
            -1.,
            b.at([-0.14, -0.20, -0.15 - 0.18 * ascent]),
            [-0.58, 0.40, 0.09],
            0.28,
        ),
    ];
    let staff = prop_frame(
        v_lerp(arms[1].ik.root, arms[1].ik.joint, 0.58),
        b.dir([-0.35, -0.16, 0.93]),
        b.frame.basis.forward,
    );
    Yogini {
        body: b,
        arms,
        legs,
        staff,
        gaze: look,
        mouth,
    }
}
fn dharmodaya(p: &mut P<'_>, r: Rhythm) {
    for s in [-1., 1.] {
        let z = GROUND - 0.15;
        let tri: [Point; 3] =
            std::array::from_fn(|i| polar(0.51, angle(i, 3) + r.angle + s * PI / 6., z + s * 0.08));
        p.poly3(&tri, 1.04, true);
        let tip = [0., 0., z - s * 0.15];
        for v in tri {
            line(p, v, tip, 0.92)
        }
    }
}
fn draw_yogini(p: &mut P<'_>, d: &Yogini, r: Rhythm, layer: Layer) {
    let b = d.body;
    if layer == Layer::A {
        render_body(p, b, 0.73, false);
        render_face(p, b, d.gaze, 0.112);
        for l in d.legs {
            render_leg(p, l, b.frame.basis.forward, 0.064, 1.)
        }
        for a in d.arms {
            render_arm(p, a, 0.043, Mudra::Grip, 1.)
        }
        streamers(p, b, r, b.dir([0.24 * r.angle.cos(), -0.37, 0.14]), 0.18);
        for i in 0..9 {
            let a = angle(i, 9);
            let root = b.at([0.075 * a.cos(), -0.07, b.height + 0.15 + 0.05 * a.sin()]);
            path(p, 12, 0.86, |u| {
                v_add(
                    root,
                    b.dir([
                        u * (0.18 * a.cos() + 0.09 * (TAU * u + r.angle + a).sin()),
                        -0.33 * u,
                        -0.34 * u * u + 0.10 * u * (a + r.angle).cos(),
                    ]),
                )
            })
        }
    } else {
        dharmodaya(p, r);
        draw_khatvanga(p, d.staff, 0.61, 1.10);
        draw_scarf_ribbon(
            p,
            local_point(d.staff, [-0.04, 0., 0.41]),
            local_point(d.staff, [0.04, 0., 0.41]),
            r.angle,
            [-0.26, -0.16, -0.15],
            0.07,
            0.79,
        );
        draw_kartika(p, d.arms[0].grip, 0.24, 1.28);
        draw_kapala(p, d.arms[1].grip, CUP, 1.28);
        // Each droplet keeps its emission point. Its receiver moves with the face.
        for i in 0..13 {
            let age = (r.phase * 24. + i as f64 / 13.).fract();
            let born = r.phase - age / 24.;
            let light = phase_window(born, 0.30, 0.465);
            if light < 0.003 {
                continue;
            }
            let past = yogini(Rhythm {
                phase: born,
                angle: TAU * born,
                ..r
            });
            let lip = kapala_lip(past.arms[1].grip, CUP);
            let q = v_add(
                v_lerp(lip, d.mouth, age),
                [0., 0., 0.052 * 4. * age * (1. - age)],
            );
            bead(p, q, 0.007 * light, 1.5 * light);
        }
        let fire = r.window(0.47, 0.86);
        for i in 0..r.ornaments {
            let a = angle(i, r.ornaments);
            path(p, 12 + 2 * r.detail, fire, |u| {
                polar(
                    (0.42 - 0.27 * u) * (1. + 0.10 * (TAU * u + r.angle).sin()),
                    a + (1.2 + r.phi) * u + r.ornament_angle(),
                    GROUND + u * (1.45 + 0.15 * a.cos()),
                )
            })
        }
    }
}

struct Dancer {
    body: Body,
    arms: [Ik2; 2],
    legs: [Ik2; 2],
    skull: Frame,
    scatter: f64,
    jaw: f64,
}
struct Citipati {
    pair: [Dancer; 2],
}
fn citipati(r: Rhythm) -> Citipati {
    let swirl = TAU * r.gate(0.25, 0.50);
    let kick = r.window(0.49, 0.76);
    let rock = r.window(0., 0.27) * (r.angle * 3.).sin();
    let scatter = r.gate(0.75, 0.84) * (1. - r.gate(0.87, 0.995));
    let clasp = r.gate(0.22, 0.28) - r.gate(0.48, 0.55);
    let pair = std::array::from_fn(|i| {
        let s = 2. * i as f64 - 1.;
        let b = body(
            rot_z(
                [
                    s * (0.19 + 0.07 * kick),
                    s * 0.055 * rock,
                    -0.27 + s * 0.07 * rock + 0.28 * kick,
                ],
                swirl,
            ),
            swirl - s * PI * 0.5,
            s * 0.14 * rock,
            0.31,
        );
        let arms = std::array::from_fn(|j| {
            let h = 2. * j as f64 - 1.;
            let shoulder = b.at([h * 0.18, 0., 0.30]);
            // Opposite dancers use opposite hands to form one stationary hook in their rotating frame.
            let lock = rot_z([0., 0.25, 0.08], swirl);
            let inside = h == -s;
            let open = b.at([
                h * (0.38 + 0.09 * kick),
                0.12,
                0.40 + 0.21 * h * rock + 0.16 * kick,
            ]);
            solve_ik2(
                shoulder,
                if inside {
                    v_lerp(open, lock, clasp)
                } else {
                    open
                },
                b.at([h * 0.44, -0.19, 0.27]),
                0.245,
                0.245,
            )
        });
        let legs = std::array::from_fn(|j| {
            let h = 2. * j as f64 - 1.;
            let q = if j == 0 {
                [-0.14, 0.08 + 0.46 * kick, -0.51 + 0.61 * kick]
            } else {
                [0.20, -0.06 - 0.16 * kick, -0.51 + 0.16 * kick]
            };
            let mut foot = b.at(q);
            // Knees sway above their supports. Ankles meet the ground together after the leap.
            foot[2] = GROUND + kick * (if j == 0 { 0.86 } else { 0.43 });
            leg(b, h, foot, [h * 0.31, 0.29, -0.09], 0.32)
        });
        let skull = frame(
            v_add(b.neck(), [0.045 * s * scatter, 0., 0.24 * scatter]),
            b.dir(rot_z(Y, 0.34 * s * scatter)),
            b.frame.basis.up,
        );
        Dancer {
            body: b,
            arms,
            legs,
            skull,
            scatter,
            jaw: 0.23 + 0.66 * (0.5 + 0.5 * (r.angle * 4. + s).sin()),
        }
    });
    Citipati { pair }
}
// Differential displacement and rotation preserve the length of every loose bone.
fn loose_bone(
    p: &mut P<'_>,
    d: &Dancer,
    a: Point,
    b: Point,
    index: usize,
    side: f64,
    radius: f64,
    r: Rhythm,
) -> Point {
    let k = index as f64;
    let f = (d.scatter * (1.28 + 0.09 * k) - 0.055 * k).clamp(0., 1.);
    let middle = v_lerp(a, b, 0.5);
    let delta = d.body.dir([
        side * (0.15 + 0.035 * k),
        0.09 * (k * 2.).cos(),
        0.14 * (k * 1.7).sin(),
    ]);
    let spin = side * f * (0.65 + 0.26 * k + 0.2 * r.angle.sin());
    let place = |v: Point| {
        v_add(
            v_add(middle, v_mul(delta, f)),
            rot_axis(v_sub(v, middle), d.body.dir([0., 1., 0.3]), spin),
        )
    };
    draw_skeleton_limb(p, place(a), place(b), radius, 1.);
    place(b)
}
fn draw_dancer(p: &mut P<'_>, d: &Dancer, r: Rhythm, first: bool) {
    let b = d.body;
    jointed_ribcage(
        p,
        b.frame.origin,
        b.chest(),
        b.frame.basis.forward,
        0.37,
        d.scatter,
        1.,
    );
    draw_skeleton_skull(p, d.skull, 0.12, d.jaw, 1.14);
    for j in 0..2 {
        let s = 2. * j as f64 - 1.;
        let a = d.arms[j];
        let l = d.legs[j];
        loose_bone(p, d, a.root, a.joint, j, s, 0.034, r);
        let wrist = loose_bone(p, d, a.joint, a.end, 2 + j, s, 0.028, r);
        let hand = b.dir([s * 0.28, 0.46, 0.71]);
        draw_hand_mudra(
            p,
            wrist,
            hand,
            b.frame.basis.forward,
            0.084,
            if (j == 0) == first {
                Mudra::Grip
            } else {
                Mudra::OpenLotus
            },
            0.95,
        );
        if (j == 0) == first {
            let held = prop_frame(
                v_add(wrist, v_mul(v_unit(hand), 0.044)),
                b.dir([s * 0.42, 0., 0.90]),
                b.frame.basis.forward,
            );
            if first {
                let top = local_point(held, [0., 0., 0.30]);
                draw_tapered_limb(
                    p,
                    local_point(held, [0., 0., -0.36]),
                    top,
                    0.010,
                    0.013,
                    2,
                    1.05,
                );
                draw_skeleton_skull(
                    p,
                    Frame {
                        origin: top,
                        ..held
                    },
                    0.065,
                    0.2,
                    1.,
                );
            } else {
                draw_kapala(p, held, 0.17, 1.);
                let m = Model(held, 0.28);
                for k in 0..9 {
                    let a = -1. + 0.25 * k as f64;
                    let ray = |ang: f64| {
                        [
                            0.75 * ang.sin(),
                            0.17 * ang.sin().powi(2),
                            0.76 * ang.cos() + 0.12,
                        ]
                    };
                    m.chain(p, &[[0., 0., 0.], ray(a), ray(a + 0.20)], 0.94)
                }
            }
        }
        loose_bone(p, d, l.root, l.joint, 4 + j, s, 0.047, r);
        let ankle = loose_bone(p, d, l.joint, l.end, 6 + j, s, 0.035, r);
        for toe in [-1., 0., 1.] {
            let end = v_add(ankle, b.dir([toe * 0.035, 0.104, 0.013]));
            draw_skeleton_limb(p, ankle, end, 0.014, 0.86)
        }
    }
}
fn draw_citipati(p: &mut P<'_>, d: &Citipati, r: Rhythm, layer: Layer) {
    let i = usize::from(layer == Layer::B);
    draw_dancer(p, &d.pair[i], r, i == 0);
    if i == 1 {
        for j in 0..r.ornaments {
            let a = angle(j, r.ornaments);
            let anchor = polar(0.78, a, GROUND);
            let tip = polar(
                0.78 + 0.06 * (a + r.angle).sin(),
                a + 0.064,
                GROUND + 0.13 + 0.06 * (2. * a + r.angle).cos(),
            );
            spline(
                p,
                anchor,
                polar(0.88, a + 0.13, GROUND + 0.06),
                tip,
                6,
                0.93,
            );
            spline(
                p,
                tip,
                polar(0.75, a + 0.18, GROUND + 0.09),
                polar(0.78, a + 0.16, GROUND),
                5,
                0.74,
            );
            if j % 3 == 0 {
                draw_skeleton_skull(p, frame(anchor, polar(1., a, 0.), Z), 0.036, 0.42, 0.85)
            }
        }
        ground_ring(p, [0., 0., GROUND], 0.78, 0.73);
        for dancer in &d.pair {
            sparks(p, dancer.arms[0].end, r, r.window(0.24, 0.51), false);
            let origin = dancer.legs[1].end;
            shock(
                p,
                [origin[0], origin[1], GROUND],
                r.phase,
                0.75,
                0.135,
                0.41,
            );
        }
    }
}

const SPINE: usize = 49;
const GRASP: [usize; 2] = [12, 32];
struct Garuda {
    body: Body,
    wings: [[Point; 4]; 2],
    legs: [Ik2; 2],
    snake: [Point; SPINE],
    flight: f64,
    catch: f64,
}
fn garuda(r: Rhythm) -> Garuda {
    let orbit = TAU * r.gate(0., 0.29);
    let dive = r.gate(0.26, 0.49);
    let rise = r.gate(0.72, 0.97);
    let contact = r.gate(0.45, 0.52) - r.gate(0.94, 1.);
    let fold = r.gate(0.26, 0.44) - r.gate(0.48, 0.55);
    let beat = 0.37 * (3. * r.angle).cos() * (1. - fold)
        + 0.70
            * (TAU * 3. * ((r.phase - 0.49) / 0.25).clamp(0., 1.)).sin()
            * (r.gate(0.48, 0.51) - r.gate(0.73, 0.77));
    let b = body(
        [
            0.23 * orbit.sin(),
            0.15 * (1. - orbit.cos()),
            0.08 + 0.06 * orbit.sin() - 0.49 * (dive - rise),
        ],
        orbit,
        0.14 - 0.78 * fold,
        0.24,
    );
    let wings = std::array::from_fn(|i| {
        let s = 2. * i as f64 - 1.;
        [
            [s * 0.18, 0., 0.22],
            [
                s * (0.43 - 0.15 * fold),
                -0.04 - 0.18 * fold,
                0.28 + 0.15 * beat,
            ],
            [
                s * (0.69 - 0.36 * fold),
                -0.11 - 0.35 * fold,
                0.28 + 0.35 * beat,
            ],
            [
                s * (0.95 - 0.55 * fold),
                -0.20 - 0.48 * fold,
                0.24 + 0.49 * beat,
            ],
        ]
        .map(|q| b.at(q))
    });
    let legs = std::array::from_fn(|i| {
        let s = 2. * i as f64 - 1.;
        leg(
            b,
            s,
            b.at([s * 0.205, 0.10 + 0.06 * contact, -0.22 - 0.045 * contact]),
            [s * 0.31, 0.31, -0.11],
            0.19,
        )
    });
    let coil = r.gate(0.72, 0.9);
    let struggle = r.window(0.48, 0.77);
    let sockets = legs.map(|l| v_add(l.end, [0., 0., -0.035]));
    let snake = std::array::from_fn(|i| {
        let u = i as f64 / (SPINE - 1) as f64;
        let wave = TAU * u * 1.5 + r.angle;
        let free = [
            -0.76 + 1.50 * u,
            0.16 * wave.sin(),
            GROUND + 0.055 + 0.16 * (1. - u).powi(5) + 0.024 * wave.cos(),
        ];
        // In the carried shape the two marked vertebrae interpolate the claw
        // sockets exactly. Waves and coils have nodes at both sockets.
        let k = (i as f64 - GRASP[0] as f64) / (GRASP[1] - GRASP[0]) as f64;
        let node = (PI * k).sin();
        let curl = TAU * k + r.angle;
        let carried = v_add(
            v_lerp(sockets[0], sockets[1], k),
            [
                node * 0.06 * struggle * curl.cos(),
                node * 0.14 * curl.sin(),
                node * (-0.15 + 0.14 * struggle * (2. * curl).sin()),
            ],
        );
        // Bend the free ends up around the breast. The sockets are opposite
        // points of the same inclined oval, so rolling up never breaks contact.
        let garland = v_add(
            v_lerp(sockets[0], sockets[1], 0.5 - 0.5 * (PI * k).cos()),
            b.dir([
                0.,
                node * (0.16 + 0.04 * curl.sin()),
                -0.20 * node + 0.29 * (-node).max(0.).powi(2),
            ]),
        );
        let head_lift = 0.22 * (-k).clamp(0., 1.).powi(2);
        v_lerp(
            free,
            v_lerp(v_add(carried, [0., 0., head_lift]), garland, coil),
            contact,
        )
    });
    Garuda {
        body: b,
        wings,
        legs,
        snake,
        flight: 1. - fold,
        catch: contact,
    }
}
fn bird_head(p: &mut P<'_>, b: Body, r: Rhythm) {
    let m = Model(
        frame(
            b.neck(),
            b.dir(rot_x(Y, 0.10 + 0.15 * r.angle.sin())),
            b.frame.basis.up,
        ),
        0.145,
    );
    for (z, x, y) in [(0.23, 0.57, 0.59), (0.70, 0.85, 0.81), (1.13, 0.61, 0.57)] {
        path(p, 12, 1., |u| {
            m.at([x * (TAU * u).cos(), y * (TAU * u).sin(), z])
        })
    }
    for i in 0..8 {
        let (s, c) = angle(i, 8).sin_cos();
        m.chain(
            p,
            &[
                [0.57 * c, 0.59 * s, 0.23],
                [0.85 * c, 0.81 * s, 0.70],
                [0.61 * c, 0.57 * s, 1.13],
                [0., -0.12, 1.30],
            ],
            0.88,
        )
    }
    for s in [-1., 1.] {
        m.chain(
            p,
            &[
                [s * 0.48, 0.51, 0.77],
                [s * 0.33, 1.21, 0.77],
                [0., 1.62, 0.56],
                [0., 1.50, 0.25],
                [s * 0.11, 1.31, 0.54],
                [s * 0.46, 0.57, 0.52],
            ],
            1.3,
        );
        m.chain(
            p,
            &[[s * 0.36, 0.55, 0.46], [0., 1.24, 0.40], [0., 1.39, 0.50]],
            1.,
        );
        m.chain(
            p,
            &[
                [s * 0.20, 0.83, 0.87],
                [s * 0.63, 0.61, 1.02],
                [s * 0.84, 0.20, 0.86],
            ],
            1.3,
        );
        bead(p, m.at([s * 0.46, 0.71, 0.83]), 0.011, 1.4);
        for dx in [-0.12, 0.12] {
            spline(
                p,
                m.at([s * (0.47 + dx), -0.08, 1.01]),
                m.at([s * (0.91 + dx), -0.18, 1.45]),
                m.at([s * 0.73, -0.39, 1.67]),
                7,
                1.15,
            )
        }
    }
    let jewel = |a: f64| [0.16 * a.cos(), 0.55 + 0.12 * a.sin(), 1.23];
    for i in 0..5 {
        let edge = jewel(angle(i, 5));
        m.chain(
            p,
            &[
                [0., 0.53, 1.50],
                edge,
                jewel(angle(i + 1, 5)),
                [0., 0.53, 1.09],
            ],
            1.35,
        )
    }
    bead(p, m.at([0., 0.56, 1.23]), 0.012, 1.8);
}
fn draw_garuda(p: &mut P<'_>, d: &Garuda, r: Rhythm, layer: Layer) {
    let b = d.body;
    if layer == Layer::A {
        render_body(p, b, 0.85, true);
        bird_head(p, b, r);
        for (i, &[sh, el, wr, tip]) in d.wings.iter().enumerate() {
            let s = 2. * i as f64 - 1.;
            draw_wing(
                p,
                sh,
                el,
                wr,
                tip,
                b.dir([s * 0.17, -1., -0.42]),
                if i == 0 { Side::Left } else { Side::Right },
                d.flight,
                0.42,
                1.,
            );
            let leg = d.legs[i];
            draw_tapered_limb(p, leg.root, leg.joint, 0.065, 0.048, 3, 1.);
            draw_tapered_limb(p, leg.joint, leg.end, 0.045, 0.032, 3, 1.);
            for j in 0..4 {
                let a = angle(j, 4);
                let center = v_add(leg.end, [0., 0., -0.035]);
                let tip = v_add(center, polar(0.025, a, -0.052));
                let knuckle = v_add(center, polar(0.085 - 0.014 * d.catch, a, 0.012));
                draw_tapered_limb(p, leg.end, knuckle, 0.016, 0.012, 2, 1.);
                spline(
                    p,
                    knuckle,
                    v_add(center, polar(0.090, a, -0.066)),
                    tip,
                    5,
                    1.2,
                )
            }
        }
        for j in 0..9 {
            let s = j as f64 / 4. - 1.;
            let base = b.at([0.10 * s, -0.07, 0.04]);
            let tip = b.at([
                0.34 * s,
                -0.55 + 0.12 * s * s,
                -0.20 + 0.06 * (r.angle + s).sin(),
            ]);
            for edge in [-1., 1.] {
                spline(
                    p,
                    base,
                    v_add(v_lerp(base, tip, 0.55), b.dir([edge * 0.041, 0., 0.035])),
                    tip,
                    6,
                    0.93,
                )
            }
        }
    } else {
        draw_serpent(p, &d.snake, 0.063, 0.012, 1.08);
        let head = body(d.snake[0], 0.40 * r.angle.sin(), 0.16 * r.angle.sin(), 0.15);
        render_body(p, head, 0.35, false);
        draw_head(
            p,
            head.neck(),
            head.frame.basis.forward,
            Z,
            0.057,
            false,
            Crown::FiveJewels,
            1.,
        );
        for s in [-1., 1.] {
            let hood = |u: f64| {
                head.at([
                    s * 0.15 * (PI * u).sin(),
                    -0.05 - 0.06 * (PI * u).sin(),
                    0.31 * u,
                ])
            };
            path(p, 14, 1.16, hood);
            for j in 1..7 {
                let u = j as f64 / 7.;
                line(p, hood(u), head.at([0., -0.045, 0.30 * u - 0.043]), 0.70)
            }
            let a = arm(
                head,
                [s * 0.077, 0., 0.14],
                [s * 0.125, 0.07, 0.10],
                [s * 0.17, 0., 0.10],
                Z,
                0.084,
            );
            draw_tapered_limb(p, a.ik.root, a.ik.joint, 0.021, 0.016, 2, 0.9);
            draw_tapered_limb(p, a.ik.joint, a.ik.end, 0.016, 0.011, 2, 0.9);
        }
        for j in (2..SPINE).step_by(3) {
            bead(p, d.snake[j], 0.014 * r.window(0.73, 1.), 1.3)
        }
        let dive = r.window(0.25, 0.51);
        for wing in d.wings {
            path(p, 10, dive, |u| {
                v_add(wing[3], [0.044 * (19. * u).sin(), -0.29 * u, 0.69 * u])
            });
            sparks(p, wing[3], r, r.window(0.49, 0.76), false)
        }
    }
}

struct Yamantaka {
    body: Body,
    arms: [Arm; 16],
    legs: [Ik2; 6],
    ox: Frame,
    roar: f64,
}
fn yamantaka(r: Rhythm) -> Yamantaka {
    let first = r.pulse(0.055, 0.055);
    let second = r.pulse(0.173, 0.053);
    let roar = r.window(0.50, 0.81);
    let b = body(
        [
            0.053 * (first - second),
            0.,
            -0.31 + 0.052 * (first + second),
        ],
        0.07 * r.angle.sin(),
        0.05 + 0.07 * roar,
        0.36,
    );
    let legs = std::array::from_fn(|i| {
        let s = if i % 2 == 0 { -1. } else { 1. };
        let k = (i / 2) as f64;
        let lift = if s < 0. { first } else { second };
        let root = b.at([s * (0.092 + 0.022 * k), -0.047 * k, 0.042 * k]);
        let foot = [
            s * (0.23 + 0.105 * k),
            0.17 - 0.17 * k,
            GROUND + 0.17 * lift * (1. - 0.15 * k),
        ];
        solve_ik2(
            root,
            foot,
            b.at([s * (0.43 + 0.06 * k), 0.34 - 0.15 * k, -0.18]),
            0.34,
            0.34,
        )
    });
    let arms = std::array::from_fn(|i| {
        let s = if i % 2 == 0 { -1. } else { 1. };
        let k = (i / 2) as f64;
        let u = k / 7.;
        let fan =
            r.gate(0.245 + 0.076 * u, 0.37 + 0.104 * u) - r.gate(0.77 + 0.04 * u, 0.96 + 0.035 * u);
        let a = -0.68 + 1.62 * u + fan * (u - 0.43) * 0.95;
        let reach = 0.31 + 0.17 * fan + 0.042 * (PI * u).sin();
        arm(
            b,
            [s * (0.22 - 0.035 * u), -0.15 * u, 0.21 + 0.14 * u],
            [
                s * (0.22 + reach * a.cos()),
                0.13 - 0.28 * u + 0.034 * (PI * u).sin(),
                0.20 + 0.14 * u + reach * a.sin(),
            ],
            [s * (0.53 + 0.06 * u), -0.30 - 0.11 * u, 0.12 + 0.37 * u],
            [s * a.cos(), -0.16, a.sin()],
            0.285,
        )
    });
    let ox = frame(b.neck(), b.dir(rot_x(Y, 0.55 * roar)), b.frame.basis.up);
    Yamantaka {
        body: b,
        arms,
        legs,
        ox,
        roar,
    }
}
fn buffalo(p: &mut P<'_>, d: &Yamantaka) {
    let m = Model(d.ox, 0.19);
    let drop = 0.30 * d.roar;
    let levels = [
        (0.1, 0.51, 0.51, 0.15),
        (0.5, 0.89, 0.71, 0.07),
        (0.92, 0.96, 0.70, -0.06),
        (1.17, 0.60, 0.45, -0.12),
    ];
    let at = |j: usize, a: f64| {
        let (z, x, y, dy) = levels[j];
        m.at([x * a.cos(), dy + y * a.sin(), z])
    };
    for j in 0..4 {
        path(p, 12, 1.08, |u| at(j, u * TAU))
    }
    for j in 0..10 {
        let a = angle(j, 10);
        for k in 0..3 {
            line(p, at(k, a), at(k + 1, a), 0.91)
        }
    }
    for s in [-1., 1.] {
        let horn = |u: f64| {
            m.at([
                s * (0.70 + 1.46 * u - 0.41 * u * u),
                -0.12 - 0.52 * u + 0.33 * (PI * u).sin(),
                0.89 - 0.49 * (PI * u).sin() + 0.99 * u * u,
            ])
        };
        for j in 0..7 {
            let u = j as f64 / 7.;
            let v = (j + 1) as f64 / 7.;
            draw_tapered_limb(
                p,
                horn(u),
                horn(v),
                0.042 * (1. - u),
                0.042 * (1. - v),
                2,
                1.18,
            )
        }
        m.chain(
            p,
            &[
                [s * 0.76, 0., 0.70],
                [s * 1.35, -0.13, 0.59],
                [s * 1.04, -0.24, 0.42],
                [s * 0.76, 0., 0.70],
            ],
            1.,
        );
        m.chain(
            p,
            &[
                [s * 0.16, 0.73, 0.65],
                [s * 0.64, 0.59, 0.84],
                [s * 0.82, 0.26, 0.74],
            ],
            1.24,
        );
        bead(p, m.at([s * 0.48, 0.66, 0.64]), 0.012, 1.4);
        spline(
            p,
            m.at([s * 0.56, 0.49, 0.52]),
            m.at([s * 0.72, 1.36, 0.36]),
            m.at([s * 0.42, 1.24, 0.20]),
            7,
            1.12,
        );
        bead(p, m.at([s * 0.32, 1.16, 0.38]), 0.017, 1.1);
        m.chain(
            p,
            &[
                [s * 0.53, 0.45, 0.24],
                [s * 0.44, 1.15, 0.12 - drop],
                [0., 1.24, 0.10 - drop],
            ],
            1.1,
        );
        m.chain(
            p,
            &[
                [s * 0.41, 1.02, 0.23],
                [s * 0.34, 1.10, 0.06],
                [s * 0.28, 1.06, 0.24],
            ],
            1.,
        );
    }
    spline(
        p,
        m.at([-0.51, 1.10, 0.24]),
        m.at([0., 1.40, 0.18]),
        m.at([0.51, 1.10, 0.24]),
        8,
        1.15,
    );
    bead(p, m.at([0., 0.63, 0.94]), 0.015, 1.6);
}
fn mandala_wall(p: &mut P<'_>, r: Rhythm) {
    let close = r.gate(0.74, 0.91) - r.gate(0.955, 1.);
    let radius = 0.84 - 0.12 * close;
    // Each gateway has two leaves pivoting on columns, with a stepped lintel.
    for i in 0..4 {
        let yaw = angle(i, 4) + 0.25 * PI * close;
        let gate = frame(rot_z([0., radius, GROUND], yaw), rot_z(Y, yaw), Z);
        let m = Model(gate, 1.);
        for s in [-1., 1.] {
            for z in [0.02, 0.14] {
                m.chain(
                    p,
                    &[
                        [s * 0.19, 0., z],
                        [s * radius, 0., z],
                        [s * radius, 0., 0.02],
                    ],
                    0.85,
                )
            }
            m.chain(
                p,
                &[
                    [s * 0.21, 0., 0.02],
                    [s * 0.21, 0., 0.25],
                    [s * 0.26, 0., 0.25],
                    [s * 0.26, 0., 0.30],
                    [0., 0., 0.30],
                ],
                1.,
            );
            let hinge = 0.15 + 1.26 * (1. - close);
            let edge = [s * (0.19 - 0.19 * hinge.cos()), -0.19 * hinge.sin(), 0.20];
            m.chain(
                p,
                &[
                    [s * 0.19, 0., 0.20],
                    edge,
                    [edge[0], edge[1], 0.025],
                    [s * 0.19, 0., 0.025],
                ],
                0.96,
            );
            draw_vajra(
                p,
                Frame {
                    origin: m.at([s * 0.21, 0., 0.35]),
                    ..gate
                },
                0.055,
                0.88,
            )
        }
    }
}
fn draw_yamantaka(p: &mut P<'_>, d: &Yamantaka, r: Rhythm, layer: Layer) {
    let b = d.body;
    if layer == Layer::A {
        render_body(p, b, 1.08, true);
        for l in d.legs {
            render_leg(p, l, b.frame.basis.forward, 0.068, 0.98)
        }
        for &a in &d.arms {
            render_arm(p, a, 0.042, Mudra::Grip, 0.96)
        }
        buffalo(p, d);
        for (z, radius, n, size) in [(0.23, 0.122, 3, 0.072), (0.35, 0.070, 2, 0.064)] {
            for j in 0..n {
                let a = angle(j, n) + PI * 0.5;
                draw_head(
                    p,
                    b.at(v_add(polar(radius, a, z), [0., -0.04, b.height])),
                    b.dir(polar(1., a, 0.11)),
                    b.frame.basis.up,
                    size,
                    true,
                    Crown::None,
                    0.91,
                )
            }
        }
        let top = b.at([0., -0.04, b.height + 0.455]);
        let glow = r.window(0.73, 1.);
        draw_head(
            p,
            top,
            b.frame.basis.forward,
            b.frame.basis.up,
            0.079,
            false,
            Crown::Ushnisha,
            1.05 + 0.95 * glow,
        );
        for j in 0..12 {
            let a = angle(j, 12);
            let f = frame(top, b.frame.basis.forward, b.frame.basis.up);
            line(
                p,
                local_point(f, [0.109 * a.cos(), -0.018, 0.084 + 0.117 * a.sin()]),
                local_point(f, [0.16 * a.cos(), -0.022, 0.084 + 0.17 * a.sin()]),
                glow,
            )
        }
    } else {
        for (i, a) in d.arms.iter().enumerate() {
            let w = 0.9 + 0.42 * (0.5 + 0.5 * (r.angle - 0.4 * i as f64).cos());
            match (i / 2 + i % 2) % 3 {
                0 => draw_vajra(p, a.grip, 0.103, w),
                1 => draw_flaming_sword(p, a.grip, 0.154, r.ornament_angle(), w),
                _ => draw_kartika(p, a.grip, 0.152, w),
            }
        }
        let flame = 1. + 0.5 * d.roar;
        draw_flame_aureole(
            p,
            [0., -0.29, 0.018],
            0.83,
            0.82 + 0.12 * d.roar,
            r.ornament_angle(),
            flame,
            0.86 * flame,
        );
        for i in 0..r.ornaments {
            let a = angle(i, r.ornaments);
            let tip = polar(
                0.85,
                a + 0.025 * (r.angle + a).cos(),
                GROUND + (0.26 + 0.08 * (r.angle + a * 3.).sin()) * flame,
            );
            spline(
                p,
                polar(0.82, a - 0.07, GROUND),
                polar(0.94, a + 0.09 * r.phi, GROUND + 0.19 * flame),
                tip,
                2 + r.detail,
                0.77 * flame,
            );
            spline(
                p,
                tip,
                polar(0.77, a + 0.075, GROUND + 0.11),
                polar(0.82, a + 0.07, GROUND),
                4,
                0.70,
            )
        }
        for (index, birth) in [(0, 0.11), (1, 0.226)] {
            let foot = d.legs[index].end;
            shock(p, [foot[0], foot[1], GROUND], r.phase, birth, 0.18, 0.70)
        }
        mandala_wall(p, r)
    }
}

enum World {
    Drolo(Drolo),
    Mahakala(Mahakala),
    Yogini(Yogini),
    Citipati(Citipati),
    Garuda(Garuda),
    Yamantaka(Yamantaka),
    Empty,
}
pub(crate) struct Pose {
    rhythm: Rhythm,
    world: World,
}
pub(crate) fn sample(geo_id: u32, t: f64, math: MathParams) -> Pose {
    let math = crate::dimensies::geometry::model_math(math);
    let period = PERIOD.get(geo_id as usize).copied().unwrap_or(10.);
    let phase = tibet_clock(t, period, math);
    let rhythm = Rhythm {
        phase,
        angle: TAU * phase,
        ornaments: if math.sym_override >= 3 {
            math.sym_override as usize
        } else {
            12
        },
        detail: math.recursion as usize,
        phi: math.phi,
        resonance: (math.harmonic_p as f64 * TAU * phase).sin()
            * (math.harmonic_q as f64 * TAU * phase).cos(),
    };
    let world = match geo_id {
        0 => World::Drolo(drolo(rhythm)),
        1 => World::Mahakala(mahakala(rhythm)),
        2 => World::Yogini(yogini(rhythm)),
        3 => World::Citipati(citipati(rhythm)),
        4 => World::Garuda(garuda(rhythm)),
        5 => World::Yamantaka(yamantaka(rhythm)),
        _ => World::Empty,
    };
    Pose { world, rhythm }
}
pub(crate) fn draw(p: &mut P<'_>, pose: &Pose, layer: Layer) {
    let r = pose.rhythm;
    match &pose.world {
        World::Drolo(d) => draw_drolo(p, d, r, layer),
        World::Mahakala(d) => draw_mahakala(p, d, r, layer),
        World::Yogini(d) => draw_yogini(p, d, r, layer),
        World::Citipati(d) => draw_citipati(p, d, r, layer),
        World::Garuda(d) => draw_garuda(p, d, r, layer),
        World::Yamantaka(d) => draw_yamantaka(p, d, r, layer),
        World::Empty => (),
    }
}
