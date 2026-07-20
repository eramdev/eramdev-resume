import technologies from './technologies.json';

/**
 * Expert-tier, non-legacy stack — single source for every surface that
 * showcases "the tools I actually master": the marquee strip and the hero
 * particle words. Promote/demote in technologies.json and both follow.
 */
export const expertStack = technologies
  .flatMap((group) => group.items)
  .filter((item) => item.proficiency === 'expert' && !(item as { legacy?: boolean }).legacy);
