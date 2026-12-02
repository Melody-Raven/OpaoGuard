#!/usr/bin/env python3
# Parse the unpacked Rusted Warfare unit INI files into a JS manifest and a
# generated Rust table used by the WASM simulation.
import json, os, re, sys

ROOT = '/workspace/public/games/assets/rw'
UNIT_ROOT = os.path.join(ROOT, 'units')
OUT_JSON = '/workspace/public/games/assets/game/units.json'
OUT_RS = '/workspace/build/engine/src/units_gen.rs'

# kind list: (file relative to units/, category) - order defines kind ids.
# The first five ids are kept identical to the old build so existing behaviour
# (and the old keys 1-5) keeps working.
ENTRIES = [
    ('tanks/tank.ini', 'vehicle'),
    ('laser_tank/laser_tank.ini', 'vehicle'),
    ('mammoth_tank/mammoth_tank.ini', 'vehicle'),
    ('helicopter/helicopter.ini', 'air'),
    ('__harvester__', 'vehicle'),
    ('tanks/artillery.ini', 'vehicle'),
    ('plasma_tank/plasma_tank.ini', 'vehicle'),
    ('missile_tank/missile_tank.ini', 'vehicle'),
    ('tanks/heavy_artillery.ini', 'vehicle'),
    ('scout/scout.ini', 'vehicle'),
    ('combat_engineer/combat_engineer.ini', 'vehicle'),
    ('experimental_tank/experimental_tank.ini', 'vehicle'),
    ('nautilus/robotCrab/robotCrab.ini', 'vehicle'),
    ('mechs_small/mech_gun.ini', 'mech'),
    ('mechs_small/mech_missile.ini', 'mech'),
    ('mechs_large/mech_artillery.ini', 'mech'),
    ('mechs_large/mech_bunker.ini', 'mech'),
    ('mechs_large/mech_minigun.ini', 'mech'),
    ('mechs_large/mech_laser.ini', 'mech'),
    ('mechs_large/mech_lightning.ini', 'mech'),
    ('mechs_large/mech_flame.ini', 'mech'),
    ('mechs_large/mech_heavyMissile.ini', 'mech'),
    ('mech_engineer/mech_engineer.ini', 'mech'),
    ('interceptor/interceptor.ini', 'air'),
    ('heavy_interceptor/heavyInterceptor.ini', 'air'),
    ('light_gunship/light_gunship.ini', 'air'),
    ('bomber/bomber.ini', 'air'),
    ('missile_airship/missile_airship.ini', 'air'),
    ('spy_drone/spy_drone.ini', 'air'),
    ('amphibious_jet/amphibious_jet.ini', 'air'),
    ('fire_bee/fire_bee.ini', 'air'),
    ('turrets/turret_t1.ini', 'defense'),
    ('turrets/turret_t2_gun.ini', 'defense'),
    ('turrets/turret_t3_gun.ini', 'defense'),
    ('turrets/turret_antiair.ini', 'defense'),
    ('turrets/turret_antiair_t2.ini', 'defense'),
    ('turrets/turret_antiair_t3.ini', 'defense'),
    ('turrets/turret_antiair_flakgun.ini', 'defense'),
    ('turrets/turret_t1_artillery.ini', 'defense'),
    ('turrets/turret_t2_artillery.ini', 'defense'),
    ('turrets/turret_t1_lightning.ini', 'defense'),
    ('turrets/turret_t2_lightning.ini', 'defense'),
    ('turrets/turret_t2_flame.ini', 'defense'),
    ('mech_factory/mechFactory.ini', 'building'),
    ('extractor/extractor.ini', 'building'),
    ('extractor/extractorT2.ini', 'building'),
    ('extractor/extractorT3.ini', 'building'),
    ('fabricator/fabricatorT1.ini', 'building'),
    ('fabricator/fabricatorT2.ini', 'building'),
    ('fabricator/fabricatorT3.ini', 'building'),
    ('outpost/outpost.ini', 'building'),
    ('laboratory/laboratory.ini', 'building'),
    ('nukes/nuke_launcher.ini', 'building'),
    ('nukes/antinuke_launcher.ini', 'building'),
    ('classic_bugs/bug_nest/bug_nest.ini', 'bug'),
    ('classic_bugs/bug_melee/bug_melee.ini', 'bug'),
    ('classic_bugs/bug_melee/bug_melee_large.ini', 'bug'),
    ('classic_bugs/bug_ranged/bug_ranged.ini', 'bug'),
    ('classic_bugs/bugs/bug_pickup.ini', 'bug'),
    ('classic_bugs/bugs/bug_wasp.ini', 'bug'),
    ('classic_bugs/bug_bee/bug_bee.ini', 'bug'),
    ('classic_bugs/bug_fly/bug_fly.ini', 'bug'),
    ('classic_bugs/bug_spore/bug_spore.ini', 'bug'),
    ('classic_bugs/bug_generator/bug_generator.ini', 'bug'),
    ('classic_bugs/bug_turret/bug_turret.ini', 'bug'),
    ('classic_bugs/bug_extractor/bug_extractor.ini', 'bug'),
]

