/** Where things stand in the small street, how the plane glides past, and how the camera follows. */
export type Pose = [progress: number, px: number, py: number, pz: number, lx: number, ly: number, lz: number]

export const STREET = {
  /** Ground height, measured from the middle of the screen. */
  y: -1.75,
  clinic: -4.6,
  shop: 0,
  hotel: 5,
  /** The paper plane: progress, x, y, z. It glides level above the road, never towards a building. */
  route: [
    [0, -8, 0.95, 3.2],
    [0.16, -5, 0.62, 3.3],
    [0.3, -2.9, 0.7, 3.3],
    [0.45, -0.4, 0.6, 3.3],
    [0.58, 1.7, 0.72, 3.3],
    [0.74, 3.6, 0.66, 3.3],
    [0.9, 5, 0.85, 3.2],
    [1, 6.2, 1, 3.2],
  ] as [number, number, number, number][],
  wide: [
    // Down out of the clouds, past the three buildings, back for the whole street, and in through the clinic's door.
    [0, -8.6, 6.4, 15.5, -4.2, 2.2, 0],
    [0.12, -7.4, 1.6, 7.8, -5.9, 1.4, 0],
    [0.26, -5.4, 1.45, 7.6, -4.1, 1.35, 0],
    [0.37, -2.5, 1.35, 6.9, -1.3, 1.25, 0],
    [0.5, -0.7, 1.4, 7.2, 0.1, 1.35, 0],
    [0.61, 3.2, 1.6, 10, 4.1, 1.95, 0],
    [0.76, 0.5, 2.4, 15.2, 0.55, 2.05, 0],
    [0.87, 0.3, 2.45, 15.6, 0.4, 2.0, 0],
    [0.95, -3.71, 0.86, 4.4, -3.71, 0.78, 0],
    [1, -3.71, 0.8, 1.5, -3.71, 0.78, 0],
  ] as Pose[],
  tall: [
    // On a narrow screen the camera rests in front of each building while its words are shown.
    [0, -7.4, 6.6, 18, -4.5, 2, 0],
    [0.11, -5.2, 2.1, 12.8, -4.6, 1.3, 0],
    [0.31, -4.4, 2, 12.4, -4.6, 1.3, 0],
    [0.4, -0.4, 1.8, 10.8, 0, 0.95, 0],
    [0.55, 0.4, 1.8, 10.8, 0, 0.95, 0],
    [0.66, 4.6, 1.9, 16.2, 5, 1.2, 0],
    [0.86, 5.3, 1.9, 15.8, 5, 1.2, 0],
    [0.95, 5, 0.66, 4.3, 5, 0.34, 0],
    [1, 5, 0.62, 1.7, 5, 0.6, 0],
  ] as Pose[],
}

/** The glass door the camera leaves through: middle x, y, z, then width and height. */
export const EXIT = {
  wide: [STREET.clinic + 0.62, 0.72, 0.03, 0.92, 1.16],
  tall: [STREET.hotel, 0.62, 0.03, 1.36, 0.96],
} as const
