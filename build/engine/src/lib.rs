// Rusted Warfare - web port core simulation, compiled to WebAssembly.
// Renders in JS; this module owns units, economy, combat and the AI.
#![allow(static_mut_refs)]

use std::f32::consts::PI;

const MAX_UNITS: usize = 512;
const WORLD: f32 = 2600.0;
pub const HQ_ID: u32 = 0xFFFF_FFFF;

// unit kinds
pub const K_TANK: u8 = 0;
pub const K_LASER: u8 = 1;
pub const K_MAMMOTH: u8 = 2;
pub const K_HELI: u8 = 3;
pub const K_HARVESTER: u8 = 4;

#[derive(Clone, Copy)]
pub struct Stats {
    pub cost: f32,
    pub hp: f32,
    pub speed: f32,
    pub range: f32,
    pub dmg: f32,
    pub reload: f32,
    pub radius: f32,
    pub air: bool,
    pub attack: bool,
    pub build_time: f32,
}

pub fn stats(kind: u8) -> Stats {
    match kind {
        K_TANK => Stats { cost: 350.0, hp: 260.0, speed: 96.0, range: 180.0, dmg: 15.0, reload: 0.72, radius: 14.0, air: false, attack: true, build_time: 2.9 },
        K_LASER => Stats { cost: 800.0, hp: 430.0, speed: 78.0, range: 250.0, dmg: 58.0, reload: 2.3, radius: 16.0, air: false, attack: true, build_time: 6.6 },
        K_MAMMOTH => Stats { cost: 1800.0, hp: 2400.0, speed: 56.0, range: 235.0, dmg: 46.0, reload: 1.9, radius: 24.0, air: false, attack: true, build_time: 15.0 },
        K_HELI => Stats { cost: 600.0, hp: 165.0, speed: 168.0, range: 155.0, dmg: 8.0, reload: 0.34, radius: 15.0, air: true, attack: true, build_time: 5.0 },
        _ => Stats { cost: 300.0, hp: 300.0, speed: 86.0, range: 0.0, dmg: 0.0, reload: 1.0, radius: 16.0, air: false, attack: false, build_time: 2.5 },
    }
}

#[derive(Clone, Copy)]
struct Unit {
    id: u32,
    kind: u8,
    team: u8,
    x: f32,
    y: f32,
    hp: f32,
    max_hp: f32,
    angle: f32,
    turret: f32,
    tx: f32,
    ty: f32,
    target_id: u32,
    cd: f32,
    flash: f32,
    selected: bool,
    alive: bool,
    moving: bool,
    cmd_move: bool,
    attack_move: bool,
    anim: f32,
    harvester_state: u8,
}

struct Game {
    units: Vec<Unit>,
    next_id: u32,
    credits: [f32; 2],
    hq_hp: [f32; 2],
    hq_pos: [(f32, f32); 2],
    status: i32,
    time: f32,
    difficulty: u32,
    queue: Vec<u8>,
    queue_progress: f32,
    ai_build_timer: f32,
    ai_wave_timer: f32,
    rng: u32,
    effects: Vec<[f32; 8]>,
    selected_count: u32,
}

static mut GAME: Game = Game {
    units: Vec::new(),
    next_id: 1,
    credits: [0.0; 2],
    hq_hp: [3500.0; 2],
    hq_pos: [(230.0, 1270.0), (2370.0, 1270.0)],
    status: 0,
    time: 0.0,
    difficulty: 1,
    queue: Vec::new(),
    queue_progress: 0.0,
    ai_build_timer: 0.0,
    ai_wave_timer: 0.0,
    rng: 12345,
    effects: Vec::new(),
    selected_count: 0,
};

static mut SNAP: [f32; MAX_UNITS * 16] = [0.0; MAX_UNITS * 16];
static mut STATE: [f32; 24] = [0.0; 24];
static mut ORE: [f32; 36] = [0.0; 36];

