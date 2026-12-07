import { geoPath } from 'd3-geo';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { feature } from 'topojson-client';
import atlas from 'us-atlas/states-albers-10m.json' with { type: 'json' };
import { STATE_NAMES, STATES, type Jurisdiction } from '$lib/schema';

export type StateShape = { state: Jurisdiction; d: string };

const BY_NAME = new Map(STATES.map((s) => [STATE_NAMES[s], s]));

let shapes: StateShape[] | undefined;

/**
 * SVG paths for each state, from US Census boundaries (us-atlas, already
 * projected to Albers USA in a 975×610 box). Computed once.
 */
export function stateShapes(): StateShape[] {
	if (shapes) return shapes;
	const topo = atlas as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
	const path = geoPath().digits(0);
	shapes = feature(topo, topo.objects.states).features.map((f) => {
		const state = BY_NAME.get(f.properties.name);
		if (!state) throw new Error(`us-atlas state not in STATES: ${f.properties.name}`);
		return { state, d: path(f) ?? '' };
	});
	return shapes;
}
