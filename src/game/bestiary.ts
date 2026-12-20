import { BIOMES, ELEMENT_META, ENEMY_ARCHETYPES } from './data';
import type { ElementType, EnemyArchetype, PersistentSave } from './types';

export interface BestiaryTier {
  index: number;
  target: number;
  crystals: number;
  label: string;
}

export interface BestiaryEntry {
  id: string;
  baseArchetypeId?: string;
  name: string;
  isElite?: boolean;
  isRiftGuardian?: boolean;
  isBoss: boolean;
  rank: 'Horde' | 'Stalker' | 'Heavy' | 'Elite Commander' | 'Rift Guardian' | 'Sovereign Boss';
  element: ElementType;
  shape: EnemyArchetype['shape'];
  color: string;
  accent: string;
  hp: number;
  damage: number;
  speed: number;
  habitat: string;
  lore: string;
  weaknesses: ElementType[];
  tiers: BestiaryTier[];
}

const MONSTER_LORE: Record<string, { rank: BestiaryEntry['rank']; habitat: string; lore: string; mult: number }> = {
  moss_slime: {
    rank: 'Horde',
    habitat: 'Emerald Canopy',
    lore: 'Congealed from rot-soaked sap and ancient bog spores. What looks slow and mindless surges forward in suffocating waves whenever blood hits the roots.',
    mult: 1,
  },
  thorn_sprite: {
    rank: 'Horde',
    habitat: 'Amber Hollow · Ember Ridge',
    lore: 'Cackling cinders ripped loose from dead hearth-fires. They dive straight out of the canopy on jagged wings, searing anything foolish enough to linger in the dark.',
    mult: 1,
  },
  blood_bat: {
    rank: 'Stalker',
    habitat: 'Mistfall Ruins · Astral Sanctum',
    lore: 'Starved shriekers roosting inside shattered bell-towers. Their crimson eyes lock onto the warmth of living lanterns long before their wings are heard.',
    mult: 1,
  },
  ember_beetle: {
    rank: 'Horde',
    habitat: 'Ember Ridge',
    lore: 'Armored carapaces glowing like split coals beneath volcanic crust. Crushing one in close quarters leaves scorched prints seared deep into the stone.',
    mult: 1,
  },
  hollow_wisp: {
    rank: 'Stalker',
    habitat: 'Mistfall Ruins · Frostveil Clearing',
    lore: 'Remnants of lost Vigil hunters who wandered off the warded trails. Their ghostly lanterns lure travelers into ambushes along flooded flagstones.',
    mult: 1,
  },
  cult_mage: {
    rank: 'Stalker',
    habitat: 'Amber Hollow · Astral Sanctum',
    lore: 'Hooded acolytes bound to forbidden rift sigils. They weave hexes from shattered rune dust, whispering vows to awaken the sleeping Sovereigns.',
    mult: 0.9,
  },
  cap_shroom: {
    rank: 'Heavy',
    habitat: 'Emerald Canopy · Amber Hollow',
    lore: 'Bloated fungal sentinels that exhale drifting clouds of venomous haze. Each heavy footstep releases fresh spores across the forest floor.',
    mult: 0.8,
  },
  venom_spider: {
    rank: 'Stalker',
    habitat: 'Amber Hollow · Mistfall Ruins',
    lore: 'Pale-eyed weavers lurking beneath crumbling crypt arches. Their barbed fangs numb armor and leave stinging trails of blight.',
    mult: 0.9,
  },
  bone_knight: {
    rank: 'Heavy',
    habitat: 'Mistfall Ruins · Ember Ridge',
    lore: 'Fallen captains bound inside rusted plate long after their oaths turned bitter. They march relentlessly toward the light of any living soul.',
    mult: 0.7,
  },
  night_shade: {
    rank: 'Stalker',
    habitat: 'Frostveil Clearing · Astral Sanctum',
    lore: 'Razor-edged phantoms stitched from twilight mist and regret. They drift cleanly through ruined ranks to flank isolated hunters.',
    mult: 0.8,
  },
  fallen_valkyrie: {
    rank: 'Heavy',
    habitat: 'Frostveil Clearing · Astral Sanctum',
    lore: 'Once sworn protectors of the sacred sanctum, now stripped of grace and crowned in tarnished gold. Their descent heralds the final waves.',
    mult: 0.7,
  },
  eye_horror: {
    rank: 'Heavy',
    habitat: 'Astral Sanctum',
    lore: 'A drifting sentinel torn open from between the stars. Its unblinking golden iris tracks every movement beneath the fractured canopy.',
    mult: 0.65,
  },
  bone_drake: {
    rank: 'Heavy',
    habitat: 'Ember Ridge · Astral Sanctum',
    lore: 'Skeletal wyverns reborn in molten soot. Their tattered pinions sweep embers across entire clearings as they circle their prey.',
    mult: 0.65,
  },
  moss_golem: {
    rank: 'Heavy',
    habitat: 'Emerald Canopy · Ember Ridge',
    lore: 'Ancient boundary stones fused together by furious magma veins. Nearly unyielding against knockback, they crush shields beneath relentless strides.',
    mult: 0.6,
  },
};

