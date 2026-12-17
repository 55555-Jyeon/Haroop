/** data URL 글자 수 상한. 여행 데이터(보안 규칙 50만 자)에 함께 담을 수 있게 */
const MAX_LENGTH = 140_000;

/** 사진을 작게 줄여 JPEG data URL로 만든다. 사진이 아니면 던진다 */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  for (let side = 960; side >= 240; side = Math.round(side * 0.75)) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.65, 0.5]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length <= MAX_LENGTH) return url;
    }
  }
  throw new Error('too large');
}
