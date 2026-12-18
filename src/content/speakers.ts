import type { Speaker } from '../ui/dialogue';

export const SPEAKERS = {
  swipe: { name: 'Swipe Guy', color: '#255943', emoji: '🎫' },
  local: { name: 'Local', color: '#255943', emoji: '🚇' },
  guard: { name: 'Officer Reggie', color: '#1e2a44', emoji: '🛡️', portrait: 'sprites/portrait_reggie.png' },
  halal: { name: 'Sami (halal cart)', color: '#c0392b', emoji: '🥙', portrait: 'sprites/portrait_sami.png' },
  teddy: { name: 'Teddy "Two Clocks"', color: '#2d6a4f', emoji: '♞', portrait: 'sprites/portrait_teddy.png' },
  vee: { name: 'Miss Vee', color: '#7b2cbf', emoji: '♛', portrait: 'sprites/portrait_vee.png' },
  prof: { name: 'The Professor', color: '#3d405b', emoji: '♚', portrait: 'sprites/portrait_professor.png' },
  ivory: { name: 'Prof. Ivory', color: '#6a4c93', emoji: '🎓', portrait: 'sprites/portrait_ivory.svg' },
  piano: { name: 'The Piano Guy', color: '#d4a373', emoji: '🎹', portrait: 'sprites/portrait_piano_guy.png' },
  tiktok: { name: 'Brayden (iced coffee, phone out)', color: '#ff006e', emoji: '📱', portrait: 'sprites/portrait_brayden.png' },
  tourist: { name: 'Tourist Dad', color: '#e76f51', emoji: '📸', portrait: 'sprites/portrait_tourist_dad.png' },
  frosh: { name: 'Maya, first-year', color: '#8900e1', emoji: '🎒', portrait: 'sprites/portrait_maya.png' },
  you: { name: 'You', color: '#57068c', emoji: '🙂', portrait: 'sprites/portrait_student.png', compact: true },
  dorm: { name: 'Goddard Hall front desk', color: '#57068c', emoji: '🛏️' },
  idDesk: { name: 'NYU ID desk', color: '#57068c', emoji: '🪪' },
  leader: { name: 'Jess (orientation leader)', color: '#8900e1', emoji: '💜', portrait: 'sprites/portrait_jess.svg' },
  bobst: { name: 'Bobst public computer', color: '#a9533e', emoji: '🖥️', portrait: 'sprites/portrait_bobst.png', compact: true },
  host: { name: 'Contest Host (megaphone)', color: '#e76f51', emoji: '🎤', portrait: 'sprites/portrait_host.png' },
  ari: { name: 'Ari', color: '#e76f51', emoji: '🎧', portrait: 'sprites/portrait_ari.png' },
  hazel: { name: 'Hazel (bag of peanuts)', color: '#8d6e4a', emoji: '🥜', portrait: 'sprites/portrait_hazel.png' },
} satisfies Record<string, Speaker>;
