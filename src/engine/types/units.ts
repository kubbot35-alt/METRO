declare const brandSymbol: unique symbol;

export type Brand<TValue, TBrand extends string> = TValue & {
  readonly [brandSymbol]: TBrand;
};

export type Meters = Brand<number, 'Meters'>;
export type MetersPerSecond = Brand<number, 'MetersPerSecond'>;
export type KilometersPerHour = Brand<number, 'KilometersPerHour'>;
export type Seconds = Brand<number, 'Seconds'>;
export type Radians = Brand<number, 'Radians'>;
export type CurvatureRadPerM = Brand<number, 'CurvatureRadPerM'>;
export type Volts = Brand<number, 'Volts'>;
export type Celsius = Brand<number, 'Celsius'>;

export function asMeters(value: number): Meters {
  return value as Meters;
}

export function asMetersPerSecond(value: number): MetersPerSecond {
  return value as MetersPerSecond;
}

export function asKilometersPerHour(value: number): KilometersPerHour {
  return value as KilometersPerHour;
}

export function asSeconds(value: number): Seconds {
  return value as Seconds;
}

export function asRadians(value: number): Radians {
  return value as Radians;
}

export function asCurvatureRadPerM(value: number): CurvatureRadPerM {
  return value as CurvatureRadPerM;
}

export function asVolts(value: number): Volts {
  return value as Volts;
}

export function asCelsius(value: number): Celsius {
  return value as Celsius;
}

export function mpsToKmh(speedMps: number): KilometersPerHour {
  return asKilometersPerHour(speedMps * 3.6);
}

export function kmhToMps(speedKmh: number): MetersPerSecond {
  return asMetersPerSecond(speedKmh / 3.6);
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
