import * as THREE from 'three';

export type EnvironmentTheme = 'SEA' | 'FOREST' | 'SKY';

export class LevelManager {
    private scene: THREE.Scene;
    private floorCount = 4;
    private floorHeight = 10;
    private corridorLength = 100;
    private corridorWidth = 8;

    private labelMeshes: Map<string, THREE.Mesh> = new Map();
    private seaMesh: THREE.Mesh | null = null;
    private waveMesh: THREE.Mesh | null = null;
    private floorTexture: THREE.CanvasTexture | null = null;
    private clouds: THREE.Group[] = [];
    private environmentGroup: THREE.Group;
    private animationTime: number = 0;

    // Storage for collidable objects or triggers
    public doors: { floor: number, z: number, x: number, roomId: string, originalRoomId: string }[] = [];
    public doorObjects: Map<string, { mesh: THREE.Mesh, isOpen: boolean, targetX: number, closedX: number }> = new Map();

    constructor(scene: THREE.Scene) {
        this.scene = scene;
        this.environmentGroup = new THREE.Group();
        this.scene.add(this.environmentGroup);

        this.generateSchool();
        this.updateDoorLabels();
    }

    private generateSchool() {
        // Default environment
        this.setupEnvironment('SEA');

        for (let f = 0; f < this.floorCount; f++) {
            // 1. Core Structures (Floor, Ceiling, Window Wall, End Walls)
            this.createFloorWalls(f);

            // 2. Classroom Wall (Left side, segmented with doors)
            this.createClassroomWall(f);

            // 2. Classroom Wall (Left side, segmented with doors)
            this.createClassroomWall(f);
        }
    }

