export interface PickedFile {
  filename: string;
  filePath: string;
  mimeType: string | null;
}

function fileNameFromPath(path: string) {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] ?? path;
}

function inferMimeType(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "md":
      return "text/markdown";
    case "txt":
      return "text/plain";
    case "json":
      return "application/json";
    case "ts":
    case "tsx":
      return "text/typescript";
    case "js":
    case "jsx":
      return "text/javascript";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "pdf":
      return "application/pdf";
    default:
      return null;
  }
}

export async function pickDirectory(): Promise<string | null> {
  try {
    const dialog = await import("@tauri-apps/plugin-dialog");
    const result = await dialog.open({
      directory: true,
      multiple: false,
    });

    return typeof result === "string" ? result : null;
  } catch {
    return null;
  }
}

export async function pickFile(): Promise<PickedFile | null> {
  try {
    const dialog = await import("@tauri-apps/plugin-dialog");
    const result = await dialog.open({
      directory: false,
      multiple: false,
    });

    if (typeof result !== "string") {
      return null;
    }

    return {
      filename: fileNameFromPath(result),
      filePath: result,
      mimeType: inferMimeType(result),
    };
  } catch {
    return null;
  }
}
