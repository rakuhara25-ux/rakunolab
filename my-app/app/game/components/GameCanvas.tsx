"use client";
import React, { useEffect, useRef, useState } from 'react';
import { GameManager, GameState } from '../logic/GameManager';

import Minimap from './Minimap';

interface GameData {
    state: GameState;
    period: number;
    target: string;
    targetFloor: number;
    time: number;
    floor: number;
    isTakingClass?: boolean;
    activeKey?: string | null;
    fadeOpacity: number;
    // Minimap Data
    playerPos?: { x: number; z: number; facing: 'FORWARD' | 'BACKWARD' };
    npcPositions?: { x: number; z: number; floor: number; active: boolean }[];
    doors?: { x: number; z: number; floor: number; roomId: string }[];
    // Conversation Trap properties
    conversation?: {
        isActive: boolean;
        text: string;
        canExit: boolean;
    } | null;
}

export default function GameCanvas() {
    const containerRef = useRef<HTMLDivElement>(null);
    const gameRef = useRef<GameManager | null>(null);
    const [data, setData] = useState<GameData>({
        state: 'LOBBY',
        period: 1,
        target: 'Waiting...',
        targetFloor: 1,
        time: 0,
        floor: 1,
        isTakingClass: false,
        activeKey: null,
        fadeOpacity: 0,
        playerPos: { x: 0, z: 0, facing: 'FORWARD' },
        npcPositions: [],
        doors: [],
        conversation: null
    });

    useEffect(() => {
        if (!containerRef.current) return;

        if (!gameRef.current) {
            gameRef.current = new GameManager(containerRef.current, (newState) => {
                setData({ ...newState });
            });
        }

        return () => {
            if (gameRef.current) {
                gameRef.current.dispose();
                gameRef.current = null;
            }
        };
    }, []);

    const startGame = () => {
        if (gameRef.current) {
            gameRef.current.startGame();
            window.focus(); // Ensure inputs are captured
        }
    };

    const handleConversationAdvance = () => {
        if (gameRef.current) {
            gameRef.current.advanceConversation();
        }
    };

    const handleConversationExit = () => {
        if (gameRef.current) {
            gameRef.current.exitConversation();
        }
    };

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

            {/* UI Overlay */}
            <div style={{
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                pointerEvents: 'none', fontFamily: 'monospace', color: 'white'
            }}>

                {/* LOBBY */}
                {data.state === 'LOBBY' && (
                    <div style={{
                        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        backgroundImage: 'url("/lobby_bg.png")',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        pointerEvents: 'auto'
                    }}>
                        {/* Overlay for readability */}
                        <div style={{
                            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                            background: 'radial-gradient(circle, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.8) 100%)',
                            zIndex: 1
                        }} />

                        <div style={{
                            position: 'relative', zIndex: 2,
                            textAlign: 'center',
                            background: 'rgba(20, 20, 30, 0.4)',
                            backdropFilter: 'blur(12px)',
                            padding: '60px 80px',
                            borderRadius: '30px',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
                            animation: 'lobbyFadeIn 1s cubic-bezier(0.16, 1, 0.3, 1)'
                        }}>
                            <h1 style={{
                                fontSize: '4.5rem',
                                margin: '0 0 10px 0',
                                color: '#ff8800',
                                fontWeight: 900,
                                letterSpacing: '8px',
                                textShadow: '0 0 20px rgba(255,136,0,0.4)'
                            }}>TWILIGHT SCHOOL</h1>
                            <p style={{
                                fontSize: '1.2rem',
                                color: '#ccc',
                                letterSpacing: '3px',
                                marginBottom: '40px'
                            }}>ESCAPE UNTIL THE 7TH CHIME</p>

                            <button onClick={startGame} style={{
                                padding: '15px 45px',
                                fontSize: '1.8rem',
                                cursor: 'pointer',
                                background: '#ff8800',
                                border: 'none',
                                color: 'black',
                                fontWeight: 900,
                                borderRadius: '50px',
                                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                                boxShadow: '0 0 15px rgba(255,136,0,0.3)',
                                letterSpacing: '2px'
                            }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'scale(1.05)';
                                    e.currentTarget.style.boxShadow = '0 0 30px rgba(255,136,0,0.6)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'scale(1)';
                                    e.currentTarget.style.boxShadow = '0 0 15px rgba(255,136,0,0.3)';
                                }}>START GAME</button>

                            <div style={{ marginTop: '50px', textAlign: 'center', fontSize: '0.9rem', color: '#999' }}>
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr',
                                    gap: '10px 30px',
                                    padding: '20px',
                                    borderTop: '1px solid rgba(255,255,255,0.1)'
                                }}>
                                    <span>↑ : Forward</span>
                                    <span>← : Left Door</span>
                                    <span>↓ : Turn</span>
                                    <span>→ : Right Door</span>
                                    <span>SPACE : Floor Up</span>
                                    <span>C : Floor Down</span>
                                </div>
                            </div>
                        </div>

                        <style>{`
                            @keyframes lobbyFadeIn {
                                from { opacity: 0; transform: scale(0.95) translateY(20px); }
                                to { opacity: 1; transform: scale(1) translateY(0); }
                            }
                        `}</style>
                    </div>
                )}

                {/* HUD */}
                {data.state === 'PLAYING' && (
                    <>
                        {/* Header Info */}
                        <div style={{
                            position: 'absolute', top: '20px', left: '20px', right: '20px',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}>
                            <div style={{ background: 'rgba(0,0,0,0.5)', padding: '10px' }}>
                                <div style={{ fontSize: '1.2rem', color: '#ffaa00' }}>Period {data.period}/7</div>
                                <div style={{ fontSize: '0.9rem' }}>Go to: <span style={{ color: '#00ffff' }}>
                                    {data.target.includes('-') ? `Room ${data.target}` : data.target} ({data.targetFloor}F)
                                </span></div>
                            </div>

                            <div style={{ fontSize: '3rem', fontWeight: 'bold', color: data.time < 10 ? 'red' : 'white' }}>
                                {data.time.toFixed(2)}
                            </div>

                            <div style={{ background: 'rgba(0,0,0,0.5)', padding: '10px', width: '100px', textAlign: 'right' }}>
                                <div>Floor: {data.floor}F</div>
                            </div>
                        </div>

                        {/* Minimap */}
                        {data.playerPos && (
                            <Minimap
                                playerPos={data.playerPos}
                                npcPositions={data.npcPositions || []}
                                doors={data.doors || []}
                                currentFloor={data.floor}
                                targetRoom={data.target}
                            />
                        )}

                        {/* Active Key Indicator */}
                        {data.activeKey && (
                            <div style={{
                                position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                                fontSize: '10rem', color: 'rgba(255, 255, 255, 0.2)', pointerEvents: 'none',
                                fontWeight: 'bold'
                            }}>
                                {data.activeKey}
                            </div>
                        )}

                        {/* CONVERSATION TRAP UI */}
                        {data.conversation && data.conversation.isActive && (
                            <div style={{
                                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                                pointerEvents: 'auto', zIndex: 50,
                                display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center'
                            }}>
                                {/* Darken Background */}
                                <div style={{
                                    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                                    background: 'rgba(0,0,0,0.6)'
                                }} />

                                {/* Character Image */}
                                <img
                                    src="/student_portrait.png"
                                    alt="Student"
                                    style={{
                                        position: 'absolute',
                                        bottom: '200px', // Just above text box
                                        left: '50%',
                                        transform: 'translateX(-50%)',
                                        height: '60%', // Adjust size
                                        objectFit: 'contain',
                                        zIndex: 1
                                    }}
                                />

                                {/* Dialogue Box */}
                                <div style={{
                                    position: 'relative', zIndex: 2,
                                    width: '80%', height: '200px',
                                    marginBottom: '30px',
                                    background: 'rgba(0, 0, 0, 0.8)',
                                    border: '4px solid white',
                                    borderRadius: '10px',
                                    padding: '20px',
                                    display: 'flex', flexDirection: 'column',
                                    boxShadow: '0 0 20px rgba(0,0,0,0.8)'
                                }}>
                                    <div style={{ fontSize: '1.5rem', color: '#ffaa00', marginBottom: '10px' }}>
                                        My Friend
                                    </div>
                                    <div style={{ fontSize: '1.8rem', color: 'white', flex: 1 }}>
                                        {data.conversation.text}
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ alignSelf: 'flex-end' }}>
                                        {!data.conversation.canExit ? (
                                            <button
                                                onClick={handleConversationAdvance}
                                                style={{
                                                    padding: '10px 30px', fontSize: '1.2rem',
                                                    background: 'transparent', border: '2px solid white', color: 'white',
                                                    borderRadius: '20px', cursor: 'pointer',
                                                    animation: 'blink 1.5s infinite'
                                                }}
                                            >
                                                ▼ Next
                                            </button>
                                        ) : (
                                            <button
                                                onClick={handleConversationExit}
                                                style={{
                                                    padding: '10px 30px', fontSize: '1.2rem',
                                                    background: '#ff4444', border: 'none', color: 'white',
                                                    borderRadius: '20px', cursor: 'pointer',
                                                    fontWeight: 'bold', boxShadow: '0 0 10px #ff4444'
                                                }}
                                            >
                                                Leave Room
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <style>{`
                                    @keyframes blink {
                                        0% { opacity: 1; }
                                        50% { opacity: 0.5; }
                                        100% { opacity: 1; }
                                    }
                                `}</style>
                            </div>
                        )}

                        {/* Taking Class Overlay (Only if NOT stuck in conversation) */}
                        {data.isTakingClass && !data.conversation?.isActive && (
                            <div style={{
                                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                                display: 'flex', flexDirection: 'column',
                                alignItems: 'center', justifyContent: 'center', zIndex: 10,
                                animation: 'fadeIn 0.5s ease-out'
                            }}>
                                {/* Very faint dark wash to keep UI readable but show 3D classroom */}
                                <div style={{
                                    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                                    background: 'rgba(0,0,0,0.1)', zIndex: -1
                                }} />

                                <div style={{
                                    background: 'rgba(0,0,0,0.6)',
                                    backdropFilter: 'blur(4px)',
                                    padding: '40px 60px',
                                    borderRadius: '20px',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    textAlign: 'center',
                                    boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                                }}>
                                    <h2 style={{
                                        fontSize: '4rem',
                                        color: '#ffaa00',
                                        margin: '0',
                                        textShadow: '0 0 20px rgba(255,170,0,0.5)',
                                        letterSpacing: '5px'
                                    }}>
                                        {data.period === 7 ? 'FINAL LESSON' : `PERIOD ${data.period}`}
                                    </h2>
                                    <div style={{
                                        fontSize: '1.5rem',
                                        color: '#00ffff',
                                        marginTop: '10px',
                                        opacity: 0.8
                                    }}>
                                        ATTENDING CLASS
                                    </div>
                                    <div style={{
                                        marginTop: '30px',
                                        fontSize: '1.2rem',
                                        fontStyle: 'italic',
                                        animation: 'pulse 2s infinite'
                                    }}>
                                        Studying in 3D...
                                    </div>
                                    <style>{`
                                        @keyframes fadeIn {
                                            from { opacity: 0; }
                                            to { opacity: 1; }
                                        }
                                        @keyframes pulse {
                                            0% { opacity: 0.4; }
                                            50% { opacity: 1; }
                                            100% { opacity: 0.4; }
                                        }
                                    `}</style>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* RESULT / GAMEOVER */}
                {(data.state === 'RESULT' || data.state === 'GAMEOVER') && (
                    <div style={{
                        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                        background: 'rgba(0,0,0,0.95)', color: 'white', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', zIndex: 100,
                        pointerEvents: 'auto'
                    }}>
                        <h1 style={{
                            fontSize: '5rem',
                            color: data.state === 'GAMEOVER' ? '#ff4444' : '#00ff00',
                            margin: '0',
                            textShadow: `0 0 30px ${data.state === 'GAMEOVER' ? 'rgba(255,68,68,0.5)' : 'rgba(0,255,0,0.5)'}`
                        }}>
                            {data.state === 'GAMEOVER' ? 'GAME OVER' : 'SCHOOL CLEAR'}
                        </h1>
                        <p style={{ fontSize: '1.5rem', opacity: 0.8, marginTop: '10px' }}>
                            {data.state === 'GAMEOVER' ? 'TIME IS UP...' : 'You survived all 7 periods!'}
                        </p>
                        <div style={{ fontSize: '1.2rem', margin: '30px 0' }}>
                            Reached Period: {data.period}
                        </div>
                        <button
                            onClick={() => gameRef.current?.resetToLobby()}
                            style={{
                                padding: '15px 50px', fontSize: '1.2rem',
                                background: 'transparent', color: 'white', border: '2px solid white',
                                cursor: 'pointer', borderRadius: '40px', transition: 'all 0.3s'
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = 'black'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'white'; }}
                        >
                            RETURN TO LOBBY
                        </button>
                    </div>
                )}

            </div>

            {/* Screen Fade Overlay */}
            <div style={{
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                background: 'black',
                opacity: data.fadeOpacity,
                pointerEvents: 'none',
                transition: 'opacity 0.3s ease-in-out',
                zIndex: 1000
            }} />
        </div>
    );
}
