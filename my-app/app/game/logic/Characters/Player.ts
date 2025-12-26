import * as THREE from 'three';
import { LevelManager } from '../World/LevelManager';
import { NPC } from './NPC';
import { AudioManager } from '../AudioManager';

export class Player {
    public mesh: THREE.Group;
    private camera: THREE.Camera;
    private levelManager: LevelManager;
    private npcs: NPC[] = [];
    private audioManager: AudioManager;

    // State
    public currentFloor: number = 1; // 1-4
    public facing: 'FORWARD' | 'BACKWARD' = 'FORWARD'; // Forward = -Z
    private speed: number = 15; // 3x original (5 -> 10 -> 15)
    private turnSpeed: number = 5;

    // Mesh Parts for animation
    private torso: THREE.Group;
    private head: THREE.Mesh;
    private leftLeg: THREE.Mesh;
    private rightLeg: THREE.Mesh;
    private leftArm: THREE.Mesh;
    private rightArm: THREE.Mesh;
    private animationTime: number = 0;
    private floorHeight: number = 10;

    // Position
    private z: number = 0;
    private x: number = 0; // 0 = center
    private yOffset: number = 0;
    public isFalling: boolean = false;
    private fallVelocityY: number = 0;

    // Animation
    private targetRotationY: number = Math.PI;
    private isJumping: boolean = false;
    private jumpTimer: number = 0;
    private readonly JUMP_DURATION: number = 0.5;
    private isLookingAround: boolean = false;
    private lookAroundTimer: number = 0;
    private readonly LOOK_AROUND_DURATION: number = 0.2;
    private isCrouching: boolean = false;
    private crouchTimer: number = 0;
    private readonly CROUCH_DURATION: number = 0.5;
    private isFallingFromCeiling: boolean = false;
    private fallFromCeilingTimer: number = 0;
    private readonly FALL_CEILING_DURATION: number = 0.4;

