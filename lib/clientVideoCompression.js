const MB = 1024 * 1024;
const MAX_UNCOMPRESSED_VIDEO = 16 * MB;

function waitFor(target, event, errorEvent = 'error') {
  return new Promise((resolve, reject) => {
    const done = () => {
      target.removeEventListener(event, done);
      target.removeEventListener(errorEvent, failed);
      resolve();
    };
    const failed = () => {
      target.removeEventListener(event, done);
      target.removeEventListener(errorEvent, failed);
      reject(new Error('تعذر قراءة الفيديو.'));
    };
    target.addEventListener(event, done, { once: true });
    target.addEventListener(errorEvent, failed, { once: true });
  });
}

function supportedRecorderType() {
  if (typeof MediaRecorder === 'undefined') return '';
  return [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4'
  ].find(type => MediaRecorder.isTypeSupported(type)) || '';
}

function even(value) {
  const rounded = Math.max(2, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

export async function compressHeroVideo(file, onProgress) {
  if (!file || !file.type.startsWith('video/')) throw new Error('يرجى اختيار فيديو فقط.');
  if (file.size > 120 * MB) throw new Error('الفيديو كبير جداً. الحد الأقصى قبل الضغط 120MB.');

  // Very small videos are already cheaper than a browser re-encode and should
  // not lose another generation of quality. Larger files are normalized to a
  // storefront-friendly 720p stream before they ever reach R2.
  const browserReadyInput=['video/mp4','video/webm','video/quicktime'].includes(file.type);
  // Do not spend several minutes re-encoding a video that already fits the
  // upload limit. This is especially important for phone uploads: a 2–16 MB
  // MP4/MOV could previously enter the canvas recorder and end with the
  // misleading "استغرق ضغط الفيديو وقتاً طويلاً" message.
  if (file.size <= MAX_UNCOMPRESSED_VIDEO && browserReadyInput) {
    onProgress?.(45);
    return { blob: file, compressed: false };
  }

  const mimeType = supportedRecorderType();
  const canCapture = typeof document !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function';
  if (!mimeType || !canCapture) {
    if (file.size <= MAX_UNCOMPRESSED_VIDEO && browserReadyInput) {
      onProgress?.(45);
      return { blob: file, compressed: false };
    }
    throw new Error('هذا المتصفح لا يدعم ضغط الفيديو. استخدم Chrome أو Edge، أو اختر فيديو أصغر من 16MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.src = objectUrl;

  let animationFrame = 0;
  let timeoutId = 0;
  let stream;
  let recorder;
  try {
    await waitFor(video, 'loadedmetadata');
    const duration = Number(video.duration || 0);
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('مدة الفيديو غير صالحة.');
    if (duration > 90) throw new Error('فيديو الواجهة يجب ألا يتجاوز 90 ثانية.');

    const scale = Math.min(1, 1280 / video.videoWidth, 720 / video.videoHeight);
    const width = even(video.videoWidth * scale);
    const height = even(video.videoHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('تعذر بدء ضغط الفيديو.');

    stream = canvas.captureStream(24);
    const bitsPerSecond = width >= 1000 ? 700_000 : 450_000;
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitsPerSecond });
    const chunks = [];
    recorder.ondataavailable = event => {
      if (event.data?.size) chunks.push(event.data);
    };

    const stopped = waitFor(recorder, 'stop');
    const finished = new Promise((resolve, reject) => {
      video.addEventListener('ended', resolve, { once: true });
      video.addEventListener('error', () => reject(new Error('تعذر ضغط الفيديو.')), { once: true });
      timeoutId = window.setTimeout(() => reject(new Error('استغرق ضغط الفيديو وقتاً طويلاً.')), duration * 2000 + 15000);
    });

    const draw = () => {
      context.drawImage(video, 0, 0, width, height);
      onProgress?.(Math.min(45, Math.round((video.currentTime / duration) * 45)));
      if (!video.ended && !video.paused) animationFrame = window.requestAnimationFrame(draw);
    };

    recorder.start(1000);
    await video.play();
    draw();
    await finished;
    window.clearTimeout(timeoutId);
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;

    const outputType = mimeType.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
    const blob = new Blob(chunks, { type: outputType });
    onProgress?.(45);
    if (!blob.size) throw new Error('تعذر إنشاء نسخة متوافقة من الفيديو.');
    if (blob.size >= file.size && browserReadyInput) return { blob: file, compressed: false };
    return { blob, compressed: true };
  } finally {
    window.clearTimeout(timeoutId);
    window.cancelAnimationFrame(animationFrame);
    video.pause();
    if (recorder?.state && recorder.state !== 'inactive') recorder.stop();
    stream?.getTracks().forEach(track => track.stop());
    URL.revokeObjectURL(objectUrl);
  }
}
