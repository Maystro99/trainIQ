import { API_URL } from "../global/variables";
// const API_URL = "/api";

export const API = async (route: string, method = "PUT", data = {}) => {
  const res = await fetch(`${API_URL.replace(/\/$/, "")}/${route.replace(/^\//, "")}`, {
    method: method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const responseText = await res.text();
  let responseData;
  try {
    responseData = responseText ? JSON.parse(responseText) : null;
  } catch {
    throw new Error(`HTTP ${res.status}: ${responseText || res.statusText}`);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(responseData, null, 2)}`);
  }
  return responseData;
};

// returns [status , json data]
// export const SafeAPI = async (route, method = "PUT", data = {}) => {
//   const res = await fetch(`${API_URL}${route}`, {
//     method: method,
//     credentials: "include",
//     headers: {
//       "Content-Type": "application/json",
//     },
//     body: JSON.stringify(data),
//   });
//   try {
//     return [res.status, await res.json()];
//   } catch {
//     console.log(
//       `error{1158564}: [route: ${route}, method:${method}], status: ${res.status},`,
//       "data:",
//       data,
//     );
//     if (res.status == 503) {
//       GlobalNavigation("/error/maintenance");
//     }
//     const errorMsg = await res.json();
//     const readableError = FormatError(errorMsg, res.status);
//     showError(readableError);
//     return [res.status, null];
//   }
// };
