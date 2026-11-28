import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Clapperboard,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

const DATABASE_NAME = "fieldnotes-portfolio";
const STORE_NAME = "publications";

const starterWorks = [
  {
    id: "starter-quiet-hours",
    title: "Quiet Hours",
    category: "Art direction",
    year: "2025",
    type: "image",
    src: "https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1200&q=85",
    size: "portrait",
  },
  {
    id: "starter-soft-forms",
    title: "Soft Forms",
    category: "Still life",
    year: "2025",
    type: "image",
    src: "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1200&q=85",
    size: "landscape",
  },
  {
    id: "starter-slow-living",
    title: "A Slower Kind of Living",
    category: "Film",
    year: "2024",
    type: "image",
    src: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85",
    size: "landscape",
  },
  {
    id: "starter-material-study",
    title: "Material Study No. 04",
    category: "Photography",
    year: "2024",
    type: "image",
    src: "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1200&q=85&sat=-35",
    size: "portrait",
  },
  {
    id: "starter-between-lines",
    title: "Between the Lines",
    category: "Editorial",
    year: "2024",
    type: "image",
    src: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=85",
    size: "portrait",
  },
  {
    id: "starter-golden-hour",
    title: "The Golden Hour",
    category: "Photography",
    year: "2023",
    type: "image",
    src: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85",
    size: "landscape",
  },
];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getPublications(db) {
  const transaction = db.transaction(STORE_NAME, "readonly");
  return requestResult(transaction.objectStore(STORE_NAME).getAll());
}

async function savePublication(db, publication) {
  const transaction = db.transaction(STORE_NAME, "readwrite");
  await requestResult(transaction.objectStore(STORE_NAME).put(publication));
}

async function deletePublication(db, id) {
  const transaction = db.transaction(STORE_NAME, "readwrite");
  await requestResult(transaction.objectStore(STORE_NAME).delete(id));
}

