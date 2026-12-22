// Light and dark palettes for the tool. C holds the live one; canvases read it every draw,
// and the 3D scene is recoloured by main.js when the theme changes.

const DARK = {
  ball: '#d8ff3c', cam: '#5aa9ff', racket: '#ff9f5a', white: '#e9ecef', tgt: '#b48cff',
  sel: '#ffffff', play: '#ffffff', keyOn: '#ffffff', hollow: '#0d0f12',
  grid: '#252a32', axis: '#5b626d', title: '#c9ced6', guide: '#8a919c', point: '#f2f4f7', end: '#5b626d',
  tlMajor: '#3a404a', tlMinor: '#22262d', tlNum: '#7b828d', tlLab: '#8a919c',
  clear: '#0d0f12', court: '#e9ecef', runoff: '#59606b', grid1: '#2a2f37', grid2: '#1b1f25',
  netMesh: '#7d8590', netTop: '#d0d5db', arm: '#c9ced6', shadow: '#000000',
};

const LIGHT = {
  ball: '#7f9e00', cam: '#1f6fe0', racket: '#e0701f', white: '#3a404a', tgt: '#7b4fe0',
  sel: '#0b0c0f', play: '#0b0c0f', keyOn: '#0b0c0f', hollow: '#f7f8fa',
  grid: '#e3e6ea', axis: '#8a919c', title: '#3a404a', guide: '#8a919c', point: '#1d2129', end: '#a3a9b2',
  tlMajor: '#c9ced5', tlMinor: '#e6e9ed', tlNum: '#6b7280', tlLab: '#6b7280',
  clear: '#eef0f3', court: '#1d2129', runoff: '#9aa1ab', grid1: '#d3d7dd', grid2: '#e2e5e9',
  netMesh: '#8a919c', netTop: '#3a404a', arm: '#6b7280', shadow: '#3a404a',
};

export const PAL = { dark: DARK, light: LIGHT };
export const C = { ...LIGHT };
export function setTheme(name) {
  Object.assign(C, PAL[name] || LIGHT);
  document.documentElement.dataset.theme = PAL[name] ? name : 'light';
}
