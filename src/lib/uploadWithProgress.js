const VIDEO_CHUNK_BYTES = 8 * 1024 * 1024;
const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const VIDEO_MIME_TYPES = {
  ".3gp": "video/3gpp",
  ".avi": "video/x-msvideo",
  ".flv": "video/x-flv",
  ".m4v": "video/x-m4v",
  ".mkv": "video/x-matroska",
  ".mov": "video/quicktime",
  ".mp4": "video/mp4",
  ".mpeg": "video/mpeg",
  ".mpg": "video/mpeg",
  ".ogv": "video/ogg",
  ".ts": "video/mp2t",
  ".webm": "video/webm",
  ".wmv": "video/x-ms-wmv",
};

function requestJson(url, options) {
  return fetch(url, options).then(async (response) => {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "The upload could not be completed.");
    }
    return result;
  });
}

export function uploadSecureFileWithProgress(path, file, kind, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("storagePath", path);
    formData.append("kind", kind);
    formData.append("file", file);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/uploads/secure");
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        const progress = Math.round((event.loaded / event.total) * 100);
        onProgress(event.loaded === event.total ? 99 : Math.min(progress, 98));
      }
    });
    request.addEventListener("error", () => reject(new Error("The upload connection failed.")));
    request.addEventListener("load", () => {
      let result;
      try {
        result = JSON.parse(request.responseText);
      } catch {
        reject(new Error("The upload server returned an invalid response."));
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(result.error || "The secure upload could not be completed."));
        return;
      }
      onProgress(100);
      resolve(result);
    });
    request.send(formData);
  });
}

function sendGcsRequest(uploadUrl, file, mimeType, start, end, total, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", uploadUrl);
    request.setRequestHeader("Content-Type", mimeType);
    request.setRequestHeader(
      "Content-Range",
      start === null ? `bytes */${total}` : `bytes ${start}-${end}/${total}`,
    );
    if (start !== null) {
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) onProgress(start + event.loaded);
      });
    }
    request.addEventListener("error", () => resolve({ status: 0 }));
    request.addEventListener("load", () => {
      resolve({
        status: request.status,
        range: request.getResponseHeader("Range"),
        body: request.responseText,
      });
    });
    request.send(start === null ? null : file.slice(start, end + 1));
  });
}

function getAcknowledgedOffset(rangeHeader) {
  const match = rangeHeader?.match(/bytes=0-(\d+)/);
  return match ? Number(match[1]) + 1 : 0;
}

async function uploadVideo(path, file, mimeType, onProgress) {
  const result = await requestJson("/api/uploads/video-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storagePath: path,
      fileName: file.name,
      fileSize: file.size,
      mimeType,
    }),
  });

  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(offset + VIDEO_CHUNK_BYTES, file.size) - 1;
    let response;
    let acknowledged = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      response = await sendGcsRequest(
        result.uploadUrl,
        file,
        mimeType,
        offset,
        end,
        file.size,
        (loaded) => onProgress(Math.min(99, Math.round((loaded / file.size) * 100))),
      );
      if (response.status === 200 || response.status === 201) {
        onProgress(100);
        return result.downloadUrl;
      }
      if (response.status === 308) {
        if (getAcknowledgedOffset(response.range) > offset) {
          acknowledged = true;
          break;
        }
        continue;
      }
      if (response.status !== 0 && response.status < 500 && response.status !== 429) {
        throw new Error("The video storage service rejected this upload.");
      }

      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      const status = await sendGcsRequest(
        result.uploadUrl,
        file,
        mimeType,
        null,
        null,
        file.size,
        () => {},
      );
      if (status.status === 200 || status.status === 201) {
        onProgress(100);
        return result.downloadUrl;
      }
      if (status.status === 308 && getAcknowledgedOffset(status.range) > offset) {
        response = status;
        acknowledged = true;
        break;
      }
    }

    if (!acknowledged) {
      throw new Error("The video upload connection failed. Please try again.");
    }
    const nextOffset = getAcknowledgedOffset(response.range);
    if (nextOffset <= offset || nextOffset > file.size) {
      throw new Error("The video storage service did not confirm the uploaded data.");
    }
    offset = nextOffset;
    onProgress(Math.min(99, Math.round((offset / file.size) * 100)));
  }

  return result.downloadUrl;
}

export async function uploadFileWithProgress(path, file, onProgress = () => {}) {
  const filePath = `${path}/${Date.now()}-${globalThis.crypto.randomUUID()}-${file.name}`;
  const videoExtension = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  if (file.type.startsWith("video/") || VIDEO_MIME_TYPES[videoExtension]) {
    return uploadVideo(filePath, file, file.type.startsWith("video/") ? file.type : VIDEO_MIME_TYPES[videoExtension], onProgress);
  }
  const kind = file.type.startsWith("image/") || IMAGE_EXTENSIONS.test(file.name)
    ? "image"
    : "document";
  const result = await uploadSecureFileWithProgress(filePath, file, kind, onProgress);
  return result.downloadUrl;
}
