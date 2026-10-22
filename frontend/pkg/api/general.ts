import { API_URL } from "../global/variables";
import { showError } from "../errors/errorService";
import { FormatError } from "../errors/formatError";

export class APIError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "APIError";
  }
}

export const API = async (
  route: string,
  method = "PUT",
  data = {},
  options: { reportErrors?: boolean } = {},
) => {
  try {
    const url = `${API_URL.replace(/\/$/, "")}/${route.replace(/^\//, "")}`;
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        ...(method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD"
          ? {}
          : { body: JSON.stringify(data) }),
      });
    } catch {
      throw new Error(
        "Couldn't connect to the server. Check your connection and try again.",
      );
    }
    const text = await res.text();
    let result;
    try {
      result = text ? JSON.parse(text) : null;
    } catch {
      if (!res.ok) throw new APIError(FormatError(null, res.status), res.status);
      throw new Error(
        "The server returned an unexpected response. Please try again.",
      );
    }
    if (!res.ok)
      throw new APIError(FormatError(result, res.status), res.status);
    return result;
  } catch (error) {
    if (options.reportErrors !== false) showError(error);
    throw error;
  }
};
