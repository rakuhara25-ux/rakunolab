import * as THREE from 'three';

export class NPC {
    public mesh: THREE.Group;
    public floor: number;
    public z: number = 0;
    public x: number = 0;
    private direction: number = 1; // 1 or -1
    private moveSpeed: number = 3;
    private moveTimer: number = 0;
    private changeInterval: number;
    private animationTime: number = 0;
    private scale: number;

    // Mesh parts for animation
    private leftLeg: THREE.Mesh;
    private rightLeg: THREE.Mesh;
    private torso: THREE.Group;
    public active: boolean = true;

    constructor(scene: THREE.Scene, floor: number, changeInterval: number, scale: number = 1.0) {
        this.floor = floor;
        this.changeInterval = changeInterval;
        this.scale = scale;
        this.mesh = new THREE.Group();

        // Simple Humanoid Mesh
        const torsoGeo = new THREE.CapsuleGeometry(0.4, 0.8 * this.scale, 4, 8);
        const torsoMat = new THREE.MeshLambertMaterial({ color: 0x455a64 });
        const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
        torsoMesh.position.y = 1.4 * this.scale;

        this.torso = new THREE.Group();
        this.torso.add(torsoMesh);

        const headGeo = new THREE.SphereGeometry(0.28 * this.scale, 16, 16);
        const headMat = new THREE.MeshLambertMaterial({ color: 0xffdbac });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 2.15 * this.scale;
        this.torso.add(head);

        const legGeo = new THREE.CapsuleGeometry(0.12 * this.scale, 0.5 * this.scale, 4, 8);
        const legMat = new THREE.MeshLambertMaterial({ color: 0x263238 });

        this.leftLeg = new THREE.Mesh(legGeo, legMat);
        this.leftLeg.position.set(-0.2 * this.scale, 0.4 * this.scale, 0);
        this.mesh.add(this.leftLeg);

        this.rightLeg = new THREE.Mesh(legGeo, legMat);
        this.rightLeg.position.set(0.2 * this.scale, 0.4 * this.scale, 0);
        this.mesh.add(this.rightLeg);

        this.mesh.add(this.torso);
        scene.add(this.mesh);

        this.randomizePosition(-90, -10); // Default corridor range
    }

    public setSpeed(speed: number) {
        this.moveSpeed = speed;
    }

    public setPosition(x: number, y: number, z: number) {
        this.x = x;
        this.z = z;
        this.mesh.position.set(x, y, z);
    }

    public setActive(active: boolean) {
        this.active = active;
        this.mesh.visible = active;
    }

    public randomizePosition(minZ: number, maxZ: number) {
        this.z = minZ + Math.random() * (maxZ - minZ);
        this.direction = Math.random() > 0.5 ? 1 : -1;
        this.moveTimer = 0;
        this.updateMeshPosition();
    }

    public update(delta: number, playerPos: { x: number, z: number, floor: number, isInRoom: boolean }) {
        if (!this.active) return;

        this.moveTimer += delta;
        if (this.moveTimer >= this.changeInterval) {
            this.direction *= -1;
            this.moveTimer = 0;
        }

        // Check if player is blocking path
        let isBlocked = false;
        if (!playerPos.isInRoom && playerPos.floor === this.floor && Math.abs(playerPos.x) < 2) {
            const distZ = playerPos.z - this.z;
            // If player is in front of NPC within 1.5 units
            if (this.direction === 1 && distZ > 0 && distZ < 1.5) isBlocked = true;
            if (this.direction === -1 && distZ < 0 && distZ > -1.5) isBlocked = true;
        }

        if (!isBlocked) {
            this.z += this.direction * this.moveSpeed * delta;

            // Boundary check
            if (this.z > 0) { this.z = 0; this.direction = -1; this.moveTimer = 0; }
            if (this.z < -100) { this.z = -100; this.direction = 1; this.moveTimer = 0; }

            // Animation only if moving
            this.animationTime += delta * 8;
            const legSwing = Math.sin(this.animationTime) * 0.4;
            this.leftLeg.rotation.x = legSwing;
            this.rightLeg.rotation.x = -legSwing;
            this.torso.position.y = Math.abs(Math.cos(this.animationTime * 2)) * 0.03 * this.scale;
        } else {
            // Idle when blocked
            this.leftLeg.rotation.x = 0;
            this.rightLeg.rotation.x = 0;
            this.torso.position.y = 0;
        }

        // Face direction
        this.mesh.rotation.y = this.direction === 1 ? 0 : Math.PI;

        this.updateMeshPosition();
    }

    private updateMeshPosition() {
        const floorY = (this.floor - 1) * 10;
        this.mesh.position.set(this.x, floorY, this.z);
    }
}
