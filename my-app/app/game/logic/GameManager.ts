import * as THREE from 'three';
import { LevelManager } from './World/LevelManager';
import { Player } from './Characters/Player';
import { NPC } from './Characters/NPC';
import { AudioManager } from './AudioManager';

export type GameState = 'LOBBY' | 'PLAYING' | 'RESULT' | 'GAMEOVER';

export class GameManager {
    private container: HTMLElement;
    public scene: THREE.Scene;
    public camera: THREE.PerspectiveCamera;
    public renderer: THREE.WebGLRenderer;
    private animationId: number | null = null;
    private clock: THREE.Clock;

    // Systems
    private levelManager: LevelManager;
    private player: Player;
    private npcs: NPC[] = [];
    private roomNpcs: NPC[] = [];
    private audioManager: AudioManager;

    // Game Data
    public state: GameState = 'LOBBY';
    public currentPeriod: number = 1; // 1-7
    public targetRoom: string = '';
    public targetFloor: number = 1;
    public timeLeft: number = 0;
    private fadeOpacity: number = 0;
    private isTransitioning: boolean = false;
    private periodDuration: number = 60; // 60 seconds
    private fallTimer: number = 0;

    // Input
    private keys = {
        up: false,
        down: false,
        left: false,
        right: false,
        space: false,
        c: false
    };

    // Callbacks for UI
    public onStateChange?: (state: any) => void;

    constructor(container: HTMLElement, onStateChange?: (state: any) => void) {
        this.container = container;
        this.onStateChange = onStateChange;
        this.clock = new THREE.Clock();
        this.clock.start();

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x2a1a3e);
        this.scene.fog = new THREE.FogExp2(0x2a1a3e, 0.02);

