import type { Car, CarInput } from './car';
import { clamp } from './constants';
import type { World } from './world';

/**
 * Arcade-sim car step: a grip-limited bicycle model with slip, handbrake drifts and reverse.
 * yaw = heading, forward = (sin yaw, cos yaw), right = (cos yaw, -sin yaw).
 * steer > 0 turns right.
 */
export function stepCar(car: Car, input: CarInput, dt: number): { slip: number } {
  const s = car.spec;
  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const rx = Math.cos(car.yaw);
  const rz = -Math.sin(car.yaw);
  let vf = car.vx * fx + car.vz * fz;
  let vl = car.vx * rx + car.vz * rz;
  const thr = clamp(input.throttle, -1, 1);
  car.braking = !car.wrecked && ((thr < -0.01 && vf > 0.8) || (input.handbrake && Math.abs(vf) > 0.8));
  let accelPitch = 0;

  if (thr > 0.01) {
    if (vf < -0.8) {
      vf = Math.min(0, vf + s.brake * dt * thr);
      accelPitch = 0.03;
    } else {
      vf += thr * s.accel * Math.max(0.1, 1 - vf / s.maxSpeed) * dt;
      accelPitch = -0.022;
    }
  } else if (thr < -0.01) {
    if (vf > 0.8) {
      vf = Math.max(0, vf + s.brake * dt * thr);
      accelPitch = 0.035;
    } else {
      vf += thr * s.accel * 0.62 * Math.max(0.15, 1 + vf / (s.maxSpeed * 0.3)) * dt;
      accelPitch = 0.012;
    }
  }
  // drag + rolling resistance
  vf -= vf * (0.16 + (0.24 * Math.abs(vf)) / s.maxSpeed) * dt;
  if (Math.abs(thr) < 0.05) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.5 * dt);
  if (input.handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), s.brake * 0.62 * dt);
  const flats = Math.min(4, car.flatTyres);
  if (flats > 0) {
    // flat tyres scrub speed off and lower the top speed
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.5 * flats * dt);
  }
  const speedCap = s.maxSpeed * (1 - 0.16 * flats);
  vf = clamp(vf, -speedCap * 0.34, speedCap);

  // steering angle, reduced at speed
  const speedFactor = 1 / (1 + Math.abs(vf) * 0.03);
  let steerTarget = clamp(input.steer, -1, 1) * s.steerMax * speedFactor * (1 - 0.12 * flats);
  if (flats > 0 && Math.abs(vf) > 1) {
    // a flat front tyre drags the car toward its side
    const pull = (car.tyres[0] ? 1 : 0) - (car.tyres[1] ? 1 : 0);
    steerTarget += pull * 0.026 * Math.min(1, Math.abs(vf) / 8) * Math.sign(vf);
  }
  const steerRate = 4.4;
  car.steer += clamp(steerTarget - car.steer, -steerRate * dt, steerRate * dt);

  // yaw rate from the bicycle model, capped by available lateral grip
  const maxLat = (input.handbrake ? 15.5 : 10.8) * (car.wrecked ? 0.4 : 1) * (1 - 0.14 * flats);
  let yawTarget = (vf * Math.tan(car.steer)) / s.wheelBase;
  const yawCap = maxLat / Math.max(Math.abs(vf), 3.6);
  yawTarget = clamp(yawTarget, -yawCap, yawCap);
  car.yawRate += (yawTarget - car.yawRate) * (1 - Math.exp(-9 * dt));
  if (Math.abs(vf) < 0.3) car.yawRate *= Math.exp(-12 * dt);
  car.yaw += car.yawRate * dt;

  // world velocity built in the old frame, then re-projected into the new frame
  const wvx = fx * vf + rx * vl;
  const wvz = fz * vf + rz * vl;
  const nfx = Math.sin(car.yaw);
  const nfz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw);
  const nrz = -Math.sin(car.yaw);
  const vf2 = wvx * nfx + wvz * nfz;
  let vl2 = wvx * nrx + wvz * nrz;
  const flatGrip = Math.pow(0.74, flats);
  const grip = (car.wrecked ? 1.4 : input.handbrake ? 1.45 : s.grip * (1 - 0.3 * clamp(Math.abs(vf2) / s.maxSpeed, 0, 1))) * flatGrip;
  vl2 *= Math.exp(-grip * dt);

  car.vx = nfx * vf2 + nrx * vl2;
  car.vz = nfz * vf2 + nrz * vl2;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.vf = vf2;
  car.vl = vl2;

  // body roll and pitch
  const rollT = clamp(-car.steer * car.vf * 0.0085, -0.085, 0.085);
  car.roll += (rollT - car.roll) * Math.min(1, 7 * dt);
  car.pitch += (accelPitch - car.pitch) * Math.min(1, 5 * dt);
  return { slip: Math.abs(vl2) };
}

/** Collide the car (two circles along its length) with buildings and the world edge. */
export function resolveCarWorld(car: Car, world: World): { impact: number; nx: number; nz: number } {
  const s = car.spec;
  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const r = s.width * 0.5;
  const off = s.length * 0.25;
  let impact = 0;
  let nx = 0;
  let nz = 0;
  for (let k = 0; k < 2; k++) {
    const sign = k === 0 ? 1 : -1;
    const cx = car.x + fx * off * sign;
    const cz = car.z + fz * off * sign;
    const res = world.collideCircle(cx, cz, r);
    if (!res.hit) continue;
    car.x += res.x - cx;
    car.z += res.z - cz;
    const len = Math.hypot(res.nx, res.nz);
    if (len > 1e-5) {
      const ax = res.nx / len;
      const az = res.nz / len;
      const vn = car.vx * ax + car.vz * az;
      if (vn < 0) {
        const im = -vn;
        // almost no bounce: the car thuds into the wall and slides along it
        car.vx -= ax * vn * 1.03;
        car.vz -= az * vn * 1.03;
        car.vx *= 0.9;
        car.vz *= 0.9;
        car.yawRate *= 0.6;
        if (im > impact) {
          impact = im;
          nx = ax;
          nz = az;
        }
      }
    }
  }
  return { impact, nx, nz };
}

/** Wrecked car coasting to a stop. */
export function stepPhysicsCar(car: Car, dt: number, world: World) {
  const damp = Math.exp(-2.4 * dt);
  car.braking = false;
  car.vx *= damp;
  car.vz *= damp;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.vf *= damp;
  car.steer *= Math.exp(-3 * dt);
  car.roll *= Math.exp(-2 * dt);
  if (car.speed > 0.4) resolveCarWorld(car, world);
  if (car.speed < 0.2) {
    car.vx = 0;
    car.vz = 0;
  }
}
