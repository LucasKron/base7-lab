import { request } from "./client";
import type { AdminProject, ProjectInput } from "./types";

function upload({ title, description, url, images }: ProjectInput, version?: number) {
  const form = new FormData();
  const media = images.map((image, index) => {
    if ("id" in image) return image;
    form.set("file" + index, image.file);
    return { alt: image.alt };
  });
  form.set("project", JSON.stringify({ title, description, url, images: media, version }));
  return form;
}

export const listProjects = () => request<AdminProject[]>("projects");
export const createProject = (input: ProjectInput) =>
  request<AdminProject>("projects", "POST", upload(input));
export const updateProject = (id: string, version: number, input: ProjectInput) =>
  request<AdminProject>("projects/" + id, "PUT", upload(input, version));
export const publishProject = (id: string, version: number) =>
  request<AdminProject>("projects/" + id, "POST", { action: "publish", version });
export const unpublishProject = (id: string, version: number) =>
  request<AdminProject>("projects/" + id, "POST", { action: "unpublish", version });
export const deleteProject = (id: string, version: number, confirmed: true) =>
  request<null>("projects/" + id, "DELETE", { version, confirmed });