fn rand_f(g: &mut Game) -> f32 {
    g.rng ^= g.rng << 13;
    g.rng ^= g.rng >> 17;
    g.rng ^= g.rng << 5;
    (g.rng % 1_000_000) as f32 / 1_000_000.0
}

impl Game {
    fn effect(&mut self, kind: f32, x: f32, y: f32, x2: f32, y2: f32, team: f32) {
        if self.effects.len() < 300 {
            self.effects.push([kind, x, y, x2, y2, team, 0.0, 0.0]);
        }
    }

    fn spawn(&mut self, kind: u8, team: u8, x: f32, y: f32) -> u32 {
        let s = stats(kind);
        let id = self.next_id;
        self.next_id += 1;
        let u = Unit {
            id,
            kind,
            team,
            x: x.clamp(20.0, WORLD - 20.0),
            y: y.clamp(20.0, WORLD - 20.0),
            hp: s.hp,
            max_hp: s.hp,
            angle: if team == 0 { 0.0 } else { PI },
            turret: if team == 0 { 0.0 } else { PI },
            tx: x,
            ty: y,
            target_id: 0,
            cd: 0.0,
            flash: 0.0,
            selected: false,
            alive: true,
            moving: false,
            cmd_move: false,
            attack_move: false,
            anim: 0.0,
            harvester_state: 0,
        };
        self.units.push(u);
        self.effect(8.0, x, y, 0.0, 0.0, team as f32);
        id
    }

    fn spawn_at_hq(&mut self, kind: u8, team: u8) {
        let (hx, hy) = self.hq_pos[team as usize];
        let dir = if team == 0 { 1.0 } else { -1.0 };
        let jitter = (rand_f(self) - 0.5) * 90.0;
        let x = hx + dir * (95.0 + rand_f(self) * 40.0);
        let y = hy + jitter;
        self.spawn(kind, team, x, y);
    }

    fn nearest_ore(&self, x: f32, y: f32) -> (f32, f32) {
        let mut best = (0.0f32, 0.0f32);
        let mut bd = f32::MAX;
        const ORE_POS: [(f32, f32); 12] = [
            (410.0, 130.0), (2190.0, 130.0), (1290.0, 490.0),
            (1050.0, 750.0), (1550.0, 750.0), (330.0, 1110.0), (2270.0, 1110.0),
            (1210.0, 1290.0), (1390.0, 1290.0), (330.0, 1490.0), (2270.0, 1490.0),
            (1310.0, 2110.0),
        ];
        for (ox, oy) in ORE_POS.iter() {
            let d = (ox - x) * (ox - x) + (oy - y) * (oy - y);
            if d < bd {
                bd = d;
                best = (*ox, *oy);
            }
        }
        best
    }

    fn enemy_hq_in_range(&self, team: u8, x: f32, y: f32, range: f32) -> bool {
        let et = (1 - team) as usize;
        if self.hq_hp[et] <= 0.0 {
            return false;
        }
        let (hx, hy) = self.hq_pos[et];
        (hx - x).powi(2) + (hy - y).powi(2) <= (range + 68.0).powi(2)
    }

    fn acquire(&mut self, idx: usize) {
        let u = self.units[idx];
        let s = stats(u.kind);
        if !s.attack {
            return;
        }
        // validate current target
        if u.target_id == HQ_ID {
            let et = (1 - u.team) as usize;
            if self.hq_hp[et] > 0.0 {
                let (hx, hy) = self.hq_pos[et];
                let d = (hx - u.x).powi(2) + (hy - u.y).powi(2);
                if d <= (s.range + 70.0).powi(2) {
                    return;
                }
            }
            self.units[idx].target_id = 0;
        } else if u.target_id != 0 {
            if let Some(t) = self.units.iter().find(|t| t.id + 1 == u.target_id) {
                if t.alive && t.team != u.team {
                    let d = (t.x - u.x).powi(2) + (t.y - u.y).powi(2);
                    if d <= (s.range * 1.9).powi(2) {
                        return;
                    }
                }
            }
            self.units[idx].target_id = 0;
        }

        let aggro = if u.cmd_move || u.attack_move { 520.0 } else { 420.0 };
        let mut best: u32 = 0;
        let mut bd = aggro * aggro;
        for t in self.units.iter() {
            if !t.alive || t.team == u.team {
                continue;
            }
            let d = (t.x - u.x).powi(2) + (t.y - u.y).powi(2);
            // harvesters are lower priority targets
            let w = if t.kind == K_HARVESTER { d * 2.2 } else { d };
            if d < bd && w < bd {
                bd = d;
                best = t.id + 1;
            }
        }
        if best == 0 {
            let et = (1 - u.team) as usize;
            if self.hq_hp[et] > 0.0 {
                let (hx, hy) = self.hq_pos[et];
                let d = (hx - u.x).powi(2) + (hy - u.y).powi(2);
                if d <= (aggro + 80.0).powi(2) {
                    best = HQ_ID;
                }
            }
        }
        self.units[idx].target_id = best;
    }

