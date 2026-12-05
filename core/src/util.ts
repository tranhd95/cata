/** Rounds halves to the even neighbour, so that conversions between stored and shown values agree. */
export function roundHalfEven(x: number): number {
	const floor = Math.floor(x);
	if (x - floor !== 0.5) return Math.round(x);
	return floor % 2 === 0 ? floor : floor + 1;
}
