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
  const prevVf = vf;
  const thr = clamp(input.throttle, -1, 1);
  car.braking = !car.wrecked && ((thr < -0.01 && vf > 0.8) || (input.handbrake && Math.abs(vf) > 0.8));

  // --- engine, brakes and drag -------------------------------------
  if (thr > 0.01) {
    if (vf < -0.8) {
      vf = Math.min(0, vf + s.brake * dt * thr);
    } else {
      vf += thr * s.accel * Math.max(0.1, 1 - vf / s.maxSpeed) * dt;
    }
  } else if (thr < -0.01) {
    if (vf > 0.8) {
      // strong, linear brakes so stopping feels immediate but not instant
      vf = Math.max(0, vf - s.brake * dt * -thr);
    } else {
      vf += thr * s.accel * 0.62 * Math.max(0.15, 1 + vf / (s.maxSpeed * 0.3)) * dt;
    }
  }
  // drag + rolling resistance (coasting slows gently)
  vf -= vf * (0.1 + (0.22 * Math.abs(vf)) / s.maxSpeed) * dt;
  if (Math.abs(thr) < 0.05) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.1 * dt);
  if (input.handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), s.brake * 0.32 * dt);
  const flats = Math.min(4, car.flatTyres);
  if (flats > 0) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.5 * flats * dt);
  const speedCap = s.maxSpeed * (1 - 0.16 * flats);
  vf = clamp(vf, -speedCap * 0.34, speedCap);

  // --- speed-sensitive steering -------------------------------------
  const speedAbs = Math.abs(vf);
  const speedFactor = 1 / (1 + speedAbs * s.steerFalloff);
  let steerTarget = clamp(input.steer, -1, 1) * s.steerMax * speedFactor * (1 - 0.12 * flats);
  if (flats > 0 && speedAbs > 1) {
    const pull = (car.tyres[0] ? 1 : 0) - (car.tyres[1] ? 1 : 0);
    steerTarget += pull * 0.026 * Math.min(1, speedAbs / 8) * Math.sign(vf);
  }
  car.steer += clamp(steerTarget - car.steer, -s.steerRate * dt, s.steerRate * dt);

  // --- yaw: bicycle model capped by lateral grip, handbrake loosens the rear
  const hb = input.handbrake && speedAbs > 3;
  const maxLat = (hb ? 16.5 : 10.6) * (car.wrecked ? 0.4 : 1) * (1 - 0.14 * flats);
  let yawTarget = (vf * Math.tan(car.steer)) / s.wheelBase;
  if (hb) yawTarget *= s.driftYaw;
  const yawCap = maxLat / Math.max(speedAbs, 3.6);
  yawTarget = clamp(yawTarget, -yawCap, yawCap);
  const yawResp = hb ? 7.5 : 10;
  car.yawRate += (yawTarget - car.yawRate) * (1 - Math.exp(-yawResp * dt));
  // no spinning on the spot: yaw rate always needs rolling speed
  if (speedAbs < 0.35) car.yawRate *= Math.exp(-14 * dt);
  // keep the car pointing roughly where it travels when sliding a lot: controllable drift, not a spin
  if (Math.abs(vl) > 2.6 && speedAbs > 4 && !hb) {
    const travelYaw = Math.atan2(car.vx, car.vz);
    const align = Math.atan2(Math.sin(travelYaw - car.yaw), Math.cos(travelYaw - car.yaw));
    car.yawRate += clamp(align, -0.4, 0.4) * 1.8 * dt;
  }
  const prevYaw = car.yaw;
  car.yaw += car.yawRate * dt;
  void prevYaw;

  // --- project world velocity into the new frame and apply lateral grip
  const wvx = fx * vf + rx * vl;
  const wvz = fz * vf + rz * vl;
  const nfx = Math.sin(car.yaw);
  const nfz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw);
  const nrz = -Math.sin(car.yaw);
  let vf2 = wvx * nfx + wvz * nfz;
  let vl2 = wvx * nrx + wvz * nrz;
  const flatGrip = Math.pow(0.74, flats);
  const speedRatio = clamp(Math.abs(vf2) / s.maxSpeed, 0, 1);
  const grip = (car.wrecked ? 1.4 : hb ? s.handbrakeGrip : s.grip * (1 - 0.28 * speedRatio)) * flatGrip;
  // pass 11: pinning the throttle through a corner loosens the rear a little on the tail-happy cars
  // (power-on drift), while steady throttle keeps full grip
  const looseRear = !hb && thr > 0.85 && speedRatio > 0.4 && s.driftYaw >= 1.7 ? 0.93 : 1;
  vl2 *= Math.exp(-grip * looseRear * dt);
  // a drifting car scrubs some speed
  if (Math.abs(vl2) > 3) vf2 *= Math.exp(-0.18 * dt);
  car.vx = nfx * vf2 + nrx * vl2;
  car.vz = nfz * vf2 + nrz * vl2;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.vf = vf2;
  car.vl = vl2;
  const longAcc = (vf2 - prevVf) / Math.max(dt, 0.001);
  const latAcc = vf2 * car.yawRate;

  // --- weight transfer: dive under braking, squat under power, roll in corners.
  // Heavier cars (big mass) dive, squat and lean more; light sports cars stay flatter.
  const comp = 0.72 + s.mass * 0.22;
  const rollT = clamp(-latAcc * s.rollGain, -0.12, 0.12);
  const pitchT = clamp(-longAcc * 0.0022 * comp, -0.055 * comp, 0.07 * comp);
  car.roll += (rollT - car.roll) * Math.min(1, 7.5 * dt);
  car.pitch += (pitchT - car.pitch) * Math.min(1, 6.5 * dt);
  // light suspension spring so the body settles after dive/squat instead of sticking
  const heaveTarget = clamp(longAcc * 0.00065 * comp, -0.04, 0.034);
  car.heaveV += ((heaveTarget - car.heave) * 90 - car.heaveV * 11) * dt;
  car.heave = clamp(car.heave + car.heaveV * dt, -0.06, 0.06);
  const slip = Math.abs(vl2);
  car.slipK += (clamp(slip / 8, 0, 1) - car.slipK) * Math.min(1, 8 * dt);
  return { slip };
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
        // pass 11: the body jolts on the suspension when the car thuds into a wall
        car.heaveV -= Math.min(0.4, im * 0.035);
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
  car.heave *= Math.exp(-3 * dt);
  if (car.speed > 0.4) resolveCarWorld(car, world);
  if (car.speed < 0.2) {
    car.vx = 0;
    car.vz = 0;
  }
}