    fn target_pos(&self, u: &Unit) -> Option<(f32, f32)> {
        if u.target_id == HQ_ID {
            let et = (1 - u.team) as usize;
            if self.hq_hp[et] > 0.0 {
                return Some(self.hq_pos[et]);
            }
            None
        } else if u.target_id != 0 {
            self.units.iter().find(|t| t.id + 1 == u.target_id && t.alive).map(|t| (t.x, t.y))
        } else {
            None
        }
    }

    fn update_unit(&mut self, idx: usize, dt: f32) {
        let mut u = self.units[idx];
        let s = stats(u.kind);
        if u.hp <= 0.0 {
            return;
        }
        u.flash = (u.flash - dt).max(0.0);
        u.cd = (u.cd - dt).max(0.0);

        if u.kind == K_HARVESTER {
            let (ox, oy) = self.nearest_ore(u.x, u.y);
            let d2 = (ox - u.x).powi(2) + (oy - u.y).powi(2);
            if d2 > 70.0 * 70.0 {
                u.tx = ox;
                u.ty = oy;
                u.cmd_move = true;
                u.harvester_state = 1;
            } else {
                u.cmd_move = false;
                u.moving = false;
                u.harvester_state = 2;
            }
        } else {
            self.acquire(idx);
            let tp = self.target_pos(&u);
            if let Some((tx, ty)) = tp {
                let d2 = (tx - u.x).powi(2) + (ty - u.y).powi(2);
                let in_range = if u.target_id == HQ_ID {
                    d2 <= (s.range + 62.0).powi(2)
                } else {
                    d2 <= s.range * s.range
                };
                if in_range {
                    u.cmd_move = false;
                    u.moving = false;
                    u.turret = (ty - u.y).atan2(tx - u.x) + PI / 2.0;
                    u.angle = u.turret;
                    if u.cd <= 0.0 {
                        u.cd = s.reload;
                        let mut dmg = s.dmg;
                        if u.kind == K_MAMMOTH {
                            dmg *= 2.0;
                        }
                        if u.target_id == HQ_ID {
                            let et = (1 - u.team) as usize;
                            self.hq_hp[et] = (self.hq_hp[et] - dmg).max(0.0);
                            if self.hq_hp[et] <= 0.0 {
                                self.effect(9.0, tx, ty, 0.0, 0.0, et as f32);
                                self.status = if et == 1 { 1 } else { 2 };
                            }
                        } else if let Some(ti) = self.units.iter().position(|t| t.id + 1 == u.target_id) {
                            let tkind = self.units[ti].kind;
                            self.units[ti].hp -= dmg;
                            self.units[ti].flash = 0.16;
                            if self.units[ti].hp <= 0.0 {
                                let (dx, dy, dteam) = (self.units[ti].x, self.units[ti].y, self.units[ti].team);
                                self.units[ti].alive = false;
                                self.effect(7.0, dx, dy, tkind as f32, 0.0, dteam as f32);
                                self.effect(3.0, dx, dy, 0.0, 0.0, tkind as f32);
                            }
                        }
                        let beam = match u.kind {
                            K_LASER => 1.0,
                            K_MAMMOTH => 2.0,
                            K_HELI => 4.0,
                            _ => 3.0,
                        };
                        self.effect(beam, u.x, u.y, tx, ty, u.team as f32);
                    }
                } else if u.attack_move || u.target_id != 0 {
                    u.tx = tx;
                    u.ty = ty;
                    u.cmd_move = true;
                }
            }

            if u.cmd_move {
                let dx = u.tx - u.x;
                let dy = u.ty - u.y;
                let d = (dx * dx + dy * dy).sqrt();
                let stop = if u.target_id != 0 { s.range * 0.85 } else { 18.0 };
                if d <= stop {
                    u.cmd_move = false;
                    u.moving = false;
                } else {
                    let step = s.speed * dt;
                    let nx = dx / d;
                    let ny = dy / d;
                    u.x += nx * step.min(d - stop);
                    u.y += ny * step.min(d - stop);
                    u.angle = ny.atan2(nx) + PI / 2.0;
                    u.moving = true;
                    u.anim += dt;
                }
            } else {
                u.moving = false;
            }
        }

        u.x = u.x.clamp(24.0, WORLD - 24.0);
        u.y = u.y.clamp(24.0, WORLD - 24.0);
        self.units[idx] = u;
    }

