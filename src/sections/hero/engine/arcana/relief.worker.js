import { engrave, sampleLayers } from './relief';

self.onmessage = ({ data }) => {
  const layers = data.layers ?? sampleLayers(data.name, data.bitmaps, () => new OffscreenCanvas(1, 1));
  data.bitmaps?.forEach(bitmap => bitmap.close());
  const maps = layers.map(engrave);
  self.postMessage(maps, maps.map(map => map.rgba.buffer));
};