# The web port never had these files; they are the old placeholder art.
LEGACY_HARVESTER = {
    'name': '采矿车', 'id': '__harvester__', 'locale': None, 'cost': 300, 'hp': 300, 'radius': 16,
    'isBuilding': False, 'air': False, 'naval': False, 'attack': False,
    'range': 0, 'dmg': 0, 'reload': 1, 'speed': 86, 'build_time': 2.5,
    'tech': 1, 'frames': 4, 'imageScale': 1.0, 'turretScale': 1.0,
    'body': 'units/extractor.png', 'back': None, 'turretImg': None,
    'dead': None, 'deadFrames': 1, 'harvester': True, 'generator': 0,
    'canAttackAir': False, 'builtFrom': [], 'canBuild': [], 'folder': '',
}

CAT_LABEL = {
    'vehicle': '陆军', 'mech': '机甲', 'air': '空军',
    'defense': '防御', 'building': '建筑', 'bug': '虫族',
}


def strip_comment(v):
    # '#' inside a value is a colour literal (e.g. #FFAA0000); only treat it as
    # a comment when preceded by whitespace.
    out = []
    for i, ch in enumerate(v):
        if ch == '#' and (i == 0 or v[i - 1] in ' \t'):
            break
        out.append(ch)
    return ''.join(out).strip()


def parse_file(path):
    sections = {}
    cur = ''
    sections[cur] = {}
    with open(path, encoding='utf-8', errors='ignore') as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith('#') or line.startswith('//'):
                continue
            if line.startswith('[') and line.endswith(']'):
                cur = line[1:-1].strip().lower()
                sections.setdefault(cur, {})
                continue
            if ':' in line:
                k, v = line.split(':', 1)
                k = k.strip()
                v = strip_comment(v)
                sections.setdefault(cur, {})[k] = v
    return sections


def deep_merge(dst, src):
    for sec, vals in src.items():
        d = dst.setdefault(sec, {})
        for k, v in vals.items():
            d[k] = v
    return dst


def load_ini(path, depth=0, seen=None):
    if seen is None:
        seen = set()
    real = os.path.realpath(path)
    if real in seen or depth > 6:
        return {}
    seen.add(real)
    secs = parse_file(path)
    base = secs.get('core', {}).get('copyFrom', '')
    merged = {}
    if base:
        b = base.strip()
        if not b.lower().endswith('.ini'):
            b += '.ini'
        cand = os.path.join(os.path.dirname(path), b)
        if os.path.isfile(cand):
            merged = load_ini(cand, depth + 1, seen)
    deep_merge(merged, secs)
    return merged


def get(secs, section, key, default=''):
    return secs.get(section, {}).get(key, default)


def as_bool(v):
    return str(v).strip().lower() in ('true', '1', 'yes')


def as_num(v, default=0.0):
    try:
        return float(str(v).strip())
    except Exception:
        return default


def parse_delay(v, default=1.0):
    s = str(v).strip().lower().replace(' ', '')
    if not s:
        return default
    if s.endswith('ms'):
        return max(0.05, as_num(s[:-2], default) / 1000.0)
    if s.endswith('s'):
        return max(0.05, as_num(s[:-1], default))
    # native tick delay (60 ticks per second)
    return max(0.05, as_num(s, default * 60.0) / 60.0)


def load_l10n():
    names = {}
    for fn in ('Strings_zh_cn.properties', 'Strings_zh.properties'):
        p = os.path.join(ROOT, 'l10n', fn)
        if not os.path.isfile(p):
            continue
        with open(p, encoding='utf-8', errors='ignore') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                k = k.strip()
                m = re.match(r'^units\.([^.]+)\.name$', k)
                if m and m.group(1) not in names:
                    names[m.group(1)] = v.strip()
    return names


MANUAL_NAMES = {
    'bugNest': '虫巢', 'bugMelee': '虫族近战兵', 'bugMeleeLarge': '巨型近战虫',
    'bugMeleeSmall': '小型近战虫', 'bugRanged': '虫族射手', 'bugPickup': '虫族运输虫',
    'bugWasp': '虫族黄蜂', 'bugBee': '虫族蜜蜂', 'bugFly': '虫族飞虫',
    'bugSpore': '虫族孢子', 'bugGenerator': '虫族孵化场', 'bugTurret': '虫族炮塔',
    'bugExtractor': '虫族采集器', 'bugRangedT2': '虫族射手 T2',
    'laboratory': '实验室', 'robotCrab': '侦察机器人',
    'c_amphibiousJet': '两栖喷气机', 'c_experimentalTank': '实验坦克',
    'turret': '炮塔',
}