    fn separate(&mut self) {
        let n = self.units.len();
        for i in 0..n {
            if !self.units[i].alive {
                continue;
            }
            let si = stats(self.units[i].kind);
            if si.air {
                continue;
            }
            for j in (i + 1)..n {
                if !self.units[j].alive {
                    continue;
                }
                let sj = stats(self.units[j].kind);
                if sj.air {
                    continue;
                }
                let dx = self.units[j].x - self.units[i].x;
                let dy = self.units[j].y - self.units[i].y;
                let min = (si.radius + sj.radius) * 0.92;
                let d2 = dx * dx + dy * dy;
                if d2 > 0.01 && d2 < min * min {
                    let d = d2.sqrt();
                    let push = (min - d) * 0.5;
                    let nx = dx / d;
                    let ny = dy / d;
                    self.units[i].x -= nx * push;
                    self.units[i].y -= ny * push;
                    self.units[j].x += nx * push;
                    self.units[j].y += ny * push;
                }
            }
            // keep units out of the HQs
            for t in 0..2 {
                let (hx, hy) = self.hq_pos[t];
                let dx = self.units[i].x - hx;
                let dy = self.units[i].y - hy;
                let min = 62.0 + si.radius;
                let d2 = dx * dx + dy * dy;
                if d2 > 0.01 && d2 < min * min {
                    let d = d2.sqrt();
                    self.units[i].x = hx + dx / d * min;
                    self.units[i].y = hy + dy / d * min;
                }
            }
            self.units[i].x = self.units[i].x.clamp(24.0, WORLD - 24.0);
            self.units[i].y = self.units[i].y.clamp(24.0, WORLD - 24.0);
        }
    }

    fn ai(&mut self, dt: f32) {
        let diff = self.difficulty as f32;
        self.ai_build_timer -= dt;
        self.ai_wave_timer -= dt;
        let alive_ai: Vec<usize> = (0..self.units.len())
            .filter(|&i| self.units[i].alive && self.units[i].team == 1)
            .collect();
        let harvesters = alive_ai.iter().filter(|&&i| self.units[i].kind == K_HARVESTER).count();
        let fighters = alive_ai.len() - harvesters;
        let cap = (7.0 + diff * 4.0) as usize;

        if self.ai_build_timer <= 0.0 {
            self.ai_build_timer = (3.4 - diff * 0.5).max(1.0) + rand_f(self) * 1.2;
            if harvesters < 2 {
                if self.credits[1] >= 300.0 {
                    self.credits[1] -= 300.0;
                    self.spawn_at_hq(K_HARVESTER, 1);
                }
            } else if fighters < cap {
                let r = rand_f(self);
                let kind = if r < 0.46 {
                    K_TANK
                } else if r < 0.68 {
                    K_HELI
                } else if r < 0.9 {
                    K_LASER
                } else {
                    K_MAMMOTH
                };
                let cost = stats(kind).cost;
                if self.credits[1] >= cost {
                    self.credits[1] -= cost;
                    self.spawn_at_hq(kind, 1);
                }
            }
        }

        if self.ai_wave_timer <= 0.0 && fighters >= 3 {
            self.ai_wave_timer = 60.0 - diff * 9.0 + rand_f(self) * 12.0;
            let (px, py) = self.hq_pos[0];
            for &i in alive_ai.iter() {
                if self.units[i].kind == K_HARVESTER {
                    continue;
                }
                self.units[i].attack_move = true;
                self.units[i].cmd_move = true;
                self.units[i].target_id = 0;
                self.units[i].tx = px + (rand_f(self) - 0.5) * 240.0;
                self.units[i].ty = py + (rand_f(self) - 0.5) * 240.0;
            }
        }
    }

