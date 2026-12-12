import { request } from "./client";
import type { Admin } from "./types";

export const signIn = (email: string, password: string) =>
  request<Admin>("session", "POST", { email, password });

export const getSession = () => request<Admin>("session");
export const signOut = () => request<null>("session", "DELETE");