    constructor(scene: THREE.Scene, camera: THREE.Camera, levelManager: LevelManager, audioManager: AudioManager) {
        this.camera = camera;
        this.levelManager = levelManager;
        this.audioManager = audioManager;

        // Create Mesh
        this.mesh = new THREE.Group();

        // 1. Torso (Gakuran / Blazer) - Now a Capsule for roundness
        this.torso = new THREE.Group();
        const torsoGeo = new THREE.CapsuleGeometry(0.4, 0.8, 4, 8); // radius, length
        const torsoMat = new THREE.MeshLambertMaterial({ color: 0x1a237e }); // Deep Navy
        const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
        torsoMesh.position.y = 1.4;
        this.torso.add(torsoMesh);

        // 2. Head - Now a Sphere for roundness
        const headGeo = new THREE.SphereGeometry(0.28, 16, 16);
        const headMat = new THREE.MeshLambertMaterial({ color: 0xffdbac }); // Skin tone
        this.head = new THREE.Mesh(headGeo, headMat);
        this.head.position.y = 2.15;
        this.torso.add(this.head);

        // Hair
        const hairGeo = new THREE.CapsuleGeometry(0.3, 0.1, 4, 8);
        const hairMat = new THREE.MeshLambertMaterial({ color: 0x212121 }); // Dark hair
        const hair = new THREE.Mesh(hairGeo, hairMat);
        hair.position.y = 0.15;
        this.head.add(hair);

        // 3. Legs - Capsules
        const legGeo = new THREE.CapsuleGeometry(0.12, 0.5, 4, 8);
        const legMat = new THREE.MeshLambertMaterial({ color: 0x37474f }); // Grey pants

        this.leftLeg = new THREE.Mesh(legGeo, legMat);
        this.leftLeg.position.set(-0.2, 0.4, 0);
        this.mesh.add(this.leftLeg);

        this.rightLeg = new THREE.Mesh(legGeo, legMat);
        this.rightLeg.position.set(0.2, 0.4, 0);
        this.mesh.add(this.rightLeg);

        // 4. Arms - Capsules (Now attached to torso)
        const armGeo = new THREE.CapsuleGeometry(0.08, 0.6, 4, 8);
        const armMat = new THREE.MeshLambertMaterial({ color: 0x1a237e });

        this.leftArm = new THREE.Mesh(armGeo, armMat);
        this.leftArm.position.set(-0.45, 1.8, 0);
        this.torso.add(this.leftArm);

        this.rightArm = new THREE.Mesh(armGeo, armMat);
        this.rightArm.position.set(0.45, 1.8, 0);
        this.torso.add(this.rightArm);

        // 5. Backpack
        const backpack = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.75, 0.3),
            new THREE.MeshStandardMaterial({ color: 0x212121 })
        );
        backpack.position.set(0, 1.4, 0.25); // Adjusted for rounded torso
        this.torso.add(backpack);

        this.mesh.add(this.torso);
        scene.add(this.mesh);

        // Init Position
        this.z = -5;
        this.currentFloor = 1;
        this.updatePosition();

        this.facing = 'FORWARD';
        this.mesh.rotation.y = Math.PI;
        this.targetRotationY = Math.PI;
    }

    public update(delta: number, input: { up: boolean, down: boolean, left: boolean, right: boolean, space: boolean, c: boolean }) {
        if (this.isFalling) {
            this.fallVelocityY -= delta * 30; // Gravity
            this.yOffset += this.fallVelocityY * delta;
            this.updatePosition();
            this.updateCamera();
            return; // No other movement
        }

        // Check if looking around
        if (this.isLookingAround) {
            this.lookAroundTimer -= delta;

            // Look around animation (head rotation)
            const headAngle = Math.sin(this.lookAroundTimer * 10) * 0.6; // Swing left and right
            this.head.rotation.y = headAngle;

            if (this.lookAroundTimer <= 0) {
                this.isLookingAround = false;
                this.head.rotation.y = 0; // Reset head
            }

            // Movement is locked during look-around
            this.updatePosition();
            this.updateCamera();
            return;
        }

        // Handle Jump
        if (this.isJumping) {
            this.jumpTimer += delta;
            const progress = this.jumpTimer / this.JUMP_DURATION;

            if (progress >= 1.0) {
                this.isJumping = false;
                this.yOffset = 0;
            } else {
                // Parabolic jump: y = h * (1 - (2*t/T - 1)^2)
                const height = 1.5;
                const parabola = 1 - Math.pow(2 * progress - 1, 2);
                this.yOffset = height * parabola;
            }
        }

        // Handle Fall from Ceiling
        if (this.isFallingFromCeiling) {
            this.fallFromCeilingTimer += delta;
            const progress = this.fallFromCeilingTimer / this.FALL_CEILING_DURATION;

            if (progress >= 1.0) {
                this.isFallingFromCeiling = false;
                this.yOffset = 0;
            } else {
                // Falling from height (e.g. 10 units) to 0
                const initialHeight = 10;
                this.yOffset = initialHeight * (1 - progress);
            }
        }

        // Move Forward
        const isMoving = input.up && !this.isInRoom;

        if (isMoving) {
            const dir = (this.facing === 'FORWARD') ? -1 : 1;
            const nextZ = this.z + dir * this.speed * delta;

            // Collision check with NPCs
            let collided = false;
            for (const npc of this.npcs) {
                if (npc.active && npc.floor === this.currentFloor) {
                    const distZ = Math.abs(npc.z - nextZ);
                    const distX = Math.abs(npc.mesh.position.x - this.x);
                    // Collide if close in both Z and X
                    if (distZ < 1.0 && distX < 1.0) {
                        collided = true;
                        break;
                    }
                }
            }

            if (!collided) {
                this.z = nextZ;
            }

            // Animation logic
            this.animationTime += delta * 15; // Animation speed

            // Legs swing
            const legSwing = Math.sin(this.animationTime) * 0.5;
            this.leftLeg.rotation.x = legSwing;
            this.rightLeg.rotation.x = -legSwing;
            this.leftLeg.position.z = Math.sin(this.animationTime) * 0.15;
            this.rightLeg.position.z = -Math.sin(this.animationTime) * 0.15;

            // Arms swing
            this.leftArm.rotation.x = -legSwing;
            this.rightArm.rotation.x = legSwing;

            // Torso bobbing
            this.torso.position.y = Math.abs(Math.cos(this.animationTime * 2)) * 0.04;

            // Footstep Sound (Synced with leg swing)
            const cycle = this.animationTime % Math.PI;
            const prevCycle = (this.animationTime - delta * 15) % Math.PI;
            if (cycle < prevCycle) { // Half cycle completed (one step)
                this.audioManager.playFootstep();
            }

        } else {
            // Stop footstep sound when not moving
            this.audioManager.stopFootstep();

            // Idle when looking around or standing
            if (this.isLookingAround || !this.isCrouching) {
                // Reset to Idle
                this.animationTime = 0;
                this.leftLeg.rotation.x = 0;
                this.rightLeg.rotation.x = 0;
                this.leftLeg.position.z = 0;
                this.rightLeg.position.z = 0;
                this.leftArm.rotation.x = 0;
                this.rightArm.rotation.x = 0;
                if (!this.isJumping) {
                    this.torso.position.y = 0;
                }
            }
        }

        // Handle Crouch animation
        if (this.isCrouching) {
            this.crouchTimer -= delta;
            // Squash torso
            const progress = 1 - (this.crouchTimer / this.CROUCH_DURATION);
            const squash = 1 - Math.sin(progress * Math.PI) * 0.5;
            this.torso.scale.y = squash;
            this.torso.position.y = - (1 - squash) * 0.25; // Sink down reduced further

            if (this.crouchTimer <= 0) {
                this.isCrouching = false;
                this.torso.scale.y = 1;
                this.torso.position.y = 0;
            }
        }

        // Rotation control
        let target: number;
        if (this.isInRoom) {
            target = (this.currentRoomId === 'ENTRANCE') ? Math.PI / 2 : 0;
        } else {
            target = (this.facing === 'FORWARD') ? Math.PI : 0;
        }
        this.mesh.rotation.y = target;

        // Constrain Z
        if (this.z > 0) this.z = 0;
        if (this.z < -100) this.z = -100;

        if (this.interactionCooldown > 0) {
            this.interactionCooldown -= delta;
        }

        this.updatePosition();
        this.updateCamera();
    }

    public snapCamera() {
        this.updateCamera(true);
    }

    public setFloor(direction: 1 | -1) {
        const newFloor = this.currentFloor + direction;
        if (newFloor >= 1 && newFloor <= 4) {
            this.currentFloor = newFloor;
            this.updatePosition();
        }
    }

    public triggerJump() {
        if (this.isJumping) return;
        this.isJumping = true;
        this.jumpTimer = 0;
    }

    public triggerLookAround() {
        this.isLookingAround = true;
        this.lookAroundTimer = this.LOOK_AROUND_DURATION;
        // Ensure idle reset
        this.animationTime = 0;
    }

    public triggerCrouch() {
        if (this.isCrouching) return;
        this.isCrouching = true;
        this.crouchTimer = this.CROUCH_DURATION;
    }

    public triggerFallFromCeiling() {
        this.isFallingFromCeiling = true;
        this.fallFromCeilingTimer = 0;
        this.yOffset = 10;
        // Update mesh position immediately for correct camera on next frame
        this.updatePosition();
    }

    public setNPCs(npcs: NPC[]) {
        this.npcs = npcs;
    }

    // Interaction
    public isInRoom: boolean = false;
    public currentRoomId: string | null = null;
    private entryKeyDir: number | null = null;
    private interactionCooldown: number = 0;

    public checkRoomInteraction(keyDir: 1 | -1): boolean {
        if (this.isInRoom) {
            const requiredKey = (this.currentRoomId === 'ENTRANCE') ? 1 : -1;
            return keyDir === requiredKey;
        }

        const doors = this.levelManager.getDoors();
        for (const d of doors) {
            if (d.floor === this.currentFloor) {
                const dist = Math.abs(d.z - this.z);
                if (dist < 2.5) {
                    const isCorrectSide = (d.x < 0 && keyDir === ((this.facing === 'FORWARD') ? -1 : 1)) ||
                        (d.x > 0 && keyDir === ((this.facing === 'FORWARD') ? 1 : -1));
                    if (isCorrectSide) return true;
                }
            }
        }
        return false;
    }

    public attemptRoomInteraction(keyDir: 1 | -1) {
        if (this.isInRoom) {
            // Exit logic:
            // For ENTRANCE (located at right side X > 0), use Right Arrow (1)
            // For Classrooms (located at left side X < 0), use Left Arrow (-1)
            const requiredKey = (this.currentRoomId === 'ENTRANCE') ? 1 : -1;

            if (this.interactionCooldown <= 0 && keyDir === requiredKey) {
                this.exitRoom();
            }
        } else {
            const doors = this.levelManager.getDoors();
            for (const d of doors) {
                if (d.floor === this.currentFloor) {
                    const dist = Math.abs(d.z - this.z);
                    if (dist < 2.5) {
                        const isCorrectSide = (d.x < 0 && keyDir === ((this.facing === 'FORWARD') ? -1 : 1)) ||
                            (d.x > 0 && keyDir === ((this.facing === 'FORWARD') ? 1 : -1));

                        if (isCorrectSide) {
                            this.enterRoom(d.roomId, keyDir, d.x);
                        }
                    }
                }
            }
        }
    }

    public enterRoom(roomId: string, keyDir: number, doorX: number) {
        console.log(`[Player] Entering Room: ${roomId} with keyDir: ${keyDir} from side: ${doorX}`);
        this.audioManager.playDoorOpen();
        this.audioManager.setRoomAmbiance(true, roomId === 'ENTRANCE');
        this.isInRoom = true;
        this.currentRoomId = roomId;
        this.entryKeyDir = keyDir;
        this.interactionCooldown = 0.5;

        // Force orientation
        if (roomId === 'ENTRANCE') {
            this.mesh.rotation.y = Math.PI / 2; // Face the yard (+X)
        } else {
            this.facing = 'BACKWARD';
            this.mesh.rotation.y = 0; // Face the blackboard (+Z)
        }

        // Teleport to just inside the room
        // Corridor wall is at doorX. Room interior starts there.
        const teleportOffset = (doorX < 0) ? -2 : 25; // Entrance is still at +30 for now
        const roomX = doorX + teleportOffset;
        this.mesh.position.x = roomX;
        this.x = roomX;
    }

    public exitRoom() {
        console.log(`[Player] Exiting Room: ${this.currentRoomId}`);
        this.audioManager.playDoorClose();
        this.audioManager.setRoomAmbiance(false);
        this.isInRoom = false;
        this.currentRoomId = null;
        this.entryKeyDir = null;
        this.mesh.position.x = 0;
        this.x = 0;
        // Maintain orientation (facing blackboard was 0, which is BACKWARD)
        this.facing = 'BACKWARD';
    }

    public triggerFall() {
        this.isFalling = true;
        this.fallVelocityY = 0;
        this.yOffset = 0;
    }

    public reset() {
        this.isFalling = false;
        this.fallVelocityY = 0;
        this.yOffset = 0;
        this.isInRoom = false;
        this.currentRoomId = null;
    }

    public resetToHallway() {
        this.exitRoom();
    }

    public setPosition(z: number, floor: number) {
        this.z = z;
        this.currentFloor = floor;
        this.updatePosition();
    }

    public toggleFacing() {
        this.facing = (this.facing === 'FORWARD') ? 'BACKWARD' : 'FORWARD';
    }

    public getPosition() {
        return { x: this.x, z: this.z, facing: this.facing };
    }

    private updatePosition() {
        const floorY = (this.currentFloor - 1) * this.floorHeight + this.yOffset;
        this.mesh.position.set(this.x, floorY, this.z);
    }

    private updateCamera(snap: boolean = false) {
        let targetPos: THREE.Vector3;
        // Camera height base: usually floorBaseY, but follows mesh.position.y if falling
        const floorBaseY = (this.currentFloor - 1) * this.floorHeight;

        // Base Y for camera focus
        const cameraBaseY = floorBaseY;

        if (this.isInRoom && this.currentRoomId === 'ENTRANCE') {
            // Camera behind player facing +X (away from school)
            targetPos = new THREE.Vector3(this.x - 8, cameraBaseY + 4, this.z);
        } else {
            const offsetZ = (this.facing === 'FORWARD') ? 5 : -5;
            targetPos = new THREE.Vector3(this.x, cameraBaseY + 3, this.z + offsetZ);
        }

        if (snap) {
            this.camera.position.copy(targetPos);
        } else {
            this.camera.position.lerp(targetPos, 0.1);
        }

        const lookAtTarget = new THREE.Vector3(this.x, cameraBaseY + 1, this.z);
        if (this.isInRoom && this.currentRoomId === 'ENTRANCE') {
            lookAtTarget.x += 1; // Look slightly ahead in X
        }
        this.camera.lookAt(lookAtTarget);
    }
}