    fn publish(&mut self) {
        let mut n = 0usize;
        let mut sel = 0u32;
        let mut pcount = 0u32;
        let mut acount = 0u32;
        for u in self.units.iter() {
            if !u.alive {
                continue;
            }
            if u.team == 0 {
                pcount += 1;
            } else {
                acount += 1;
            }
            if u.selected {
                sel += 1;
            }
            if n >= MAX_UNITS {
                continue;
            }
            let base = n * 16;
            let s = stats(u.kind);
            unsafe {
                SNAP[base] = u.id as f32;
                SNAP[base + 1] = u.team as f32;
                SNAP[base + 2] = u.kind as f32;
                SNAP[base + 3] = u.x;
                SNAP[base + 4] = u.y;
                SNAP[base + 5] = u.hp;
                SNAP[base + 6] = u.max_hp;
                SNAP[base + 7] = u.angle;
                SNAP[base + 8] = u.turret;
                SNAP[base + 9] = if u.selected { 1.0 } else { 0.0 };
                SNAP[base + 10] = if u.moving { 1.0 } else { 0.0 };
                SNAP[base + 11] = u.flash;
                SNAP[base + 12] = s.radius;
                SNAP[base + 13] = if s.air { 1.0 } else { 0.0 };
                SNAP[base + 14] = u.anim;
                SNAP[base + 15] = if s.attack { (u.cd / s.reload).clamp(0.0, 1.0) } else { 0.0 };
            }
            n += 1;
        }
        self.selected_count = sel;
        let income0 = 14.0 + self.count_near_ore(0) as f32 * 6.0;
        let income1 = (11.0 + self.difficulty as f32 * 3.0) + self.count_near_ore(1) as f32 * 6.0;
        let prog = if self.queue.is_empty() {
            0.0
        } else {
            (self.queue_progress / stats(self.queue[0]).build_time).clamp(0.0, 1.0)
        };
        unsafe {
            STATE[0] = self.credits[0];
            STATE[1] = self.credits[1];
            STATE[2] = income0;
            STATE[3] = self.hq_hp[0];
            STATE[4] = self.hq_hp[1];
            STATE[5] = self.hq_pos[0].0;
            STATE[6] = self.hq_pos[0].1;
            STATE[7] = self.hq_pos[1].0;
            STATE[8] = self.hq_pos[1].1;
            STATE[9] = self.status as f32;
            STATE[10] = self.time;
            STATE[11] = pcount as f32;
            STATE[12] = acount as f32;
            STATE[13] = self.queue.len() as f32;
            STATE[14] = prog;
            STATE[15] = self.difficulty as f32;
            STATE[16] = 3500.0;
            STATE[17] = 3500.0;
            STATE[18] = income0;
            STATE[19] = sel as f32;
            STATE[20] = self.queue.first().copied().unwrap_or(255) as f32;
            STATE[21] = self.count_near_ore(0) as f32;
            STATE[22] = self.count_near_ore(1) as f32;
            STATE[23] = n as f32;
            let ore_pos: [(f32, f32); 12] = [
                (410.0, 130.0), (2190.0, 130.0), (1290.0, 490.0),
                (1050.0, 750.0), (1550.0, 750.0), (330.0, 1110.0), (2270.0, 1110.0),
                (1210.0, 1290.0), (1390.0, 1290.0), (330.0, 1490.0), (2270.0, 1490.0),
                (1310.0, 2110.0),
            ];
            for (i, p) in ore_pos.iter().enumerate() {
                ORE[i * 3] = p.0;
                ORE[i * 3 + 1] = p.1;
                ORE[i * 3 + 2] = 90.0;
            }
        }
    }

