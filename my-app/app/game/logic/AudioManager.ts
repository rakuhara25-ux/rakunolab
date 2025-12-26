import * as THREE from 'three';

export class AudioManager {
    private listener: THREE.AudioListener;
    private audioContext: AudioContext;
    private loader: THREE.AudioLoader;
    private buffers: Map<string, AudioBuffer> = new Map();

    private ambianceSource: AudioBufferSourceNode | null = null;
    private ambianceGain: GainNode | null = null;
    private roomAmbianceSource: AudioBufferSourceNode | null = null;
    private roomAmbianceGain: GainNode | null = null;
    private footstepSource: AudioBufferSourceNode | null = null;

    private audioFiles = {
        footstep: '/audio/学校の廊下を走る.mp3',
        doorOpen: '/audio/ドアを開ける音.mp3',
        doorClose: '/audio/door_close.mp3',
        transition: '/audio/階層移動.mp3',
        sea: '/audio/海岸4.mp3',
        forest: '/audio/森.mp3',
        sky: '/audio/空1.mp3',
        room: '/audio/教室内の音.mp3',
        entrance: '/audio/校庭の音.mp3'
    };

    constructor(camera: THREE.Camera) {
        this.listener = new THREE.AudioListener();
        camera.add(this.listener);
        this.audioContext = THREE.AudioContext.getContext();
        this.loader = new THREE.AudioLoader();
        this.preloadFiles();
    }

    private async preloadFiles() {
        for (const [key, url] of Object.entries(this.audioFiles)) {
            try {
                const buffer = await this.loader.loadAsync(url);
                this.buffers.set(key, buffer);
                console.log(`[AudioManager] Loaded: ${url}`);
            } catch (e) {
                console.warn(`[AudioManager] Failed to load ${url}, will use synthetic fallback.`);
            }
        }
    }

    public stopAll() {
        if (this.ambianceSource) {
            try { this.ambianceSource.stop(); } catch (e) { }
            this.ambianceSource = null;
        }
        if (this.roomAmbianceSource) {
            try { this.roomAmbianceSource.stop(); } catch (e) { }
            this.roomAmbianceSource = null;
        }
        if (this.footstepSource) {
            try { this.footstepSource.stop(); } catch (e) { }
            this.footstepSource = null;
        }
        console.log(`[AudioManager] All sounds stopped`);
    }

    public playFootstep() {
        // Stop any currently playing footstep
        if (this.footstepSource) {
            try { this.footstepSource.stop(); } catch (e) { }
            this.footstepSource = null;
        }

        if (this.buffers.has('footstep')) {
            this.footstepSource = this.playFileSound(this.buffers.get('footstep')!, 0.15); // 1.5x of 0.1
        } else {
            this.playSyntheticSound('footstep', 150, 0.1, 'noise', 0, 0.075); // 1.5x of 0.05
        }
    }

    public stopFootstep() {
        if (this.footstepSource) {
            try { this.footstepSource.stop(); } catch (e) { }
            this.footstepSource = null;
        }
    }

    public playDoorOpen() {
        if (this.buffers.has('doorOpen')) {
            this.playFileSound(this.buffers.get('doorOpen')!, 0.3);
        } else {
            this.playSyntheticSound('doorOpen', 200, 0.4, 'sine', 0.2, 0.1);
        }
    }

    public playDoorClose() {
        if (this.buffers.has('doorClose')) {
            this.playFileSound(this.buffers.get('doorClose')!, 0.3);
        } else {
            this.playSyntheticSound('doorClose', 150, 0.4, 'sine', -0.3, 0.1);
        }
    }

    public playTransition() {
        if (this.buffers.has('transition')) {
            this.playFileSound(this.buffers.get('transition')!, 0.5);
        } else {
            this.playSyntheticSound('transition', 300, 1.0, 'triangle', 0.5, 0.2);
        }
    }

    public setAmbiance(theme: 'SEA' | 'FOREST' | 'SKY') {
        const themeKey = theme.toLowerCase();
        if (this.buffers.has(themeKey)) {
            this.playFileAmbiance(this.buffers.get(themeKey)!, 0.1, true);
        } else {
            this.setSyntheticAmbiance(theme);
        }
    }

    private playFileSound(buffer: AudioBuffer, volume: number): AudioBufferSourceNode {
        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.loop = false; // Explicitly set to false to prevent looping
        const gain = this.audioContext.createGain();
        gain.gain.setValueAtTime(volume, this.audioContext.currentTime);
        source.connect(gain);
        gain.connect(this.audioContext.destination);
        source.start();
        return source;
    }

