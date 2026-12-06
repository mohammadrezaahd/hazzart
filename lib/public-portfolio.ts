import type { PortfolioData, Artwork, PaintingCategory, Project } from "@/interfaces/Portfolio";
import { getCategories } from "@/lib/categories";
import { getArtistContent, getArtistSocialPlatforms } from "@/lib/artist";
import { getPaintings } from "@/lib/paintings";
import { getProjects } from "@/lib/projects";
import { getTableItems, getTableSettings } from "@/lib/table";

const ARTIST_NAME = "Ghazal Shafiei";

function getAspectRatio(width?: number, height?: number, fallback = 0.75) {
  return Number.isFinite(width) && Number.isFinite(height) && (width ?? 0) > 0 && (height ?? 0) > 0
    ? (width as number) / (height as number)
    : fallback;
}

function toCategories(categories: Awaited<ReturnType<typeof getCategories>>): PaintingCategory[] {
  const topLevel = categories.filter((category) => category.parentId === null);
  return topLevel.map((category) => ({
    id: category.id,
    label: category.name,
    children: categories
      .filter((child) => child.parentId === category.id)
      .map((child) => ({ id: child.id, label: child.name })),
  }));
}

function toArtworks(
  paintings: Awaited<ReturnType<typeof getPaintings>>["paintings"],
): Artwork[] {
  return paintings.flatMap((painting, index) => {
    const primary = painting.images?.[0];
    const hover = painting.images?.[1];
    if (!primary?.url || !hover?.url) return [];

    const aspectRatio = getAspectRatio(primary.width, primary.height);
    const rotation = [0, -8, 10, -12, 7, -6][index % 6];
    const completedDate = typeof painting.completedDate === "string" ? painting.completedDate : "";
    const categoryIds = Array.isArray(painting.categoryIds) ? painting.categoryIds : [];

    return [{
      id: painting.id,
      title: painting.name || "Untitled painting",
      year: Number(completedDate.slice(0, 4)) || 0,
      createdAt: painting.createdAt,
      description: painting.description || "",
      mediumId: categoryIds[0] ?? "",
      paintingCategoryIds: categoryIds,
      image: {
        src: primary.url,
        alt: primary.name,
        width: primary.width ?? 1,
        height: primary.height ?? 1,
      },
      hoverImage: {
        src: hover.url,
        alt: hover.name,
        width: hover.width ?? 1,
        height: hover.height ?? 1,
      },
      dimensions: "",
      table: {
        rotation,
        aspectRatio,
      },
    }];
  });
}

function toProjects(
  projects: Awaited<ReturnType<typeof getProjects>>,
): Project[] {
  return projects.map((project) => {
    const started = typeof project.started === "string" ? project.started : "";
    const images = Array.isArray(project.images) ? project.images : [];
    const links = Array.isArray(project.links) ? project.links : [];

    return {
      id: project.id,
      name: project.title || "Untitled project",
      tagline: "",
      year: Number(started.slice(0, 4)) || 0,
      discipline: "",
      client: "",
      myRole: typeof project.myRole === "string" && project.myRole ? [project.myRole] : [],
      projectStatusId: project.projectStatusId,
      projectStatusName: project.projectStatusName,
      dynamicFields: project.dynamicFields ?? {},
      images: images
        .filter((image) => typeof image?.url === "string" && image.url.length > 0)
        .map((image) => ({
          src: image.url,
          alt: image.name || project.title || "Project image",
          width: image.width ?? 1,
          height: image.height ?? 1,
          aspectRatio: getAspectRatio(image.width, image.height),
          caption: image.name,
        })),
      links: links
        .filter((link) => typeof link?.link === "string" && typeof link?.title === "string")
        .map((link) => ({
          id: link.id,
          label: link.title,
          href: link.link,
        })),
      description: [
        typeof project.description === "string" ? project.description : "",
        started ? `Started: ${started}` : "",
        project.ended ? `Ended: ${project.ended}` : "",
      ].filter(Boolean).join("\n"),
    };
  });
}

export async function getPublicPortfolio(): Promise<PortfolioData & {
  contact: string;
  cv: string;
  socials: Array<{ id: string; name: string; url: string; iconSvg: string }>;
}> {
  const [artist, categories, paintingsResult, projects, platforms, tableItems, tableSettings] = await Promise.all([
    getArtistContent(),
    getCategories(),
    getPaintings({}),
    getProjects(),
    getArtistSocialPlatforms(),
    getTableItems(),
    getTableSettings(),
  ]);

  const platformMap = new Map(platforms.map((platform) => [platform.id, platform]));

  return {
    artist: {
      name: ARTIST_NAME,
      description: artist.cvText || artist.contactText,
    },
    artworks: toArtworks(paintingsResult.paintings.filter((painting) => painting.status === "published")),
    tableArtworks: toArtworks(tableItems.map((item) => ({
      id: item.paintingId,
      name: item.title,
      description: item.description,
      completedDate: item.completedDate,
      categoryIds: item.categoryIds,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      status: "published" as const,
      images: [{
        fileId: item.imageFileId,
        url: item.imageUrl,
        name: item.imageName,
        contentType: "image/*",
        size: 0,
        starred: true,
      }, {
        fileId: item.imageFileId + ":hover",
        url: item.imageUrl,
        name: item.imageName,
        contentType: "image/*",
        size: 0,
        starred: true,
      }],
    }))),
    projects: toProjects(projects.filter((project) => project.status === "published")),
    mediums: categories
      .filter((category) => tableSettings.categoryIds.includes(category.id))
      .map((category) => ({ id: category.id, label: category.name })),
    paintingCategories: toCategories(categories),
    contact: artist.contactText,
    cv: artist.cvText,
    socials: artist.socials
      .map((social) => {
        const platform = platformMap.get(social.platformId);
        if (!platform) return null;
        return {
          id: platform.id,
          name: platform.name,
          url: social.url,
          iconSvg: platform.iconSvg,
        };
      })
      .filter((social): social is { id: string; name: string; url: string; iconSvg: string } => Boolean(social)),
  };
}