const ELITE_LORE: Record<string, string> = {
  moss_slime:
    'A bloated alpha mass ringed in gilded mire-sigils. Lesser slimes coalesce in its wake, surging into battle whenever its golden aura flares.',
  thorn_sprite:
    'A crowned ember-caller whose blistering screech rallies surrounding flocks into coordinated diving barrages.',
  blood_bat:
    'An ancient matriarch draped in sovereign shadow. It leads nocturnal hunting packs from high arches, striking straight for wounded prey.',
  ember_beetle:
    'Forged over centuries beside magma vents, this champion carries a blazing carapace and marches flanked by scorched vanguard escorts.',
  hollow_wisp:
    'A sworn lantern-bearer that refuses to dissolve. Its resonant chime drags entire squads of lost spirits back onto the battlefield.',
  cult_mage:
    'An arch-acolyte bearing a golden rift sigil. Its dark decrees embolden every nearby fiend and herald incoming surges.',
  cap_shroom:
    'An elder fungal patriarch fortified by centuries of hardened mycelia. Its heavy tread marks the vanguard of toxic forest assaults.',
  venom_spider:
    'A brood-general coiled in gilded silk. Surrounding weavers advance in lockstep beneath its shimmering aura ring.',
  bone_knight:
    'A warlord still bound to the golden banners of a ruined citadel. Its escort guard holds formation until the captain falls.',
  night_shade:
    'An executioner woven from eclipsed moonlight. Flanked by swift phantoms, it breaks through defensive lines with relentless poise.',
  fallen_valkyrie:
    'A gilded exemplar of the broken sanctum guard. Her golden halo rallies surrounding horrors into ferocious final charges.',
  eye_horror:
    'An abyssal overseer crowned in molten light. Its focused gaze orchestrates swarms emerging from shattered astral rifts.',
  bone_drake:
    'An ash-crowned dread wyrm leading scorched flights through the canopy. Defeating it rewards rich crystals and rare battlefield drops.',
  moss_golem:
    'A monolith warden etched with blazing runes. Towering over its escort pack, it shrugs off blows that shatter ordinary beasts.',
};

const RIFT_LORE: Record<string, string> = {
  emerald_canopy:
    'An unstable nature tear that erupts midway through the hunt. Driven by wild overgrowth, it heralds the coming of the Canopy Sovereign.',
  amber_hollow:
    'A flickering vanguard anomaly woven from violet rift fire and poisonous amber mist, testing hunters before the Hollow’s true ruler rises.',
  mistfall_ruins:
    'A tidal breach guardian emerging between shattered shrine arches, unleashing crackling shock rings across flooded stones.',
  ember_ridge:
    'A volatile magma rift sentinel forged beneath the ridge terraces. Its furious tremor waves signal the Sovereign’s awakening.',
  frostveil_clearing:
    'A glacial fissure apparition pulsing with pale lightning and sub-zero rift rings across the moonlit snow.',
  astral_sanctum:
    'A star-torn rift emissary warped by void energy, guarding the threshold before the Astral Sovereign descends.',
};

