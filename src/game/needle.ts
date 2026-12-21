/* Public surface of the Needle Engine layer, imported by the game modules. */
export * from './needleMath';
export * from './needleCore';
export * from './needleMesh';

export type { PhysicsAggregate } from './physics';
/** Dynamic body shape hint for the built-in prop physics. */
export const PhysicsShapeType = { BOX: 0, CYLINDER: 1, SPHERE: 2 } as const;
