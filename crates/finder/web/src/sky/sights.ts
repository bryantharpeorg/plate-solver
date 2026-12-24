// What is worth pointing a big telescope at: the whole Messier list, and the best of the rest
// that climb at least 15° from 35° north. The names, the ranks and the notes are written by
// hand. The numbers come from the console's own table by script, so both agree on where
// everything is. To add one, write its first five columns and run the script (README.md).

export type Kind = "galaxy" | "nebula" | "cluster" | "globular" | "planetary" | "remnant" | "star" | "planet" | "moon";

export interface Sight {
  /** What the console calls it, and what it is sent as the target: "M42", "NGC 7293". */
  id: string;
  /** "Orion Nebula", or "" when it has no common name. */
  name: string;
  kind: Kind;
  /** Degrees, J2000. */
  ra: number;
  dec: number;
  /** Arcminutes, long then short side. */
  size: [number, number];
  /** Which way the long side runs, degrees from north through east; null when nobody says. */
  pa: number | null;
  mag: number | null;
  /** How good it is by eye in a big reflector: 3 is a showpiece, 0 is not worth trying. */
  look: Rank;
  /** How good it is for a camera whose picture covers about 46 by 31 arcminutes. */
  shoot: Rank;
  /** The one line that makes someone pick it, at most 62 characters. */
  note: string;
  /** What the console says it is, when it is not on this list: "Galaxy, mag 13.2", or "" for a bare place in the sky. */
  what?: string;
  /** Where it is at another time, for what goes on its way among the stars while the night lasts: the Moon. */
  moves?: (unix: number) => { ra: number; dec: number };
  /** Only the Moon shows one. */
  phase?: Phase;
}

export interface Phase {
  /** How much of it is lit, from 0 to 1. */
  lit: number;
  /** Which side the light is on, and which way its own north is: degrees from the sky's north through east. */
  side: number;
  north: number;
}

type Rank = 0 | 1 | 2 | 3;
type Row = [
  ...byHand: [id: string, name: string, look: Rank, shoot: Rank, note: string],
  ...byScript: [
    kind: Kind,
    ra: number,
    dec: number,
    long: number,
    short: number,
    pa: number | null,
    mag: number | null,
  ],
];

