import React from 'react';

interface MinimapProps {
    playerPos: { x: number; z: number; facing: 'FORWARD' | 'BACKWARD' };
    npcPositions: { x: number; z: number; floor: number; active: boolean }[];
    doors: { x: number; z: number; floor: number; roomId: string }[];
    currentFloor: number;
    targetRoom: string;
}

export default function Minimap({ playerPos, npcPositions, doors, currentFloor, targetRoom }: MinimapProps) {
    const mapWidth = 140;
    const mapHeight = 220;
    const scale = 2.0; // 2px per meter
    const mapLength = 100; // 100m corridor
    const safePadding = 10;

    // Transform World to Map coordinates
    // World Z: 0 (Start) to -100 (End)
    // Map Y: Bottom (210) to Top (10)
    const getMapY = (z: number) => {
        // z is usually negative
        return (mapHeight - safePadding) + (z * scale);
    };

    const getMapX = (x: number) => {
        return (mapWidth / 2) + (x * scale);
    };

    // Filter relevant entities
    const floorDoors = doors.filter(d => d.floor === currentFloor);
    const floorNpcs = npcPositions.filter(n => n.floor === currentFloor && n.active);

    return (
        <div style={{
            position: 'absolute', bottom: '20px', left: '20px',
            width: `${mapWidth}px`, height: `${mapHeight}px`,
            background: 'rgba(0, 0, 0, 0.5)',
            border: '2px solid rgba(255, 255, 255, 0.3)',
            borderRadius: '10px',
            backdropFilter: 'blur(4px)',
            boxShadow: '0 0 10px rgba(0,0,0,0.5)'
        }}>
            <svg width="100%" height="100%" viewBox={`0 0 ${mapWidth} ${mapHeight}`}>
                {/* 1. Corridor Background */}
                <rect
                    x={(mapWidth / 2) - (4 * scale)}
                    y={safePadding}
                    width={8 * scale}
                    height={mapLength * scale}
                    fill="rgba(255, 255, 255, 0.1)"
                />

                {/* 2. Rooms (Represented by doors/blocks) */}
                {floorDoors.map((door, i) => {
                    const isTarget = door.roomId === targetRoom;
                    const isEntrance = door.roomId === 'ENTRANCE';

                    // Room Dimensions
                    const roomW = isEntrance ? 40 : 15;
                    const roomH = isEntrance ? 40 : 15; // Entrance is larger

                    // Center X calculation
                    // Regular room: centered at door.x +/- offset
                    // Entrance: door.x is at Corridor edge (+4). Room interior is at +30.
                    // So if door.x > 0, room is to the right.

                    let roomX;
                    if (isEntrance) {
                        // Entrance Center X is roughly 30.
                        roomX = 30;
                    } else {
                        // Classroom: door.x approx -4. Center -11.5.
                        roomX = door.x < 0 ? door.x - (roomW / 2) : door.x + (roomW / 2);
                    }

                    // Rect X (Top-Left)
                    const rectX = getMapX(roomX - roomW / 2);

                    // Rect Y (Top-Left)
                    // SVG Y increases downwards. Top is smaller Y.
                    // Game Z: Bottom (0) -> Top (-100).
                    // Room extends from z-H/2 (Top) to z+H/2 (Bottom).
                    // We want the SVG rect Y to start at the Top (Most negative Z).
                    // getMapY maps Z -> Y.
                    // So we pass the Top Z (More negative) to get the Top Y (Smaller Y).
                    const rectY = getMapY(door.z - roomH / 2);

                    return (
                        <g key={i}>
                            {/* Room Rect */}
                            <rect
                                x={rectX}
                                y={rectY}
                                width={roomW * scale}
                                height={roomH * scale}
                                fill={isTarget ? "rgba(255, 170, 0, 0.5)" : "rgba(100, 100, 100, 0.3)"}
                                stroke={isTarget ? "#ffaa00" : "rgba(200,200,200,0.5)"}
                                strokeWidth="1"
                            />
                            {/* Door Marker */}
                            <rect
                                x={getMapX(door.x - 0.5)}
                                y={getMapY(door.z + 1)}
                                width={1 * scale}
                                height={2 * scale}
                                fill={isTarget ? "#ffaa00" : "#ddd"}
                            />
                        </g>
                    );
                })}

                {/* 3. NPCs */}
                {floorNpcs.map((npc, i) => (
                    <circle
                        key={`npc-${i}`}
                        cx={getMapX(npc.x)}
                        cy={getMapY(npc.z)}
                        r={3}
                        fill="#ff4444"
                    />
                ))}

                {/* 4. Player */}
                <g transform={`translate(${getMapX(playerPos.x)}, ${getMapY(playerPos.z)})`}>
                    <circle
                        r={4}
                        fill="#00ffff"
                        stroke="white"
                        strokeWidth="1"
                    />
                    {/* View Cone / Direction */}
                    <path
                        d="M -3 3 L 0 -5 L 3 3"
                        fill="white"
                        transform={playerPos.facing === 'BACKWARD' ? "rotate(180)" : ""}
                    />
                </g>

                {/* 5. Floor Indicator Text */}
                <text
                    x="10"
                    y="20"
                    fill="white"
                    fontFamily="monospace"
                    fontSize="12"
                    opacity="0.8"
                >
                    {currentFloor}F
                </text>
            </svg>
        </div>
    );
}
