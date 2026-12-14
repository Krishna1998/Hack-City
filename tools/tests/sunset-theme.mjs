import assert from 'node:assert/strict';
import { computeDayNightTheme, computeCityVisualTheme } from '../../src/game/dayNightTheme.ts';
const weathers = ['Heavy Neon Rain', 'Clear Night', 'Heatwave'];
const rgb = css => [1,3,5].map(i=>parseInt(css.slice(i,i+2),16));
const luma = css => rgb(css).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
for (const weather of weathers) {
  for (const time of [-60, 0, 105, 345, 600, 720, 900, 1110, 1230, 1439, 1440, 2500]) {
    const actual = computeDayNightTheme(time, weather);
    // No saved or passed visual override may freeze the city clock anymore.
    for (const mode of [undefined,'clock','golden']) {
      assert.deepEqual(computeCityVisualTheme(time,weather,mode),actual);
    }
    assert.ok(actual.keyLightIntensity > 0 && actual.fogDensityMult > 0);
    assert.ok(/^#[0-9a-f]{6}$/i.test(actual.skyHorizon));
    assert.ok(actual.cloudOpacity>=0 && actual.cloudOpacity<=1);
  }
  assert.deepEqual(computeCityVisualTheme(0, weather), computeCityVisualTheme(1440, weather));
  const day=computeCityVisualTheme(720,weather), night=computeCityVisualTheme(105,weather), sunset=computeCityVisualTheme(1110,weather);
  assert.equal(day.phaseKey,'daylight');
  assert.equal(night.phaseKey,'midnight');
  assert.equal(sunset.phaseKey,'sunset');
  const [r,g,b]=rgb(day.skyTop);
  assert.ok(b>g && g>r && b-r>75, 'Day sky must be blue even in rainy or hot weather');
  assert.ok(luma(day.skyTop)-luma(night.skyTop)>65,'Day and night sky must visibly differ');
  assert.ok(day.hemiIntensity>night.hemiIntensity && day.keyLightIntensity>night.keyLightIntensity*2);
  assert.ok(day.cloudOpacity>.5, 'Visible daytime clouds');
  assert.equal(night.cloudOpacity,0,'No white clouds at midnight');
  assert.ok(sunset.cloudOpacity<day.cloudOpacity,'Clouds fade toward sunset');
  assert.ok(day.nightFactor<night.nightFactor);
}
assert.notEqual(computeCityVisualTheme(720,'Clear Night').keyLightIntensity,computeCityVisualTheme(720,'Heavy Neon Rain').keyLightIntensity);
// Preserve the earlier balanced coastal art direction at actual sunset, not all day.
const balanced = computeCityVisualTheme(1110,'Clear Night');
const warmSpread = color => ((color >> 16) & 255) - (color & 255);
assert.ok(warmSpread(balanced.keyLightHex) > 0 && warmSpread(balanced.keyLightHex) <= 60);
assert.ok(warmSpread(balanced.hemiGroundHex) <= 20);
assert.ok(balanced.hemiIntensity >= 1.36 && balanced.exposure <= 1.2);
assert.equal(balanced.skyHorizon, '#ffd7a2');
// The entire cycle interpolates continuously, including the midnight wrap.
for(let minute=0;minute<1440;minute++){
  const a=computeCityVisualTheme(minute,'Clear Night'),b=computeCityVisualTheme(minute+1,'Clear Night');
  assert.ok(Math.abs(a.cloudOpacity-b.cloudOpacity)<.03);
  assert.ok(Math.abs(luma(a.skyTop)-luma(b.skyTop))<4);
}
console.log('PASS: clock-driven day/night/sunset, blue daytime sky and clouds, midnight lighting, weather, legacy override removal and smooth 24-hour cycle.');