const BOSS_LORE: Record<string, string> = {
  emerald_canopy:
    'A towering titan of petrified roots and emerald malice guarding the heart of the oldest rainforest. Its fury shakes the canopy itself.',
  amber_hollow:
    'Crowned in toxic blooms and drifting ember spores, this ancient sovereign commands every fungal horror beneath the hollow’s twilight lanterns.',
  mistfall_ruins:
    'An undying warden forged from drowned shrine stone and roaring tide magic. It remembers every hunter who ever failed to cross the river.',
  ember_ridge:
    'Born deep within the cracked basalt terraces, its furnace heart burns hotter with every phase until the ground itself erupts beneath its stride.',
  frostveil_clearing:
    'A majestic nightmare antlered in eternal rime. Where it stalks, moonlight freezes solid and fierce arcane blizzards drown out all sound.',
  astral_sanctum:
    'Apex ruler of the shattered starlight canopy. Woven from void and nebular fire, defeating it proves a hunter’s mastery over all six realms.',
};

function computeWeaknesses(defElement: ElementType): ElementType[] {
  return (Object.keys(ELEMENT_META) as ElementType[]).filter((el) =>
    ELEMENT_META[el].strongAgainst.includes(defElement)
  );
}

function buildMonsterTiers(mult: number): BestiaryTier[] {
  const t1 = Math.max(5, Math.round((15 * mult) / 5) * 5);
  const t2 = Math.max(15, Math.round((50 * mult) / 5) * 5);
  const t3 = Math.max(40, Math.round((150 * mult) / 10) * 10);
  return [
    { index: 0, target: t1, crystals: 2, label: 'Scout' },
    { index: 1, target: t2, crystals: 5, label: 'Hunter' },
    { index: 2, target: t3, crystals: 10, label: 'Slayer' },
  ];
}

function buildEliteTiers(): BestiaryTier[] {
  return [
    { index: 0, target: 1, crystals: 3, label: 'Challenger' },
    { index: 1, target: 3, crystals: 7, label: 'Vanquisher' },
    { index: 2, target: 8, crystals: 14, label: 'Commander Bane' },
  ];
}

function buildRiftTiers(): BestiaryTier[] {
  return [
    { index: 0, target: 1, crystals: 4, label: 'Breach Seal' },
    { index: 1, target: 3, crystals: 9, label: 'Rift Breaker' },
    { index: 2, target: 6, crystals: 16, label: 'Void Warden' },
  ];
}

function buildBossTiers(): BestiaryTier[] {
  return [
    { index: 0, target: 1, crystals: 6, label: 'First Kill' },
    { index: 1, target: 3, crystals: 12, label: 'Warden' },
    { index: 2, target: 6, crystals: 22, label: 'Bane' },
  ];
}

const ARCHETYPE_LIST = Object.values(ENEMY_ARCHETYPES);

