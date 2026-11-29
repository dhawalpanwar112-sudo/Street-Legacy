import * as THREE from 'three';
import { STORY_MISSIONS } from '../data/missions';
import { getGroundHeight, ROAD_PATHS } from '../data/worldMap';
import { ActiveNpcDialogue, NpcInteractionState, StoryMission } from '../types';

interface SidewalkSpline {
  curve: THREE.CatmullRomCurve3;
  length: number;
  closed: boolean;
  sidewalkOffset: number;
}

type CitizenBehavior = 'walk' | 'idle_pause' | 'phone_check';

interface PedestrianAgent {
  id: string;
  name: string;
  role: string;
  district: string;
  splineIdx: number;
  fixedPose?: { x: number; z: number; yaw: number };
  t: number;
  dir: 1 | -1;
  side: 1 | -1;
  speedMs: number;
  walkPhase: number;
  behavior: CitizenBehavior;
  behaviorTimer: number;
  fleeTimer: number;
  flinchTimer: number;
  knockTimer: number;
  talkingTimer: number;
  greetWaveTimer: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  displayYaw: number;
  group: THREE.Group;
  head: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

interface MissionGiverNpc {
  id: string;
  mission: StoryMission;
  name: string;
  role: string;
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  currentYaw: number;
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  beaconDiamond: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  talking: boolean;
}

const SHIRT_PALETTE = [
  0x38bdf8, 0xf43f5e, 0x10b981, 0xf59e0b, 0xa855f7, 0xe2e8f0, 0xf97316, 0x14b8a6, 0x6366f1,
];
const PANTS_PALETTE = [0x1e293b, 0x334155, 0x0f172a, 0x475569, 0x3f3f46];
const SKIN_PALETTE = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
const HAIR_PALETTE = [0x0f172a, 0x292524, 0x78350f, 0x52525b, 0xd97706];
const ACCENT_PALETTE = [0xef4444, 0x0284c7, 0x059669, 0xd97706, 0x111827];

const CITIZEN_PROFILES = [
  { name: 'Liam Park', role: 'Metro Commuter', district: 'Solis Metro' },
  { name: 'Sofia Morales', role: 'Street Photographer', district: 'Solis Plaza' },
  { name: 'Tariq Hassan', role: 'Logistics Courier', district: 'Central Avenue' },
  { name: 'Chloe Bennett', role: 'Paddock Mechanic', district: 'Horizon Boulevard' },
  { name: 'Noah Takahashi', role: 'Audio Producer', district: 'Solis Metro' },
  { name: 'Aria Patel', role: 'Cafe Regular', district: 'Solis Central' },
  { name: 'Lucas Weber', role: 'Night Runner', district: 'City Ring' },
  { name: 'Maya Okafor', role: 'Auto Journalist', district: 'Horizon Boulevard' },
  { name: 'Owen Gallagher', role: 'Precinct Paralegal', district: 'North-East Central' },
  { name: 'Elena Novak', role: 'Bike Messenger', district: 'Metro Inner Loop' },
  { name: 'Zane Alvarez', role: 'Sound Engineer', district: 'Solis Plaza' },
  { name: 'Hana Kimura', role: 'Streetwear Buyer', district: 'Horizon Boulevard' },
  { name: 'Caleb Foster', role: 'Range Instructor', district: 'Tactical District' },
  { name: 'Nora Lindholm', role: 'City Architect', district: 'Lakeside Parkway' },
  { name: 'Darius Brooks', role: 'Espresso Barista', district: 'Central Avenue' },
  { name: 'Kira Solberg', role: 'Midnight DJ', district: 'Solis Lounge' },
];

const CITIZEN_GREETINGS = [
  'Busy day in Solis City. Watch the crosswalks when supercars start blasting through Central Ave.',
  'Heard Ironclad Arms just restocked rifles and ballistic armor down on Solis Central Ave.',
  'If the cops light up behind you, duck into Solis Police Precinct to settle fines or Solis Metro Lounge to clear heat.',
  'Drivers have been testing top speed past Horizon Boulevard all morning. Sounds unreal echoing off the towers.',
  'Keep an eye out for crew contacts around town—glowing beacons mark high-paying courier and tactical contracts.',
  'Maya over at Solis 24/7 Mart keeps the freshest espresso on Central Ave if you need to sprint longer.',
  'Seen folks inspecting custom driver jackets inside Horizon Streetwear all afternoon.',
  'Solis Tactical Firing Range across the plaza stays open 24/7 for live weapon testing and ammo pickups.',
];

const STOREFRONT_AMBIENT_SPOTS: Array<{ x: number; z: number; yaw: number; behavior: CitizenBehavior }> = [
  { x: 12.2, z: -34.0, yaw: -Math.PI * 0.65, behavior: 'phone_check' },
  { x: -12.2, z: -34.0, yaw: Math.PI * 0.65, behavior: 'idle_pause' },
  { x: -12.5, z: -22.0, yaw: 0.4, behavior: 'idle_pause' },
  { x: 38.0, z: 12.5, yaw: Math.PI * 0.9, behavior: 'phone_check' },
  { x: -39.0, z: -12.5, yaw: 0.25, behavior: 'idle_pause' },
  { x: 14.5, z: -110.5, yaw: -Math.PI * 0.45, behavior: 'phone_check' },
];

export class PedestrianManager {
  private root = new THREE.Group();
  private splines: SidewalkSpline[] = [];
  private agents: PedestrianAgent[] = [];
  private missionGivers: MissionGiverNpc[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private visible = true;
  private renderCulled = false;
  private activeDialogueNpcId: string | null = null;
  private _pt = new THREE.Vector3();
  private _tan = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);