def resolve_image(ini_dir, fname):
    if not fname or fname.upper() in ('NONE', 'AUTO'):
        return None
    if fname.upper().startswith('SHARED:'):
        p = os.path.join(UNIT_ROOT, 'shared', fname.split(':', 1)[1])
    else:
        p = os.path.join(ini_dir, fname)
    if os.path.isfile(p):
        return p
    return None


def image_path(ini_dir, fname, fallback_body=False):
    p = resolve_image(ini_dir, fname)
    if p and fallback_body and os.path.basename(p).lower() == 'blank.png':
        p = os.path.join(ini_dir, 'body.png')
    if p and os.path.isfile(p):
        rel = os.path.relpath(p, '/workspace/public/games/assets/game')
        return rel.replace(os.sep, '/')
    return None


def describe(rel, cat, l10n):
    if rel == '__harvester__':
        return dict(LEGACY_HARVESTER, cat=cat)
    path = os.path.join(UNIT_ROOT, rel)
    ini_dir = os.path.dirname(path)
    secs = load_ini(path)
    core = secs.get('core', {})
    gfx = secs.get('graphics', {})
    atk = secs.get('attack', {})
    mov = secs.get('movement', {})

    name = core.get('name', os.path.basename(rel)[:-4])
    locale = core.get('displayLocaleKey', '')
    label = l10n.get(locale) if locale else None
    if not label:
        label = l10n.get(name)
    if not label and name.startswith('c_'):
        label = l10n.get(name[2:])
    if not label:
        label = MANUAL_NAMES.get(name)
    if not label and core.get('displayText'):
        label = core['displayText']
    if not label:
        label = name

    price = as_num(core.get('price'), 0)
    hp = as_num(core.get('maxHp'), 100)
    radius = as_num(core.get('displayRadius'), as_num(core.get('radius'), 12))
    is_building = as_bool(core.get('isBuilding', 'false'))
    mtype = (mov.get('movementType', '') or '').strip().upper()
    air = mtype == 'AIR'
    naval = mtype in ('WATER', 'SEA', 'HOVER_WATER')
    if 'WATER' in mtype and mtype not in ('OVER_CLIFF_WATER', 'HOVER'):
        naval = True
    attack = as_bool(atk.get('canAttack', 'false')) and as_num(atk.get('maxAttackRange'), 0) > 0
    rng = as_num(atk.get('maxAttackRange'), 0)
    can_air = as_bool(atk.get('canAttackFlyingUnits', 'false'))
    reload = max(0.12, parse_delay(atk.get('shootDelay'), 1.0))

    # damage from the projectiles actually referenced by turret sections
    proj_ids = []
    for sec_name, vals in secs.items():
        if sec_name.startswith('turret_'):
            pid = vals.get('projectile')
            if pid:
                proj_ids += [x.strip() for x in pid.split(',') if x.strip()]
    if not proj_ids:
        proj_ids = [s for s in secs if s.startswith('projectile_')]
    dmg = 0.0
    seen_proj = set()
    for pid in proj_ids:
        key = (pid if pid.lower().startswith('projectile_') else 'projectile_' + pid).lower()
        if key in seen_proj:
            continue
        seen_proj.add(key)
        dmg += as_num(secs.get(key, {}).get('directDamage'), 0)
        dmg += as_num(secs.get(key, {}).get('areaDamage'), 0)

    if is_building or not attack:
        dmg = dmg if attack else 0.0

    speed = 0.0
    ms = as_num(mov.get('moveSpeed'), 0)
    if not is_building:
        speed = ms * (48.0 if air else 80.0)
        if mtype in ('HOVER', 'OVER_CLIFF', 'OVER_CLIFF_WATER'):
            speed = ms * 72.0

    build_time = min(60.0, max(0.8, price / 120.0 if price > 0 else 2.0))
    tech = as_num(core.get('techLevel'), 1)
    frames = max(1, int(as_num(gfx.get('total_frames'), 1)))
    image_scale = as_num(gfx.get('imageScale'), 1.0) or 1.0
    turret_scale = as_num(gfx.get('turretImageScale'), image_scale) or image_scale
    body = image_path(ini_dir, gfx.get('image'), fallback_body=True)
    back = image_path(ini_dir, gfx.get('image_back'))
    turret_img = image_path(ini_dir, gfx.get('image_turret'))
    dead = image_path(ini_dir, gfx.get('image_wreak'))
    dead_frames = max(1, int(as_num(gfx.get('total_frames_wreck'), 1)))

    harvester = ('extractor' in name.lower() and not is_building)
    gen = 0.0
    gr = core.get('generation_resources', '')
    m = re.search(r'credits\s*=\s*([0-9.]+)', gr)
    if m:
        gen = as_num(m.group(1), 0) * 0.75

    built_from = []
    for i in range(1, 7):
        v = core.get('builtFrom_%d_name' % i)
        if v and v.upper() not in ('NONE', 'IGNORE'):
            built_from += [x.strip() for x in v.split(',') if x.strip() and x.strip().upper() not in ('NONE', 'IGNORE')]
    can_build = []
    for i in range(1, 9):
        v = core.get('canBuild_%d_name' % i)
        if v:
            can_build += [x.strip() for x in v.split(',') if x.strip()]

    scale = image_scale * (1.22 if is_building else 1.9)
    if naval:
        scale *= 0.8

    return {
        'name': label,
        'id': name,
        'locale': locale or None,
        'cost': price,
        'hp': hp,
        'radius': radius,
        'isBuilding': is_building,
        'air': air,
        'naval': naval,
        'attack': attack,
        'range': rng,
        'dmg': dmg,
        'reload': reload,
        'speed': speed,
        'build_time': build_time,
        'tech': int(tech),
        'frames': frames,
        'imageScale': scale,
        'turretScale': turret_scale * (1.22 if is_building else 1.9),
        'body': body,
        'back': back,
        'turretImg': turret_img,
        'dead': dead,
        'deadFrames': dead_frames,
        'harvester': harvester,
        'generator': gen,
        'canAttackAir': can_air,
        'builtFrom': built_from,
        'canBuild': can_build,
        'cat': cat,
    }


