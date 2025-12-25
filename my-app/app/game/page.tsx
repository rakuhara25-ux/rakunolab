"use client";
import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const GameCanvas = dynamic(() => import('./components/GameCanvas'), { ssr: false });

export default function TwilightSchoolPage() {
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#000' }}>
      <GameCanvas />
    </div>
  );
}
