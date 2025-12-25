"use client";
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function SimpleTestPage() {
    const mountRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!mountRef.current) return;

        // 1. Scene
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x202020);

        // 2. Camera
        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.position.z = 5;

        // 3. Renderer
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        const mountNode = mountRef.current;
        mountNode.appendChild(renderer.domElement);

        // 4. Object (Cube)
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        const material = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
        const cube = new THREE.Mesh(geometry, material);
        scene.add(cube);

        // 5. Light
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        scene.add(ambientLight);

        const pointLight = new THREE.PointLight(0xffffff, 1);
        pointLight.position.set(5, 5, 5);
        scene.add(pointLight);

        // 6. Animation
        let animationId: number;
        const animate = () => {
            animationId = requestAnimationFrame(animate);

            cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;

            renderer.render(scene, camera);
        };
        animate();

        // 7. Handle Resize
        const handleResize = () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        };
        window.addEventListener('resize', handleResize);

        // Cleanup
        return () => {
            cancelAnimationFrame(animationId);
            window.removeEventListener('resize', handleResize);
            mountNode.removeChild(renderer.domElement);

            // Dispose Three.js resources
            geometry.dispose();
            material.dispose();
            renderer.dispose();
        };
    }, []);

    return (
        <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
            <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
            <div style={{
                position: 'absolute', top: 20, left: 20,
                color: 'white', fontFamily: 'monospace', background: 'rgba(0,0,0,0.5)', padding: '10px'
            }}>
                <h1>Simple 3D Test</h1>
                <p>If you see a spinning green cube, Three.js is working.</p>
                <a href="/game" style={{ color: '#00ffff' }}>Go to Game</a>
            </div>
        </div>
    );
}