    private createFloorWalls(floorIndex: number) {
        const floorY = floorIndex * this.floorHeight;
        if (!this.floorTexture) this.floorTexture = this.createWoodTexture();
        const materialFloor = new THREE.MeshStandardMaterial({
            map: this.floorTexture,
            roughness: 0.7
        });

        // Floor
        const floorGeo = new THREE.PlaneGeometry(this.corridorWidth, this.corridorLength);
        const floor = new THREE.Mesh(floorGeo, materialFloor);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(0, floorY, -this.corridorLength / 2);
        this.scene.add(floor);

        // Right Wall (Window side)
        this.createWindowWall(floorIndex, floorY);

        // End Walls (z=0 and z=-100)
        const endWallGeo = new THREE.BoxGeometry(this.corridorWidth, 4, 0.5);
        const endWallMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });

        const wallEnd1 = new THREE.Mesh(endWallGeo, endWallMat);
        wallEnd1.position.set(0, floorY + 2, 0.25); // Set flush with end
        this.scene.add(wallEnd1);

        const wallEnd2 = new THREE.Mesh(endWallGeo, endWallMat);
        wallEnd2.position.set(0, floorY + 2, -this.corridorLength - 0.25);
        this.scene.add(wallEnd2);

        // Ceiling
        const ceilingGeo = new THREE.PlaneGeometry(this.corridorWidth, this.corridorLength);
        const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb, side: THREE.DoubleSide });
        const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(0, floorY + 4, -this.corridorLength / 2);
        this.scene.add(ceiling);
    }

    private createClassroomWall(floorIndex: number) {
        const floorY = floorIndex * this.floorHeight;
        const wallX = -this.corridorWidth / 2;
        const doorWidth = 2;
        const wallHeight = 4;
        const material = new THREE.MeshLambertMaterial({ color: 0xf5f5dc }); // Beige

        const segmentCount = 5;
        const segmentLen = this.corridorLength / segmentCount;

        for (let i = 0; i < segmentCount; i++) {
            const z = -(i * segmentLen + segmentLen / 2);
            const roomId = `${floorIndex + 1}-${i + 1}`;

            // 1. Wall Parts around door
            const w1Len = (segmentLen - doorWidth) / 2;
            const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallHeight, w1Len), material);
            w1.position.set(wallX, floorY + wallHeight / 2, -(i * segmentLen + w1Len / 2));
            this.scene.add(w1);

            const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallHeight, w1Len), material);
            w2.position.set(wallX, floorY + wallHeight / 2, -((i + 1) * segmentLen - w1Len / 2));
            this.scene.add(w2);

            const doorHeight = 3.2;
            const w3Height = wallHeight - doorHeight;
            const w3 = new THREE.Mesh(new THREE.BoxGeometry(0.5, w3Height, doorWidth), material);
            w3.position.set(wallX, floorY + doorHeight + w3Height / 2, z);
            this.scene.add(w3);

            // 1.5 Small Windows in the wall segments (Doubled)
            this.createSmallClassWindow(wallX, floorY + 2.5, -(i * segmentLen + w1Len / 4));
            this.createSmallClassWindow(wallX, floorY + 2.5, -(i * segmentLen + 3 * w1Len / 4));
            this.createSmallClassWindow(wallX, floorY + 2.5, -((i + 1) * segmentLen - 3 * w1Len / 4));
            this.createSmallClassWindow(wallX, floorY + 2.5, -((i + 1) * segmentLen - w1Len / 4));

            // 2. Door Trigger Data
            this.doors.push({ floor: floorIndex + 1, z, x: wallX, roomId, originalRoomId: roomId });

            // 3. Visual Door Mesh
            this.createSlidingDoor(wallX, z, floorIndex, roomId);

            // 4. Create actual 3D Room Area
            this.create3DRoomArea(floorIndex, floorY, z, roomId);
        }
    }

    private createSmallClassWindow(x: number, y: number, z: number) {
        // Window Frame
        const frameGeo = new THREE.BoxGeometry(0.6, 1.2, 2.0);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a1a0a });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(x, y, z);
        this.scene.add(frame);

        // Glass
        const glassGeo = new THREE.PlaneGeometry(1.8, 1.0);
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0xaabbff,
            transparent: true,
            opacity: 0.4,
            emissive: 0x112233
        });

        // Corridor side glass
        const g1 = new THREE.Mesh(glassGeo, glassMat);
        g1.rotation.y = -Math.PI / 2;
        g1.position.set(x - 0.31, y, z);
        this.scene.add(g1);

        // Room side glass
        const g2 = new THREE.Mesh(glassGeo, glassMat);
        g2.rotation.y = Math.PI / 2;
        g2.position.set(x + 0.31, y, z);
        this.scene.add(g2);
    }

    private createWoodTexture(): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d')!;

        // Base color (Dark wood)
        ctx.fillStyle = '#4a2c14';
        ctx.fillRect(0, 0, 512, 512);

        // Plank lines
        ctx.strokeStyle = '#2a1a0a';
        ctx.lineWidth = 2;
        const plankH = 64;
        for (let py = 0; py < 512; py += plankH) {
            ctx.beginPath();
            ctx.moveTo(0, py);
            ctx.lineTo(512, py);
            ctx.stroke();

            // Vertical joints
            for (let px = (py / plankH % 2) * 128; px < 512; px += 256) {
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(px, py + plankH);
                ctx.stroke();
            }
        }

        // Wood grain streaks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        for (let i = 0; i < 400; i++) {
            const gx = Math.random() * 512;
            const gy = Math.random() * 512;
            const gw = 10 + Math.random() * 80;
            const gh = 1 + Math.random() * 2;
            ctx.fillRect(gx, gy, gw, gh);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 10); // Repeat along the 100m corridor
        return tex;
    }

    private createSlidingDoor(x: number, z: number, floorIndex: number, roomId: string) {
        const floorY = floorIndex * this.floorHeight;
        const doorGeo = new THREE.BoxGeometry(0.2, 3.2, 2);
        const doorMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63 }); // Wood color
        const door = new THREE.Mesh(doorGeo, doorMat);

        // Position it slightly inside the wall x
        const closedX = x + 0.1;
        door.position.set(closedX, floorY + 1.6, z);
        this.scene.add(door);

        this.doorObjects.set(roomId, {
            mesh: door,
            isOpen: false,
            closedX: closedX,
            targetX: closedX // We'll move it along Z actually for sliding!
        });
    }

    public updateDoors(delta: number, playerZ: number, playerFloor: number, currentRoomId: string | null) {
        this.doors.forEach(d => {
            const doorObj = this.doorObjects.get(d.originalRoomId);
            if (!doorObj) return;

            // Door opens if player is near or inside
            const isNear = Math.abs(d.z - playerZ) < 2.5 && d.floor === playerFloor;
            const isInside = currentRoomId === d.roomId;

            doorObj.isOpen = isNear || isInside;

            // Sliding animation (move along Z)
            const slideDirection = d.x < 0 ? 1 : -1;
            const targetZ = doorObj.isOpen ? d.z + (1.8 * slideDirection) : d.z;
            doorObj.mesh.position.z = THREE.MathUtils.lerp(doorObj.mesh.position.z, targetZ, delta * 5);
        });
    }

    private create3DRoomArea(floorIndex: number, y: number, z: number, roomId: string) {
        const roomSize = 15;
        const roomHeight = 4;
        const wallX = -this.corridorWidth / 2; // -4
        const roomX = wallX - (roomSize / 2); // -11.5

        // Room Floor
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(roomSize, roomSize),
            new THREE.MeshStandardMaterial({ color: 0x444444 })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(roomX, y, z);
        this.scene.add(floor);

        // Room Ceiling
        const ceil = new THREE.Mesh(
            new THREE.PlaneGeometry(roomSize, roomSize),
            new THREE.MeshStandardMaterial({ color: 0x555555 })
        );
        ceil.rotation.x = Math.PI / 2;
        ceil.position.set(roomX, y + roomHeight, z);
        this.scene.add(ceil);

        // Walls
        const wallMat = new THREE.MeshLambertMaterial({ color: 0xf5f5dc });

        const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomHeight), wallMat);
        backWall.position.set(roomX, y + roomHeight / 2, z - roomSize / 2);
        this.scene.add(backWall);

        const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomHeight), wallMat);
        frontWall.position.set(roomX, y + roomHeight / 2, z + roomSize / 2);
        frontWall.rotation.y = Math.PI;
        this.scene.add(frontWall);

        const blackboard = new THREE.Mesh(
            new THREE.PlaneGeometry(8, 2.5),
            new THREE.MeshStandardMaterial({ color: 0x1a3a3a })
        );
        blackboard.position.set(roomX, y + 2, z + roomSize / 2 - 0.05);
        blackboard.rotation.y = Math.PI;
        this.scene.add(blackboard);

        const sideWallGeo = new THREE.PlaneGeometry(roomSize, roomHeight);
        const farWall = new THREE.Mesh(sideWallGeo, wallMat);
        farWall.position.set(roomX - roomSize / 2, y + roomHeight / 2, z);
        farWall.rotation.y = Math.PI / 2;
        this.scene.add(farWall);

        const deskGeo = new THREE.BoxGeometry(1.2, 0.8, 0.8);
        const deskMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                const desk = new THREE.Mesh(deskGeo, deskMat);
                desk.position.set(roomX + (col - 1) * 3, y + 0.4, z + (row - 1) * 3);
                this.scene.add(desk);
            }
        }
    }

    private createWindowWall(floorIndex: number, y: number) {
        const wallX = this.corridorWidth / 2;
        const segmentLen = 10;
        const segments = this.corridorLength / segmentLen;
        const mat = new THREE.MeshStandardMaterial({ color: 0x442211 });

        for (let i = 0; i < segments; i++) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 1), mat);
            pillar.position.set(wallX, y + 2, - (i * segmentLen));
            this.scene.add(pillar);

            const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, segmentLen - 1), mat);
            lowWall.position.set(wallX, y + 0.5, - (i * segmentLen + segmentLen / 2));
            this.scene.add(lowWall);

            const highWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, segmentLen - 1), mat);
            highWall.position.set(wallX, y + 3.75, - (i * segmentLen + segmentLen / 2));
            this.scene.add(highWall);
        }
    }

    private entranceGroup: THREE.Group | null = null;
    private entranceDoorData: { floor: number, z: number, x: number, roomId: string, originalRoomId: string } | null = null;

    private createEntranceArea() {
        this.entranceGroup = new THREE.Group();
        const roomX = 30;
        const roomSize = 40;
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(roomSize, roomSize),
            new THREE.MeshStandardMaterial({ color: 0xd2b48c })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(roomX, 0.01, 0);
        this.entranceGroup.add(floor);

        const doorFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 3.5, 4),
            new THREE.MeshStandardMaterial({ color: 0x331100 })
        );
        doorFrame.position.set(this.corridorWidth / 2, 1.75, 0);
        this.entranceGroup.add(doorFrame);
        this.scene.add(this.entranceGroup);
    }

    public repositionEntrance(z: number) {
        if (!this.entranceGroup) this.createEntranceArea();
        if (this.entranceGroup) this.entranceGroup.position.z = z;

        const roomId = "ENTRANCE";
        if (this.entranceDoorData) {
            this.entranceDoorData.z = z;
            const d = this.doors.find(door => door.originalRoomId === "ENTRANCE");
            if (d) d.z = z;
        } else {
            this.entranceDoorData = { floor: 1, z, x: this.corridorWidth / 2, roomId, originalRoomId: roomId };
            this.doors.push(this.entranceDoorData);
        }
        this.updateDoorLabels();
    }

    public assignSpecialRooms(specialNames: string[]) {
        // Reset all to original first
        this.doors.forEach(d => { d.roomId = d.originalRoomId; });

        const classrooms = this.doors.filter(d => d.originalRoomId !== 'ENTRANCE');

        // Fisher-Yates Shuffle
        for (let i = classrooms.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [classrooms[i], classrooms[j]] = [classrooms[j], classrooms[i]];
        }

        // Assign Names
        const selected = classrooms.slice(0, specialNames.length);
        selected.forEach((door, index) => {
            door.roomId = specialNames[index];
            console.log(`[LevelManager] Assigned ${specialNames[index]} to room originally ${door.originalRoomId} at Floor ${door.floor}`);
        });

        this.updateDoorLabels();
    }

    private createLabelMesh(text: string): THREE.Mesh {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        canvas.width = 512; canvas.height = 128;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.roundRect(0, 0, 512, 128, 20); ctx.fill();
        ctx.strokeStyle = 'white'; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = 'white'; ctx.font = 'bold 80px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 64);
        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), material);
        return mesh;
    }

    public updateDoorLabels() {
        this.doors.forEach(d => {
            let mesh = this.labelMeshes.get(d.originalRoomId);

            // Remove existing mesh to force full update
            if (mesh) {
                this.scene.remove(mesh);
                if (mesh.material instanceof THREE.Material) {
                    if ((mesh.material as any).map) (mesh.material as any).map.dispose();
                    mesh.material.dispose();
                }
                mesh.geometry.dispose();
                this.labelMeshes.delete(d.originalRoomId);
            }

            // Create New Mesh
            mesh = this.createLabelMesh(d.roomId);

            // Position
            const floorY = (d.floor - 1) * this.floorHeight;
            const surfaceOffset = (d.x < 0) ? 0.27 : -0.27;
            mesh.position.set(d.x + surfaceOffset, floorY + 3.2, d.z);
            mesh.rotation.y = (d.x < 0) ? Math.PI / 2 : -Math.PI / 2;

            this.scene.add(mesh);
            this.labelMeshes.set(d.originalRoomId, mesh);
        });
    }

    public getDoors() { return this.doors; }

    public setupEnvironment(theme: EnvironmentTheme) {
        this.clearEnvironment();
        console.log(`[LevelManager] Setting up environment: ${theme}`);
        if (theme === 'SEA') {
            this.createEveningSky(0x330505, 0x771111);
            this.createSea();
        } else if (theme === 'FOREST') {
            this.createEveningSky(0x050510, 0x050810); // Darker blue for forest
            this.createForest();
        } else if (theme === 'SKY') {
            this.createEveningSky(0xeeeeff, 0x87ceeb); // Light blue sky
            this.createSkyTheme();
        }
    }

    private clearEnvironment() {
        while (this.environmentGroup.children.length > 0) {
            const child = this.environmentGroup.children[0];
            child.traverse((node: any) => {
                if (node.geometry) node.geometry.dispose();
                if (node.material) {
                    if (Array.isArray(node.material)) node.material.forEach((m: any) => m.dispose());
                    else node.material.dispose();
                }
            });
            this.environmentGroup.remove(child);
        }
        this.seaMesh = null;
        this.waveMesh = null;
        this.clouds = [];
    }

    private createEveningSky(fogColor: number, skyColor: number) {
        this.scene.fog = new THREE.FogExp2(fogColor, 0.0025);
        const skyGeo = new THREE.PlaneGeometry(3000, 3000);
        const skyMat = new THREE.MeshBasicMaterial({ color: skyColor, side: THREE.DoubleSide });
        const sky = new THREE.Mesh(skyGeo, skyMat);
        sky.position.set(800, 50, -this.corridorLength / 2);
        sky.rotation.y = -Math.PI / 2;
        this.environmentGroup.add(sky);

        const duskGeo = new THREE.PlaneGeometry(3000, 1500);
        const duskMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.8 });
        const dusk = new THREE.Mesh(duskGeo, duskMat);
        dusk.position.set(799, 450, -this.corridorLength / 2);
        dusk.rotation.y = -Math.PI / 2;
        this.environmentGroup.add(dusk);

        const moonColor = (skyColor === 0x771111) ? 0xff3300 : 0xeeeeff;
        const moon = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ color: moonColor, transparent: true, opacity: 0.9 }));
        moon.position.set(750, 150, -this.corridorLength / 2 - 50);
        moon.rotation.y = -Math.PI / 2;
        this.environmentGroup.add(moon);
    }

    private createSea() {
        const seaGeo = new THREE.PlaneGeometry(2000, 2000);
        const seaMat = new THREE.MeshStandardMaterial({ color: 0x001a33, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.95 });
        this.seaMesh = new THREE.Mesh(seaGeo, seaMat);
        this.seaMesh.rotation.x = -Math.PI / 2;
        this.seaMesh.position.set(500, -0.5, -this.corridorLength / 2);
        this.environmentGroup.add(this.seaMesh);

        this.waveMesh = new THREE.Mesh(new THREE.PlaneGeometry(1000, 2000), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, side: THREE.DoubleSide }));
        this.waveMesh.rotation.x = -Math.PI / 2;
        this.waveMesh.position.set(25, -0.4, 0);
        this.environmentGroup.add(this.waveMesh);
    }

    private createForest() {
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshStandardMaterial({ color: 0x050a05 }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -0.1;
        this.environmentGroup.add(ground);

        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 12);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x110a00 });
        const leafGeo = new THREE.ConeGeometry(3, 8, 5);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x000200 });

        for (let i = 0; i < 400; i++) {
            const tree = new THREE.Group();
            const trunk = new THREE.Mesh(trunkGeo, trunkMat); trunk.position.y = 6; tree.add(trunk);
            const leaves = new THREE.Mesh(leafGeo, leafMat); leaves.position.y = 12; tree.add(leaves);
            tree.position.set(15 + Math.random() * 200, 0, (Math.random() - 0.5) * 500);
            tree.rotation.y = Math.random() * Math.PI;
            this.environmentGroup.add(tree);
        }

        const shaftGeo = new THREE.PlaneGeometry(8, 150);
        const shaftMat = new THREE.MeshBasicMaterial({ color: 0xccccff, transparent: true, opacity: 0.03, side: THREE.DoubleSide });
        for (let i = 0; i < 30; i++) {
            const shaft = new THREE.Mesh(shaftGeo, shaftMat);
            shaft.position.set(100 + Math.random() * 100, 50, (Math.random() - 0.5) * 300);
            shaft.rotation.set(0, Math.PI / 2, Math.PI / 5);
            this.environmentGroup.add(shaft);
        }
    }

    private createSkyTheme() {
        // Ground (Sky Blue)
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(2000, 2000),
            new THREE.MeshBasicMaterial({ color: 0x87ceeb }) // Matches sky
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.1;
        this.environmentGroup.add(ground);

        // Clouds (Low hanging puffs)
        const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
        for (let i = 0; i < 100; i++) {
            const group = new THREE.Group();
            const count = 3 + Math.floor(Math.random() * 4);
            for (let j = 0; j < count; j++) {
                const size = 2 + Math.random() * 5;
                const cloudPiece = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 8), cloudMat);
                cloudPiece.position.set(
                    (Math.random() - 0.5) * 10,
                    Math.random() * 2,
                    (Math.random() - 0.5) * 10
                );
                group.add(cloudPiece);
            }
            const rx = 20 + Math.random() * 300;
            const rz = (Math.random() - 0.5) * 800;
            group.position.set(rx, -1, rz);
            this.clouds.push(group);
            this.environmentGroup.add(group);
        }
    }

    public update(delta: number) {
        this.animationTime += delta;
        if (this.waveMesh) {
            this.waveMesh.position.x = 25 + Math.sin(this.animationTime * 0.8) * 5;
            (this.waveMesh.material as THREE.MeshBasicMaterial).opacity = 0.1 + (Math.sin(this.animationTime * 0.8) + 1) * 0.1;
        }

        // Cloud drifting
        this.clouds.forEach(cloud => {
            cloud.position.z += delta * 2; // Drift slowly
            if (cloud.position.z > 400) cloud.position.z = -400; // Loop
        });
    }
}