export const BESTIARY_ENTRIES: BestiaryEntry[] = [
  ...ARCHETYPE_LIST.map((arch) => {
    const info = MONSTER_LORE[arch.id] ?? {
      rank: 'Horde' as const,
      habitat: 'Mystical Regions',
      lore: 'A dangerous creature prowling the shadowed clearings of DemonTime™.',
      mult: 1,
    };
    return {
      id: arch.id,
      baseArchetypeId: arch.id,
      name: arch.name,
      isElite: false,
      isRiftGuardian: false,
      isBoss: false,
      rank: info.rank,
      element: arch.element,
      shape: arch.shape,
      color: arch.color,
      accent: arch.accent,
      hp: arch.hp,
      damage: arch.damage,
      speed: arch.speed,
      habitat: info.habitat,
      lore: info.lore,
      weaknesses: computeWeaknesses(arch.element),
      tiers: buildMonsterTiers(info.mult),
    };
  }),
  ...ARCHETYPE_LIST.map((arch) => {
    const info = MONSTER_LORE[arch.id] ?? {
      rank: 'Horde' as const,
      habitat: 'Mystical Regions',
      lore: '',
      mult: 1,
    };
    return {
      id: `elite_${arch.id}`,
      baseArchetypeId: arch.id,
      name: `Commander ${arch.name}`,
      isElite: true,
      isRiftGuardian: false,
      isBoss: false,
      rank: 'Elite Commander' as const,
      element: arch.element,
      shape: arch.shape,
      color: arch.color,
      accent: '#ffb84d',
      hp: Math.round(arch.hp * 4.2),
      damage: Math.round(arch.damage * 1.35),
      speed: arch.speed,
      habitat: info.habitat,
      lore:
        ELITE_LORE[arch.id] ??
        `A gilded alpha variant of the ${arch.name}, ringed in radiant command sigils and escorted by fierce pack guards.`,
      weaknesses: computeWeaknesses(arch.element),
      tiers: buildEliteTiers(),
    };
  }),
  ...BIOMES.map((biome) => {
    const elMeta = ELEMENT_META[biome.bossElement];
    const scale = 1 + (biome.recommendedLevel - 1) * 0.3;
    return {
      id: `rift_${biome.id}`,
      name: `${elMeta.name} Rift Guardian`,
      isElite: false,
      isRiftGuardian: true,
      isBoss: true,
      rank: 'Rift Guardian' as const,
      element: biome.bossElement,
      shape: 'boss' as const,
      color: elMeta.color,
      accent: '#a78bfa',
      hp: Math.round(1200 * scale),
      damage: Math.round(28 * scale),
      speed: 80,
      habitat: `${biome.name} (2:00 / 4:00)`,
      lore:
        RIFT_LORE[biome.id] ??
        `An unstable Rift Guardian tearing open ${biome.name} midway through the hunt.`,
      weaknesses: computeWeaknesses(biome.bossElement),
      tiers: buildRiftTiers(),
    };
  }),
  ...BIOMES.map((biome) => {
    const elMeta = ELEMENT_META[biome.bossElement];
    const scale = 1 + (biome.recommendedLevel - 1) * 0.3;
    return {
      id: `boss_${biome.id}`,
      name: biome.bossName,
      isElite: false,
      isRiftGuardian: false,
      isBoss: true,
      rank: 'Sovereign Boss' as const,
      element: biome.bossElement,
      shape: 'boss' as const,
      color: elMeta.color,
      accent: '#ffe078',
      hp: Math.round(2600 * scale),
      damage: Math.round(28 * scale),
      speed: 88,
      habitat: `${biome.name} (6:00)`,
      lore:
        BOSS_LORE[biome.id] ??
        `The apex Sovereign Guardian dwelling deep within ${biome.name}.`,
      weaknesses: computeWeaknesses(biome.bossElement),
      tiers: buildBossTiers(),
    };
  }),
];

export function bestiaryRewardKey(entryId: string, tierIndex: number): string {
  return `${entryId}_${tierIndex}`;
}

export function getBestiaryEntryKills(entryId: string, save: PersistentSave): number {
  return save.bestiaryKills?.[entryId] ?? 0;
}

export function getClaimableBestiaryCount(save: PersistentSave): number {
  const claimed = new Set(save.claimedBestiaryRewards ?? []);
  let count = 0;
  for (const entry of BESTIARY_ENTRIES) {
    const kills = getBestiaryEntryKills(entry.id, save);
    for (const tier of entry.tiers) {
      if (kills >= tier.target && !claimed.has(bestiaryRewardKey(entry.id, tier.index))) {
        count += 1;
      }
    }
  }
  return count;
}

export function getBestiaryStats(save: PersistentSave): {
  discovered: number;
  total: number;
  totalKills: number;
  claimedTiers: number;
  totalTiers: number;
} {
  const claimed = new Set(save.claimedBestiaryRewards ?? []);
  let discovered = 0;
  let totalKills = 0;
  let claimedTiers = 0;
  let totalTiers = 0;
  for (const entry of BESTIARY_ENTRIES) {
    const kills = getBestiaryEntryKills(entry.id, save);
    totalKills += kills;
    if (kills > 0) discovered += 1;
    totalTiers += entry.tiers.length;
    for (const tier of entry.tiers) {
      if (claimed.has(bestiaryRewardKey(entry.id, tier.index))) claimedTiers += 1;
    }
  }
  return {
    discovered,
    total: BESTIARY_ENTRIES.length,
    totalKills,
    claimedTiers,
    totalTiers,
  };
}
