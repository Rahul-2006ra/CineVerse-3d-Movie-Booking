import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  computeQuadArea,
  describeYouTubeError,
  getCinemaScreenBounds,
  isValidYouTubeVideoId,
  solveHomographyMatrix3d,
} from './screenProjection';

test('getCinemaScreenBounds matches auditorium curved screen dimensions facing +Z', () => {
  const bounds = getCinemaScreenBounds();
  assert.ok(bounds.tl.x < bounds.tr.x);
  assert.ok(bounds.tl.y > bounds.bl.y);
  assert.equal(bounds.tl.z, bounds.tr.z);
  assert.equal(bounds.bl.z, bounds.br.z);
  assert.ok(bounds.minCameraZ > bounds.tl.z);
});

test('solveHomographyMatrix3d computes identity scale/translate matrix for axis-aligned rectangle', () => {
  const res = solveHomographyMatrix3d(
    960,
    540,
    {
      tl: { x: 100, y: 50 },
      tr: { x: 580, y: 50 },
      br: { x: 580, y: 320 },
      bl: { x: 100, y: 320 },
    },
    { viewportW: 1280, viewportH: 720, cameraZ: 10, minCameraZ: -10 },
  );

  assert.equal(res.visible, true);
  assert.ok(res.matrix3d.startsWith('matrix3d('));
  assert.ok(res.matrix3d.includes('0.50000000'));
  assert.ok(res.matrix3d.includes('100.00000000'));
  assert.ok(res.matrix3d.includes('50.00000000'));
  assert.equal(res.areaPx, 480 * 270);
});

test('solveHomographyMatrix3d hides overlay when behind screen, inverted, or behind camera', () => {
  const validQuad = {
    tl: { x: 100, y: 100 },
    tr: { x: 500, y: 100 },
    br: { x: 500, y: 320 },
    bl: { x: 100, y: 320 },
  };

  assert.equal(
    solveHomographyMatrix3d(960, 540, validQuad, { cameraZ: -12, minCameraZ: -10.5 }).visible,
    false,
  );
  assert.equal(
    solveHomographyMatrix3d(960, 540, validQuad, { allCornersInFront: false }).visible,
    false,
  );

  // Backwards / mirrored winding should yield negative area and hide
  const flippedQuad = {
    tl: { x: 500, y: 100 },
    tr: { x: 100, y: 100 },
    br: { x: 100, y: 320 },
    bl: { x: 500, y: 320 },
  };
  assert.ok(computeQuadArea(flippedQuad) < 0);
  assert.equal(solveHomographyMatrix3d(960, 540, flippedQuad).visible, false);
});

test('YouTube URL & ID validation helpers enforce valid official IDs and safe embed flags', () => {
  assert.equal(isValidYouTubeVideoId('399Ez7WHK5s'), true);
  assert.equal(isValidYouTubeVideoId('nb_fFj_0rq8'), true);
  assert.equal(isValidYouTubeVideoId('bad-id'), false);
  assert.equal(isValidYouTubeVideoId(null), false);

  assert.equal(buildYouTubeWatchUrl('73_1biulkYk'), 'https://www.youtube.com/watch?v=73_1biulkYk');

  const embed = buildYouTubeEmbedUrl('LEjhY15eCx0', {
    autoplay: true,
    muted: true,
    origin: 'https://cineverse-3d-2.ai.studio',
  });
  assert.ok(embed.startsWith('https://www.youtube.com/embed/LEjhY15eCx0?'));
  assert.ok(embed.includes('enablejsapi=1'));
  assert.ok(embed.includes('autoplay=1'));
  assert.ok(embed.includes('mute=1'));
  assert.ok(embed.includes('playsinline=1'));
  assert.ok(embed.includes('origin=https%3A%2F%2Fcineverse-3d-2.ai.studio'));

  const unmutedEmbed = buildYouTubeEmbedUrl('399Ez7WHK5s', {
    autoplay: true,
    muted: false,
    origin: 'https://cineverse-3d-2.ai.studio',
  });
  assert.ok(unmutedEmbed.includes('autoplay=1'));
  assert.ok(unmutedEmbed.includes('mute=0'));

  const defaultEmbed = buildYouTubeEmbedUrl('nb_fFj_0rq8', {
    autoplay: true,
    origin: 'https://cineverse-3d-2.ai.studio',
  });
  assert.ok(defaultEmbed.includes('mute=0'));

  assert.ok(describeYouTubeError(150).includes('Embedding is restricted'));
  assert.ok(describeYouTubeError(100).includes('unavailable'));
});
