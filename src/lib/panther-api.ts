export type ApiError = Error & { status?: number; code?: string };

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers, credentials: "include", cache: "no-store" });
  } catch {
    throw new Error("No se pudo conectar con el backend de PANTHER.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(typeof payload.error === "string" ? payload.error : "La solicitud no pudo completarse.") as ApiError;
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload as T;
}

export type AdminIdentity = {
  id: string;
  email: string;
  display_name: string;
  role: "owner" | "admin" | "operator" | "auditor";
};

export type AdminSessionResponse = {
  user: AdminIdentity;
  permissions: string[];
};
