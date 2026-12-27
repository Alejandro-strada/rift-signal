import { expect, test } from "vitest";
import { AIM_TRANSITION_SECONDS, viewMotion } from "./view-motion";
import type { Input, State } from "./types";

const idle: Input = {
  forward: 0,
  right: 0,
  jump: false,
  sprint: false,
  crouch: false,
  fire: false,
  aim: false,
  reload: false,
  use: false,
};
const player = (): State["player"] => ({
  x: 0,
  y: 1.65,
  z: 0,
  yaw: 0,
  pitch: 0,
  hp: 100,
  ammo: 24,
  reload: 0,
  sprinting: false,
  diving: false,
});

test("the 185ms ADS transition is independent of frame rate and reaches exact alignment", () => {
  const p = player();
  for (const rate of [30, 60, 120, 144]) {
    const m = viewMotion();
    let pose = m.update(p, idle, 0, false);
    for (let i = 0; i < Math.ceil(AIM_TRANSITION_SECONDS * rate); i++) {
      pose = m.update(p, { ...idle, aim: true }, 1 / rate, false);
    }
    expect(pose.ads).toBe(1);
    expect(pose.fov).toBe(54);
    expect(pose.swayX).toBe(0);
  }
});

test("reversal during aiming is continuous; sprint and dive suppress aiming", () => {
  const p = player(),
    m = viewMotion();
  const before = m.update(p, { ...idle, aim: true }, 0.09, false).ads;
  const after = m.update(p, idle, 0.01, false).ads;
  expect(before).toBeGreaterThan(after);
  expect(after).toBeGreaterThan(0);
  p.sprinting = true;
  for (let i = 0; i < 20; i++)
    m.update(p, { ...idle, aim: true }, 1 / 60, false);
  expect(m.update(p, { ...idle, aim: true }, 0, false).sprint).toBe(1);
  expect(m.update(p, { ...idle, aim: true }, 0, false).ads).toBe(0);
  p.sprinting = false;
  p.diving = true;
  for (let i = 0; i < 20; i++)
    m.update(p, { ...idle, aim: true }, 1 / 60, false);
  expect(m.update(p, idle, 0, false).dive).toBe(1);
});

test("look sway, figure-eight motion and fire feedback never mutate simulation state", () => {
  const p = player(),
    m = viewMotion();
  m.update(p, idle, 1 / 60, false);
  p.yaw = 0.06;
  p.pitch = 0.04;
  p.z = -0.08;
  const before = { ...p };
  m.fire();
  const pose = m.update(p, { ...idle, forward: 1 }, 1 / 60, false);
  expect(pose.swayX).not.toBe(0);
  expect(pose.swayY).not.toBe(0);
  expect(pose.bobX).not.toBe(0);
  expect(pose.bobY).not.toBe(0);
  expect(pose.cameraKick).toBeGreaterThan(0);
  expect(pose.cameraYaw).toBeLessThan(0);
  expect(pose.flash).toBe(true);
  expect(p).toEqual(before);
  for (let i = 0; i < 60; i++) m.update(p, idle, 1 / 60, false);
  expect(m.update(p, idle, 0, false).cameraKick).toBeLessThan(0.0001);
  expect(m.update(p, idle, 0, false).flash).toBe(false);
});

test("reduced motion and resets remove incidental movement without disabling aiming", () => {
  const p = player(),
    m = viewMotion();
  m.update(p, idle, 1 / 60, false);
  p.z = -0.1;
  p.yaw = 0.15;
  m.fire();
  const reduced = m.update(p, idle, 1 / 60, true);
  expect(reduced.bobX).toBe(0);
  expect(reduced.bobY).toBe(0);
  expect(Math.abs(reduced.swayX)).toBe(0);
  expect(reduced.cameraKick).toBe(0);
  expect(Math.abs(reduced.cameraYaw)).toBe(0);
  expect(reduced.flash).toBe(true);
  for (let i = 0; i < 15; i++)
    m.update(p, { ...idle, aim: true }, 1 / 60, true);
  expect(m.update(p, idle, 0, true).fov).toBe(54);
  m.reset();
  expect(m.update(p, idle, 0, false).fov).toBe(70);
  expect(m.update(p, idle, 0, false).kick).toBe(0);
});
