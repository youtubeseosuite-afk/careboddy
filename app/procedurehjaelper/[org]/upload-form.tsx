// Fil: app/procedurehjaelper/[org]/upload-form.tsx
// Status: NY
// Upload af mange filer eller en hel mappe. Filerne sendes en ad gangen,
// fire samtidig, og til sidst vises hvilke der ikke kom med og hvorfor.

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const MAX_FILE = 4 * 1024 * 1024;
const PARALLEL = 4;

type Problem = { name: string; message: string };
type Count = { new: number; updated: number; unchanged: number };
type Progress = { total: number; done: number; count: Count; problems: Problem[] };

const isDocument = (name: string) =>
  /\.(pdf|docx?|docm)$/i.test(name) && !name.startsWith("~$");

async function send(org: string, file: File) {
  for (let attempt = 1; ; attempt++) {
    try {
      const body = new FormData();
      body.set("file", file, file.name);
      const response = await fetch(`/procedurehjaelper/${org}/upload`, {
        method: "POST",
        body,
      });
      if (response.ok) return { result: (await response.json()).result as keyof Count };
      if (response.status >= 500 && attempt < 3) throw new Error("Prøv igen");
      const answer = await response.json().catch(() => null);
      return {
        message: (answer?.message as string) ?? "Filen kunne ikke gemmes.",
        stop: response.status === 403,
      };
    } catch {
      if (attempt >= 3) return { message: "Der var ikke forbindelse. Prøv igen." };
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
}

export function UploadForm({ org }: { org: string }) {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress>();
  const [running, setRunning] = useState(false);

  // Advarer, hvis siden lukkes midt i en upload.
  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  async function upload(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => !f.name.startsWith("."));
    if (files.length === 0) return;

    const state: Progress = {
      total: files.length,
      done: 0,
      count: { new: 0, updated: 0, unchanged: 0 },
      problems: [],
    };
    const show = () =>
      setProgress({
        ...state,
        count: { ...state.count },
        problems: [...state.problems],
      });
    const problem = (file: File, message: string) => {
      state.problems.push({ name: file.webkitRelativePath || file.name, message });
      state.done += 1;
    };

    // To filer med samme navn i samme upload ville overskrive hinanden.
    const names = new Map<string, number>();
    for (const file of files) {
      const name = file.name.toLowerCase();
      names.set(name, (names.get(name) ?? 0) + 1);
    }
    const queue: File[] = [];
    for (const file of files) {
      if (!isDocument(file.name)) problem(file, "Det er ikke en PDF- eller Word-fil.");
      else if (file.size > MAX_FILE) problem(file, "Filen fylder mere end 4 MB.");
      else if (names.get(file.name.toLowerCase())! > 1) {
        problem(file, "Flere filer hedder det samme. Giv dem hvert sit navn.");
      } else queue.push(file);
    }

    setRunning(true);
    show();
    let stopped: string | undefined;
    const worker = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        if (stopped) {
          problem(file, stopped);
          continue;
        }
        const answer = await send(org, file);
        if ("result" in answer && answer.result) {
          state.count[answer.result] += 1;
          state.done += 1;
        } else {
          const message = answer.message ?? "Filen kunne ikke gemmes.";
          if ("stop" in answer && answer.stop) stopped = message;
          problem(file, message);
        }
        show();
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    show();
    setRunning(false);
    router.refresh();
  }

  const pick = (folder: boolean) => (
    <label
      className={`block rounded-lg px-5 py-3 text-center font-bold focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-brand ${
        folder
          ? "border border-brand bg-white text-brand"
          : "bg-brand text-white"
      } ${running ? "cursor-wait opacity-60" : "cursor-pointer"}`}
    >
      {folder ? "Vælg en hel mappe" : "Vælg filer"}
      <input
        type="file"
        multiple
        disabled={running}
        accept={folder ? undefined : ".pdf,.doc,.docx,.docm"}
        {...(folder ? { webkitdirectory: "" } : {})}
        onChange={(event) => {
          const input = event.currentTarget;
          void upload(input.files);
          input.value = "";
        }}
        className="sr-only"
      />
    </label>
  );

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-2xl font-bold">Upload procedurer</h2>
      <p className="mt-3 text-muted">
        PDF eller Word, højst 4 MB pr. fil. De gælder med det samme. Der må ikke
        stå oplysninger om borgere i filerne.
      </p>
      <div className="mt-5 space-y-3">
        {pick(false)}
        {pick(true)}
      </div>

      {progress && (
        <div className="mt-6">
          <progress
            value={progress.done}
            max={progress.total}
            aria-label="Upload"
            className="h-3 w-full accent-brand"
          />
          <p role="status" className="mt-2">
            {running
              ? `${progress.done} af ${progress.total} filer. Lad siden være åben.`
              : `Færdig. ${progress.count.new} nye, ${progress.count.updated} opdateret, ${progress.count.unchanged} uændret og ${progress.problems.length} kom ikke med.`}
          </p>
          {!running && progress.problems.length > 0 && (
            <div className="mt-4 rounded-lg bg-notice px-4 py-3">
              <p className="font-bold">Kom ikke med</p>
              <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto text-base">
                {progress.problems.map((p, i) => (
                  <li key={i} className="break-words">
                    <span className="font-medium">{p.name}</span>
                    <br />
                    {p.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
