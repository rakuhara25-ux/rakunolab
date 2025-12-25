"use client";
import React, { useEffect, useRef, useState } from 'react';
import { GameManager, GameState } from '../logic/GameManager';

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
        fadeOpacity: 0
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

    // MiniMap Calc
    // Corridor is 100m long. Z 0 to -100.
    // Map height 200px. 2px per meter.
    // Player Z (-50) -> Top 100px.
    // Z is negative. 0 is Bottom, -100 is Top.
    // Helper to map Z to %
    const getMapY = () => {
        // Player Z is 0 (start) to -100 (end).
        // Let's map 0 to 100% (Bottom) and -100 to 0% (Top).
        const z = gameRef.current ? gameRef.current['player']['z'] : 0;
        // Need public access to player z or pass it in data.
        // gameRef.current.player is private.
        // But we passed data.floor maybe we add z to data?
        // For now let's mock or use data if we add it. 
        // To save bandwith, let's just guess or add Z to emit.
        return Math.abs(z); // 0 to 100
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
                        <div style={{
                            position: 'absolute', bottom: '20px', left: '20px',
                            width: '100px', height: '200px', background: 'rgba(255, 255, 255, 0.1)',
                            border: '2px solid white'
                        }}>
                            {/* Simple dot for player. Only updates when data updates (throttle) */}
                            {/* To make it smooth, we might need a separate raf for minimap or just accept lag */}
                            {/* Actually, let's just put a static "MAP" text for now as Z isn't passed */}
                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
                                MAP
                            </div>
                        </div>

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

                        {/* Taking Class Overlay */}
                        {data.isTakingClass && (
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
