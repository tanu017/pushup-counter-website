// src/types/mediapipe.d.ts

// This tells TypeScript that these properties exist on the global 'window' object
// We use 'any' to keep it simple and avoid installing complex @types packages
declare global {
  interface Window {
    Pose: any;
    Camera: any;
    drawConnectors: any;
    drawLandmarks: any;
    POSE_CONNECTIONS: any;
  }
}

// This empty export makes the file a module
export {};