    fn count_near_ore(&self, team: u8) -> u32 {
        const ORE_POS: [(f32, f32); 12] = [
            (410.0, 130.0), (2190.0, 130.0), (1290.0, 490.0),
            (1050.0, 750.0), (1550.0, 750.0), (330.0, 1110.0), (2270.0, 1110.0),
            (1210.0, 1290.0), (1390.0, 1290.0), (330.0, 1490.0), (2270.0, 1490.0),
            (1310.0, 2110.0),
        ];
        let mut c = 0;
        for u in self.units.iter() {
            if u.alive && u.team == team && u.kind == K_HARVESTER {
                for (ox, oy) in ORE_POS.iter() {
                    if (ox - u.x).powi(2) + (oy - u.y).powi(2) < 85.0 * 85.0 {
                        c += 1;
                        break;
                    }
                }
            }
        }
        c
    }
}

#[no_mangle]
pub extern "C" fn init(seed: u32, difficulty: u32) {
    unsafe {
        let g = &mut GAME;
        g.units.clear();
        g.effects.clear();
        g.queue.clear();
        g.queue_progress = 0.0;
        g.next_id = 1;
        g.rng = seed | 1;
        g.difficulty = difficulty.min(2);
        g.time = 0.0;
        g.status = 0;
        g.credits = [2000.0, 2000.0];
        g.hq_hp = [3500.0, 3500.0];
        g.hq_pos = [(230.0, 1270.0), (2370.0, 1270.0)];
        g.ai_build_timer = 4.0;
        g.ai_wave_timer = 40.0 - g.difficulty as f32 * 8.0;
        g.spawn(K_TANK, 0, 330.0, 1180.0);
        g.spawn(K_TANK, 0, 330.0, 1360.0);
        g.spawn(K_HARVESTER, 0, 380.0, 1290.0);
        g.spawn(K_TANK, 1, 2270.0, 1180.0);
        g.spawn(K_TANK, 1, 2270.0, 1360.0);
        g.spawn(K_HARVESTER, 1, 2220.0, 1290.0);
        g.publish();
    }
}

#[no_mangle]
pub extern "C" fn update(dt: f32) {
    unsafe {
        let g = &mut GAME;
        if g.status != 0 {
            g.publish();
            return;
        }
        let dt = dt.clamp(0.0, 0.05);
        g.time += dt;
        let inc0 = 14.0 + g.count_near_ore(0) as f32 * 6.0;
        let inc1 = 11.0 + g.difficulty as f32 * 3.0 + g.count_near_ore(1) as f32 * 6.0;
        g.credits[0] = (g.credits[0] + inc0 * dt).min(99999.0);
        g.credits[1] = (g.credits[1] + inc1 * dt).min(99999.0);

        if !g.queue.is_empty() {
            g.queue_progress += dt;
            let kind = g.queue[0];
            let s = stats(kind);
            if g.queue_progress >= s.build_time {
                g.queue_progress = 0.0;
                g.queue.remove(0);
                g.spawn_at_hq(kind, 0);
            }
        }

        g.ai(dt);
        let n = g.units.len();
        for i in 0..n {
            if g.units[i].alive {
                g.update_unit(i, dt);
            }
        }
        g.separate();
        g.units.retain(|u| u.alive && u.hp > 0.0);
        g.publish();
    }
}

