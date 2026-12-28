export type Vec = { x: number; y: number; z: number }
export type Input = {
  forward: number
  right: number
  jump: boolean
  sprint: boolean
  crouch: boolean
  fire: boolean
  aim: boolean
  reload: boolean
  use: boolean
  pulse?: boolean
}
export type Enemy = Vec & {
  hp: number
  id: number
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
    | 'step'
    | 'jump'
    | 'land'
    | 'impact'
    | 'relay-start'
    | 'pulse'
  pos: Vec
  end?: Vec
  enemyId?: number
  surface?: 'concrete' | 'metal'
  critical?: boolean
}
export type State = {
  assault?: boolean
  player: Vec & {
    yaw: number
    pitch: number
    hp: number
    ammo: number
    reload: number
    sprinting: boolean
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
