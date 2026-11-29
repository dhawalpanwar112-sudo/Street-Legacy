export interface DriveInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
  nitro: boolean;
}

export interface OnFootInput {
  moveX: number; // -1 (left) .. +1 (right) relative to screen/camera
  moveY: number; // -1 (back) .. +1 (forward)
  sprint: boolean;
  jump: boolean;
}

export type InputAction =
  | 'camera'
  | 'pause'
  | 'reset'
  | 'headlights'
  | 'enterExit'
  | 'interact'
  | 'horn'
  | 'jump'
  | 'reload'
  | 'aimToggle'
  | 'weaponWheel'
  | 'slot1'
  | 'slot2'
  | 'slot3'
  | 'slot4'
  | 'holster'
  | 'nextWeapon'
  | 'prevWeapon';

export class InputManager {
  private keys = new Set<string>();
  private justPressedActions = new Set<InputAction>();

  // Touch inputs written by mobile HUD
  public touchState: DriveInput = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
  };

  // Virtual joystick vector used for on-foot walking and optional vehicle joystick steering
  public touchJoystick = {
    x: 0, // -1 (left) .. +1 (right)
    y: 0, // -1 (down/back) .. +1 (up/forward)
    sprint: false,
    jump: false,
  };

  public touchCombat = {
    fire: false,
    justFired: false,
    aim: false,
  };

  private prevGamepadButtons: boolean[] = [];

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'Tab',
      ].includes(code)
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      if (code === 'KeyC') this.justPressedActions.add('camera');
      if (code === 'Escape') this.justPressedActions.add('pause');
      if (code === 'KeyR') this.justPressedActions.add('reload');
      if (code === 'Backspace') this.justPressedActions.add('reset');
      if (code === 'KeyH') this.justPressedActions.add('headlights');
      if (code === 'KeyF') this.justPressedActions.add('enterExit');
      if (code === 'KeyE') this.justPressedActions.add('interact');
      if (code === 'KeyG' || code === 'KeyB') this.justPressedActions.add('horn');
      if (code === 'Space') this.justPressedActions.add('jump');
      if (code === 'KeyV') this.justPressedActions.add('aimToggle');
      if (code === 'Tab' || code === 'KeyQ') this.justPressedActions.add('weaponWheel');
      if (code === 'Digit1') this.justPressedActions.add('slot1');
      if (code === 'Digit2') this.justPressedActions.add('slot2');
      if (code === 'Digit3') this.justPressedActions.add('slot3');
      if (code === 'Digit4') this.justPressedActions.add('slot4');
      if (code === 'Digit5' || code === 'KeyX') this.justPressedActions.add('holster');
      if (code === 'BracketRight') this.justPressedActions.add('nextWeapon');
      if (code === 'BracketLeft') this.justPressedActions.add('prevWeapon');
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public clearPendingActions() {
    this.justPressedActions.clear();
  }

  public clearInputs() {
    this.keys.clear();
    this.justPressedActions.clear();
    this.touchState.throttle = 0;
    this.touchState.brake = 0;
    this.touchState.steer = 0;
    this.touchState.handbrake = false;
    this.touchState.nitro = false;
    this.touchJoystick.x = 0;
    this.touchJoystick.y = 0;
    this.touchJoystick.sprint = false;
    this.touchJoystick.jump = false;
    this.touchCombat.fire = false;
    this.touchCombat.justFired = false;
    this.touchCombat.aim = false;
  }

  private onBlur = () => {
    this.clearInputs();
  };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public triggerAction(action: InputAction) {
    this.justPressedActions.add(action);
  }

  public consumeAction(action: InputAction): boolean {
    if (this.justPressedActions.has(action)) {
      this.justPressedActions.delete(action);
      return true;
    }
    return false;
  }

  public getOnFootInput(): OnFootInput {
    const kbFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBack = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;

    let moveX = kbRight - kbLeft; // +1 right, -1 left
    let moveY = kbFwd - kbBack;   // +1 forward, -1 back

    if (Math.hypot(this.touchJoystick.x, this.touchJoystick.y) > 0.08) {
      moveX = this.touchJoystick.x;
      moveY = this.touchJoystick.y;
    }

    let sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchJoystick.sprint;
    let jump = this.keys.has('Space') || this.touchJoystick.jump;

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pad = navigator.getGamepads()?.[0];
      if (pad) {
        const ax0 = Math.abs(pad.axes[0] || 0) > 0.14 ? pad.axes[0] : 0;
        const ax1 = Math.abs(pad.axes[1] || 0) > 0.14 ? -pad.axes[1] : 0;
        if (Math.hypot(ax0, ax1) > Math.hypot(moveX, moveY)) {
          moveX = ax0;
          moveY = ax1;
        }
        if (pad.buttons[0]?.pressed) jump = true;
        if (pad.buttons[2]?.pressed || pad.buttons[7]?.value > 0.4) sprint = true;
        const enterBtn = Boolean(pad.buttons[3]?.pressed);
        if (enterBtn && !this.prevGamepadButtons[3]) {
          this.justPressedActions.add('enterExit');
        }
        this.prevGamepadButtons[3] = enterBtn;
      }
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    return { moveX, moveY, sprint, jump };
  }

  public getDriveInput(): DriveInput {
    // Keyboard
    const kbThrottle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBrake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbLeft =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbRight =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const kbSteer = kbLeft - kbRight; // +1 left, -1 right
    const kbHandbrake = this.keys.has('Space');
    const kbNitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Gamepad API
    let gpThrottle = 0;
    let gpBrake = 0;
    let gpSteer = 0;
    let gpHandbrake = false;
    let gpNitro = false;

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad) {
        const axis0 = Math.abs(pad.axes[0] || 0) > 0.12 ? -pad.axes[0] : 0;
        gpSteer = Math.max(-1, Math.min(1, axis0));
        gpThrottle = pad.buttons[7]?.value || 0; // RT
        gpBrake = pad.buttons[6]?.value || 0; // LT
        gpHandbrake = Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed); // A / X
        gpNitro = Boolean(pad.buttons[1]?.pressed); // B
        const camBtn = Boolean(pad.buttons[3]?.pressed || pad.buttons[5]?.pressed);
        if (camBtn && !this.prevGamepadButtons[3]) {
          this.justPressedActions.add('camera');
        }
        const pauseBtn = Boolean(pad.buttons[9]?.pressed);
        if (pauseBtn && !this.prevGamepadButtons[9]) {
          this.justPressedActions.add('pause');
        }
        this.prevGamepadButtons[3] = camBtn;
        this.prevGamepadButtons[9] = pauseBtn;
      }
    }

    const joySteer = Math.abs(this.touchJoystick.x) > 0.08 ? -this.touchJoystick.x : 0;
    const throttle = Math.max(kbThrottle, this.touchState.throttle, gpThrottle);
    const brake = Math.max(kbBrake, this.touchState.brake, gpBrake);
    let steer = kbSteer;
    if (Math.abs(this.touchState.steer) > Math.abs(steer)) steer = this.touchState.steer;
    if (Math.abs(joySteer) > Math.abs(steer)) steer = joySteer;
    if (Math.abs(gpSteer) > Math.abs(steer)) steer = gpSteer;

    return {
      throttle,
      brake,
      steer: Math.max(-1, Math.min(1, steer)),
      handbrake: kbHandbrake || this.touchState.handbrake || gpHandbrake,
      nitro: kbNitro || this.touchState.nitro || gpNitro,
    };
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
