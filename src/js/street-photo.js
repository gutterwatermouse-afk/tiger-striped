  // files/js/street-photo.js
  // The photos the office takes on the job: the front of the house and the roof from above.
  // Both are stored as JPEG data URLs on the work order, and both go onto the quote and the
  // work-order sheet as they are, with no re-encoding.
  var jpegSize = (bytes) => {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xFF) {
        i += 1;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) {
        i += 2;
        continue;
      }
      const length = (bytes[i + 2] << 8) | bytes[i + 3];
      const isSof = marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
      if (isSof) return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8] };
      i += 2 + (Number.isFinite(length) ? length : 0);
    }
    return { w: 0, h: 0 };
  };
  var photoJpegBytes = (dataUrl) => {
    const text = String(dataUrl || "");
    const at = text.indexOf("base64,");
    if (at < 0) return null;
    let bin = "";
    try {
      bin = atob(text.slice(at + 7));
    } catch {
      return null;
    }
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    if (bytes.length < 1024 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
    const size = jpegSize(bytes);
    return { bytes, width: size.w || 1024, height: size.h || 768 };
  };
  /* The two photos a work order carries, whichever way they were stored. */
  var sitePhotoData = (sitePhotos = {}, key) => {
    const item = sitePhotos?.[key];
    return typeof item === "string" ? item : String(item?.data || "");
  };
