export type Vec = { x: number; y: number; z: number }
export type Input = {
  forward: number
  right: number
  jump: boolean
  sprint: boolean
  prone?: boolean
  crouch: boolean
  fire: boolean
  aim: boolean
  reload: boolean
  use: boolean
  pulse?: boolean
}
export type Stance = 'stand' | 'slide' | 'crouch' | 'prone'
export type Enemy = Vec & {
  stance?: Stance
  crouchBlend?: number
  slideBlend?: number
  proneBlend?: number
  reloading?: number
  aimPitch?: number
  hp: number
  id: number
  ally?: boolean
  facing?: number
  kind?: 'standard' | 'scout' | 'heavy'
  stunned?: number
  lock?: { x: number; z: number }
}
export type EventFX = {
  kind:
    | 'fire'
    | 'hit'
    | 'kill'
    | 'damage'
    | 'use'
    | 'reload'
    | 'enemy'
    | 'slide'
    | 'step'
    | 'jump'
    | 'land'
    | 'impact'
    | 'relay-start'
    | 'pulse'
  pos: Vec
  end?: Vec
  enemyId?: number
  normal?: Vec
  surface?: 'concrete' | 'metal'
  critical?: boolean
}
export type State = {
  match?: {
    blue: number
    red: number
    limit: number
    respawn: number
    deaths: number
  }
  assault?: boolean
  player: Vec & {
    weapon?: number
    operator?: number
    yaw: number
    pitch: number
    hp: number
    ammo: number
    reload: number
    sprinting: boolean
    stance?: Stance
    diving: boolean
  }
  enemies: Enemy[]
  stage: number
  time: number
  kills: number
  relayActive: boolean
  relayTime: number
  relayDuration: number
  streakCharge: number
  streakReady: boolean
  pulseTime: number
  status: 'playing' | 'dead' | 'won'
  events: EventFX[]
}
// player.y = eye height, yaw 0 faces -Z, positive yaw looks left, pitch positive up.
// sim.ts exports create(difficulty: number):State (0/1/2), retry(state:State):State, step(state:State,input:Input,dt:number):void. events cleared each step. 24 rounds. stage 0..2 indexes goals.
