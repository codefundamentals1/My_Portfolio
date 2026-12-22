import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import Folder from "../Folder/Folder";
import { projects } from "./projects";

const pages = projects.map(({ title, summary, categories }) => ({
  title,
  content: (
    <div className="project-folder-preview">
      <p>{categories[0]}</p>
      <strong>{title}</strong>
      <span>{summary}</span>
    </div>
  ),
}));

export const ProjectsSection = () => {
  const [selected, setSelected] = useState<number | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [zoomStyle, setZoomStyle] = useState<CSSProperties>();
  const stage = useRef<HTMLDivElement>(null);
  const selectedCard = useRef<HTMLElement | null>(null);
  const [folderSize, setFolderSize] = useState(.5);
  const project = selected === null ? null : projects[selected];

  useEffect(() => {
    if (!stage.current) return;
    // The six pages span about 522px at the component's default scale.
    const observer = new ResizeObserver(([entry]) => {
      setFolderSize(Math.min(1.5, entry.contentRect.width / 540));
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  const openProject = (_: unknown, index: number) => {
    selectedCard.current = stage.current?.querySelector<HTMLElement>(`[data-folder-item="${index}"]`) ?? null;
    const card = selectedCard.current?.getBoundingClientRect();
    if (card) {
      const dialogWidth = Math.min(window.innerWidth - 32, 512);
      setZoomStyle({
        "--zoom-x": `${card.left + card.width / 2 - window.innerWidth / 2}px`,
        "--zoom-y": `${card.top + card.height / 2 - window.innerHeight / 2}px`,
        "--zoom-scale": card.width / dialogWidth,
      } as CSSProperties);
    }
    setSelected(index);
    setDetailsOpen(true);
  };

  return (
    <section id="work" aria-labelledby="work-heading" className="relative px-5 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-5xl">
        <h2 id="work-heading" className="font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl">Projects</h2>

        <div className="grid gap-6">
          <div ref={stage} className="relative z-10 grid min-h-64 place-items-center sm:min-h-[27rem]">
            <Folder
              label="Projects"
              items={pages}
              mode="flap"
              variant="glass"
              layout="spread"
              color="#993cf0"
              theme="dark"
              size={folderSize}
              draggable={false}
              zoomOnClick={false}
              closeOnOutsideClick={!detailsOpen}
              onItemClick={openProject}
            />
          </div>

        </div>

        <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
          {project && (
            <DialogContent
              className="project-folder-detail max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 text-slate-950 sm:rounded-2xl sm:p-8"
              style={zoomStyle}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                const card = selectedCard.current;
                const target = card?.tabIndex === 0 ? card : stage.current?.querySelector<HTMLElement>(".folder-stage");
                target?.focus({ preventScroll: true });
              }}
            >
              <p className="pr-6 text-xs font-semibold uppercase tracking-wider text-violet-700">
                {project.categories.join(" / ")}
              </p>
              <DialogTitle className="pr-6 font-display text-3xl font-extrabold">{project.title}</DialogTitle>
              <p className="font-semibold text-slate-800">{project.summary}</p>
              <DialogDescription className="text-base leading-relaxed text-slate-700">{project.description}</DialogDescription>
              <ul aria-label="Technologies" className="flex flex-wrap gap-2">
                {project.tech.map((technology) => (
                  <li key={technology} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-800">{technology}</li>
                ))}
              </ul>
              {(project.code || project.live) && (
                <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
                  {project.code && (
                    <a className="rounded-lg border border-slate-400 px-4 py-2 hover:bg-slate-100" href={project.code}>Source code</a>
                  )}
                  {project.live && (
                    <a className="rounded-lg bg-violet-700 px-4 py-2 text-white hover:bg-violet-800" href={project.live}>Live site</a>
                  )}
                </div>
              )}
            </DialogContent>
          )}
        </Dialog>

      </div>
    </section>
  );
};
