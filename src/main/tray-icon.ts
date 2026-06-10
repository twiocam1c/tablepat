import { nativeImage } from 'electron';

/**
 * 程序化生成 16x16 像素猫图标 (用于系统托盘)
 * 返回 NativeImage
 */
export function createTrayIcon(): Electron.NativeImage {
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);

  // 定义 16x16 像素猫 (白粉小猫)
  const pixels: string[] = [
    // 0=透明, 1=轮廓, 2=白, 3=阴影, 4=粉(耳/鼻), 5=眼
    '................',
    '..1........1....',
    '.141......141...',
    '.1421....1241...',
    '.14421..12241...',
    '.122222222221...',
    '.12252222522 1..',
    '.122222222221...',
    '.122242422221...',
    '.122244422 21...',
    '.1222222222 1...',
    '..12222222231...',
    '..12231..13221..',
    '...121....121...',
    '....1......1....',
    '................',
  ];

  const colorMap: Record<string, [number, number, number, number]> = {
    '.': [0, 0, 0, 0],            // 透明
    ' ': [0, 0, 0, 0],            // 透明
    '1': [78, 64, 82, 255],       // 轮廓
    '2': [255, 252, 250, 255],    // 白
    '3': [234, 220, 230, 255],    // 阴影
    '4': [248, 178, 196, 255],    // 粉
    '5': [86, 66, 90, 255],       // 眼
  };

  for (let y = 0; y < size; y++) {
    const row = pixels[y] || '';
    for (let x = 0; x < size; x++) {
      const ch = row[x] || '.';
      const color = colorMap[ch] || colorMap['.'];
      const idx = (y * size + x) * 4;
      buffer[idx] = color[0];
      buffer[idx + 1] = color[1];
      buffer[idx + 2] = color[2];
      buffer[idx + 3] = color[3];
    }
  }

  return nativeImage.createFromBuffer(buffer, {
    width: size,
    height: size,
  });
}
