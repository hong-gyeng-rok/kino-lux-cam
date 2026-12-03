const GIS_SRC = "https://accounts.google.com/gsi/client";
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const OFFLINE_DRIVE_MESSAGE = "오프라인에서는 Drive 업로드를 사용할 수 없어요";

export function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
  error?: string;
};

type TokenClient = {
  requestAccessToken: (override?: { prompt?: string }) => void;
};

type GoogleIdentity = {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
      }) => TokenClient;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

export type DriveFile = {
  id: string;
  name: string;
  webViewLink: string;
};

let gisPromise: Promise<void> | null = null;

export function loadGis() {
  if (typeof window === "undefined") return Promise.reject(new Error("브라우저에서만 연결할 수 있습니다."));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GIS_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisPromise = null;
        reject(new Error("Google 로그인 스크립트를 불러오지 못했습니다."));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

export function requestDriveToken(clientId: string, prompt: "" | "consent") {
  if (isOffline()) return Promise.reject(new Error(OFFLINE_DRIVE_MESSAGE));
  return new Promise<string>((resolve, reject) => {
    loadGis()
      .then(() => {
        const google = window.google;
        if (!google?.accounts?.oauth2) {
          reject(new Error("Google 로그인 스크립트를 불러오지 못했습니다."));
          return;
        }
        const client = google.accounts.oauth2.initTokenClient({
          client_id: clientId.trim(),
          scope: DRIVE_SCOPE,
          callback: (response) => {
            if (response.error || !response.access_token) {
              reject(new Error(response.error || "드라이브 권한을 받지 못했습니다."));
              return;
            }
            resolve(response.access_token);
          },
        });
        client.requestAccessToken({ prompt });
      })
      .catch(reject);
  });
}

export async function uploadToDrive(
  accessToken: string,
  blob: Blob,
  name: string,
  folderId: string,
): Promise<DriveFile> {
  const boundary = `kino_lux_${Date.now().toString(16)}_${Math.random().toString(16).slice(2)}`;
  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name,
    mimeType: "image/jpeg",
  };
  const folder = folderId.trim();
  if (folder) metadata.parents = [folder];
  const head =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: image/jpeg\r\n\r\n`;
  const tail = `\r\n--${boundary}--`;
  if (isOffline()) throw new Error(OFFLINE_DRIVE_MESSAGE);
  const body = new Blob([head, blob, tail]);
  let response: Response;
  try {
    response = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    );
  } catch {
    throw new Error(isOffline() ? OFFLINE_DRIVE_MESSAGE : "드라이브 업로드에 실패했습니다.");
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(driveErrorMessage(response.status, detail));
  }
  const json = (await response.json()) as { id?: string; name?: string; webViewLink?: string };
  if (!json.id) throw new Error("드라이브 응답에 파일 ID가 없습니다.");
  return {
    id: json.id,
    name: json.name || name,
    webViewLink: json.webViewLink || `https://drive.google.com/file/d/${json.id}/view`,
  };
}

function driveErrorMessage(status: number, detail: string) {
  if (status === 401) return "드라이브 인증이 만료되었습니다. 다시 연결하세요.";
  if (status === 403) return "이 폴더에 업로드할 권한이 없습니다. 폴더 ID를 확인하세요.";
  if (status === 404) return "폴더를 찾지 못했습니다. 폴더 ID를 확인하세요.";
  const trimmed = detail.replace(/\s+/g, " ").slice(0, 180);
  return trimmed ? `드라이브 업로드에 실패했습니다. (${status}) ${trimmed}` : `드라이브 업로드에 실패했습니다. (${status})`;
}
