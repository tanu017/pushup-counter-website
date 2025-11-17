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
    
    setFeedback('Position your full body (side view)'); // Initial feedback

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
        
        // =================================================================
        // 1. VISIBILITY CHECK (CHANGED TO RIGHT SIDE)
        // =================================================================
        // This stops the silent errors.
        if (!landmarks || !landmarks[12] || !landmarks[14] || !landmarks[16] || !landmarks[24] || !landmarks[26]) {
            setFeedback('Position your full body (side view)');
            return;
        }

        // --- CHANGED to RIGHT side landmarks ---
        const shoulder = landmarks[12]; // RIGHT_SHOULDER
        const elbow = landmarks[14];    // RIGHT_ELBOW
        const wrist = landmarks[16];    // RIGHT_WRIST
        const hip = landmarks[24];      // RIGHT_HIP
        const knee = landmarks[26];     // RIGHT_KNEE

        // Check visibility of all landmarks
        if (shoulder.visibility < 0.5 || elbow.visibility < 0.5 || wrist.visibility < 0.5 || hip.visibility < 0.5 || knee.visibility < 0.5) {
            setFeedback('Position your full body (side view)');
            return;
        }

        // Calculate angles
        const elbowAngle = calculateAngle(shoulder, elbow, wrist);
        const bodyAngle = calculateAngle(shoulder, hip, knee); // Was 'backAngle'

        // =================================================================
        // 2. ADDED STRICTER FORM CHECK
        // =================================================================
        // We add a 'shoulderAngle' check to ensure you're in a plank.
        const shoulderAngle = calculateAngle(elbow, shoulder, hip);

        // --- Form Validation ---
        // Both body and shoulder must be straight
        if (bodyAngle > 160 && shoulderAngle > 150) {
          setFeedback('Good Form');

          // --- Counter Logic ---
          if (elbowAngle < 90) { // "Down" state
            state.current = 'down';
          }
          // Check if state was "down" and you are now "up"
          if (elbowAngle > 160 && state.current === 'down') {
            state.current = 'up';
            repCounter.current += 1;
            setReps(repCounter.current); // Update React state for UI
          }

        } else if (bodyAngle <= 160) {
          setFeedback('Bad Form: Straighten Back');
        } else if (shoulderAngle <= 150) {
            setFeedback('Bad Form: Push Shoulders Back');
        }

      } catch (err) {
         // Catch any other unexpected errors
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