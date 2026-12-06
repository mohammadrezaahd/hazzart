import type { Project, ProjectMedia } from '@/interfaces/Portfolio';

/** Every image of the project, in the order the strip shows them. */
export function getProjectImages(project: Project): ProjectMedia[] {
  return Array.isArray(project.images) ? project.images : [];
}

export function countProjectImages(project: Project): number {
  return getProjectImages(project).length;
}

/** Prefer persisted source dimensions; guard malformed legacy metadata. */
export function getProjectImageRatio(image: ProjectMedia): number {
  const ratio = image.width / image.height;
  if (Number.isFinite(ratio) && ratio >= 0.1 && ratio <= 10 && image.width > 1 && image.height > 1) {
    return ratio;
  }

  if (Number.isFinite(image.aspectRatio) && image.aspectRatio >= 0.1 && image.aspectRatio <= 10) {
    return image.aspectRatio;
  }

  return 4 / 3;
}