    const routeIds = [
      { id: 'metro_ns', offset: 11.4, count: 10 },
      { id: 'metro_ew', offset: 11.4, count: 10 },
      { id: 'city_ring', offset: 9.8, count: 12 },
      { id: 'suburb_parkway', offset: 9.2, count: 6 },
    ];

    const torsoGeo = new THREE.BoxGeometry(0.38, 0.48, 0.22);
    const jacketTrimGeo = new THREE.BoxGeometry(0.4, 0.14, 0.24);
    const headGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const hairGeo = new THREE.BoxGeometry(0.24, 0.09, 0.24);
    const capBrimGeo = new THREE.BoxGeometry(0.23, 0.04, 0.14);
    const visorGeo = new THREE.BoxGeometry(0.21, 0.055, 0.04);
    const bagGeo = new THREE.BoxGeometry(0.26, 0.34, 0.13);
    const phoneGeo = new THREE.BoxGeometry(0.06, 0.1, 0.02);
    const cupGeo = new THREE.CylinderGeometry(0.045, 0.036, 0.11, 8);
    const limbGeo = new THREE.BoxGeometry(0.12, 0.46, 0.12);
    limbGeo.translate(0, -0.21, 0);
    const legGeo = new THREE.BoxGeometry(0.14, 0.62, 0.14);
    legGeo.translate(0, -0.3, 0);
    const shadowGeo = new THREE.CircleGeometry(0.38, 10);
    shadowGeo.rotateX(-Math.PI / 2);
    const diamondGeo = new THREE.OctahedronGeometry(0.22, 0);
    const giverPadGeo = new THREE.RingGeometry(0.55, 0.72, 20);
    giverPadGeo.rotateX(-Math.PI / 2);

    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x02040a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const phoneMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const sunglassesMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.16,
      metalness: 0.65,
    });
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5,
    });
    const shirtMats = SHIRT_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }));
    const pantsMats = PANTS_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
    const skinMats = SKIN_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    const hairMats = HAIR_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }));
    const accentMats = ACCENT_PALETTE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));

    this.disposables.push(
      torsoGeo,
      jacketTrimGeo,
      headGeo,
      hairGeo,
      capBrimGeo,
      visorGeo,
      bagGeo,
      phoneGeo,
      cupGeo,
      limbGeo,
      legGeo,
      shadowGeo,
      diamondGeo,
      giverPadGeo,
      shadowMat,
      phoneMat,
      sunglassesMat,
      cupMat,
      ...shirtMats,
      ...pantsMats,
      ...skinMats,
      ...hairMats,
      ...accentMats
    );

    let idxCounter = 0;
    for (const cfg of routeIds) {
      const road = ROAD_PATHS.find((r) => r.id === cfg.id);
      if (!road) continue;
      const curve = new THREE.CatmullRomCurve3(
        road.points.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        road.closed,
        'catmullrom',
        0.35
      );
      const splineIdx = this.splines.length;
      this.splines.push({
        curve,
        length: curve.getLength(),
        closed: road.closed,
        sidewalkOffset: cfg.offset,
      });

      for (let i = 0; i < cfg.count; i++) {
        idxCounter++;
        const shirtMat = shirtMats[idxCounter % shirtMats.length];
        const pantsMat = pantsMats[(idxCounter * 3) % pantsMats.length];
        const skinMat = skinMats[idxCounter % skinMats.length];
        const hairMat = hairMats[(idxCounter * 5) % hairMats.length];
        const accMat = accentMats[(idxCounter * 7) % accentMats.length];
        const profile = CITIZEN_PROFILES[idxCounter % CITIZEN_PROFILES.length];

        const group = new THREE.Group();
        const heightScale = 0.94 + ((idxCounter * 17) % 15) * 0.01;
        group.scale.set(0.96 + (idxCounter % 3) * 0.04, heightScale, 0.96 + (idxCounter % 3) * 0.04);

        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.position.y = 0.03;
        shadow.userData.skipAO = true;
        group.add(shadow);

        const torso = new THREE.Mesh(torsoGeo, shirtMat);
        torso.position.y = 0.96;
        group.add(torso);

        // Varied jacket collar/stripe or backpack
        if (idxCounter % 2 === 0) {
          const trim = new THREE.Mesh(jacketTrimGeo, accMat);
          trim.position.y = 1.12;
          group.add(trim);
        }
        if (idxCounter % 3 === 1) {
          const bag = new THREE.Mesh(bagGeo, accMat);
          bag.position.set(0, 0.98, -0.17);
          group.add(bag);
        }

        const head = new THREE.Mesh(headGeo, skinMat);
        head.position.y = 1.35;
        group.add(head);

        if (idxCounter % 3 === 0) {
          // Baseball cap
          const cap = new THREE.Mesh(hairGeo, accMat);
          cap.position.set(0, 0.11, 0);
          const brim = new THREE.Mesh(capBrimGeo, accMat);
          brim.position.set(0, 0.07, 0.14);
          head.add(cap, brim);
        } else {
          const hair = new THREE.Mesh(hairGeo, hairMat);
          hair.position.set(0, 0.1, -0.01);
          head.add(hair);
        }
        if (idxCounter % 3 === 1) {
          const shades = new THREE.Mesh(visorGeo, sunglassesMat);
          shades.position.set(0, 0.02, 0.115);
          head.add(shades);
        }

        const leftArm = new THREE.Mesh(limbGeo, shirtMat);
        leftArm.position.set(0.25, 1.15, 0);
        if (idxCounter % 5 === 2) {
          const cup = new THREE.Mesh(cupGeo, cupMat);
          cup.position.set(0, -0.43, 0.06);
          leftArm.add(cup);
        }
        const rightArm = new THREE.Mesh(limbGeo, shirtMat);
        rightArm.position.set(-0.25, 1.15, 0);
        if (idxCounter % 4 === 0) {
          const phone = new THREE.Mesh(phoneGeo, phoneMat);
          phone.position.set(0, -0.4, 0.07);
          rightArm.add(phone);
        }
        const leftLeg = new THREE.Mesh(legGeo, pantsMat);
        leftLeg.position.set(0.1, 0.72, 0);
        const rightLeg = new THREE.Mesh(legGeo, pantsMat);
        rightLeg.position.set(-0.1, 0.72, 0);

        group.add(leftArm, rightArm, leftLeg, rightLeg);
        this.root.add(group);

        const agent: PedestrianAgent = {
          id: `citizen_${idxCounter}`,
          name: profile.name,
          role: profile.role,
          district: profile.district,
          splineIdx,
          t: (i + 0.25) / cfg.count,
          dir: i % 2 === 0 ? 1 : -1,
          side: i % 3 === 0 ? 1 : -1,
          speedMs: 1.32 + (i % 4) * 0.22,
          walkPhase: i * 1.1,
          behavior: i % 5 === 0 ? 'phone_check' : 'walk',
          behaviorTimer: 4 + (i % 5) * 2.5,
          fleeTimer: 0,
          flinchTimer: 0,
          knockTimer: 0,
          talkingTimer: 0,
          greetWaveTimer: 0,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          displayYaw: 0,
          group,
          head,
          leftLeg,
          rightLeg,
          leftArm,
          rightArm,
        };
        this.syncSplinePose(agent);
        agent.displayYaw = agent.yaw;
        agent.group.position.set(agent.x, agent.y, agent.z);
        agent.group.rotation.y = agent.displayYaw;
        this.agents.push(agent);
      }
    }

    // Storefront & plaza ambient citizens (stationary/hanging out safely outside doorways)
    STOREFRONT_AMBIENT_SPOTS.forEach((spot, sIdx) => {
      idxCounter++;
      const shirtMat = shirtMats[(idxCounter + 2) % shirtMats.length];
      const pantsMat = pantsMats[(idxCounter * 3 + 1) % pantsMats.length];
      const skinMat = skinMats[(idxCounter + 1) % skinMats.length];
      const hairMat = hairMats[(idxCounter * 5) % hairMats.length];
      const accMat = accentMats[(idxCounter * 3) % accentMats.length];
      const profile = CITIZEN_PROFILES[idxCounter % CITIZEN_PROFILES.length];

      const group = new THREE.Group();
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.03;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.96;
      const trim = new THREE.Mesh(jacketTrimGeo, accMat);
      trim.position.y = 1.12;
      group.add(torso, trim);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.35;
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 0.1, -0.01);
      head.add(hair);
      if (sIdx % 2 === 0) {
        const shades = new THREE.Mesh(visorGeo, sunglassesMat);
        shades.position.set(0, 0.02, 0.115);
        head.add(shades);
      }
      group.add(head);

      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.position.set(0.25, 1.15, 0);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.position.set(-0.25, 1.15, 0);
      if (spot.behavior === 'phone_check') {
        const phone = new THREE.Mesh(phoneGeo, phoneMat);
        phone.position.set(0, -0.4, 0.07);
        rightArm.add(phone);
      } else {
        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.position.set(0, -0.43, 0.06);
        leftArm.add(cup);
      }
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(0.1, 0.72, 0);
      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(-0.1, 0.72, 0);
      group.add(leftArm, rightArm, leftLeg, rightLeg);

      const gy = getGroundHeight(spot.x, spot.z);
      group.position.set(spot.x, gy, spot.z);
      group.rotation.y = spot.yaw;
      this.root.add(group);

      this.agents.push({
        id: `citizen_${idxCounter}`,
        name: profile.name,
        role: profile.role,
        district: profile.district,
        splineIdx: 0,
        fixedPose: { x: spot.x, z: spot.z, yaw: spot.yaw },
        t: 0,
        dir: 1,
        side: 1,
        speedMs: 1.4,
        walkPhase: sIdx * 0.9,
        behavior: spot.behavior,
        behaviorTimer: 6 + sIdx * 1.5,
        fleeTimer: 0,
        flinchTimer: 0,
        knockTimer: 0,
        talkingTimer: 0,
        greetWaveTimer: 0,
        x: spot.x,
        y: gy,
        z: spot.z,
        yaw: spot.yaw,
        displayYaw: spot.yaw,
        group,
        head,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
      });
    });

    // Build visible 3D Story Mission Giver NPCs on safe sidewalks
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.disposables.push(unitBoxGeo);
    const giverPantsMat = pantsMats[2];

    STORY_MISSIONS.forEach((mission, idx) => {
      const gx = mission.giverX ?? mission.stages[0]?.x ?? 0;
      const gz = mission.giverZ ?? mission.stages[0]?.z ?? 0;
      const gy = getGroundHeight(gx, gz);
      const baseYaw = Math.atan2(-gx, -gz);
      const shirtHex = mission.giverShirtColor ?? '#f59e0b';
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.55, metalness: 0.15 });
      const skinMat = skinMats[idx % skinMats.length];
      const hairMat = hairMats[idx % hairMats.length];
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });
      this.disposables.push(shirtMat, beaconMat);

      const group = new THREE.Group();
      group.position.set(gx, gy, gz);
      group.rotation.y = baseYaw;

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.03;
      shadow.userData.skipAO = true;
      group.add(shadow);

      const pad = new THREE.Mesh(giverPadGeo, beaconMat);
      pad.position.y = 0.04;
      pad.userData.skipAO = true;
      group.add(pad);

      const torso = new THREE.Group();
      torso.position.y = 1.06;
      const chest = new THREE.Mesh(unitBoxGeo, shirtMat);
      chest.scale.set(0.44, 0.54, 0.24);
      const legs = new THREE.Mesh(unitBoxGeo, giverPantsMat);
      legs.position.set(0, -0.66, 0);
      legs.scale.set(0.36, 0.78, 0.2);
      torso.add(chest, legs);

      const head = new THREE.Group();
      head.position.y = 0.42;
      const skull = new THREE.Mesh(unitBoxGeo, skinMat);
      skull.scale.set(0.23, 0.24, 0.23);
      const hair = new THREE.Mesh(unitBoxGeo, hairMat);
      hair.position.set(0, 0.09, -0.01);
      hair.scale.set(0.25, 0.11, 0.25);
      head.add(skull, hair);
      torso.add(head);

      const makeArm = (side: number) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.29, 0.2, 0);
        const sleeve = new THREE.Mesh(unitBoxGeo, shirtMat);
        sleeve.position.y = -0.14;
        sleeve.scale.set(0.12, 0.28, 0.12);
        const hand = new THREE.Mesh(unitBoxGeo, skinMat);
        hand.position.y = -0.34;
        hand.scale.set(0.1, 0.15, 0.1);
        arm.add(sleeve, hand);
        torso.add(arm);
        return arm;
      };
      const leftArm = makeArm(-1);
      const rightArm = makeArm(1);
      group.add(torso);

      const beaconDiamond = new THREE.Mesh(diamondGeo, beaconMat);
      beaconDiamond.position.set(0, 2.25, 0);
      beaconDiamond.userData.skipAO = true;
      group.add(beaconDiamond);

      this.root.add(group);
      const splitName = mission.giver.split('·')[0].trim();
      this.missionGivers.push({
        id: `giver_${mission.id}`,
        mission,
        name: splitName,
        role: mission.giverRole || 'Mission Contact',
        x: gx,
        y: gy,
        z: gz,
        baseYaw,
        currentYaw: baseYaw,
        group,
        torso,
        head,
        leftArm,
        rightArm,
        beaconDiamond,
        beaconMat,
        talking: false,
      });
    });
  }

  private syncSplinePose(a: PedestrianAgent) {
    const sp = this.splines[a.splineIdx];
    sp.curve.getPointAt(a.t, this._pt);
    sp.curve.getTangentAt(a.t, this._tan).normalize();

    const tx = this._tan.x * a.dir;
    const tz = this._tan.z * a.dir;
    a.yaw = Math.atan2(tx, tz);
    const rx = Math.cos(a.yaw);
    const rz = -Math.sin(a.yaw);

    a.x = this._pt.x + rx * sp.sidewalkOffset * a.side;
    a.z = this._pt.z + rz * sp.sidewalkOffset * a.side;
    a.y = getGroundHeight(a.x, a.z);
  }

  public setEnabled(enabled: boolean) {
    this.visible = enabled;
    this.root.visible = enabled && !this.renderCulled;
  }

  public setRenderCulled(culled: boolean) {
    if (this.renderCulled === culled) return;
    this.renderCulled = culled;
    this.root.visible = this.visible && !culled;
  }

  public reactToHorn(x: number, z: number, radius = 26) {
    const rSq = radius * radius;
    const panicSq = 8.5 * 8.5;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dx = a.x - x;
      const dz = a.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        a.flinchTimer = 1.6;
        a.talkingTimer = 0;
        if (dSq < panicSq && !a.fixedPose) {
          a.fleeTimer = Math.max(a.fleeTimer, 2.2);
          a.behavior = 'walk';
        }
      }
    }
  }

  public alertNearby(x: number, z: number, radius = 22) {
    const rSq = radius * radius;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dx = a.x - x;
      const dz = a.z - z;
      if (dx * dx + dz * dz < rSq) {
        a.flinchTimer = 2.0;
        if (!a.fixedPose) {
          a.fleeTimer = 3.8;
          a.behavior = 'walk';
        }
        a.talkingTimer = 0;
      }
    }
  }

  public reactToAim(px: number, pz: number, dirX: number, dirZ: number) {
    const maxDistSq = 18 * 18;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dx = a.x - px;
      const dz = a.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxDistSq || dSq < 0.25) continue;
      const dist = Math.sqrt(dSq);
      const dot = (dx * dirX + dz * dirZ) / dist;
      if (dot > 0.86) {
        a.flinchTimer = 1.8;
        if (!a.fixedPose) {
          a.fleeTimer = Math.max(a.fleeTimer, 2.4);
        }
      }
    }
  }

  public getNearestInteraction(
    px: number,
    pz: number,
    completedMissionIds: string[]
  ): NpcInteractionState | null {
    // 1. Prioritize named Mission Givers standing at mission hubs (within 4.6m)
    let bestGiver: MissionGiverNpc | null = null;
    let bestGiverDist = 4.6;
    for (let i = 0; i < this.missionGivers.length; i++) {
      const g = this.missionGivers[i];
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d < bestGiverDist) {
        bestGiverDist = d;
        bestGiver = g;
      }
    }
    if (bestGiver) {
      const completed = completedMissionIds.includes(bestGiver.mission.id);
      return {
        npcId: bestGiver.id,
        name: bestGiver.name,
        role: bestGiver.role,
        kind: 'mission_giver',
        missionId: bestGiver.mission.id,
        missionTitle: bestGiver.mission.title,
        missionCompleted: completed,
        promptText: `[E] Talk to ${bestGiver.name} (${bestGiver.mission.title})`,
      };
    }

    // 2. Otherwise check nearby street citizens (within 3.4m)
    let bestCitizen: PedestrianAgent | null = null;
    let bestCitDist = 3.4;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.fleeTimer > 0.2 || a.knockTimer > 0) continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bestCitDist) {
        bestCitDist = d;
        bestCitizen = a;
      }
    }
    if (bestCitizen) {
      return {
        npcId: bestCitizen.id,
        name: bestCitizen.name,
        role: bestCitizen.role,
        kind: 'citizen',
        promptText: `[E] Talk to ${bestCitizen.name}`,
      };
    }

    return null;
  }

  public beginDialogue(npcId: string, px: number, pz: number) {
    this.activeDialogueNpcId = npcId;
    const giver = this.missionGivers.find((g) => g.id === npcId);
    if (giver) {
      giver.talking = true;
      giver.currentYaw = Math.atan2(px - giver.x, pz - giver.z);
      giver.group.rotation.y = giver.currentYaw;
      return;
    }
    const agent = this.agents.find((a) => a.id === npcId);
    if (agent) {
      agent.talkingTimer = 18;
      agent.greetWaveTimer = 0;
      agent.yaw = Math.atan2(px - agent.x, pz - agent.z);
    }
  }

  public endDialogue() {
    if (!this.activeDialogueNpcId) return;
    const giver = this.missionGivers.find((g) => g.id === this.activeDialogueNpcId);
    if (giver) giver.talking = false;
    const agent = this.agents.find((a) => a.id === this.activeDialogueNpcId);
    if (agent) agent.talkingTimer = 0;
    this.activeDialogueNpcId = null;
  }

  public buildDialoguePayload(
    npcId: string,
    completedMissionIds: string[],
    activeMissionId: string | null,
    wantedLevel = 0
  ): ActiveNpcDialogue | null {
    const giver = this.missionGivers.find((g) => g.id === npcId);
    if (giver) {
      const m = giver.mission;
      const completed = completedMissionIds.includes(m.id);
      const active = activeMissionId === m.id;
      const heatNotice =
        wantedLevel > 0
          ? ` Heads up—you've got ${wantedLevel} active Solis PD star${wantedLevel > 1 ? 's' : ''}. Shake them or clear your record at Solis Precinct before a timer run.`
          : '';
      return {
        npcId: giver.id,
        name: giver.name,
        role: giver.role,
        kind: 'mission_giver',
        district: m.district,
        greeting: completed
          ? `Good to see you again. That ${m.title} run paid off well—ready if you want to run the route another time.${heatNotice}`
          : `${m.dialogueIntro || m.description}${heatNotice}`,
        topics: [
          {
            id: 'route_brief',
            label: 'Ask about the route details',
            reply: `Route covers ${m.stages.length} objective${m.stages.length > 1 ? 's' : ''} across ${m.district}.${
              m.timeLimitSec
                ? ` Keep pace—there is a ${m.timeLimitSec}s clock.`
                : ' No timer, just watch for Solis PD patrols.'
            }`,
          },
          {
            id: 'gear_tip',
            label: 'Ask where to gear up nearby',
            reply:
              'Swing by Ironclad Arms & Ammo on Solis Central Ave for rifles & armor, or Solis Police Precinct desk to clear heat.',
          },
          {
            id: 'payout_info',
            label: 'Ask about contract payout & bonuses',
            reply: `Full completion pays ${m.rewardCredits.toLocaleString()} CR and ${m.rewardXp} XP straight to your wallet. Replay anytime for extra street practice.`,
          },
        ],
        mission: {
          id: m.id,
          title: m.title,
          description: m.description,
          rewardCredits: m.rewardCredits,
          rewardXp: m.rewardXp,
          stagesCount: m.stages.length,
          timeLimitSec: m.timeLimitSec,
          alreadyCompleted: completed,
          alreadyActive: active,
        },
      };
    }

    const agent = this.agents.find((a) => a.id === npcId);
    if (agent) {
      const idx = parseInt(agent.id.split('_')[1] || '0', 10) || 0;
      const greeting =
        wantedLevel >= 2
          ? 'Whoa—heard dispatch sirens locking onto your plate! Duck into Solis Police Precinct on North-East Central Ave or Solis Metro Lounge to cool down.'
          : CITIZEN_GREETINGS[idx % CITIZEN_GREETINGS.length];
      return {
        npcId: agent.id,
        name: agent.name,
        role: agent.role,
        kind: 'citizen',
        district: agent.district,
        greeting,
        topics: [
          {
            id: 'city_rumors',
            label: 'Ask what is happening around town',
            reply:
              'Fixers like Mira Vance over by Apex Plaza and Vex Vance outside Ironclad Arms are paying top credits for quick drivers today.',
          },
          {
            id: 'shops_nearby',
            label: 'Ask about open buildings & shops',
            reply:
              'Solis 24/7 Mart, Apex Auto & Tactical, Horizon Streetwear, Ironclad Arms, Solis Metro Lounge, and Solis Police Precinct all have unlocked walk-in doors.',
          },
          {
            id: 'local_tip',
            label: 'Ask for a Solis street tip',
            reply:
              'Check your World Map ([M]) anytime to lock GPS onto open-world mission givers, weapon racks at Tactical Range, or parked bikes around Central Garage.',
          },
        ],
        mission: null,
      };
    }

    return null;
  }

  public getMissionGiverPositions(completedMissionIds: string[]) {
    return this.missionGivers.map((g) => ({
      id: g.mission.id,
      title: g.mission.title,
      giver: g.name,
      x: g.x,
      z: g.z,
      completed: completedMissionIds.includes(g.mission.id),
    }));
  }

  private dampYaw(current: number, target: number, lambda: number, dt: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * Math.min(1, lambda * dt);
  }

  public updateWhenPaused(
    dt: number,
    playerX: number,
    playerZ: number,
    completedMissionIds: string[] = []
  ) {
    if (!this.visible || this.renderCulled) return;
    const safeDt = Math.min(dt, 0.05);
    const nowSec = performance.now() * 0.001;

    for (let i = 0; i < this.missionGivers.length; i++) {
      const g = this.missionGivers[i];
      if (!g.group.visible) continue;
      const completed = completedMissionIds.includes(g.mission.id);
      g.beaconMat.color.setHex(completed ? 0x10b981 : 0xfbbf24);
      g.beaconDiamond.rotation.y = nowSec * 1.9 + i;
      g.beaconDiamond.position.y = 2.25 + Math.sin(nowSec * 3.0 + i) * 0.08;
      g.torso.position.y = 1.06 + Math.sin(nowSec * 2.2 + i) * 0.015;
      if (g.talking || this.activeDialogueNpcId === g.id) {
        const targetYaw = Math.atan2(playerX - g.x, playerZ - g.z);
        g.currentYaw = this.dampYaw(g.currentYaw, targetYaw, 8, safeDt);
        g.group.rotation.y = g.currentYaw;
        g.rightArm.rotation.z = THREE.MathUtils.damp(
          g.rightArm.rotation.z,
          1.15 + Math.sin(nowSec * 7.5) * 0.35,
          9,
          safeDt
        );
        g.rightArm.rotation.x = THREE.MathUtils.damp(g.rightArm.rotation.x, -0.35, 9, safeDt);
        g.leftArm.rotation.x = Math.sin(nowSec * 4.5) * 0.14;
        g.head.rotation.x = Math.sin(nowSec * 5.2) * 0.12;
      }
    }

    if (this.activeDialogueNpcId) {
      const a = this.agents.find((ag) => ag.id === this.activeDialogueNpcId);
      if (a && a.group.visible) {
        const faceYaw = Math.atan2(playerX - a.x, playerZ - a.z);
        a.displayYaw = this.dampYaw(a.displayYaw, faceYaw, 8, safeDt);
        a.group.rotation.y = a.displayYaw;
        a.rightArm.rotation.x = -0.65 + Math.sin(nowSec * 6.5) * 0.25;
        a.leftArm.rotation.x = -0.25 + Math.cos(nowSec * 4.5) * 0.14;
        a.head.rotation.x = Math.sin(nowSec * 5.0) * 0.1;
      }
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeedKmh: number,
    isDriving: boolean,
    onPedestrianBumped?: () => void,
    completedMissionIds: string[] = []
  ) {
    if (!this.visible || this.renderCulled) return;
    const safeDt = Math.min(dt, 0.05);
    const nowSec = performance.now() * 0.001;

    // 1. Update named 3D Mission Givers
    for (let i = 0; i < this.missionGivers.length; i++) {
      const g = this.missionGivers[i];
      const dx = playerX - g.x;
      const dz = playerZ - g.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 220 * 220) {
        if (g.group.visible) g.group.visible = false;
        continue;
      }
      if (!g.group.visible) g.group.visible = true;

      const completed = completedMissionIds.includes(g.mission.id);
      g.beaconMat.color.setHex(completed ? 0x10b981 : 0xfbbf24);
      g.beaconDiamond.rotation.y = nowSec * 1.9 + i;
      g.beaconDiamond.position.y = 2.25 + Math.sin(nowSec * 3.0 + i) * 0.08;

      const nearPlayer = distSq < 9.5 * 9.5;
      const targetYaw = nearPlayer ? Math.atan2(dx, dz) : g.baseYaw;
      g.currentYaw = this.dampYaw(g.currentYaw, targetYaw, 6.5, safeDt);
      g.group.rotation.y = g.currentYaw;

      g.torso.position.y = 1.06 + Math.sin(nowSec * 2.2 + i) * 0.015;
      if (g.talking || nearPlayer) {
        const gesture = g.talking
          ? 1.15 + Math.sin(nowSec * 7.5) * 0.35
          : 2.25 + Math.sin(nowSec * 8.2) * 0.28;
        g.rightArm.rotation.z = THREE.MathUtils.damp(g.rightArm.rotation.z, gesture, 9, safeDt);
        g.rightArm.rotation.x = THREE.MathUtils.damp(g.rightArm.rotation.x, -0.35, 9, safeDt);
        g.head.rotation.x = g.talking ? Math.sin(nowSec * 5.2) * 0.12 : 0;
      } else {
        g.rightArm.rotation.z = THREE.MathUtils.damp(g.rightArm.rotation.z, 0.08, 6, safeDt);
        g.rightArm.rotation.x = THREE.MathUtils.damp(g.rightArm.rotation.x, Math.sin(nowSec * 1.4 + i) * 0.06, 6, safeDt);
        g.head.rotation.x = THREE.MathUtils.damp(g.head.rotation.x, 0, 6, safeDt);
      }
    }

    // 2. Update sidewalk & plaza citizens
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const sp = this.splines[a.splineIdx];

      const dx = a.x - playerX;
      const dz = a.z - playerZ;
      const distSq = dx * dx + dz * dz;

      // Mobile/Laptop optimization: distance culling beyond 170m
      if (distSq > 170 * 170) {
        if (a.group.visible) a.group.visible = false;
        if (!a.fixedPose) {
          a.t += ((a.speedMs * safeDt) / sp.length) * a.dir;
          if (sp.closed) a.t = ((a.t % 1) + 1) % 1;
          else if (a.t > 0.98 || a.t < 0.02) {
            a.dir = a.dir === 1 ? -1 : 1;
            a.t = Math.max(0.02, Math.min(0.98, a.t));
          }
          this.syncSplinePose(a);
        }
        continue;
      }

      if (!a.group.visible) a.group.visible = true;

      if (a.knockTimer > 0) {
        a.knockTimer -= safeDt;
        a.group.rotation.x = THREE.MathUtils.damp(a.group.rotation.x, 1.35, 10, safeDt);
        if (a.knockTimer <= 0) {
          a.group.rotation.x = 0;
          if (!a.fixedPose) a.fleeTimer = 3.2;
        }
        continue;
      } else if (Math.abs(a.group.rotation.x) > 0.01) {
        a.group.rotation.x *= 0.8;
      }

      // Check proximity to fast moving player vehicle OR sprint-bumping on foot
      if (isDriving && distSq < 14 * 14 && playerSpeedKmh > 25) {
        if (!a.fixedPose) a.fleeTimer = 2.6;
        a.flinchTimer = Math.max(a.flinchTimer, 1.2);
        a.talkingTimer = 0;
        if (distSq < 2.2 * 2.2) {
          a.knockTimer = 2.4;
          const dist = Math.max(0.2, Math.sqrt(distSq));
          a.x += (dx / dist) * 2.4;
          a.z += (dz / dist) * 2.4;
          a.group.position.set(a.x, getGroundHeight(a.x, a.z), a.z);
          onPedestrianBumped?.();
          continue;
        }
      } else if (!isDriving && playerSpeedKmh > 17 && distSq < 1.15 * 1.15) {
        a.flinchTimer = 1.4;
        a.greetWaveTimer = 0;
        const dist = Math.max(0.2, Math.sqrt(distSq));
        if (!a.fixedPose) {
          a.x += (dx / dist) * 0.45 * safeDt * 6;
          a.z += (dz / dist) * 0.45 * safeDt * 6;
          a.y = getGroundHeight(a.x, a.z);
        }
      } else if (!isDriving && distSq < 4.5 * 4.5 && a.fleeTimer <= 0 && a.flinchTimer <= 0) {
        a.greetWaveTimer = Math.max(a.greetWaveTimer, 0.35);
      }

      if (a.flinchTimer > 0) a.flinchTimer = Math.max(0, a.flinchTimer - safeDt);
      if (a.greetWaveTimer > 0) a.greetWaveTimer = Math.max(0, a.greetWaveTimer - safeDt);

      // Interactive dialogue pose: turn smoothly toward player and gesture
      if (a.talkingTimer > 0 && a.fleeTimer <= 0) {
        a.talkingTimer = Math.max(0, a.talkingTimer - safeDt);
        const faceYaw = Math.atan2(playerX - a.x, playerZ - a.z);
        a.displayYaw = this.dampYaw(a.displayYaw, faceYaw, 8, safeDt);
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.displayYaw;
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, safeDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, safeDt);
        a.rightArm.rotation.x = -0.65 + Math.sin(nowSec * 6.5) * 0.25;
        a.leftArm.rotation.x = -0.25 + Math.cos(nowSec * 4.5) * 0.14;
        a.head.rotation.x = Math.sin(nowSec * 5.0) * 0.1;
        continue;
      }

      // Stationary storefront / plaza ambient citizens
      if (a.fixedPose) {
        const nearGreeting = !isDriving && distSq < 5.0 * 5.0 && a.flinchTimer <= 0;
        const targetYaw = nearGreeting || a.flinchTimer > 0
          ? Math.atan2(playerX - a.x, playerZ - a.z)
          : a.fixedPose.yaw;
        a.displayYaw = this.dampYaw(a.displayYaw, targetYaw, 6, safeDt);
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.displayYaw;
        a.leftLeg.rotation.x = 0;
        a.rightLeg.rotation.x = 0;

        if (a.flinchTimer > 0) {
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -1.1, 10, safeDt);
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -1.1, 10, safeDt);
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, -0.15, 10, safeDt);
        } else if (nearGreeting) {
          a.rightArm.rotation.x = THREE.MathUtils.damp(
            a.rightArm.rotation.x,
            -1.95 + Math.sin(nowSec * 8.0) * 0.28,
            8,
            safeDt
          );
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -0.12, 8, safeDt);
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, Math.sin(nowSec * 3.0) * 0.08, 8, safeDt);
        } else if (a.behavior === 'phone_check') {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -0.92, 8, safeDt);
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -0.1, 8, safeDt);
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0.34, 8, safeDt);
        } else {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, Math.sin(nowSec * 1.4 + i) * 0.08, 6, safeDt);
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -0.45, 6, safeDt);
          a.head.rotation.y = Math.sin(nowSec * 1.1 + i) * 0.26;
        }
        continue;
      }

      // Cycle ambient citizen behaviors when not fleeing
      if (a.fleeTimer <= 0) {
        a.behaviorTimer -= safeDt;
        if (a.behaviorTimer <= 0) {
          if (a.behavior === 'walk') {
            a.behavior = i % 2 === 0 ? 'phone_check' : 'idle_pause';
            a.behaviorTimer = 2.6 + (i % 4) * 0.8;
          } else {
            a.behavior = 'walk';
            a.behaviorTimer = 6.5 + (i % 6) * 2.1;
          }
        }
      } else {
        a.behavior = 'walk';
      }

      const isPausedCitizen = a.fleeTimer <= 0 && a.behavior !== 'walk';
      if (isPausedCitizen) {
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 9, safeDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 9, safeDt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 9, safeDt);
        if (a.flinchTimer > 0) {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -1.1, 10, safeDt);
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -1.1, 10, safeDt);
        } else if (a.greetWaveTimer > 0) {
          a.rightArm.rotation.x = THREE.MathUtils.damp(
            a.rightArm.rotation.x,
            -1.95 + Math.sin(nowSec * 8.2) * 0.28,
            8,
            safeDt
          );
          a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, 0, 8, safeDt);
          a.displayYaw = this.dampYaw(a.displayYaw, Math.atan2(playerX - a.x, playerZ - a.z), 7, safeDt);
          a.group.rotation.y = a.displayYaw;
          a.group.position.set(a.x, a.y, a.z);
          continue;
        } else if (a.behavior === 'phone_check') {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -0.95, 9, safeDt);
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0.35, 9, safeDt);
        } else {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, 0, 9, safeDt);
          a.head.rotation.x = 0;
          a.head.rotation.y = Math.sin(nowSec * 1.4 + i) * 0.32;
        }
        a.displayYaw = this.dampYaw(a.displayYaw, a.yaw, 8, safeDt);
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.displayYaw;
        continue;
      }

      a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0, 9, safeDt);
      a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, 0, 9, safeDt);

      const speedMult = a.fleeTimer > 0 ? 2.45 : 1.0;
      if (a.fleeTimer > 0) a.fleeTimer -= safeDt;

      const stepDist = a.speedMs * speedMult * safeDt;
      a.t += (stepDist / sp.length) * a.dir;
      if (sp.closed) {
        a.t = ((a.t % 1) + 1) % 1;
      } else {
        if (a.t >= 0.985) {
          a.t = 0.985;
          a.dir = -1;
        } else if (a.t <= 0.015) {
          a.t = 0.015;
          a.dir = 1;
        }
      }
      this.syncSplinePose(a);

      a.walkPhase += safeDt * (a.fleeTimer > 0 ? 12 : 6.2);
      const swing = Math.sin(a.walkPhase) * (a.fleeTimer > 0 ? 0.75 : 0.45);
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;
      if (a.fleeTimer > 0 || a.flinchTimer > 0) {
        // Arms slightly raised in panic when startled, fleeing gunfire, or aimed at
        a.leftArm.rotation.x = -1.15 - swing * 0.45;
        a.rightArm.rotation.x = -1.15 + swing * 0.45;
      } else if (a.greetWaveTimer > 0) {
        a.leftArm.rotation.x = -swing * 0.8;
        a.rightArm.rotation.x = -1.9 + Math.sin(nowSec * 8.2) * 0.26;
      } else {
        a.leftArm.rotation.x = -swing * 0.8;
        a.rightArm.rotation.x = swing * 0.8;
      }

      a.displayYaw = this.dampYaw(a.displayYaw, a.yaw, 9, safeDt);
      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.displayYaw;
    }
  }

  public getActiveNpcStats(): {
    totalCitizens: number;
    visibleCitizens: number;
    visibleMissionGivers: number;
  } {
    if (!this.visible || this.renderCulled) {
      return {
        totalCitizens: this.agents.length,
        visibleCitizens: 0,
        visibleMissionGivers: 0,
      };
    }
    let visibleCitizens = 0;
    for (let i = 0; i < this.agents.length; i++) {
      if (this.agents[i].group.visible) visibleCitizens++;
    }
    let visibleMissionGivers = 0;
    for (let i = 0; i < this.missionGivers.length; i++) {
      if (this.missionGivers[i].group.visible) visibleMissionGivers++;
    }
    return {
      totalCitizens: this.agents.length,
      visibleCitizens,
      visibleMissionGivers,
    };
  }

  public dispose() {
    this.root.parent?.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
