import assert from 'node:assert/strict';
import { computeDayNightTheme, computeCityVisualTheme } from '../../src/game/dayNightTheme.ts';
const weathers = ['Heavy Neon Rain', 'Clear Night', 'Heatwave'];
for (const weather of weathers) {
  for (const time of [-60, 0, 105, 345, 600, 900, 1110, 1230, 1439, 1440, 2500]) {
    const actual = computeDayNightTheme(time, weather);
    const follow = computeCityVisualTheme(time, weather, 'clock');
    const golden = computeCityVisualTheme(time, weather, 'golden');
    assert.deepEqual(follow, actual, 'Follow clock must preserve the normal full day/night cycle');
    assert.equal(golden.nightFactor, actual.nightFactor, 'Traffic night factor must be unaffected');
    assert.equal(golden.sunsetFactor, actual.sunsetFactor);
    assert.equal(golden.phaseKey, 'sunset');
    assert.equal(golden.skyTop, computeDayNightTheme(1110, weather).skyTop);
    assert.equal(golden.oceanHex, computeDayNightTheme(1110, weather).oceanHex);
    assert.ok(golden.keyLightIntensity > 0 && golden.fogDensityMult > 0);
    assert.ok(/^#[0-9a-f]{6}$/i.test(golden.skyHorizon));
  }
  assert.deepEqual(computeCityVisualTheme(0, weather, 'clock'), computeCityVisualTheme(1440, weather, 'clock'));
}
assert.notEqual(computeCityVisualTheme(105, 'Clear Night', 'golden').keyLightIntensity,
  computeCityVisualTheme(105, 'Heavy Neon Rain', 'golden').keyLightIntensity);
assert.notEqual(computeCityVisualTheme(105, 'Clear Night', 'golden').skyTop,
  computeCityVisualTheme(105, 'Clear Night', 'clock').skyTop);
console.log('Sunset Boulevard: lighting, clock wraparound, weather and simulation factors passed.');

// Sunset keeps its coastal sky, but no longer casts deep orange light on the city.
const balanced = computeCityVisualTheme(720, 'Clear Night', 'golden');
const warmSpread = color => ((color >> 16) & 255) - (color & 255);
assert.ok(warmSpread(balanced.keyLightHex) > 0 && warmSpread(balanced.keyLightHex) <= 60);
assert.ok(warmSpread(balanced.hemiGroundHex) <= 20);
assert.ok(balanced.hemiIntensity >= 1.36 && balanced.exposure <= 1.2);
assert.equal(balanced.skyHorizon, '#ffd7a2');
console.log('Balanced warm palette: neutral surfaces and preserved sunset sky passed.');
