import { weaponOf } from "./loadout";
import type { Input, State } from "./types";

// Presentation only: never alters player location, orientation, hit detection, or timings.
export const AIM_TRANSITION_SECONDS = 0.185;
const clamp = (v: number, lower: number, upper: number) =>
  Math.max(lower, Math.min(upper, v));
const approach = (v: number, dst: number, step: number) =>
  v + clamp(dst - v, -step, step);
const damp = (v: number, dst: number, dt: number, speed: number) =>
  v + (dst - v) * (1 - Math.exp(-speed * dt));
const smooth = (v: number) => v * v * (3 - 2 * v);
const angleDelta = (a: number, b: number) =>
  Math.atan2(Math.sin(a - b), Math.cos(a - b));

type Player = State["player"];
type Pose = {
  ads: number;
  sprint: number;
  dive: number;
  stride: number;
  drive: number;
  bobX: number;
  bobY: number;
  swayX: number;
  swayY: number;
  cameraBob: number;
  cameraKick: number;
  cameraYaw: number;
  kick: number;
  flash: boolean;
  fov: number;
};

/** A frame-rate-independent, allocation-free view pose. ADS holds at the exact sight alignment. */
export function viewMotion() {
  const pose: Pose = {
    ads: 0,
    sprint: 0,
    dive: 0,
    stride: 0,
    drive: 0,
    bobX: 0,
    bobY: 0,
    swayX: 0,
    swayY: 0,
    cameraBob: 0,
    cameraKick: 0,
    cameraYaw: 0,
    kick: 0,
    flash: false,
    fov: 70,
  };
  let aim = 0,
    sprint = 0,
    dive = 0,
    stride = 0,
    moving = 0,
    swayX = 0,
    swayY = 0,
    direction = 1,
    kick = 0,
    flash = 0,
    lastX = 0,
    lastZ = 0,
    lastYaw = 0,
    lastPitch = 0,
    sampled = false;

  function update(
    p: Player,
    input: Input,
    seconds: number,
    reduced: boolean,
  ): Pose {
    const dt = clamp(seconds, 0, 0.1);
    const canAim = input.aim && !p.reload && !p.sprinting && !p.diving;
    aim = approach(
      aim,
      Number(canAim),
      dt / (p.weapon ? weaponOf(p).ads : AIM_TRANSITION_SECONDS),
    );
    sprint = approach(sprint, Number(p.sprinting), dt / 0.19);
    dive = approach(dive, Number(p.diving), dt / 0.13);
    pose.ads = smooth(aim);
    pose.sprint = smooth(sprint) * (1 - pose.ads);
    pose.dive = smooth(dive) * (1 - pose.ads);

    const distance = sampled ? Math.hypot(p.x - lastX, p.z - lastZ) : 0;
    const speed = dt > 0 && distance < 1.5 ? distance / dt : 0;
    const pace = clamp(speed / 4.6, 0, 1);
    moving = damp(moving, pace, dt, 12);
    if (distance < 1.5) stride += distance * (2.1 - 0.56 * pose.sprint);
    pose.stride = stride;
    pose.drive = reduced ? 0 : moving * pose.sprint;
    const yaw = sampled && dt > 0 ? angleDelta(p.yaw, lastYaw) / dt : 0;
    const pitch = sampled && dt > 0 ? angleDelta(p.pitch, lastPitch) / dt : 0;
    swayX = damp(swayX, clamp(yaw * 0.003, -0.024, 0.024), dt, 15);
    swayY = damp(swayY, clamp(-pitch * 0.0026, -0.017, 0.017), dt, 15);
    lastX = p.x;
    lastZ = p.z;
    lastYaw = p.yaw;
    lastPitch = p.pitch;
    sampled = true;

    // Reduce motion eliminates incidental movement and camera recoil, while preserving state poses.
    const amplitude = reduced ? 0 : (1 - pose.ads) * (1 - pose.dive);
    pose.bobX = Math.sin(stride) * moving * amplitude * 0.012;
    pose.bobY = Math.sin(stride * 2) * moving * amplitude * 0.008;
    pose.swayX = swayX * amplitude;
    pose.swayY = swayY * amplitude;
    pose.cameraBob = pose.bobY * 0.44;
    pose.kick = reduced ? 0 : kick * weaponOf(p).recoil;
    pose.cameraKick = pose.kick * (0.012 - pose.ads * 0.007);
    pose.cameraYaw = direction * pose.cameraKick * 0.35;
    pose.flash = flash > 0;
    pose.fov =
      70 - (70 - weaponOf(p).zoom) * pose.ads + (reduced ? 0 : 3 * pose.sprint);
    kick *= Math.exp(-dt * 22);
    flash = Math.max(0, flash - dt);
    return pose;
  }

  return {
    update,
    fire() {
      direction *= -1;
      kick = 1;
      flash = 0.045;
    },
    reset() {
      aim = sprint = dive = stride = moving = swayX = swayY = kick = flash = 0;
      direction = 1;
      sampled = false;
    },
  };
}
