import { readPublic } from "./server";
import type { Project } from "./types";

export const getPublishedProjects = () => readPublic<Project[]>("projects");
