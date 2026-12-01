// Forge boons: the upgrade pool, the three cards offered between waves, and what
// each boon does to Kessa. Held boons are listed on the right-hand panel.

import { UPGRADES } from './config.js';

/** Three distinct boons, none already at its cap, shuffled from the pool. */
export function rollChoices(rng, held) {
  const open = UPGRADES.filter((u) => (held[u.id] || 0) < u.max);
  const picks = [];
  while (picks.length < 3 && open.length > 0) {
    const i = Math.floor(rng() * open.length);
    picks.push(open.splice(i, 1)[0]);
  }
  return picks;
}

/** How many times Kessa holds the boon `id`. */
export function heldCount(world, id) {
  return world.upgrades[id] || 0;
}

/** Apply the boon `id` to the world (called once when Kessa picks a card). */
export function applyUpgrade(world, id) {
  world.upgrades[id] = (world.upgrades[id] || 0) + 1;
  if (id === 'shield') world.shield = Math.min(2, (world.shield || 0) + 1);
}

/** Current fire interval after Rapid Forge. */
export function fireInterval(world) {
  return 0.16 * Math.pow(0.7, heldCount(world, 'rapid'));
}

/** Current move speed after Swift Boots. */
export function moveSpeed(world) {
  return 330 * Math.pow(1.2, heldCount(world, 'boots'));
}

/** Current bullet damage after Ember Rounds. */
export function bulletDamage(world) {
  return 1 + heldCount(world, 'rounds');
}

/** Shot angles for this volley: twin + wide arc stack. */
export function shotAngles(world) {
  const angles = [0];
  if (heldCount(world, 'twin') > 0) angles.push(0); // a second bolt, offset sideways
  const wide = heldCount(world, 'wide');
  for (let i = 1; i <= wide; i += 1) {
    angles.push(-0.14 * i);
    angles.push(0.14 * i);
  }
  return angles;
}

/** How fast the chain decays after Chain Keeper. */
export function chainDecay(world) {
  return 1 / (1 + 0.5 * heldCount(world, 'keeper'));
}