def main():
    l10n = load_l10n()
    kinds = []
    missing = []
    for rel, cat in ENTRIES:
        k = describe(rel, cat, l10n)
        if not k['body']:
            missing.append((rel, k['id']))
        kinds.append(k)

    # dedupe by engine id while keeping order
    seen = set()
    uniq = []
    for k in kinds:
        key = k['id'] + '|' + str(k['body'])
        if key in seen:
            continue
        seen.add(key)
        uniq.append(k)
    kinds = uniq

    manifest = {
        'categories': [{'id': c, 'name': n} for c, n in CAT_LABEL.items()],
        'kinds': kinds,
    }
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))

    flags = []
    for k in kinds:
        fl = 0
        if k['air']:
            fl |= 1
        if k['attack']:
            fl |= 2
        if k['isBuilding']:
            fl |= 4
        if k['harvester']:
            fl |= 8
        if k['generator'] > 0:
            fl |= 16
        if k['canAttackAir']:
            fl |= 32
        if k['naval']:
            fl |= 64
        if k['canBuild']:
            fl |= 128
        flags.append(fl)

    with open(OUT_RS, 'w', encoding='utf-8') as f:
        f.write('// Generated by build/tools/gen_units.py - do not edit by hand.\n')
        f.write('#[derive(Clone, Copy)]\n')
        f.write('pub struct Def { pub cost: f32, pub hp: f32, pub speed: f32, pub range: f32, pub dmg: f32, pub reload: f32, pub radius: f32, pub build_time: f32, pub flags: u32, pub income: f32 }\n')
        f.write('pub const NUM_KINDS: usize = %d;\n' % len(kinds))
        f.write('pub const F_AIR: u32 = 1; pub const F_ATTACK: u32 = 2; pub const F_BUILDING: u32 = 4;\n')
        f.write('pub const F_HARVESTER: u32 = 8; pub const F_EXTRACTOR: u32 = 16; pub const F_ANTIAIR: u32 = 32;\n')
        f.write('pub const F_NAVAL: u32 = 64; pub const F_FACTORY: u32 = 128;\n')
        f.write('pub static DEFS: [Def; NUM_KINDS] = [\n')
        for k, fl in zip(kinds, flags):
            f.write('    Def { cost: %.1f, hp: %.1f, speed: %.1f, range: %.1f, dmg: %.1f, reload: %.2f, radius: %.1f, build_time: %.2f, flags: %d, income: %.2f },\n' % (
                k['cost'], k['hp'], k['speed'], k['range'], k['dmg'], k['reload'], k['radius'], k['build_time'], fl, k['generator']))

        f.write('];\n')

    print('kinds:', len(kinds))
    print('missing art:', missing)
    for i, k in enumerate(kinds):
        print(i, k['cat'], k['id'], k['name'], k['cost'], 'b' if k['isBuilding'] else '', k['body'])


if __name__ == '__main__':
    main()