function App() {
  const [works, setWorks] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All work");
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [database, setDatabase] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState("Photography");
  const [formYear, setFormYear] = useState(String(new Date().getFullYear()));
  const [formDescription, setFormDescription] = useState("");
  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef(new Set());

  useEffect(() => {
    let isMounted = true;
    let openedDb;

    async function loadPortfolio() {
      try {
        openedDb = await openDatabase();
        let publications = await getPublications(openedDb);
        if (publications.length === 0) {
          const transaction = openedDb.transaction(STORE_NAME, "readwrite");
          const store = transaction.objectStore(STORE_NAME);
          starterWorks.forEach((work) => store.put(work));
          await new Promise((resolve, reject) => {
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
          });
          publications = starterWorks;
        }

        if (!isMounted) {
          openedDb.close();
          return;
        }

        const hydratedWorks = publications.map((work) => {
          if (!work.media) return work;
          const src = URL.createObjectURL(work.media);
          objectUrlsRef.current.add(src);
          return { ...work, src };
        });
        setDatabase(openedDb);
        setWorks(hydratedWorks.sort((a, b) => b.year.localeCompare(a.year)));
      } catch {
        if (isMounted) setError("Your portfolio couldn’t be loaded. Please refresh and try again.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadPortfolio();
    return () => {
      isMounted = false;
      openedDb?.close();
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear();
    };
  }, []);

  const categories = useMemo(
    () => ["All work", ...new Set(works.map((work) => work.category))],
    [works],
  );

  const visibleWorks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return works.filter((work) => {
      const matchesCategory = activeFilter === "All work" || work.category === activeFilter;
      const matchesSearch =
        !normalizedSearch ||
        `${work.title} ${work.category} ${work.year}`.toLowerCase().includes(normalizedSearch);
      return matchesCategory && matchesSearch;
    });
  }, [works, activeFilter, search]);

  function openCreateModal() {
    setEditingId(null);
    setFormTitle("");
    setFormCategory("Photography");
    setFormYear(String(new Date().getFullYear()));
    setFormDescription("");
    setSelectedFile(null);
    setPreviewUrl("");
    setError("");
    setIsModalOpen(true);
  }

  function openEditModal(work) {
    setEditingId(work.id);
    setFormTitle(work.title);
    setFormCategory(work.category);
    setFormYear(work.year);
    setFormDescription(work.description || "");
    setSelectedFile(null);
    const editPreview = work.media ? URL.createObjectURL(work.media) : work.src || "";
    if (editPreview.startsWith("blob:")) objectUrlsRef.current.add(editPreview);
    setPreviewUrl(editPreview);
    setError("");
    setIsModalOpen(true);
  }

  function closeModal() {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
      objectUrlsRef.current.delete(previewUrl);
    }
    setIsModalOpen(false);
    setSelectedFile(null);
    setPreviewUrl("");
    setError("");
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setError("Please choose an image or video file.");
      event.target.value = "";
      return;
    }
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
      objectUrlsRef.current.delete(previewUrl);
    }
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.add(url);
    setSelectedFile(file);
    setPreviewUrl(url);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!database) {
      setError("Your portfolio is still getting ready. Please try again in a moment.");
      return;
    }
    if (!editingId && !selectedFile) {
      setError("Choose an image or video to publish.");
      return;
    }

    setIsSaving(true);
    setError("");
    const existing = editingId ? works.find((work) => work.id === editingId) : null;
    const id = editingId || crypto.randomUUID();
    const fileIsVideo = selectedFile
      ? selectedFile.type.startsWith("video/")
      : existing?.type === "video";
    const publication = {
      id,
      title: formTitle.trim(),
      category: formCategory,
      year: formYear.trim(),
      description: formDescription.trim(),
      type: fileIsVideo ? "video" : "image",
      size: existing?.size || (works.length % 3 === 0 ? "landscape" : "portrait"),
      ...(selectedFile
        ? { media: selectedFile }
        : existing?.media
          ? { media: existing.media }
          : { src: existing?.src }),
    };

    try {
      await savePublication(database, publication);
      const nextSrc = selectedFile ? URL.createObjectURL(selectedFile) : existing.src;
      if (selectedFile) objectUrlsRef.current.add(nextSrc);
      if (selectedFile && existing?.src?.startsWith("blob:")) {
        URL.revokeObjectURL(existing.src);
        objectUrlsRef.current.delete(existing.src);
      }
      setWorks((current) =>
        [ ...current.filter((work) => work.id !== id), { ...publication, src: nextSrc } ].sort(
          (a, b) => b.year.localeCompare(a.year),
        ),
      );
      closeModal();
    } catch (saveError) {
      const reason = saveError instanceof Error ? ` (${saveError.message})` : "";
      setError(`We couldn’t save this publication${reason}. Check your browser storage and try again.`);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(work) {
    if (!database || !window.confirm(`Delete “${work.title}” from your portfolio?`)) return;
    try {
      await deletePublication(database, work.id);
      if (work.src?.startsWith("blob:")) {
        URL.revokeObjectURL(work.src);
        objectUrlsRef.current.delete(work.src);
      }
      setWorks((current) => current.filter((item) => item.id !== work.id));
    } catch {
      setError("This publication couldn’t be deleted. Please try again.");
    }
  }

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="Fieldnotes home">
          <span className="wordmark-icon"><span /><span /><span /><span /></span>
          <span>fieldnotes<span className="wordmark-period">.</span></span>
        </a>
        <nav className="topnav" aria-label="Main navigation">
          <a href="#work">Selected work</a>
          <a href="#about">About</a>
          <a href="#contact">Get in touch</a>
        </nav>
        <button className="button button-dark topbar-cta" onClick={openCreateModal}>
          <Plus size={16} strokeWidth={2} /> Add a project
        </button>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> INDEPENDENT CREATIVE PORTFOLIO</div>
          <h1>A collection of<br />things made with <em>intention.</em></h1>
          <div className="hero-bottom">
            <p>A little corner of the internet for the work, ideas, and in-between moments worth keeping.</p>
            <a className="text-link" href="#work">Explore selected work <ArrowDown size={15} /></a>
          </div>
        </div>
        <div className="hero-visual" aria-label="A warm, sunlit still life">
          <img
            src="https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1500&q=90"
            alt="Sunlit creative workspace with flowers and books"
          />
          <div className="hero-stamp"><span>MADE SLOWLY</span><span>KEPT FOREVER</span><Sparkles size={14} /></div>
          <div className="hero-caption"><span>01 / 06</span><span>SELECTED MOMENTS, 2023—25</span></div>
        </div>
        <div className="hero-index">SCROLL TO WANDER <ArrowDown size={12} /></div>
      </section>

      <section className="work-section" id="work">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-dot" /> THE ARCHIVE</div>
            <h2>Selected <em>work</em><span className="work-count">{works.length.toString().padStart(2, "0")}</span></h2>
          </div>
          <button className="button button-outline desktop-add" onClick={openCreateModal}>
            <ImagePlus size={16} /> Share something you made <Plus size={15} />
          </button>
        </div>

        <div className="toolbar">
          <div className="filters" aria-label="Filter work by category">
            {categories.map((category) => (
              <button
                key={category}
                className={`filter-chip${activeFilter === category ? " is-active" : ""}`}
                onClick={() => setActiveFilter(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Find a project"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search projects"
            />
          </label>
        </div>

        {error && !isModalOpen && <p className="notice" role="alert">{error}</p>}

        {isLoading ? (
          <div className="loading-state"><LoaderCircle className="spin" size={22} /> Gathering the good stuff…</div>
        ) : visibleWorks.length ? (
          <div className="work-grid">
            {visibleWorks.map((work, index) => (
              <article className={`work-card ${work.size || "portrait"}`} key={work.id}>
                <div className="work-image-wrap">
                  {work.type === "video" ? (
                    <video className="work-image" src={work.src} controls preload="metadata" aria-label={work.title} />
                  ) : (
                    <img className="work-image" src={work.src} alt={work.title} loading={index < 3 ? "eager" : "lazy"} />
                  )}
                  {work.type === "video" && <span className="media-badge"><Clapperboard size={13} /> FILM</span>}
                  <div className="card-actions">
                    <button aria-label={`Edit ${work.title}`} onClick={() => openEditModal(work)}><Pencil size={15} /></button>
                    <button aria-label={`Delete ${work.title}`} onClick={() => handleDelete(work)}><X size={15} /></button>
                  </div>
                  <div className="work-overlay"><span>VIEW PUBLICATION</span><ArrowRight size={16} /></div>
                </div>
                <div className="work-meta">
                  <div><h3>{work.title}</h3><p>{work.category}</p></div>
                  <span className="work-year">{work.year}</span>
                </div>
                {work.description && <p className="work-description">{work.description}</p>}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><Search size={21} /></div>
            <h3>No projects found</h3>
            <p>Try a different search or category—or add a new piece to your archive.</p>
            <button className="button button-dark" onClick={openCreateModal}><Plus size={16} /> Add a project</button>
          </div>
        )}

        <div className="archive-note">
          <span>THAT’S THE COLLECTION (FOR NOW)</span><span>MORE THINGS TAKING SHAPE <span className="note-spark">✳</span></span>
        </div>
      </section>

      <section className="about-section" id="about">
        <div className="about-number">A NOTE FROM THE MAKER <span>— 001</span></div>
        <div className="about-content">
          <h2>Good work takes<br />a little <em>looking.</em></h2>
          <p>This is a living collection of projects, images, films, and things made along the way. Each piece has a story; this is where they get to stay.</p>
          <a className="text-link" href="#contact">Have a good one in mind? <ArrowRight size={15} /></a>
        </div>
        <div className="about-mark" aria-hidden="true">f.</div>
      </section>

      <footer className="footer" id="contact">
        <div className="footer-top">
          <div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT GOOD THING STARTS HERE</div><h2>Have something<br /><em>in mind?</em></h2></div>
          <a className="footer-contact" href="mailto:hello@fieldnotes.studio">Let’s make it happen <ArrowRight size={17} /></a>
        </div>
        <div className="footer-bottom">
          <a className="wordmark" href="#home"><span className="wordmark-icon"><span /><span /><span /><span /></span><span>fieldnotes<span className="wordmark-period">.</span></span></a>
          <span>AN ONGOING COLLECTION · MADE WITH CARE</span>
          <a href="#home">BACK TO THE TOP ↑</a>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>

      {isModalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
          <section className="publish-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <div><div className="eyebrow"><span className="eyebrow-dot" /> THE ARCHIVE</div><h2 id="modal-title">{editingId ? "Edit publication" : "Add to the collection"}</h2></div>
              <button className="modal-close" onClick={closeModal} aria-label="Close"><X size={19} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <button
                className={`upload-zone${previewUrl ? " has-preview" : ""}`}
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const file = event.dataTransfer.files?.[0];
                  if (file && fileInputRef.current) {
                    const transfer = new DataTransfer();
                    transfer.items.add(file);
                    fileInputRef.current.files = transfer.files;
                    fileInputRef.current.dispatchEvent(new Event("change", { bubbles: true }));
                  }
                }}
              >
                {previewUrl ? (
                  selectedFile?.type.startsWith("video/") ||
                  (!selectedFile && works.find((work) => work.id === editingId)?.type === "video") ? (
                    <video src={previewUrl} className="upload-preview" muted />
                  ) : (
                    <img src={previewUrl} className="upload-preview" alt="Selected publication preview" />
                  )
                ) : (
                  <><span className="upload-icon"><Upload size={19} /></span><strong>Drop your work here, or browse</strong><span>Images and video · Up to the limits of your browser storage</span></>
                )}
                {previewUrl && <span className="replace-file"><ImagePlus size={14} /> {selectedFile ? "Change file" : "Replace media"}</span>}
                <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/*,video/*" onChange={handleFileChange} />
              </button>

              <label className="form-field">
                <span>Publication name <b>*</b></span>
                <input autoFocus required maxLength={80} value={formTitle} onChange={(event) => setFormTitle(event.target.value)} placeholder="Give this piece a name" />
              </label>
              <div className="form-row">
                <label className="form-field">
                  <span>Category</span>
                  <select value={formCategory} onChange={(event) => setFormCategory(event.target.value)}>
                    {["Photography", "Art direction", "Film", "Editorial", "Design", "Illustration", "Other"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span>Year</span>
                  <input value={formYear} maxLength={4} inputMode="numeric" onChange={(event) => setFormYear(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2025" />
                </label>
              </div>
              <label className="form-field">
                <span>A few words <small>OPTIONAL</small></span>
                <textarea rows={3} maxLength={240} value={formDescription} onChange={(event) => setFormDescription(event.target.value)} placeholder="A little context or a note about this project…" />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-footer">
                <span><Check size={14} /> Saved privately in this browser</span>
                <button className="button button-dark" type="submit" disabled={isSaving}>
                  {isSaving ? <LoaderCircle className="spin" size={16} /> : editingId ? <Check size={16} /> : <Plus size={16} />}
                  {isSaving ? "Saving…" : editingId ? "Save changes" : "Publish to home"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default App;