#[no_mangle]
pub extern "C" fn select_at(x: f32, y: f32, add: u32) -> u32 {
    unsafe {
        let g = &mut GAME;
        let mut best = 0u32;
        let mut bd = f32::MAX;
        for u in g.units.iter() {
            if u.team != 0 || !u.alive {
                continue;
            }
            let s = stats(u.kind);
            let r = s.radius + 16.0;
            let d = (u.x - x).powi(2) + (u.y - y).powi(2);
            if d <= r * r && d < bd {
                bd = d;
                best = u.id;
            }
        }
        if add == 0 {
            for u in g.units.iter_mut() {
                u.selected = false;
            }
        }
        if best != 0 {
            for u in g.units.iter_mut() {
                if u.id == best {
                    u.selected = true;
                }
            }
        }
        g.publish();
        best
    }
}

#[no_mangle]
pub extern "C" fn select_box(x0: f32, y0: f32, x1: f32, y1: f32, add: u32) -> u32 {
    unsafe {
        let g = &mut GAME;
        if add == 0 {
            for u in g.units.iter_mut() {
                u.selected = false;
            }
        }
        let (ax, bx) = (x0.min(x1), x0.max(x1));
        let (ay, by) = (y0.min(y1), y0.max(y1));
        let mut c = 0;
        for u in g.units.iter_mut() {
            if u.team == 0 && u.alive && u.x >= ax && u.x <= bx && u.y >= ay && u.y <= by {
                u.selected = true;
                c += 1;
            }
        }
        g.publish();
        c
    }
}

#[no_mangle]
pub extern "C" fn clear_selection() {
    unsafe {
        for u in GAME.units.iter_mut() {
            u.selected = false;
        }
        GAME.publish();
    }
}

#[no_mangle]
pub extern "C" fn command(x: f32, y: f32, attack: u32) -> u32 {
    unsafe {
        let g = &mut GAME;
        let mut c = 0;
        for u in g.units.iter_mut() {
            if u.team == 0 && u.alive && u.selected {
                u.tx = x;
                u.ty = y;
                u.cmd_move = true;
                u.attack_move = attack != 0;
                u.target_id = 0;
                c += 1;
            }
        }
        g.publish();
        c
    }
}

#[no_mangle]
pub extern "C" fn command_stop() {
    unsafe {
        let g = &mut GAME;
        for u in g.units.iter_mut() {
            if u.team == 0 && u.alive && u.selected {
                u.cmd_move = false;
                u.attack_move = false;
                u.target_id = 0;
                u.moving = false;
            }
        }
        g.publish();
    }
}

#[no_mangle]
pub extern "C" fn build(kind: u32) -> u32 {
    unsafe {
        let g = &mut GAME;
        if g.status != 0 || g.queue.len() >= 5 {
            return 0;
        }
        let k = kind as u8;
        if k > K_HARVESTER {
            return 0;
        }
        let s = stats(k);
        if g.credits[0] < s.cost {
            return 0;
        }
        g.credits[0] -= s.cost;
        g.queue.push(k);
        g.publish();
        1
    }
}

#[no_mangle]
pub extern "C" fn cancel_build() {
    unsafe {
        let g = &mut GAME;
        if let Some(k) = g.queue.pop() {
            g.credits[0] += stats(k).cost;
        }
        g.publish();
    }
}

#[no_mangle]
pub extern "C" fn unit_ptr() -> *const f32 {
    unsafe { SNAP.as_ptr() }
}

#[no_mangle]
pub extern "C" fn state_ptr() -> *const f32 {
    unsafe { STATE.as_ptr() }
}

#[no_mangle]
pub extern "C" fn ore_ptr() -> *const f32 {
    unsafe { ORE.as_ptr() }
}

#[no_mangle]
pub extern "C" fn effect_ptr() -> *const f32 {
    unsafe { GAME.effects.as_ptr() as *const f32 }
}

#[no_mangle]
pub extern "C" fn effect_count() -> u32 {
    unsafe { GAME.effects.len() as u32 }
}

#[no_mangle]
pub extern "C" fn clear_effects() {
    unsafe {
        GAME.effects.clear();
    }
}
