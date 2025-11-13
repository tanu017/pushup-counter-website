// components/PushupCounter.tsx

'use client'; 

import React, { useState, useEffect, useRef } from 'react';
import Script from 'next/script'; // Import the Next.js Script component

// Define the Landmark type right here
interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export default function PushupCounter() {
  // --- React Hooks ---
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // --- State for UI ---
  const [reps, setReps] = useState(0);
  const [feedback, setFeedback] = useState('Waiting for model...');
  
  // --- Refs for State Machine ---
  const state = useRef('up');
  const repCounter = useRef(0);

  // --- State for Script Loading ---
  const [scriptsLoaded, setScriptsLoaded] = useState(false);

  // --- Helper: Calculate Angle ---
  function calculateAngle(a: Landmark, b: Landmark, c: Landmark): number {
    const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let angle = Math.abs(radians * 180.0 / Math.PI);
    if (angle > 180.0) {
      angle = 360 - angle;
    }
    return angle;
  }

  // --- Main Pose Logic ---
  useEffect(() => {
    // This logic now *waits* for scriptsLoaded to be true
    if (!scriptsLoaded || typeof window === 'undefined' || !window.Pose || !window.Camera) {
      return; // Wait for scripts to load
    }

    if (!videoRef.current || !canvasRef.current) {
      return;
    }

    // --- MediaPipe and Camera setup (this code now runs *after* load) ---
    const videoElement = videoRef.current;
    const canvasElement = canvasRef.current;
    const canvasCtx = canvasElement.getContext('2d');

    if (!canvasCtx) {
      return;
    }
    
    setFeedback('Good Form'); // Initial feedback once loaded

    // --- MediaPipe Pose Setup (using window.Pose) ---
    const pose = new window.Pose({
      locateFile: (file: string) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
      },
    });

    pose.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    // --- The "onResults" callback (main loop) ---
    pose.onResults((results: any) => {
      // Draw the video frame
      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
      canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

      // Draw the skeleton (using window.drawConnectors)
      if (results.poseLandmarks) {
        window.drawConnectors(canvasCtx, results.poseLandmarks, window.POSE_CONNECTIONS, { color: '#00FF00', lineWidth: 4 });
        window.drawLandmarks(canvasCtx, results.poseLandmarks, { color: '#FF0000', lineWidth: 2 });
      }
      canvasCtx.restore();

      // --- Form & Counter Logic ---
      try {
        const landmarks = results.poseLandmarks;
        
        // Assuming left side facing camera
        const shoulder = landmarks[11]; // LEFT_SHOULDER
        const elbow = landmarks[13];    // LEFT_ELBOW
        const wrist = landmarks[15];    // LEFT_WRIST
        const hip = landmarks[23];      // LEFT_HIP
        const knee = landmarks[25];     // LEFT_KNEE

        // Calculate angles
        const elbowAngle = calculateAngle(shoulder, elbow, wrist);
        const backAngle = calculateAngle(shoulder, hip, knee);

        // --- Form Validation ---
        if (backAngle > 160) {
          setFeedback('Good Form');

          // --- Counter Logic ---
          if (elbowAngle < 90) { // "Down" state
            state.current = 'down';
          }
          if (elbowAngle > 160 && state.current === 'down') { // "Up" state
            state.current = 'up';
            repCounter.current += 1;
            setReps(repCounter.current); // Update React state for UI
          }

        } else {
          setFeedback('Bad Form: Straighten Back');
        }

      } catch (err) {
        // Handle cases where landmarks are not visible
      }
    });

    // --- Connect Camera to Pose (using window.Camera) ---
    const camera = new window.Camera(videoElement, {
      onFrame: async () => {
        await pose.send({ image: videoElement });
      },
      width: 1280,
      height: 720,
    });
    camera.start();

  }, [scriptsLoaded]); // Add scriptsLoaded as a dependency

  // --- JSX (HTML) ---
  return (
    <div className="relative">
      {/* --- Add the scripts here --- */}
      <Script src="https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js" crossOrigin="anonymous" />
      <Script src="https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js" crossOrigin="anonymous" />
      <Script 
        src="https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js" 
        crossOrigin="anonymous"
        onLoad={() => {
          setScriptsLoaded(true); // Set state to true when this script (the last one) loads
        }}
      />
      
      {/* Status Box */}
      <div className="absolute top-4 left-4 z-10 p-4 bg-gray-900 bg-opacity-75 rounded-lg text-white">
        <div className="text-2xl font-bold">REPS: <span className="text-green-400">{reps}</span></div>
        <div className="text-lg mt-2">FORM: 
          <span className={feedback === 'Good Form' ? 'text-yellow-400' : 'text-red-500'}>
            {feedback}
          </span>
        </div>
      </div>
      
      {/* Video element (hidden) */}
      <video ref={videoRef} className="hidden"></video>
      
      {/* Canvas for drawing */}
      <canvas ref={canvasRef} width="1280" height="720" className="w-full rounded-lg shadow-lg"></canvas>
    </div>
  );
}