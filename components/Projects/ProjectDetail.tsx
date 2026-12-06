'use client';

import type { Project } from '@/interfaces/Portfolio';

interface ProjectDetailProps {
  project: Project;
}

function formatProjectStatus(value: string) {
  if (value === "done") return "Done";
  if (value === "in-progress") return "In Progress";
  return value.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ProjectDetail({ project }: ProjectDetailProps) {
  const roles = Array.isArray(project.myRole) ? project.myRole.filter(Boolean) : [];
  const links = Array.isArray(project.links) ? project.links.filter((link) => link?.href && link?.label) : [];

  return (
    <section className="projects-detail" aria-labelledby="project-title">
      <h1 className="projects-detail__name" id="project-title">{project.name || 'Untitled project'}</h1>

      <div className="projects-detail__info">
        {roles.length > 0 && <span>My Role: {roles.join(' - ')}</span>}
        {project.projectStatusId && (
          <>
            {roles.length > 0 && <br />}
            <span>Project Status: {project.projectStatusName ?? formatProjectStatus(project.projectStatusId)}</span>
          </>
        )}

        {(roles.length > 0 || project.projectStatusId) && <><br /><br /></>}

        {project.description && <p className="projects-detail__description" style={{ whiteSpace: "pre-line" }}>{project.description}</p>}

        {links.length > 0 && (
          <>
            <br />
            {links.map((link) => (
              <a
                key={link.id || link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="projects-detail__link"
              >
                {link.label}
              </a>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
