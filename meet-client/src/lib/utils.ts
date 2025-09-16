import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { toast } from "react-toastify";
import { signal } from "@preact/signals-react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getServerURL() {
  return `${import.meta.env.VITE_SERVER_URL}`;
}

export function getAPIPath(route: string) {
  return `${getServerURL()}/api/${route}`;
}

export interface UserInfo {
  id: string;
  username: string;
}

export const $userInfo = {
  id: signal(""),
  username: signal(""),
};

export async function getUserInfo(): Promise<UserInfo | undefined> {
  const authToken = localStorage.getItem("authToken");

  if (authToken) {
    const response = await fetch(getAPIPath("me"), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });
    const jsonResponse = await response.json();

    switch (response.status) {
      case 200:
        return jsonResponse.userInfo;
      case 401:
        toast("Your session is expired! Please, sign-in again.", {
          type: "error",
        });
        break;
      case 403:
        toast("Your session is invalid! Please, sign-in again.", {
          type: "error",
        });
        break;
      case 500:
        toast("Something went wrong! Please, try later.", {
          type: "error",
        });
        break;
    }
  }

  return undefined;
}
