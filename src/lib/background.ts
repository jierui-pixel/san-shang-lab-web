const BG_KEY = 'zihua-web-bg-v1';
const MAX_EDGE = 1920;
const JPEG_QUALITY = 0.82;

/** 读取本机保存的背景图（data URL），没有则为 null。 */
export function loadBackground(): string | null {
  try {
    return window.localStorage.getItem(BG_KEY);
  } catch {
    return null;
  }
}

/** 把背景图铺到整个网页背后；传 null 恢复默认背景。 */
export function applyBackground(dataUrl: string | null): void {
  const style = document.body.style;
  if (dataUrl) {
    style.backgroundImage = `url("${dataUrl}")`;
    style.backgroundSize = 'cover';
    style.backgroundPosition = 'center';
    style.backgroundRepeat = 'no-repeat';
  } else {
    style.backgroundImage = '';
    style.backgroundSize = '';
    style.backgroundPosition = '';
    style.backgroundRepeat = '';
  }
}

/** 保存并立即应用背景图；本机存不下时返回 false。 */
export function setBackground(dataUrl: string): boolean {
  try {
    window.localStorage.setItem(BG_KEY, dataUrl);
  } catch {
    return false;
  }
  applyBackground(dataUrl);
  return true;
}

export function clearBackground(): void {
  try {
    window.localStorage.removeItem(BG_KEY);
  } catch {
    // 本机存储不可用时只需恢复默认背景
  }
  applyBackground(null);
}

/** 读入用户选的照片，等比缩到长边 1920 以内并转成 JPEG，避免占满本机存储。 */
export function readBackgroundFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('canvas unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image decode failed'));
    };
    img.src = url;
  });
}