// prettier-ignore
const ROWS: Row[] = [
  ["M1", "Crab Nebula", 2, 2, "What is left of a star people saw explode in the year 1054", "remnant", 83.63321, 22.01447, 6, 4, 125, 8.4],
  ["M2", "", 3, 2, "About 150,000 stars in a ball 175 light years across", "globular", 323.36254, -0.82331, 12.9, 12.9, null, 6.25],
  ["M3", "", 3, 3, "Half a million stars. The first cluster Messier found himself", "globular", 205.54679, 28.37544, 16.2, 16.2, null, 6.39],
  ["M4", "", 2, 2, "Beside Antares. Look for the bar of stars across its middle", "globular", 245.8975, -26.52553, 28.2, 28.2, null, 5.4],
  ["M5", "", 3, 3, "First seen in 1702, by a couple out watching a comet", "globular", 229.64063, 2.08269, 15, 15, null, 5.95],
  ["M6", "Butterfly Cluster", 2, 2, "A butterfly with open wings, one orange star among the blue", "cluster", 265.08646, -32.25417, 25, 25, null, 4.2],
  ["M7", "Ptolemy's Cluster", 2, 1, "Noted by Ptolemy around the year 130, and easy by eye alone", "cluster", 268.46325, -34.79283, 80, 80, null, 3.3],
  ["M8", "Lagoon Nebula", 3, 3, "Cut in two by a dark lane, with a young cluster in one half", "nebula", 270.92196, -24.38017, 45, 30, 90, 5.8],
  ["M9", "", 1, 1, "A dark cloud, Barnard 64, hides the stars just west of it", "globular", 259.79908, -18.51625, 9.3, 9.3, null, 7.7],
  ["M10", "", 2, 2, "It has a near twin, M12, just over three degrees away", "globular", 254.28746, -4.09933, 15.1, 15.1, null, 6.6],
  ["M11", "Wild Duck Cluster", 3, 3, "About 2,900 stars. The brightest form a V, like flying ducks", "cluster", 282.77496, -6.27003, 14, 14, null, 5.8],
  ["M12", "", 2, 2, "Our galaxy has pulled away close to a million of its stars", "globular", 251.8105, -1.94783, 14.5, 14.5, null, 6.7],
  ["M13", "Hercules Cluster", 3, 3, "Stars almost to the core. Look for three dark lanes in a Y", "globular", 250.42346, 36.46131, 16.5, 16.5, null, 5.8],
  ["M14", "", 2, 1, "About 30,000 light years off, so its stars are only just seen", "globular", 264.40067, -3.24592, 9.9, 9.9, null, 7.6],
  ["M15", "", 3, 3, "Its stars have sunk inward into a very bright, crowded core", "globular", 322.49325, 12.16683, 11.1, 11.1, null, 6.3],
  ["M16", "Eagle Nebula", 2, 3, "Home of the Pillars of Creation, dust where stars are forming", "nebula", 274.70071, -13.80722, 35, 28, null, 6],
  ["M17", "Swan Nebula", 3, 3, "A bar of light with a hook at one end, like a swan on water", "nebula", 275.19629, -16.17153, 12.6, 12.6, null, 7],
  ["M18", "", 1, 1, "A handful of young stars between the Swan Nebula and M24", "cluster", 274.99371, -17.10197, 9, 9, null, 6.9],
  ["M19", "", 2, 1, "Egg shaped, where most globular clusters are round", "globular", 255.657, -26.26794, 13.5, 13.5, null, 6.8],
  ["M20", "Trifid Nebula", 2, 3, "Three dark lanes split it. The name means cut in three", "nebula", 270.67546, -22.97189, 28, 28, null, 8.5],
  ["M21", "", 1, 1, "Young stars just outside the Trifid, in the same wide view", "cluster", 271.05604, -22.49006, 13, 13, null, 5.9],
  ["M22", "", 3, 3, "Brighter, nearer and wider than M13, but far to the south", "globular", 279.10083, -23.90342, 24, 24, null, 5.1],
  ["M23", "", 2, 2, "Around 150 stars, many of them strung in curved rows", "cluster", 269.26988, -18.98533, 27, 27, null, 5.5],
  ["M24", "Small Sagittarius Star Cloud", 2, 1, "Not a cluster but a gap in the dust, with a spiral arm beyond", "cluster", 274.23383, -18.51456, 120, 60, 65, 4.5],
  ["M25", "", 2, 1, "One of its stars, U Sagittarii, dims and brightens each week", "cluster", 277.94488, -19.11494, 32, 32, null, 4.6],
  ["M26", "", 1, 1, "Faint, with a curious gap near its middle", "cluster", 281.32775, -9.38361, 15, 15, null, 8],
  ["M27", "Dumbbell Nebula", 3, 3, "The first planetary nebula found, shaped like an apple core", "planetary", 299.90158, 22.72103, 6.7, 6.7, null, 7.4],
  ["M28", "", 2, 1, "Small and tight, just off the lid of the Teapot", "globular", 276.13704, -24.86983, 11.2, 11.2, null, 6.9],
  ["M29", "", 1, 1, "Its bright stars curve in two rows, back to back", "cluster", 305.99071, 38.50767, 7, 7, null, 6.6],
  ["M30", "", 2, 1, "It circles our galaxy backwards, so it may be a captured one", "globular", 325.09175, -23.17908, 9, 9, null, 7.1],
  ["M31", "Andromeda Galaxy", 3, 2, "The light you see left it 2.5 million years ago", "galaxy", 10.68479, 41.26906, 177.83, 69.66, 35, 3.44],
  ["M32", "", 1, 1, "Tucked against Andromeda's edge, small, round and bright", "galaxy", 10.67429, 40.86528, 7.74, 4.86, 170, 8.13],
  ["M33", "Triangulum Galaxy", 2, 3, "Large and pale. In one arm glows a giant nebula, NGC 604", "galaxy", 23.46204, 30.66022, 62.09, 36.73, 23, 5.79],
  ["M34", "", 2, 2, "Bright stars, many of them in pairs, between Algol and Almach", "cluster", 40.53083, 42.74614, 35, 35, null, 5.2],
  ["M35", "", 3, 2, "Look at its edge for a second cluster, far behind the first", "cluster", 92.27108, 24.33864, 24, 24, null, 5.1],
  ["M36", "", 2, 1, "The smallest of Auriga's three, made of young blue stars", "cluster", 84.07392, 34.14075, 12, 12, null, 6],
  ["M37", "", 3, 2, "The richest of Auriga's three, with a red star at its heart", "cluster", 88.07646, 32.553, 24, 24, null, 5.6],
  ["M38", "", 2, 1, "Its stars make a slanting cross, with little NGC 1907 close by", "cluster", 82.17704, 35.85492, 21, 21, null, 6.4],
  ["M39", "", 1, 1, "About thirty bright stars, spread wide. Use the lowest power", "cluster", 322.95133, 48.43817, 32, 32, null, 4.6],
  ["M40", "", 0, 0, "Just two stars. Messier logged them while chasing a nebula", "star", 185.56708, 58.08444, 0.9, 0.9, null, 8],
  ["M41", "", 2, 2, "About 100 stars under Sirius, with a red one in the middle", "cluster", 101.49975, -20.75422, 38, 38, null, 4.5],
  ["M42", "Orion Nebula", 3, 3, "Wings of light around four close stars, the Trapezium", "nebula", 83.81867, -5.38967, 90, 60, null, 4],
  ["M43", "De Mairan's Nebula", 2, 2, "A comma of light, cut off from the Orion Nebula by dark dust", "nebula", 83.88075, -5.26747, 20, 15, null, 9],
  ["M44", "Beehive Cluster", 2, 1, "In 1609 Galileo saw that this smudge was forty stars", "cluster", 130.0925, 19.67206, 108.6, 108.6, null, 3.1],
  ["M45", "Pleiades", 3, 2, "The Seven Sisters. Look for faint haze around Merope", "cluster", 56.86917, 24.10528, 110, 110, null, 1.2],
  ["M46", "", 3, 2, "Hundreds of faint stars, with a tiny ring nebula in front", "cluster", 115.44508, -14.81, 27, 27, null, 6.1],
  ["M47", "", 2, 1, "Bright and coarse, a good partner for rich M46 next door", "cluster", 114.14592, -14.48261, 30, 30, null, 4.4],
  ["M48", "", 2, 1, "Messier wrote down the wrong place, so it was lost for years", "cluster", 123.42992, -5.75044, 54, 54, null, 5.8],
  ["M49", "", 1, 1, "The brightest galaxy in the Virgo Cluster, a smooth oval glow", "galaxy", 187.44483, 8.00047, 10.21, 8.38, 156, 8.28],
  ["M50", "", 2, 1, "Heart shaped, about a third of the way from Sirius to Procyon", "cluster", 105.66863, -8.36403, 14.1, 14.1, null, 5.9],
  ["M51", "Whirlpool Galaxy", 3, 3, "The first galaxy seen to be a spiral. A smaller one tugs at it", "galaxy", 202.46962, 47.19517, 13.71, 11.67, 163, 8.36],
  ["M52", "", 2, 2, "A fan of about 200 stars, next to the Bubble Nebula", "cluster", 351.20167, 61.59317, 13, 13, null, 6.9],
  ["M53", "", 2, 2, "With a pale second globular, NGC 5053, one degree away", "globular", 198.23012, 18.16911, 12.6, 12.6, null, 7.79],
  ["M54", "", 1, 1, "Not really ours: it belongs to a dwarf galaxy being swallowed", "globular", 283.76363, -30.4785, 9.1, 9.1, null, 7.7],
  ["M55", "", 2, 2, "Wide and loose for a globular, so its stars come out easily", "globular", 294.9975, -30.96208, 19, 19, null, 6.49],
  ["M56", "", 1, 1, "Dim but easy to find, about halfway from Albireo to Sulafat", "globular", 289.14796, 30.1845, 5.8, 5.8, null, 8.4],
  ["M57", "Ring Nebula", 3, 2, "A dying star's shell. Looks like a smoke ring in the eyepiece", "planetary", 283.39587, 33.02858, 1.27, 1.27, null, 8.8],
  ["M58", "", 1, 1, "A barred spiral, among the brightest in the Virgo Cluster", "galaxy", 189.43133, 11.81819, 5.01, 3.84, 90, 9.7],
  ["M59", "", 1, 1, "An oval of old stars, in the same view as brighter M60", "galaxy", 190.50933, 11.64703, 4.55, 3.21, 165, 9.56],
  ["M60", "", 2, 1, "A giant oval with a small spiral leaning against it", "galaxy", 190.91658, 11.55269, 6.78, 5.45, 105, 8.79],
  ["M61", "", 1, 2, "At least eight of its stars have been seen to explode", "galaxy", 185.47875, 4.47364, 6.89, 6.56, 20, 9.7],
  ["M62", "", 2, 1, "Lopsided: its bright middle sits off to one side", "globular", 255.3025, -30.11236, 14.1, 14.1, null, 6.5],
  ["M63", "Sunflower Galaxy", 2, 3, "Patchy arms packed like the seeds of a sunflower", "galaxy", 198.95554, 42.02928, 11.83, 7.16, 103, 8.61],
  ["M64", "Black Eye Galaxy", 3, 2, "Dark dust beside its core gives it a black eye", "galaxy", 194.18183, 21.68297, 10.52, 5.33, 114, 8.52],
  ["M65", "", 2, 2, "Three galaxies in one view, with M66 and NGC 3628", "galaxy", 169.733, 13.09236, 7.64, 1.97, 173, 9.32],
  ["M66", "", 3, 3, "The brightest of the Leo Triplet, its arms pulled out of shape", "galaxy", 170.06233, 12.99153, 10.28, 4.61, 168, 8.92],
  ["M67", "", 2, 2, "About four billion years old, nearly the age of the Sun", "cluster", 132.83388, 11.81194, 33, 33, null, 6.9],
  ["M68", "", 2, 1, "Loose enough to split into stars, just south of the Crow", "globular", 189.86671, -26.74303, 12, 12, null, 7.96],
  ["M69", "", 1, 1, "Near the base of the Teapot, two and a half degrees from M70", "globular", 277.84679, -32.34797, 5.7, 5.7, null, 7.6],
  ["M70", "", 1, 1, "Hale and Bopp found their comet right beside it in 1995", "globular", 280.80267, -32.29189, 6.6, 6.6, null, 7.9],
  ["M71", "", 2, 2, "So loose that for years nobody was sure it was a globular", "globular", 298.44212, 18.77839, 6.9, 6.9, null, 8.2],
  ["M72", "", 1, 1, "Small and dim, because it is about 55,000 light years away", "globular", 313.36629, -12.53706, 5.9, 5.9, null, 8.96],
  ["M73", "", 0, 0, "Four stars in a Y. They have nothing to do with each other", "star", 314.73321, -12.6355, 2.8, 2.8, null, 8.9],
  ["M74", "Phantom Galaxy", 1, 3, "Seen face on, and so pale that it is called the Phantom", "galaxy", 24.17396, 15.78367, 9.89, 9.33, 87, 9.31],
  ["M75", "", 1, 1, "So far and so tightly packed that it hardly breaks into stars", "globular", 301.52017, -21.92222, 6, 6, null, 8.26],
  ["M76", "Little Dumbbell Nebula", 2, 1, "A small bar of gas, among the faintest things Messier listed", "planetary", 25.58204, 51.57547, 2.7, 1.8, null, 10.1],
  ["M77", "Cetus A", 2, 2, "A black hole is feeding in the middle, so its core shines", "galaxy", 40.66963, -0.01328, 6.11, 5.61, 12, 9.29],
  ["M78", "", 2, 2, "Dust lit by two young stars, like fog around headlights", "nebula", 86.69092, 0.07931, 8, 6, null, 8],
  ["M79", "", 2, 1, "The one globular cluster Messier listed in the winter sky", "globular", 81.04413, -24.52422, 7.2, 7.2, null, 8.16],
  ["M80", "", 2, 1, "In 1860 a nova flared here and outshone the whole cluster", "globular", 244.26046, -22.97511, 8.9, 8.9, null, 7.3],
  ["M81", "Bode's Galaxy", 3, 3, "With M82 in the same view, both 12 million light years away", "galaxy", 148.88821, 69.06531, 21.63, 11.25, 157, 6.92],
  ["M82", "Cigar Galaxy", 3, 3, "Stars form here ten times faster than in our whole galaxy", "galaxy", 148.96971, 69.67939, 10.99, 5.11, 66, 8.3],
  ["M83", "Southern Pinwheel Galaxy", 2, 3, "Face on, with a bright bar, low in the south in spring", "galaxy", 204.25396, -29.86542, 13.61, 13.21, 45, 7.21],
  ["M84", "", 2, 2, "First link in Markarian's Chain, a curved line of galaxies", "galaxy", 186.26558, 12.88697, 7.41, 6.44, 133, 9.1],
  ["M85", "", 1, 1, "An oval glow with a small barred spiral, NGC 4394, beside it", "galaxy", 186.35046, 18.1915, 6.95, 5.35, 12, 9.05],
  ["M86", "", 3, 3, "In the thick of Markarian's Chain. Count the galaxies in view", "galaxy", 186.54892, 12.94622, 11.53, 8.43, 128, 8.86],
  ["M87", "Virgo A", 2, 1, "Its black hole was the first ever pictured, in 2019", "galaxy", 187.70592, 12.39111, 7.11, 6.67, 153, 9],
  ["M88", "", 2, 2, "A tilted spiral with many fine arms, in the Virgo Cluster", "galaxy", 187.9965, 14.42039, 8.65, 4.38, 138, 9.6],
  ["M89", "", 1, 1, "Looks almost perfectly round, which is rare for a galaxy", "galaxy", 188.91587, 12.55633, 5.1, 4.7, 150, 10.08],
  ["M90", "", 2, 2, "The Virgo Cluster has stripped this spiral of most of its gas", "galaxy", 189.20746, 13.16294, 9.12, 3.82, 22, 9.54],
  ["M91", "", 1, 1, "Lost until 1969, when an amateur worked out Messier's mistake", "galaxy", 188.86021, 14.49633, 5.55, 4.52, 150, 10.2],
  ["M92", "", 3, 2, "Overlooked beside M13, though nearly as good and even older", "globular", 259.28029, 43.13653, 14.4, 14.4, null, 6.52],
  ["M93", "", 2, 2, "A small bright wedge of stars, like an arrowhead", "cluster", 116.12179, -23.85308, 22, 22, null, 6.2],
  ["M94", "", 2, 2, "A bright core wrapped in a ring of newborn stars", "galaxy", 192.72108, 41.12044, 7.74, 6.68, 105, 8.24],
  ["M95", "", 1, 2, "Its arms nearly close into a ring around a straight bar", "galaxy", 160.99042, 11.70381, 7.23, 4.45, 11, 9.77],
  ["M96", "", 2, 2, "The brightest of its small group, with M95 close by", "galaxy", 161.69058, 11.81994, 8.26, 5.51, 5, 9.21],
  ["M97", "Owl Nebula", 2, 2, "A pale round face with two dark eyes", "planetary", 168.69879, 55.01903, 3.58, 3.58, null, 9.9],
  ["M98", "", 1, 2, "Heading our way at 140 km a second, and seen nearly edge on", "galaxy", 183.45121, 14.90033, 11.04, 2.66, 152, 10.1],
  ["M99", "Coma Pinwheel Galaxy", 1, 2, "One arm runs long, probably pulled out by a passing galaxy", "galaxy", 184.70667, 14.4165, 5.04, 4.74, 23, 9.84],
  ["M100", "", 2, 2, "In 1994 Hubble timed pulsing stars here to find its distance", "galaxy", 185.72846, 15.82181, 6.1, 5.62, 108, 9.47],
  ["M101", "Pinwheel Galaxy", 2, 3, "Nearly twice as wide as our own galaxy, and seen face on", "galaxy", 210.80225, 54.34894, 23.99, 23.07, 28, 7.9],
  ["M102", "Spindle Galaxy", 2, 1, "Edge on, with a thread of dust along its middle", "galaxy", 226.62292, 55.76322, 6.31, 2.72, 126, 9.89],
  ["M103", "", 2, 1, "The last entry in the list Messier himself published", "cluster", 23.34088, 60.658, 6, 6, null, 7.4],
  ["M104", "Sombrero Galaxy", 3, 3, "Edge on, with a brim of dark dust like a wide hat", "galaxy", 189.99762, -11.62306, 8.45, 4.91, 90, 8.59],
  ["M105", "", 2, 1, "Three galaxies in one small view. This is the brightest", "galaxy", 161.95663, 12.58161, 4.89, 4.25, 71, 9.27],
  ["M106", "", 3, 3, "Has two extra arms of glowing gas, driven by its black hole", "galaxy", 184.73958, 47.30397, 16.98, 7.24, 150, 8.4],
  ["M107", "", 1, 1, "Loose, with odd dark patches among its stars", "globular", 248.133, -13.05364, 10, 10, null, 7.9],
  ["M108", "Surfboard Galaxy", 2, 2, "Nearly edge on and mottled, less than a degree from the Owl", "galaxy", 167.87904, 55.67411, 8.7, 2.2, 79, 10.05],
  ["M109", "", 1, 2, "Right beside Phecda, a corner star of the Big Dipper's bowl", "galaxy", 179.39992, 53.37453, 8.07, 5.64, 78, 9.88],
  ["M110", "", 1, 1, "Andromeda's other companion, larger than M32 but paler", "galaxy", 10.092, 41.68531, 16.22, 9.59, 170, 8.15],
  ["NGC 253", "Sculptor Galaxy", 3, 3, "Long, bright and mottled. Caroline Herschel found it in 1783", "galaxy", 11.888, -25.28822, 26.79, 4.58, 53, 7.2],
  ["NGC 404", "Mirach's Ghost", 1, 1, "Hides in the glare of the bright star Mirach", "galaxy", 17.36258, 35.71814, 3.4, 3.37, 90, 10.55],
  ["NGC 891", "Silver Sliver Galaxy", 2, 3, "Edge on, with a line of dust splitting it from end to end", "galaxy", 35.63921, 42.34914, 13.03, 3.03, 22, 10.01],
  ["NGC 1275", "Perseus A", 1, 2, "At the heart of a cluster. Look for faint galaxies all round", "galaxy", 49.95067, 41.51169, 2.16, 1.45, 110, 12.24],
  ["NGC 1365", "Great Barred Spiral Galaxy", 2, 2, "Twice as wide as our galaxy, with a long straight bar", "galaxy", 53.40154, -36.14039, 12.02, 6.14, 20, 9.6],
  ["NGC 2403", "", 2, 3, "A big loose spiral that Messier somehow missed", "galaxy", 114.21417, 65.60256, 19.95, 10.07, 126, 8.43],
  ["NGC 2903", "", 3, 3, "A long bright oval, just off the Lion's mouth", "galaxy", 143.04212, 21.50083, 11.94, 5.28, 22, 8.91],
  ["NGC 3628", "Hamburger Galaxy", 2, 3, "Third of the Leo Triplet, edge on with a thick dust lane", "galaxy", 170.07071, 13.58969, 11.04, 3.44, 104, 9.45],
  ["NGC 4038", "Antennae Galaxies", 2, 2, "Two galaxies in collision, trailing long tails of stars", "galaxy", 180.47088, -18.86761, 5.42, 3.78, 80, 10.2],
  ["NGC 4438", "Eyes Galaxies", 2, 3, "Two galaxies like a pair of eyes in Markarian's Chain", "galaxy", 186.93996, 13.00883, 9.16, 4.02, 27, 10.2],
  ["NGC 4565", "Needle Galaxy", 3, 3, "Thin as a needle, with a small bulge and a streak of dust", "galaxy", 189.08658, 25.98767, 16.75, 2.89, 135, 9.6],
  ["NGC 4631", "Whale Galaxy", 3, 3, "A whale with her calf: a small galaxy lies close beside it", "galaxy", 190.53337, 32.5415, 14.45, 2.2, 86, 9.24],
  ["NGC 5907", "Splinter Galaxy", 2, 2, "A long splinter of light, with hardly any bulge", "galaxy", 228.97404, 56.32878, 11.3, 1.75, 156, 10.37],
  ["NGC 6946", "Fireworks Galaxy", 1, 3, "Ten stars have been seen to explode here since 1917", "galaxy", 308.718, 60.15392, 11.4, 10.84, 52, 9.05],
  ["NGC 7331", "", 2, 3, "Tilted, with a few far more distant galaxies behind it", "galaxy", 339.26671, 34.41553, 9.27, 3.76, 170, 9.41],
  ["HCG 92", "Stephan's Quintet", 1, 2, "Five faint galaxies. Four are in a tangle, one is far nearer", "galaxy", 338.99583, 33.95833, 4.4, 4.4, null, 12.96],
  ["IC 342", "Hidden Galaxy", 1, 2, "It would be among the brightest, if dust were not in the way", "galaxy", 56.70208, 68.09636, 19.77, 18.79, 0, 8.4],
  ["NGC 281", "Pacman Nebula", 1, 3, "A round cloud of gas with a mouth of dark dust bitten out", "nebula", 13.24729, 56.62189, 35, 30, null, null],
  ["NGC 1499", "California Nebula", 1, 2, "Long and faint, shaped like the state of California", "nebula", 60.81008, 36.36747, 160, 40, 115, null],
  ["NGC 1977", "Running Man Nebula", 2, 3, "Dark dust makes a running man in the haze north of M42", "nebula", 83.81583, -4.84433, 20, 10, null, null],
  ["NGC 2024", "Flame Nebula", 2, 3, "Dark branches on a glow, in the glare of the star Alnitak", "nebula", 85.42737, -1.85628, 30, 30, null, null],
  ["NGC 2174", "Monkey Head Nebula", 1, 3, "By eye a round glow, in photographs the head of a monkey", "nebula", 92.34842, 20.65958, 40, 30, null, null],
  ["NGC 2239", "Rosette Nebula", 1, 3, "A ring of gas around the young stars that cleared its middle", "nebula", 97.9815, 4.94294, 80, 60, null, null],
  ["NGC 2261", "Hubble's Variable Nebula", 2, 1, "A small fan of light that changes as dust casts shadows on it", "nebula", 99.78963, 8.74433, 2, 1, null, 9],
  ["NGC 2264", "Christmas Tree Cluster", 2, 2, "A fir tree drawn in stars, with the Cone Nebula at its tip", "nebula", 100.24271, 9.89547, 40, 40, null, 3.9],
  ["NGC 2359", "Thor's Helmet", 2, 3, "A bubble blown by one very hot star, with wings like a helmet", "nebula", 109.62908, -13.22719, 10, 5, null, null],
  ["NGC 6334", "Cat's Paw Nebula", 0, 2, "Round clouds of gas like the pads of a paw, low in the south", "nebula", 260.20708, -36.10272, 35, 20, null, null],
  ["NGC 6888", "Crescent Nebula", 2, 3, "A shell of gas swept up by the wind of one massive star", "nebula", 303.02729, 38.35494, 20, 10, 45, null],
  ["NGC 6960", "Western Veil", 2, 3, "A thread of gas behind a bright star. An O III filter helps", "remnant", 311.49242, 30.59514, 70, 15, 175, null],
  ["NGC 6992", "Eastern Veil", 2, 3, "The Veil's brightest arc, all fine wisps in an O III filter", "remnant", 314.07946, 31.74275, 60, 8, 160, null],
  ["NGC 7000", "North America Nebula", 1, 2, "Shaped like the continent, Gulf of Mexico and all", "nebula", 314.82142, 44.52878, 120, 100, null, null],
  ["NGC 7023", "Iris Nebula", 2, 2, "Dust lit blue by one young star, like petals around it", "nebula", 315.39842, 68.16956, 10, 8, null, null],
  ["NGC 7380", "Wizard Nebula", 1, 3, "A young cluster still wrapped in the cloud that made it", "nebula", 341.83754, 58.13242, 25, 20, null, null],
  ["NGC 7635", "Bubble Nebula", 1, 3, "One hot star has blown a bubble 7 light years across", "nebula", 350.19, 61.21236, 15, 8, null, null],
  ["B 33", "Horsehead Nebula", 1, 3, "A horse's head of dark dust. Easy for a camera, hard by eye", "nebula", 85.24583, -2.45833, 6, 4, 90, null],
  ["IC 405", "Flaming Star Nebula", 1, 3, "Lit by a star that was flung out of Orion long ago", "nebula", 79.12283, 34.35617, 50, 30, null, null],
  ["IC 410", "Tadpole Nebula", 1, 3, "Two tadpoles of gas swim in it, each about 10 light years long", "nebula", 80.675, 33.36667, 40, 30, null, null],
  ["IC 443", "Jellyfish Nebula", 1, 3, "The shell of an exploded star, with tentacles like a jellyfish", "remnant", 94.15588, 22.53167, 50, 40, null, null],
  ["IC 1396", "Elephant's Trunk Nebula", 0, 2, "A trunk of dust 20 light years long, inside a huge ring", "nebula", 324.74008, 57.48906, 170, 140, null, null],
  ["IC 1805", "Heart Nebula", 0, 3, "Young stars in its middle have carved the gas into pillars", "nebula", 38.17296, 61.45689, 150, 150, null, null],
  ["IC 1848", "Soul Nebula", 0, 1, "Next to the Heart. Young stars have cleared out its middle", "nebula", 42.79413, 60.40247, 120, 60, 90, null],
  ["IC 2177", "Seagull Nebula", 0, 2, "The head of a gull. Its wings stretch about two degrees", "nebula", 106.15379, -10.47106, 20, 20, null, null],
  ["IC 5070", "Pelican Nebula", 1, 3, "A pelican across the dark sea from North America", "nebula", 312.753, 44.4015, 60, 50, null, null],
  ["IC 5146", "Cocoon Nebula", 1, 3, "Glows at the end of a long dark river of dust", "nebula", 328.36983, 47.26692, 10, 10, null, null],
  ["NGC 40", "Bow Tie Nebula", 2, 1, "A round shell with two bright sides and an easy middle star", "planetary", 3.25429, 72.52194, 0.8, 0.8, null, 11.89],
  ["NGC 246", "Skull Nebula", 2, 2, "Big and pale, with stars shining through it", "planetary", 11.764, -11.87194, 4.08, 4.08, null, 10.9],
  ["NGC 1514", "Crystal Ball Nebula", 2, 1, "It convinced Herschel that not every nebula is made of stars", "planetary", 62.32063, 30.77592, 2.2, 2.2, null, 10.19],
  ["NGC 2392", "Clown Face Nebula", 3, 1, "A bright star inside two shells, like a face in a hood", "planetary", 112.29483, 20.91183, 0.86, 0.86, null, 9.61],
  ["NGC 3242", "Ghost of Jupiter", 3, 1, "As wide as Jupiter looks, and a pale blue green", "planetary", 156.192, -18.64222, 0.42, 0.42, null, 7.7],
  ["NGC 6302", "Bug Nebula", 2, 1, "One of the hottest stars known hides between these two wings", "planetary", 258.43596, -37.10314, 3, 1, null, 9.6],
  ["NGC 6543", "Cat's Eye Nebula", 3, 1, "In 1864 its light proved that some nebulae are glowing gas", "planetary", 269.63912, 66.63319, 0.9, 0.9, null, 8.1],
  ["NGC 6826", "Blinking Planetary Nebula", 2, 1, "Stare at its star and the glow fades. Look away and it is back", "planetary", 296.20046, 50.52503, 0.42, 0.42, null, 8.8],
  ["NGC 7009", "Saturn Nebula", 3, 1, "Like Saturn seen edge on: a green oval with two thin points", "planetary", 316.04496, -11.36325, 0.7, 0.52, 70, 8],
  ["NGC 7293", "Helix Nebula", 2, 3, "Half as wide as the Moon, and pale. It wants an O III filter", "planetary", 337.41071, -20.83733, 16.33, 16.33, null, 7.3],
  ["NGC 7662", "Blue Snowball Nebula", 3, 1, "A tiny bright disc, and blue even to the eye", "planetary", 351.47458, 42.53494, 0.28, 0.28, null, 8.3],
  ["C 14", "Double Cluster", 3, 2, "Two rich clusters in one view, with a few red stars among them", "cluster", 35.175, 57.1375, 50, 50, null, 3.7],
  ["NGC 457", "Owl Cluster", 3, 2, "An owl with two bright eyes and outstretched wings", "cluster", 19.88604, 58.29069, 20, 20, null, 6.4],
  ["NGC 663", "", 2, 2, "Larger and richer than M103, less than two degrees away", "cluster", 26.56687, 61.21819, 16, 16, null, 7.1],
  ["NGC 752", "", 1, 1, "Over a billion years old, and so wide it wants low power", "cluster", 29.39508, 37.83339, 75, 75, null, 5.7],
  ["NGC 2169", "37 Cluster", 2, 1, "Its stars spell out the number 37", "cluster", 92.10146, 13.96486, 7.2, 7.2, null, 5.9],
  ["NGC 2362", "Tau Canis Majoris Cluster", 2, 1, "Dozens of young stars crowded around bright Tau Canis Majoris", "cluster", 109.67279, -24.95419, 7.2, 7.2, null, 4.1],
  ["NGC 2477", "", 2, 2, "Rich enough to pass for a globular, very low in the south", "cluster", 118.04075, -38.53325, 18.6, 18.6, null, 5.8],
  ["NGC 7789", "Caroline's Rose", 3, 2, "Swirls of faint stars and dark gaps, like a rose from above", "cluster", 359.35025, 56.70828, 25, 25, null, 6.7],
  ["NGC 2419", "Intergalactic Wanderer", 1, 1, "Farther from us than the Magellanic Clouds", "globular", 114.53312, 38.87997, 4.5, 4.5, null, 10.05],
];

export const SIGHTS: Sight[] = ROWS.map(
  ([id, name, look, shoot, note, kind, ra, dec, long, short, pa, mag]): Sight => ({
    id,
    name,
    kind,
    ra,
    dec,
    size: [long, short],
    pa,
    mag,
    look,
    shoot,
    note,
  }),
);

/**
 * The targets with a very bright middle. Its glow lies behind the stars and makes each of them look wider than it is. So
 * the camera is better focused beside one, and what a check of the focus finds there is no proof that it has slipped.
 */
const GLOWING = ["M42", "M31", "M8"];
export const glows = (id: string) => GLOWING.includes(id);