    public setRoomAmbiance(active: boolean, isEntrance: boolean = false) {
        const ctx = this.audioContext;
        if (active) {
            const key = isEntrance ? 'entrance' : 'room';
            if (this.buffers.has(key)) {
                this.playFileRoomAmbiance(this.buffers.get(key)!, isEntrance ? 0.3 : 0.2);
            }
        } else {
            if (this.roomAmbianceGain) {
                this.roomAmbianceGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1);
                setTimeout(() => {
                    if (this.roomAmbianceSource && !active) {
                        try { this.roomAmbianceSource.stop(); } catch (e) { }
                        this.roomAmbianceSource = null;
                        this.roomAmbianceGain = null;
                    }
                }, 1000);
            }
        }
    }

    private playFileAmbiance(buffer: AudioBuffer, volume: number, loop: boolean) {
        const ctx = this.audioContext;
        if (this.ambianceSource) {
            try { this.ambianceSource.stop(); } catch (e) { }
        }
        this.ambianceGain = ctx.createGain();
        this.ambianceGain.connect(ctx.destination);
        this.ambianceGain.gain.setValueAtTime(0, ctx.currentTime);
        this.ambianceGain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 2);

        this.ambianceSource = ctx.createBufferSource();
        this.ambianceSource.buffer = buffer;
        this.ambianceSource.loop = loop;
        this.ambianceSource.connect(this.ambianceGain);
        this.ambianceSource.start();
    }

    private playFileRoomAmbiance(buffer: AudioBuffer, volume: number = 0.2) {
        const ctx = this.audioContext;
        if (this.roomAmbianceSource) {
            try { this.roomAmbianceSource.stop(); } catch (e) { }
        }
        this.roomAmbianceGain = ctx.createGain();
        this.roomAmbianceGain.connect(ctx.destination);
        this.roomAmbianceGain.gain.setValueAtTime(0, ctx.currentTime);
        this.roomAmbianceGain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1);

        this.roomAmbianceSource = ctx.createBufferSource();
        this.roomAmbianceSource.buffer = buffer;
        this.roomAmbianceSource.loop = true;
        this.roomAmbianceSource.connect(this.roomAmbianceGain);
        this.roomAmbianceSource.start();
    }

    private setSyntheticAmbiance(theme: 'SEA' | 'FOREST' | 'SKY') {
        const ctx = this.audioContext;
        if (this.ambianceSource) {
            try { this.ambianceSource.stop(); } catch (e) { }
            this.ambianceSource = null;
        }

        this.ambianceGain = ctx.createGain();
        this.ambianceGain.connect(ctx.destination);
        this.ambianceGain.gain.setValueAtTime(0, ctx.currentTime);
        this.ambianceGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2);

        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        this.ambianceSource = ctx.createBufferSource();
        this.ambianceSource.buffer = buffer;
        this.ambianceSource.loop = true;

        const filter = ctx.createBiquadFilter();
        if (theme === 'SEA') {
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(400, ctx.currentTime);
            const lfo = ctx.createOscillator();
            lfo.frequency.setValueAtTime(0.2, ctx.currentTime);
            const lfoGain = ctx.createGain();
            lfoGain.gain.setValueAtTime(200, ctx.currentTime);
            lfo.connect(lfoGain);
            lfoGain.connect(filter.frequency);
            lfo.start();
        } else if (theme === 'FOREST') {
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(800, ctx.currentTime);
        } else { // SKY
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1000, ctx.currentTime);
            filter.Q.setValueAtTime(0.5, ctx.currentTime);
        }

        this.ambianceSource.connect(filter);
        filter.connect(this.ambianceGain);
        this.ambianceSource.start();
    }

    private playSyntheticSound(name: string, freq: number, duration: number, type: OscillatorType | 'noise', slide: number = 0, volume: number = 0.1) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        const gain = ctx.createGain();
        gain.connect(ctx.destination);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        if (type === 'noise') {
            const bufferSize = ctx.sampleRate * duration;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            noise.connect(gain);
            noise.start();
        } else {
            const osc = ctx.createOscillator();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (slide !== 0) {
                osc.frequency.exponentialRampToValueAtTime(freq * (1 + slide), now + duration);
            }
            osc.connect(gain);
            osc.start();
            osc.stop(now + duration);
        }
    }
}
