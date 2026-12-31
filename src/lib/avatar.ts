const AVATAR_KEY = 'zihua-web-avatar-v1';
const AVATAR_SIZE = 320;
const JPEG_QUALITY = 0.85;

/** 读取本机保存的头像照片（data URL），没有则为 null。 */
export function loadAvatarPhoto(): string | null {
  try {
    return window.localStorage.getItem(AVATAR_KEY);
  } catch {
    return null;
  }
}

/** 保存头像照片；本机存不下时返回 false。 */
export function saveAvatarPhoto(dataUrl: string): boolean {
  try {
    window.localStorage.setItem(AVATAR_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function clearAvatarPhoto(): void {
  try {
    window.localStorage.removeItem(AVATAR_KEY);
  } catch {
    // 本机存储不可用时忽略
  }
}

/** 读入用户选的照片，居中裁成正方形并缩到 320×320。 */
export function readAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('canvas unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image decode failed'));
    };
    img.src = url;
  });
}
