// Leave room for the rhythm path on these original attacks (bar.step.shape).
export const rests = {
  normal: new Set(
    `5.8.laser 6.0.laser 6.8.laser 7.3.laser 8.8.laser 9.8.laser 12.0.gate 12.8.gate 13.0.laser
     14.0.laser 14.8.laser 17.0.laser 17.10.laser 17.12.block 18.12.block 19.10.laser
     20.10.laser 20.13.block 21.10.laser 22.12.block 23.10.laser 24.12.block 25.8.laser
     26.8.laser 27.8.laser 28.0.laser 28.8.laser 31.0.gate 32.0.gate 35.0.laser 37.0.laser
     37.12.block 38.10.laser 39.4.block 39.10.laser 40.10.laser 41.0.laser 41.8.laser
     42.7.laser 43.0.laser 43.6.laser 45.0.laser 47.0.laser 47.3.laser`.trim().split(/\s+/)),
  hard: new Set(
    `5.0.laser 9.0.gate 9.8.laser 10.0.gate 10.8.laser 11.0.laser 12.0.laser 15.2.block
     15.4.block 15.12.block 16.4.block 16.10.block 17.0.laser 18.6.laser 18.6.gate 19.0.laser
     19.6.laser 19.6.gate 20.0.laser 20.6.laser 20.6.gate 21.6.laser 21.6.gate 22.6.laser
     22.6.gate 23.6.laser 23.6.gate 25.0.gate 25.8.laser 26.0.gate 26.8.laser 27.0.gate
     27.8.laser 27.14.laser 28.0.laser 28.8.laser 31.0.laser 32.0.laser 36.4.block 36.10.block
     37.0.laser 37.0.orb 38.6.laser 38.6.gate 39.0.laser 39.6.laser 39.6.gate 40.6.laser
     41.6.laser 42.0.laser 42.6.laser 43.0.laser 43.6.laser 44.0.laser 44.6.laser 44.10.laser
     45.0.gate 46.6.laser`.trim().split(/\s+/)),
  expert: new Set(
    `7.0.gate 8.8.laser 9.6.laser 9.8.laser 10.6.laser 10.8.laser 13.0.gate 13.8.gate
     14.0.laser 14.8.gate 15.2.block 15.4.block 15.12.block 16.4.block 16.10.block 17.0.laser
     18.6.gate 18.12.orb 19.0.laser 19.6.gate 19.10.laser 19.12.orb 20.0.laser 20.6.gate
     20.10.laser 20.14.block 21.6.gate 21.10.laser 21.12.orb 22.0.gate 22.6.gate 22.10.laser
     23.6.gate 23.10.laser 23.12.orb 24.10.block 24.12.block 24.13.block 25.6.laser 25.8.laser
     26.6.laser 26.8.laser 27.6.laser 27.8.laser 28.13.block 28.14.block 29.0.ring 30.8.laser
     32.0.laser 36.4.block 36.10.block 37.0.laser 37.0.ring 38.6.gate 38.12.orb 39.0.laser
     39.0.gate 39.6.gate 39.10.laser 39.12.orb 40.6.gate 40.10.laser 40.14.block 41.0.gate
     41.6.gate 41.10.laser 41.12.orb 42.0.laser 42.6.gate 42.12.orb 43.0.laser 43.6.laser
     43.6.gate 43.10.laser 43.12.orb 44.6.gate 44.9.block 45.0.gate 47.3.laser`.trim().split(/\s+/)),
};
