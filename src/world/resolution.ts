import Phaser from 'phaser';

/** Bound GPU memory on large Retina monitors and very dense phones. */
export function parkPixelRatio(width: number, height: number) {
  return Math.min(window.devicePixelRatio, 3, Math.sqrt(6_000_000 / (width * height)));
}

/** Phaser 3's RESIZE mode treats one CSS pixel as one framebuffer pixel.
 * Keep its camera, projection, offscreen textures and input in logical units.
 * Only the final full-screen WebGL viewport needs device resolution. */
export function fitClassicDisplay(game: Phaser.Game) {
  const { renderer, canvas } = game;
  if (!('gl' in renderer)) return;
  canvas.style.width = canvas.style.height = '100%';
  const resizeBuffer = () => {
    const { width, height } = game.scale;
    if (!width || !height) return;
    // Don't keep a second high-resolution drawing buffer behind the 2.5D view.
    const visible = game.scene.getScenes(true).some(scene => scene.cameras.main?.alpha > 0);
    const ratio = visible ? Math.max(1, parkPixelRatio(width, height)) : 1;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  };
  const fullScreen = () => {
    // Phaser restores a logical viewport when it finishes a render texture.
    const { gl } = renderer;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.scissor(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  };
  renderer.on(Phaser.Renderer.Events.PRE_RENDER_CLEAR, resizeBuffer);
  renderer.on(Phaser.Renderer.Events.PRE_RENDER, fullScreen);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    renderer.off(Phaser.Renderer.Events.PRE_RENDER_CLEAR, resizeBuffer);
    renderer.off(Phaser.Renderer.Events.PRE_RENDER, fullScreen);
  });
}
