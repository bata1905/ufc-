export type FighterProfile = {
  name: string;
  height: string;
  weight: string;
  reach: string;
  stance: string;
  age: number;
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pick<T>(arr: T[], indexSeed: number): T {
  return arr[indexSeed % arr.length];
}

export function generateFighterProfile(name: string): FighterProfile {
  const seed = hashString(name);
  const heights = ["5'8\"", "5'9\"", "5'10\"", "5'11\"", "6'0\"", "6'1\"", "6'2\""];
  const reaches = ['69"', '70"', '71"', '72"', '73"', '74"', '75"', '76"'];
  const weights = ["125 lbs", "135 lbs", "145 lbs", "155 lbs", "170 lbs", "185 lbs", "205 lbs"];
  const stances = ["Orthodox", "Southpaw", "Switch"];

  return {
    name,
    height: pick(heights, seed + 1),
    weight: pick(weights, seed + 2),
    reach: pick(reaches, seed + 3),
    stance: pick(stances, seed + 4),
    age: 23 + (seed % 15),
  };
}