        this.camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
        this.camera.position.set(0, 5, 10);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.shadowMap.enabled = true;
        container.appendChild(this.renderer.domElement);

        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffaa88, 0.6); // Warm orange evening glow
        this.scene.add(ambientLight);

        const sunLight = new THREE.DirectionalLight(0xffaa22, 1.0); // Sunset sun
        sunLight.position.set(50, 10, -50); // Low angle from window side
        sunLight.castShadow = true;
        this.scene.add(sunLight);

        // DEBUG: Axis Helper
        const axesHelper = new THREE.AxesHelper(5);
        this.scene.add(axesHelper);

        // Init Config
        this.audioManager = new AudioManager(this.camera);
        this.levelManager = new LevelManager(this.scene);
        this.player = new Player(this.scene, this.camera, this.levelManager, this.audioManager);

        // Init Corridor NPCs (2 per floor, 1.5x scale)
        const moveIntervals = [3, 7];
        for (let f = 1; f <= 4; f++) {
            this.npcs.push(new NPC(this.scene, f, moveIntervals[0], 1.5));
            this.npcs.push(new NPC(this.scene, f, moveIntervals[1], 1.5));
        }

        // Init Room NPCs (3-8 per room, 1.0x scale)
        this.initRoomNPCs();

        this.player.setNPCs([...this.npcs, ...this.roomNpcs]);

        // Bind Inputs
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);
        window.addEventListener('resize', this.handleResize);

        // Start
        // this.startGame(); // Removed auto-start to allow Lobby
        this.loop();
    }

    public startGame() {
        this.triggerTransition(() => {
            console.log("[GameManager] startGame called");
            this.player.reset();

            // Randomly pick an environment theme
            const themes: ('SEA' | 'FOREST' | 'SKY')[] = ['SEA', 'FOREST', 'SKY'];
            const pickedTheme = themes[Math.floor(Math.random() * themes.length)];
            (this.levelManager as any).setupEnvironment(pickedTheme);
            this.audioManager.setAmbiance(pickedTheme);

            this.state = 'PLAYING';
            this.currentPeriod = 1;

            // 1. Reset/Prepare Doors
            const allPossibleDoors = this.levelManager.getDoors().filter(d => d.originalRoomId !== 'ENTRANCE');
            const floor1Classrooms = allPossibleDoors.filter(d => d.floor === 1);
            const randomClassroomForEntrance = floor1Classrooms[Math.floor(Math.random() * floor1Classrooms.length)];
            this.levelManager.repositionEntrance(randomClassroomForEntrance.z);

            // 2. Assign special rooms (Music, Art, Lab)
            this.levelManager.assignSpecialRooms(["音楽室", "美術室", "実験室"]);

            // 3. Pick Start Position (AFTER names are assigned)
            const renamedDoors = this.levelManager.getDoors().filter(d => d.roomId !== 'ENTRANCE');
            const startDoor = renamedDoors[Math.floor(Math.random() * renamedDoors.length)];

            console.log(`[GameManager] Spawning player in Room: ${startDoor.roomId} (Original: ${startDoor.originalRoomId})`);
            this.player.setPosition(startDoor.z, startDoor.floor);
            this.player.enterRoom(startDoor.roomId, -1, startDoor.x);

            // 4. Start first period
            this.startPeriod();
        });
        this.emitUIUpdate();
    }

    private initRoomNPCs() {
        const doors = this.levelManager.getDoors();
        for (const d of doors) {
            const count = 1 + Math.floor(Math.random() * 3); // 1 to 3 (Approx 1/3 of 3-8)
            for (let i = 0; i < count; i++) {
                // 1.0 scale, 0 interval (static)
                const npc = new NPC(this.scene, d.floor, 0, 1.0);
                npc.setSpeed(0);
                npc.setActive(true);

                // Bounds logic
                let rx, rz;
                if (d.roomId === 'ENTRANCE') {
                    // Entrance X: [10, 50], Z: [d.z - 20, d.z + 20]
                    rx = 10 + Math.random() * 40;
                    rz = d.z - 20 + Math.random() * 40;
                } else {
                    // Classroom X: [-19, -4], Z: [d.z - 7.5, d.z + 7.5]
                    rx = -19 + Math.random() * 15;
                    rz = d.z - 7.5 + Math.random() * 15;
                }
                const floorY = (d.floor - 1) * 10;
                npc.setPosition(rx, floorY, rz);
                this.roomNpcs.push(npc);
            }
        }
    }

    private startPeriod() {
        this.timeLeft = 25; // 25 seconds per period

        // Pick random target (can be classroom or entrance)
        const doors = this.levelManager.getDoors();
        let validDoors = doors;
        // If final period, maybe force entrance? or just random.
        // Let's keep it random but ensure we don't pick the room player is CURRENTLY in if possible.
        const filteredDoors = doors.filter(d => d.roomId !== this.player.currentRoomId);
        const randomDoor = filteredDoors[Math.floor(Math.random() * filteredDoors.length)];

        console.log(`[GameManager] Picked target room object:`, randomDoor);
        this.targetRoom = randomDoor.roomId;
        this.targetFloor = randomDoor.floor;
        console.log(`[GameManager] New target string: ${this.targetRoom} at floor ${this.targetFloor}`);

        // Randomize NPC positions and active state
        this.npcs.forEach(npc => {
            npc.randomizePosition(-90, -10);
            npc.setActive(Math.random() > 0.5); // 50% chance to be active
        });

        this.emitUIUpdate();
    }

    private handleKeyDown = (e: KeyboardEvent) => {
        let changed = false;
        switch (e.code) {
            case 'ArrowUp':
                if (!this.keys.up) {
                    this.keys.up = true;
                    this.activeKey = '↑';
                    changed = true;
                    console.log("[GameManager] KeyDown: ArrowUp");
                }
                e.preventDefault();
                break;
            case 'ArrowDown':
                if (!this.keys.down) {
                    if (!this.player.isInRoom) {
                        this.player.toggleFacing();
                    }
                    this.keys.down = true;
                    this.activeKey = '↓';
                    changed = true;
                    console.log("[GameManager] KeyDown: ArrowDown");
                }
                e.preventDefault();
                break;
            case 'ArrowLeft':
                if (!this.keys.left) {
                    this.keys.left = true;
                    this.handleSideValues(-1);
                    this.activeKey = '←';
                    changed = true;
                    console.log("[GameManager] KeyDown: ArrowLeft");
                }
                e.preventDefault();
                break;
            case 'ArrowRight':
                if (!this.keys.right) {
                    this.keys.right = true;
                    this.handleSideValues(1);
                    this.activeKey = '→';
                    changed = true;
                    console.log("[GameManager] KeyDown: ArrowRight");
                }
                e.preventDefault();
                break;
            case 'Space':
                if (!this.keys.space && !this.isTransitioning) {
                    if (!this.player.isInRoom) {
                        this.player.triggerJump(); // Jump before/during transition
                        this.triggerTransition(() => {
                            this.audioManager.playTransition();
                            this.player.setFloor(1);
                        });
                    }
                    this.keys.space = true;
                    this.activeKey = 'UP FLOOR';
                    changed = true;
                    console.log("[GameManager] KeyDown: Space");
                }
                e.preventDefault();
                break;
            case 'KeyC':
                if (!this.keys.c && !this.isTransitioning) {
                    if (!this.player.isInRoom) {
                        this.player.triggerCrouch(); // Crouch animation
                        if (this.player.currentFloor === 1) {
                            // Pitfall!
                            console.log("[GameManager] PITFALL! Falling through floor 1");
                            this.player.triggerFall();
                            this.fallTimer = 1.0; // 1 second fall
                        } else {
                            this.triggerTransition(() => {
                                this.audioManager.playTransition();
                                this.player.setFloor(-1);
                                this.player.triggerFallFromCeiling();
                            });
                        }
                    }
                    this.keys.c = true;
                    this.activeKey = 'DOWN FLOOR';
                    changed = true;
                    console.log("[GameManager] KeyDown: KeyC");
                }
                e.preventDefault();
                break;
        }
        if (changed) this.emitUIUpdate();
    };

    private handleSideValues(dir: 1 | -1) {
        if (this.isTransitioning) return;

        if (this.player.checkRoomInteraction(dir)) {
            let isEntrance = false;
            if (this.player.isInRoom) {
                isEntrance = this.player.currentRoomId === 'ENTRANCE';
            } else {
                const doors = this.levelManager.getDoors();
                const d = doors.find(door => {
                    const isCorrectSide = (door.x < 0 && dir === ((this.player.facing === 'FORWARD') ? -1 : 1)) ||
                        (door.x > 0 && dir === ((this.player.facing === 'FORWARD') ? 1 : -1));
                    return door.floor === this.player.currentFloor && Math.abs(door.z - this.player.getPosition().z) < 2.5 && isCorrectSide;
                });
                isEntrance = d?.originalRoomId === 'ENTRANCE';
            }

            if (!isEntrance) {
                this.triggerTransition(() => {
                    this.player.attemptRoomInteraction(dir);
                });
                return;
            }
        }
        this.player.attemptRoomInteraction(dir);
    }

    private handleKeyUp = (e: KeyboardEvent) => {
        let changed = false;
        switch (e.code) {
            case 'ArrowUp': this.keys.up = false; if (this.activeKey === '↑') this.activeKey = null; changed = true; break;
            case 'ArrowDown': this.keys.down = false; if (this.activeKey === '↓') this.activeKey = null; changed = true; break;
            case 'ArrowLeft': this.keys.left = false; if (this.activeKey === '←') this.activeKey = null; changed = true; break;
            case 'ArrowRight': this.keys.right = false; if (this.activeKey === '→') this.activeKey = null; changed = true; break;
            case 'Space': this.keys.space = false; if (this.activeKey === 'UP FLOOR') this.activeKey = null; changed = true; break;
            case 'KeyC': this.keys.c = false; if (this.activeKey === 'DOWN FLOOR') this.activeKey = null; changed = true; break;
        }
        if (changed) this.emitUIUpdate();
    };

    private handleResize = () => {
        if (!this.container) return;
        this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    };

    private async triggerTransition(action: () => void) {
        if (this.isTransitioning) return;
        this.isTransitioning = true;

        // 1. Fade out
        this.fadeOpacity = 1;
        this.emitUIUpdate();

        // Wait for fade half-way
        await new Promise(resolve => setTimeout(resolve, 300));

        // 2. Perform action (teleport/snap)
        action();
        this.player.snapCamera();

        // 3. Fade in
        this.fadeOpacity = 0;
        this.emitUIUpdate();
        this.isTransitioning = false;

        // Trigger look around after transition is done
        this.player.triggerLookAround();
    }

    private loop = () => {
        const delta = this.clock.getDelta();

        if (this.state === 'PLAYING') {
            if (this.fallTimer > 0) {
                this.fallTimer -= delta;
                if (this.fallTimer <= 0) {
                    this.state = 'GAMEOVER';
                    this.audioManager.stopAll();
                    this.emitUIUpdate();
                }
            } else {
                this.timeLeft -= delta;
            }

            if (this.timeLeft <= 0) {
                console.log("[GameManager] Time Over - Game Over");
                this.timeLeft = 0;
                this.state = 'GAMEOVER';
                this.audioManager.stopAll();
                this.emitUIUpdate();
            }

            // Check Win Condition
            if (this.player.isInRoom && this.player.currentRoomId === this.targetRoom) {
                console.log(`[GameManager] Goal Success! Target was ${this.targetRoom}. Advancing to next period.`);
                this.nextPeriod();
            }

            this.player.update(delta, this.keys);
            const playerPos = {
                x: this.player.getPosition().x,
                z: this.player.getPosition().z,
                floor: this.player.currentFloor,
                isInRoom: this.player.isInRoom
            };
            this.npcs.forEach(npc => npc.update(delta, playerPos));
            this.levelManager.updateDoors(delta, this.player.mesh.position.z, this.player.currentFloor, this.player.currentRoomId);
            this.levelManager.update(delta);

            // Emit every frame for smooth timer
            this.emitUIUpdate();
        }

        this.renderer.render(this.scene, this.camera);
        this.animationId = requestAnimationFrame(this.loop);
    };

    public resetToLobby() {
        this.state = 'LOBBY';
        this.audioManager.stopAll();
        this.currentPeriod = 1;
        this.player.exitRoom();
        this.emitUIUpdate();
    }

    private nextPeriod() {
        if (this.currentPeriod >= 7) {
            this.state = 'RESULT';
            this.audioManager.stopAll();
            this.emitUIUpdate();
        } else {
            this.currentPeriod++;
            this.startPeriod();
        }
    }

    // UI Feedback
    private activeKey: string | null = null;

    private emitUIUpdate() {
        if (this.onStateChange) {
            this.onStateChange({
                state: this.state,
                period: this.currentPeriod,
                target: this.targetRoom,
                targetFloor: this.targetFloor,
                time: this.timeLeft,
                floor: this.player.currentFloor,
                isTakingClass: this.player.isInRoom,
                activeKey: this.activeKey,
                fadeOpacity: this.fadeOpacity
            });
        }
    }

    public dispose() {
        if (this.animationId !== null) cancelAnimationFrame(this.animationId);
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        window.removeEventListener('resize', this.handleResize);
        this.audioManager.stopAll();
        this.renderer.dispose();
        if (this.renderer.domElement.parentElement) {
            this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
        }
    }
}
